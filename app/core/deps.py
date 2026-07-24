#实现依赖注入的模块
"""
实现依赖注入的模块
"""

from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.core.config import settings
from app.database import get_db
from app.models import User
from app.services import UserService
from app.services.admin.permission_service import FineGrainedPermissionService
from app.utils.logger import get_logger


# 获取日志记录器
logger = get_logger(__name__)

# OAuth2密码流，支持标准的OAuth2认证
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/crm/auth/login", auto_error=False)


async def get_current_user(
    request: Request, 
    token: Optional[str] = Depends(oauth2_scheme), 
    db: AsyncSession = Depends(get_db)
):
    """获取当前用户，支持普通用户和管理员用户，统一处理鉴权"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    # 如果没有通过 OAuth2 header 提供 token，则尝试从 cookie 获取
    if not token:
        if "Authorization" in request.headers:
            auth_header = request.headers["Authorization"]
            if auth_header.startswith("Bearer "):
                token = auth_header[7:]  # 移除 "Bearer " 前缀
        elif "access_token" in request.cookies:
            cookie_token = request.cookies["access_token"]
            # 处理带 Bearer 前缀的 token
            if cookie_token.startswith("Bearer "):
                token = cookie_token[7:]
            else:
                token = cookie_token
    
    if not token:
        raise credentials_exception
    
    try:
        # 解码token
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username = payload.get("sub")
        user_type: str = payload.get("user_type", "crm")
        csrf_token: str = payload.get("csrf", "")
        session_id: str = payload.get("session_id", "")  # 获取会话ID

        if username is None:
            raise credentials_exception
            
        # 获取用户对象
        user = await UserService.get_user_by_username(db, username)
                
        if user is None:
            raise credentials_exception
        
        # 将额外信息添加到用户对象中，用于后续处理
        setattr(user, '_user_type', user_type)
        setattr(user, '_csrf_token', csrf_token)
        setattr(user, '_session_id', session_id)  # 添加会话ID
        
        return user
            
    except JWTError:
        raise credentials_exception


async def get_current_active_user(current_user=Depends(get_current_user)):
    """获取当前活跃用户"""
    # 检查用户是否活跃
    if hasattr(current_user, 'is_active') and not bool(getattr(current_user, 'is_active', True)):
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user


async def get_current_active_admin_user(current_user: User = Depends(get_current_user)):
    """获取当前活跃的管理员用户"""
    # 确保是管理员用户且活跃
    if getattr(current_user, '_user_type', '') != 'admin' or str(getattr(current_user, 'user_type', '')) != 'admin':
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    if not bool(getattr(current_user, 'is_active', True)):
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user


async def get_current_active_superuser(current_user=Depends(get_current_active_user)):
    """获取当前超级用户"""
    # 检查用户是否为超级用户
    if hasattr(current_user, 'is_superuser') and not bool(getattr(current_user, 'is_superuser', False)):
        raise HTTPException(
            status_code=400,
            detail="The user doesn't have enough privileges"
        )
    return current_user


async def get_current_active_admin_superuser(current_user: User = Depends(get_current_active_admin_user)):
    """获取当前活跃的管理员超级用户"""
    if not bool(getattr(current_user, 'is_superuser', False)):
        raise HTTPException(
            status_code=400,
            detail="The user doesn't have enough privileges"
        )
    return current_user



class PermissionChecker:
    """权限检查器"""
    
    def __init__(self, resource: str, action: str, data_scope: str = "all"):
        self.resource = resource
        self.action = action
        self.data_scope = data_scope
    
    async def __call__(self, current_user: User = Depends(get_current_user)):
        # 检查用户是否有指定资源的操作权限
        has_permission = await self.check_permission(current_user)
        if not has_permission:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="权限不足"
            )
        return current_user
    
    async def check_permission(self, user: User) -> bool:
        # 获取用户类型
        user_type = getattr(user, '_user_type', 'crm')
        user_id = getattr(user, 'id')
        
        # 调用FineGrainedPermissionService.check_api_permission()
        return await FineGrainedPermissionService.check_api_permission(
            user_id, self.resource, self.action
        )
