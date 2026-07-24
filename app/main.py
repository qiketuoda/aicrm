from fastapi import FastAPI, Request, status, Depends,HTTPException
from fastapi.responses import JSONResponse, HTMLResponse, RedirectResponse
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from app.api import router as crm_router
from app.core.config import settings
from app.database import init_db
from app.middleware.middleware import setup_middleware
from app.middleware.casbin_middleware import casbin_middleware
from app.services.crm import WeChatWorkService,DingTalkService,DingTalkStreamService
from app.utils import (handle_wechat_login_callback,
                       handle_dingtalk_login_callback,
                       dashboard_scheduler,
                       session_cleanup_scheduler,
                       setup_logger
)
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
import asyncio

# ============================================================
# MCP 模块导入
# MCP路由和服务器核心（不触发模型循环导入）
# 工具模块在启动时动态导入，避免循环导入
# ============================================================
from app.mcp.router import mcp_router
from app.mcp.server import create_mcp_server



# 初始化模板引擎
# templates = Jinja2Templates(directory="templates")



app = FastAPI(title=settings.PROJECT_NAME, 
              description=settings.PROJECT_DESCRIPTION,
              version=settings.PROJECT_VERSION,
              debug=settings.DEBUG,
              docs_url=settings.DOCS_URL,
              redoc_url=settings.REDOC_URL,
              openapi_url=settings.OPENAPI_URL
)

# 挂载静态文件目录
# app.mount("/static", StaticFiles(directory="static"), name="static")
# 挂载上传文件目录
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")



# 初始化钉钉Stream服务
dingtalk_stream_service = DingTalkStreamService()
# 在应用启动时初始化数据库，并通过参数控制是否在应用启动或重启时进行数据库初始化
@app.on_event("startup")
async def startup():
    if settings.INIT_DB_ON_STARTUP:
        await init_db()
    # 启动钉钉Stream服务
    dingtalk_stream_service.start_stream_client()
    # 启动会话清理调度器
    asyncio.create_task(session_cleanup_scheduler.start())
    # 启动数据看板定时任务
    await dashboard_scheduler.start()

    # 延迟导入MCP工具模块，避免循环依赖
    # 这些导入会触发@mcp_tool装饰器，自动注册工具到注册表
    from app.mcp.tools import (
        CustomerTools,
        ContactTools,
        LeadTools,
        OpportunityTools,
        ContractTools,
        OrderTools,
        InvoiceTools,
        ProductTools,
        UserTools,
        DashboardTools,
    )
    # 初始化日志
    logger = setup_logger("startup")

    # 初始化MCP服务器
    mcp_server = create_mcp_server()
    tool_count = len(mcp_server.get_tools_list())
    logger.info(f"MCP服务器已启动，共 {tool_count} 个工具可用")

    logger.info("Application startup completed.")

@app.on_event("shutdown")
async def shutdown_event():
    """应用关闭事件"""
    # 停止会话清理调度器
    session_cleanup_scheduler.stop()
    # 停止数据看板定时任务
    await dashboard_scheduler.stop()
    # 使用setup_logger函数初始化日志
    logger = setup_logger("shutdown")
    logger.info("Application shutdown completed.")


# 设置中间件
setup_middleware(app)

# 添加 Casbin 中间件
app.middleware("http")(casbin_middleware)

# 包含路由
app.include_router(crm_router, prefix="/api")

# 包含MCP路由
app.include_router(mcp_router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
