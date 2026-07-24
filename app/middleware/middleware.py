# cors 和 鉴权中间件
"""
日志、cors、缓存 和 鉴权中间件
"""

from fastapi import FastAPI, Request, Response, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker
from app.database import get_db, engine
from app.services.admin import AdminOperationLogService
from app.schemas.admin import AdminOperationLogCreate
from app.core.config import settings
from app.core.security import create_access_token
from app.models.admin import AdminOperationLog
from jose import jwt
from jose.exceptions import JWTError
from datetime import datetime, timedelta
import json
import time
import traceback
from app.utils.logger import get_logger
import hashlib
# 导入缓存管理器
from app.utils import cache_manager
from typing import Optional, override




# 配置日志
logger = get_logger(__name__)






class AuthMiddleware(BaseHTTPMiddleware):
    """权限验证中间件"""
    
    async def dispatch(self, request: Request, call_next):
        # 对于不需要鉴权的路径直接放行
        if (request.url.path in settings.PUBLIC_PATHS or 
            request.url.path.startswith("/static")):
            response = await call_next(request)
            return response
        
        # 对于需要特定权限的路径进行检查
        # 检查是否是管理员路径
        is_admin_path = any(request.url.path.startswith(path) for path in settings.ADMIN_PATHS)
        # 棜查是否是用户路径
        is_user_path = any(request.url.path.startswith(path) for path in settings.USER_PATHS)
        
        # 允许普通用户访问特定的管理员API（如菜单获取）
        is_allowed_admin_api_for_users = (
            request.url.path.startswith("/api/v1/admin/menus/tree") or
            request.url.path.startswith("/api/v1/admin/menus/") and request.method == "GET"
        )

        # 从前端请求中提取token进行初步验证
        # 根据配置决定认证方式
        auth_method = getattr(settings, 'AUTH_METHOD', 'cookie')  # 默认使用cookie方式
        
        token = None
        
        # 优先从cookie获取access_token
        if auth_method == 'cookie':
            # Cookie方式：优先从cookie获取access_token
            if "access_token" in request.cookies:
                cookie_token = request.cookies["access_token"]
                # 处理cookie中的access_token值
                if isinstance(cookie_token, str):
                    # 如果cookie_token包含Bearer前缀，移除它
                    if cookie_token.startswith("Bearer "):
                        token = cookie_token[7:]  # 移除"Bearer "前缀
                    else:
                        # 尝试提取JWT部分
                        import re
                        # 匹配JWT格式的token
                        jwt_match = re.search(r'([A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*)', cookie_token)
                        if jwt_match:
                            token = jwt_match.group(1)
                        else:
                            token = cookie_token
            # 特殊处理登出请求
            if request.url.path.endswith("/auth/logout") and not token:
                response = await call_next(request)
                return response
        else:
            # localStorage方式：从Authorization header获取
            if request.headers.get("Authorization"):
                auth_header = request.headers.get("Authorization")
                if auth_header and auth_header.startswith("Bearer "):
                    token = auth_header[7:]
        
        # 如果没有token，重定向到登录页面（对于需要认证的页面）
        if not token and (is_admin_path or is_user_path):
            # 特殊处理登出请求
            if request.url.path.endswith("/auth/logout"):
                response = await call_next(request)
                return response
                
            return Response(
                content="<script>window.location.href='/login';</script>",
                status_code=status.HTTP_302_FOUND,
                media_type="text/html",
                headers={"Location": "/login"}
            )
        elif not token:
            response = await call_next(request)
            return response
            
        # 验证token格式
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            username = payload.get("sub")
            user_type = payload.get("user_type", "crm")  # 使用user_type替代is_admin
            csrf_token = payload.get("csrf", "")
            session_id = payload.get("session_id", "")  # 获取会话ID
            
            
            if username is None:
                if is_admin_path or is_user_path:
                    return Response(
                        content="<script>window.location.href='/login';</script>",
                        status_code=status.HTTP_302_FOUND,
                        media_type="text/html",
                        headers={"Location": "/login"}
                    )
                else:
                    response = await call_next(request)
                    return response
                
            # 将用户信息存储在请求状态中，供依赖注入使用
            request.state.user_payload = payload
            
            # 将用户信息存储到request.state.current_user中，供页面路由使用
            request.state.current_user = {
                "username": username,
                "is_admin": user_type == "admin",  # 根据user_type判断是否为管理员
                "user_type": user_type,  # 保存user_type信息
                "csrf_token": csrf_token,
                "session_id": session_id  # 保存会话ID
            }
            # 添加额外的日志，帮助调试用户身份问题
            logger.info(f"当前请求用户: {username}, 用户类型: {user_type}")
            
            # 对于管理员API路径，进行额外的权限检查
            if request.url.path.startswith("/api/v1/admin") and not is_allowed_admin_api_for_users:
                if user_type != "admin":
                    return Response(
                        content=json.dumps({"detail": "Not authorized to access admin API"}),
                        status_code=status.HTTP_403_FORBIDDEN,
                        media_type="application/json"
                    )
                    
        except JWTError:
            # JWT无效，重定向到登录页面（对于需要认证的页面）
            if is_admin_path or is_user_path:
                return Response(
                    content="<script>window.location.href='/login';</script>",
                    status_code=status.HTTP_302_FOUND,
                    media_type="text/html",
                    headers={"Location": "/login"}
                )
            else:
                response = await call_next(request)
                return response
        
        response = await call_next(request)
        return response






class RateLimitMiddleware(BaseHTTPMiddleware):
    """用户并发访问限制中间件"""
    
    async def dispatch(self, request: Request, call_next):
        # 检查是否需要进行限流
        # 对于公开路径和认证路径不进行限流
        if (request.url.path in settings.PUBLIC_PATHS or 
            request.url.path.startswith("/static") or
            request.url.path.startswith("/api/v1/auth") or
            request.url.path.startswith("/api/v1/admin/auth")):
            response = await call_next(request)
            return response
            
        # 检查是否是需要鉴权的路径
        is_protected_path = (
            any(request.url.path.startswith(path) for path in settings.ADMIN_PATHS) or
            any(request.url.path.startswith(path) for path in settings.USER_PATHS)
        )
        
        if not is_protected_path:
            response = await call_next(request)
            return response
            
        # 从请求中获取用户信息
        user_info = getattr(request.state, 'current_user', None)
        if not user_info:
            # 如果没有用户信息，允许请求通过但记录警告
            logger.warning(f"No user info found for request to {request.url.path}")
            response = await call_next(request)
            return response
            
        username = user_info.get("username")
        if not username:
            response = await call_next(request)
            return response
            
        # 构造用于限流的缓存键
        rate_limit_key = f"concurrent:{username}"
        
        # 原子递增并发计数（避免 get+incr+set 竞态条件）
        current_requests = cache_manager.incr(rate_limit_key, 1, settings.USER_RATE_LIMIT_WINDOW)
            
        # 检查是否超过并发限制
        if current_requests > settings.USER_CONCURRENT_LIMIT:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"超过用户并发请求限制 ({settings.USER_CONCURRENT_LIMIT})，请稍后再试"
            )
            
        try:
            # 处理请求
            response = await call_next(request)
            return response
        finally:
            # 请求完成后减少并发计数
            current_requests = cache_manager.incr(rate_limit_key, -1, settings.USER_RATE_LIMIT_WINDOW)


    
class LoggingMiddleware(BaseHTTPMiddleware):
    """请求日志记录中间件"""
    
    async def dispatch(self, request: Request, call_next):
        # 记录请求开始时间
        start_time = time.time()
        
        # 获取请求信息
        client_host = request.client.host if request.client else "Unknown"
        method = request.method
        url = str(request.url)
        
        # 记录请求日志
        logger.info(f"{client_host} - \"{method} {url}\" - Start")
        
        try:
            # 处理请求
            response = await call_next(request)
            
            # 记录响应信息
            process_time = time.time() - start_time
            status_code = response.status_code
            
            logger.info(f"{client_host} - \"{method} {url}\" - {status_code} - Completed in {process_time:.4f}s")
            
            # 定义需要记录日志的管理员端点
            admin_log_endpoints = [
                "/api/v1/admin/logs",      # 查看日志列表
                "/api/v1/admin/roles",     # 角色管理
                "/api/v1/admin/menus",     # 菜单管理
                "/api/v1/admin/configs",   # 配置管理
                # 可以继续添加其他重要管理员端点
            ]
            
            # 定义需要记录日志的普通用户端点
            user_log_endpoints = [
                "/api/v1/crm/auth/login",           # 用户登录
                "/api/v1/crm/auth/logout",          # 用户登出
                "/api/v1/crm/users",                 # 用户管理
                "/api/v1/crm/users/me",             # 查看个人信息
                "/api/v1/crm/customers",            # 客户管理
                "/api/v1/crm/leads",                # 线索管理
                "/api/v1/crm/opportunities",        # 商机管理
                "/api/v1/crm/contracts",            # 合同管理
                "/api/v1/crm/products",           # 产品管理
                "/api/v1/crm/orders",           # 订单管理
                "/api/v1/crm/wechat/callback",    # 企微回调
                # 可以继续添加其他重要用户端点
            ]
            
            # 记录日志的条件：
            # 1. 所有的修改操作（POST, PUT, PATCH, DELETE）针对管理员和用户端点
            # 2. 特定的重要查询操作（GET）针对管理员和用户端点
            should_log = False
            
            # 检查管理员端点
            if any(url.startswith(endpoint) for endpoint in ["/api/v1/admin"]):
                if method in ["POST", "PUT", "DELETE", "PATCH"] or \
                   (method == "GET" and any(url.startswith(endpoint) for endpoint in admin_log_endpoints)):
                    should_log = True
                    
            # 检查普通用户端点
            elif any(url.startswith(endpoint) for endpoint in ["/api/v1"]):
                if method in ["POST", "PUT", "DELETE", "PATCH"] or \
                   (method == "GET" and any(url.startswith(endpoint) for endpoint in user_log_endpoints)):
                    should_log = True
            
            # 如果满足记录条件，则记录操作日志
            if should_log:
                await self.log_operation(request, response, process_time)
            
            return response
            
        except Exception as e:
            # 记录异常信息
            process_time = time.time() - start_time
            logger.error(f"{client_host} - \"{method} {url}\" - ERROR - Completed in {process_time:.4f}s")
            logger.error(f"Exception: {str(e)}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            
            raise e
    
    async def log_operation(self, request: Request, response: Response, process_time: float):
        """记录操作日志到数据库（适用于管理员和普通用户）"""
        try:
            # 获取数据库会话
            async with AsyncSession(engine) as db:
                # 根据配置决定认证方式
                auth_method = getattr(settings, 'AUTH_METHOD', 'cookie')
                # 获取token信息
                token = None
                auth_header = request.headers.get("Authorization")
                if auth_method == 'cookie':
                    # Cookie方式
                    if "access_token" in request.cookies:
                        cookie_token = request.cookies["access_token"]
                        if cookie_token.startswith("Bearer "):
                            token = cookie_token[7:]
                else:
                    # localStorage方式
                    auth_header = request.headers.get("Authorization")
                    if auth_header and auth_header.startswith("Bearer "):
                        token = auth_header[7:]
                
                user_id = None
                username = "Unknown"
                is_admin = False
                
                if token:
                    try:
                        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
                        username = payload.get("sub", "Unknown")
                        user_type = payload.get("user_type", "crm")  # 使用user_type替代is_admin
                        is_admin = user_type == "admin"  # 根据user_type判断是否为管理员
                        # 这里需要根据username查询用户ID，简化处理
                    except JWTError:
                        pass
                
                # 获取请求参数
                request_params = None
                try:
                    if request.method in ["POST", "PUT", "PATCH"]:
                        # 注意：这里需要特殊处理，因为body可能已经被消费
                        pass
                    else:
                        query_params = dict(request.query_params)
                        if query_params:
                            request_params = json.dumps(query_params)
                except:
                    pass
                
                # 创建操作日志
                log_data = AdminOperationLogCreate(
                    user_id=user_id or 0,
                    username=username,
                    operation=self._get_operation_type(request.method),
                    module=self._get_module_from_path(str(request.url)),
                    description=f"{request.method} {str(request.url)}",
                    request_method=request.method,
                    request_url=str(request.url),
                    request_params=request_params,
                    ip_address=request.client.host if request.client else None,
                    user_agent=request.headers.get("user-agent"),
                    status_code=response.status_code,
                    duration=int(process_time * 1000)  # 转换为毫秒
                )
                
                await AdminOperationLogService.create_operation_log(db, log_data)
        except Exception as e:
            logger.error(f"Failed to log operation: {str(e)}")
    
    def _get_operation_type(self, method: str) -> str:
        """根据HTTP方法获取操作类型"""
        mapping = {
            "GET": "READ",
            "POST": "CREATE",
            "PUT": "UPDATE",
            "PATCH": "UPDATE",
            "DELETE": "DELETE"
        }
        return mapping.get(method, "UNKNOWN")
    
    def _get_module_from_path(self, path: str) -> str:
        """从路径中提取模块名"""
        # 示例: /api/v1/admin/users/1 -> ADMIN_USERS
        # 示例: /api/v1/customers/1 -> CUSTOMERS
        parts = path.split("/")
        for i, part in enumerate(parts):
            if part == "admin" and i + 1 < len(parts):
                return f"ADMIN_{parts[i + 1].upper()}"
            elif part == "api" and i + 2 < len(parts) and parts[i+1] == "v1":
                return parts[i + 2].upper()
        return "UNKNOWN"

    



class CacheMiddleware(BaseHTTPMiddleware):
    """缓存中间件"""
    def __init__(self, app, exclude_paths=None):
        super().__init__(app)
        self.exclude_paths = exclude_paths or []
    
    @override
    async def dispatch(self, request: Request, call_next) -> Response:
        # 检查是否启用了缓存
        if not settings.CACHE_ENABLED:
            # 如果缓存被禁用，直接跳过缓存逻辑
            response = await call_next(request)
            return response
            
        # 直接忽略OPTIONS请求的缓存处理
        if request.method == "OPTIONS":
            response = await call_next(request)
            return response
        # 检查是否在排除路径中（包括配置文件中的路径）
        path = request.url.path
        all_exclude_paths = self.exclude_paths + getattr(settings, 'NO_CACHE_PATHS', [])
        if any(path.startswith(exclude_path) or path == exclude_path for exclude_path in all_exclude_paths):
            response = await call_next(request)
            # 为这些路径添加不缓存的响应头
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, proxy-revalidate"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
            return response
        
        
        # 只缓存GET请求
        if request.method != "GET":
            response = await call_next(request)
            # 对于写操作，自动清除相关缓存
            cleared_count = cache_manager.invalidate_related_cache(path, request.method)
            return response
        
        # 生成缓存键 - 使用缓存管理器的统一方法
        cache_key = cache_manager._generate_cache_key_for_request(request, request.url.path, request.method, [])
        
        # 尝试从缓存获取响应
        cached_response = cache_manager.get(cache_key)
        if cached_response is not None:
            # 返回缓存的响应
            return Response(
                content=cached_response["body"],
                status_code=cached_response["status_code"],
                headers=cached_response["headers"],
                media_type=cached_response["media_type"]
            )
        
        # 执行正常请求处理
        response = await call_next(request)
        
        # 缓存响应（仅对成功的响应进行缓存）
        if response.status_code == 200 and self._is_cacheable_response(response):
            # 为了正确处理FastAPI响应，我们需要使用BaseHTTPMiddleware的正确方式
            # 从响应中读取内容
            body = b""
            # 通过 getattr 访问 body_iterator，运行时有效但类型桩未定义
            body_iterator = getattr(response, 'body_iterator')
            async for chunk in body_iterator:
                body += chunk
            
            # 添加原始URL到headers中，便于后续缓存清除
            headers = dict(response.headers)
            headers["X-Cache-URL"] = str(request.url)
            
            # 重新创建响应对象，因为我们需要读取body
            cached_data = {
                "body": body.decode(),
                "status_code": response.status_code,
                "headers": headers,
                "media_type": response.media_type
            }
            
            cache_manager.set(cache_key, cached_data)
            
            # 重新创建响应对象以便正确发送给客户端
            response = Response(
                content=body,
                status_code=response.status_code,
                headers=dict(response.headers),
                media_type=response.media_type
            )
        
        return response

        
    def _is_cacheable_response(self, response: Response) -> bool:
        """检查响应是否可缓存"""
        # 排除流式响应
        content_type = response.headers.get("content-type", "")
        if "stream" in content_type or "multipart" in content_type:
            return False
        
        # 排除特定类型响应
        if response.headers.get("Cache-Control") == "no-store":
            return False
            
        return True
    




def setup_middleware(app: FastAPI):
    """设置中间件"""
    

    # 添加权限验证中间件
    app.add_middleware(AuthMiddleware)

    
    # 添加用户并发访问限制中间件
    app.add_middleware(RateLimitMiddleware)

    # 添加日志记录中间件
    app.add_middleware(LoggingMiddleware)

    # 添加缓存中间件（排除认证相关路径）
    app.add_middleware(
        CacheMiddleware,
        exclude_paths=["/api/auth", "/api/admin/auth", "/static", "/docs", "/redoc", "/openapi.json"]
    )

    # 添加CORS中间件
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.FRONTEND_URL] if settings.FRONTEND_URL else ["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-CSRF-Token","Access-Control-Allow-Origin"]  # 暴露CSRF Token头给前端
    )

    