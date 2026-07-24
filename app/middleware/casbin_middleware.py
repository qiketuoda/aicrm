"""Casbin 权限中间件"""
from fastapi import Request, HTTPException
from app.core.config import settings
from app.services.admin.casbin_service import CasbinPermissionService
from app.services.admin.permission_service import FineGrainedPermissionService
import asyncio

async def casbin_middleware(request: Request, call_next):
    """Casbin 权限中间件"""
    # 跳过不需要鉴权的路径
    if any(path in str(request.url) for path in settings.PUBLIC_PATHS):
        return await call_next(request)
    
    # 处理 OPTIONS 请求
    if request.method == "OPTIONS":
        return await call_next(request)
    
    # 获取当前用户
    user = getattr(request.state, "user", None)
    if not user:
        # 对于需要鉴权但没有用户信息的请求，继续处理，让后续的认证中间件处理
        return await call_next(request)
    
    # 构建资源和操作
    path = str(request.url.path)
    method = request.method
    
    # 映射 HTTP 方法到操作
    action_map = {
        "GET": "read",
        "POST": "create",
        "PUT": "update",
        "DELETE": "delete"
    }
    action = action_map.get(method, "read")
    
    # 从路径提取资源
    path_parts = [part for part in path.split("/") if part]
    resource = path_parts[-1] if path_parts else ""
    
    # 检查权限
    try:
        user_identifier = f"user:{user.id}"
        if CasbinPermissionService.check_permission(user_identifier, resource, action):
            return await call_next(request)
        else:
            # Casbin 检查失败，尝试使用旧的权限检查
            if await FineGrainedPermissionService.check_api_permission(user.id, resource, action):
                return await call_next(request)
            else:
                raise HTTPException(status_code=403, detail="Forbidden")
    except Exception as e:
        # 发生异常时，继续处理请求，让后续的中间件或路由处理
        print(f"Casbin 中间件异常: {str(e)}")
        return await call_next(request)