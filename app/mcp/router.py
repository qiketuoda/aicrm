"""
MCP 路由模块

提供MCP协议的HTTP+SSE传输层端点，兼容MCP协议规范。
支持两种鉴权方式：MCP API Key 和 CRM JWT Token。
"""

import json
import asyncio
import uuid
from typing import Optional, Any
from fastapi import APIRouter, Request, HTTPException, Depends, status
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.mcp.config import mcp_settings
from app.mcp.server import mcp_server, MCPToolResult
from app.mcp.auth import MCPAuthError, verify_mcp_request
from app.mcp.events import event_bus
from app.database import get_db
from app.core.security import create_access_token, verify_password
from app.services.user_service import UserService
from app.utils.logger import get_logger

logger = get_logger(__name__)

# 创建MCP路由
mcp_router = APIRouter(prefix="/mcp", tags=["MCP协议接口"])

# 存储SSE会话
_sse_sessions: dict[str, "asyncio.Queue[JSONResponse]"] = {}


# ============================================================
# MCP 协议端点
# ============================================================

@mcp_router.get("/sse")
async def mcp_sse_endpoint(request: Request):
    """
    MCP SSE (Server-Sent Events) 端点
    
    MCP协议的主要传输通道，AI工具通过此端点建立长连接，
    接收服务器推送的消息。
    
    鉴权方式: 通过URL参数 ?api_key=xxx 或 Header Authorization
    """
    api_key = request.query_params.get("api_key", "")
    auth_header = request.headers.get("Authorization", "")
    
    if not api_key and not auth_header:
        return JSONResponse(
            status_code=401,
            content={"error": "缺少鉴权参数，请提供 api_key 查询参数或 Authorization 头"},
        )
    
    # 验证MCP API Key
    from app.mcp.auth import mcp_settings as mcp_auth_settings
    if api_key and api_key in mcp_auth_settings.valid_api_keys:
        pass  # 鉴权通过
    elif auth_header.startswith("Bearer ") and auth_header[7:] in mcp_auth_settings.valid_api_keys:
        pass  # 鉴权通过
    else:
        return JSONResponse(
            status_code=401,
            content={"error": "无效的MCP API Key"},
        )
    
    session_id = str(uuid.uuid4())
    logger.info(f"MCP SSE连接建立: session_id={session_id}")
    
    async def event_generator():
        """SSE事件生成器"""
        queue: asyncio.Queue[JSONResponse] = asyncio.Queue()
        _sse_sessions[session_id] = queue
        
        try:
            # 发送初始化事件
            init_msg = {
                "jsonrpc": "2.0",
                "method": "initialized",
                "params": mcp_server.get_capabilities(),
            }
            yield f"event: message\ndata: {json.dumps(init_msg, ensure_ascii=False)}\n\n"
            
            # 发送工具列表
            tools_msg = {
                "jsonrpc": "2.0",
                "method": "tools/list",
                "params": {"tools": mcp_server.get_tools_list()},
            }
            yield f"event: message\ndata: {json.dumps(tools_msg, ensure_ascii=False)}\n\n"
            
            # 保持连接并等待消息
            while True:
                try:
                    # 等待消息或超时（心跳）
                    msg = await asyncio.wait_for(queue.get(), timeout=30)
                    yield f"event: message\ndata: {json.dumps(msg, ensure_ascii=False)}\n\n"
                except asyncio.TimeoutError:
                    # 发送心跳保持连接
                    yield f"event: heartbeat\ndata: {json.dumps({'type': 'ping'})}\n\n"
        except asyncio.CancelledError:
            logger.info(f"MCP SSE连接关闭: session_id={session_id}")
        finally:
            _sse_sessions.pop(session_id, None)
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ============================================================
# 前端数据同步 SSE 端点
# ============================================================

@mcp_router.get("/events")
async def mcp_events_sse_endpoint(request: Request):
    """
    前端数据变更事件 SSE 端点
    
    前端通过此端点建立长连接，实时接收 MCP 工具操作引发的数据变更事件。
    当 AI 通过 MCP 工具创建/更新/删除数据时，前端可自动刷新对应的页面数据。
    
    无需鉴权（仅用于数据实时同步，不包含敏感数据）
    
    事件格式:
        event: data_changed
        data: {"entity_type": "customer", "action": "create", "entity_id": 123}
    """
    logger.info("前端SSE连接建立（数据变更事件监听）")
    
    async def event_generator():
        queue = await event_bus.subscribe()
        try:
            while True:
                try:
                    event_data = await asyncio.wait_for(queue.get(), timeout=30)
                    yield f"event: data_changed\ndata: {event_data}\n\n"
                except asyncio.TimeoutError:
                    # 心跳，保持连接
                    yield f"event: heartbeat\ndata: {json.dumps({'type': 'ping'})}\n\n"
        except asyncio.CancelledError:
            logger.info("前端SSE连接关闭")
        finally:
            await event_bus.unsubscribe(queue)
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
            "Access-Control-Allow-Origin": "*",
        },
    )


@mcp_router.post("/messages")
async def mcp_messages_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    MCP 消息处理端点
    
    接收JSON-RPC格式的MCP协议消息，处理工具调用、列表查询等请求。
    使用HTTP POST请求，支持以下MCP方法:
    - tools/list: 获取工具列表
    - tools/call: 调用工具
    - initialize: 初始化连接
    """
    # 鉴权
    try:
        current_user = await verify_mcp_request(request, db)
    except MCPAuthError as e:
        return JSONResponse(
            status_code=e.status_code,
            content={"error": e.detail},
        )
    
    try:
        body = await request.json()
    except json.JSONDecodeError:
        return JSONResponse(
            status_code=400,
            content={"error": "无效的JSON请求体"},
        )
    
    # 解析JSON-RPC请求
    jsonrpc_request = body
    method = jsonrpc_request.get("method", "")
    params = jsonrpc_request.get("params", {})
    request_id = jsonrpc_request.get("id")
    
    logger.info(f"MCP消息接收: method={method}, id={request_id}")
    
    # 处理请求
    if method == "initialize":
        return _handle_initialize(request_id)
    
    elif method == "tools/list":
        return _handle_tools_list(request_id)
    
    elif method == "tools/call":
        tool_name = params.get("name", "")
        arguments = params.get("arguments", {})
        return await _handle_tools_call(
            request_id, tool_name, arguments, db, current_user
        )
    
    elif method == "resources/list":
        return _handle_resources_list(request_id)
    
    else:
        return JSONResponse(
            status_code=400,
            content={
                "jsonrpc": "2.0",
                "id": request_id,
                "error": {
                    "code": -32601,
                    "message": f"不支持的方法: {method}",
                },
            },
        )


# ============================================================
# MCP 鉴权辅助端点
# ============================================================

@mcp_router.post("/auth/token")
async def mcp_auth_token_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    获取MCP访问Token
    
    通过MCP API Key + CRM用户名密码获取JWT Token，
    用于后续的API调用鉴权。
    """
    # 验证MCP API Key
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return JSONResponse(
            status_code=401,
            content={"error": "请提供MCP API Key，格式: Authorization: Bearer <your_api_key>"},
        )
    
    api_key = auth_header[7:]
    if api_key not in mcp_settings.valid_api_keys:
        return JSONResponse(
            status_code=401,
            content={"error": "无效的MCP API Key"},
        )
    
    # 获取用户名密码
    try:
        body = await request.json()
    except json.JSONDecodeError:
        body = {}
    
    username = body.get("username", "")
    password = body.get("password", "")
    
    if not username or not password:
        return JSONResponse(
            status_code=400,
            content={"error": "请提供CRM用户名和密码"},
        )
    
    # 验证CRM用户
    user = await UserService.get_user_by_username(db, username)
    if not user:
        return JSONResponse(
            status_code=401,
            content={"error": "CRM用户名或密码错误"},
        )
    
    if not verify_password(password, user.hashed_password):
        return JSONResponse(
            status_code=401,
            content={"error": "CRM用户名或密码错误"},
        )
    
    if not getattr(user, 'is_active'):
        return JSONResponse(
            status_code=403,
            content={"error": "用户已被禁用"},
        )
    
    # 生成JWT Token
    from datetime import timedelta
    access_token = create_access_token(
        data={"sub": user.username, "user_type": user.user_type},
        expires_delta=timedelta(minutes=60),
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "expires_in": 3600,
        "user": {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "user_type": user.user_type,
        },
    }


@mcp_router.get("/tools")
async def mcp_tools_list_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    获取MCP工具列表（调试用）
    
    返回所有已注册的MCP工具定义，带中文描述。
    """
    try:
        current_user = await verify_mcp_request(request, db)
    except MCPAuthError as e:
        return JSONResponse(
            status_code=e.status_code,
            content={"error": e.detail},
        )
    
    tools = mcp_server.get_tools_list()
    return {
        "server_name": mcp_server.server_name,
        "server_version": mcp_server.server_version,
        "tool_count": len(tools),
        "tools": tools,
    }


# ============================================================
# 内部处理函数
# ============================================================

def _handle_initialize(request_id: Optional[str]) -> JSONResponse:
    """处理初始化请求"""
    return JSONResponse({
        "jsonrpc": "2.0",
        "id": request_id,
        "result": mcp_server.get_capabilities(),
    })


def _handle_tools_list(request_id: Optional[str]) -> JSONResponse:
    """处理工具列表请求"""
    tools = mcp_server.get_tools_list()
    return JSONResponse({
        "jsonrpc": "2.0",
        "id": request_id,
        "result": {
            "tools": tools,
        },
    })


async def _handle_tools_call(
    request_id: Optional[str],
    tool_name: str,
    arguments: dict[str, Any],
    db: AsyncSession,
    current_user,
) -> JSONResponse:
    """处理工具调用请求"""
    if not tool_name:
        return JSONResponse({
            "jsonrpc": "2.0",
            "id": request_id,
            "error": {
                "code": -32602,
                "message": "工具名称不能为空",
            },
        })
    
    result = await mcp_server.handle_tools_call(
        tool_name, arguments, db, current_user
    )
    
    if result.is_error:
        return JSONResponse({
            "jsonrpc": "2.0",
            "id": request_id,
            "error": {
                "code": -32603,
                "message": str(result.content.get("error", "工具调用失败")),
            },
        })
    
    return JSONResponse({
        "jsonrpc": "2.0",
        "id": request_id,
        "result": {
            "content": [
                {
                    "type": "text",
                    "text": json.dumps(result.content, ensure_ascii=False),
                }
            ],
        },
    })


def _handle_resources_list(request_id: Optional[str]) -> JSONResponse:
    """处理资源列表请求（当前未实现）"""
    return JSONResponse({
        "jsonrpc": "2.0",
        "id": request_id,
        "result": {
            "resources": [],
        },
    })