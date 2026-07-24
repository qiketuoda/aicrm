"""
MCP 鉴权模块

实现双重鉴权机制:
1. MCP API Key - 服务级别的鉴权，所有MCP请求必须携带
2. CRM JWT Token - 用户级别的鉴权，映射到具体CRM用户身份

鉴权流程:
AI工具 → (MCP API Key) → MCP Server → (CRM JWT) → CRM Service
"""

from __future__ import annotations
import json
from typing import TYPE_CHECKING
from fastapi import Request, HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from jose import jwt, JWTError

from app.mcp.config import mcp_settings
from app.core.config import settings as app_settings
from app.database import get_db
from app.services.user_service import UserService
from app.utils.logger import get_logger

if TYPE_CHECKING:
    from app.models.users import User

logger = get_logger(__name__)

# HTTP Bearer 鉴权方案
security = HTTPBearer(auto_error=False)


class MCPAuthError(Exception):
    """MCP 鉴权异常"""
    def __init__(self, detail: str, status_code: int = status.HTTP_401_UNAUTHORIZED):
        self.detail = detail
        self.status_code = status_code


async def verify_mcp_api_key(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    """
    验证MCP API Key (Bearer Token)
    
    返回: 验证通过的API Key字符串
    异常: 如果API Key无效则抛出HTTPException
    """
    if credentials is None:
        raise MCPAuthError("缺少MCP API Key，请在Authorization头中提供Bearer Token")
    
    api_key = credentials.credentials
    
    if not api_key:
        raise MCPAuthError("MCP API Key不能为空")
    
    if api_key not in mcp_settings.valid_api_keys:
        raise MCPAuthError("无效的MCP API Key")
    
    return api_key


async def get_crm_user_from_api_key(
    api_key: str = Depends(verify_mcp_api_key),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    根据MCP API Key获取对应的CRM用户
    
    流程:
    1. 从API Key映射中查找对应的CRM用户名
    2. 如果未配置映射，使用默认用户
    3. 从数据库加载用户对象
    
    返回: CRM User 对象
    异常: 如果用户不存在则抛出异常
    """
    username = mcp_settings.get_username_for_api_key(api_key)
    
    user = await UserService.get_user_by_username(db, username)
    if user is None:
        raise MCPAuthError(
            f"MCP映射用户 '{username}' 不存在，请检查MCP_API_KEY_USER_MAPPING配置",
            status_code=status.HTTP_403_FORBIDDEN
        )
    
    if not user.is_active:
        raise MCPAuthError(
            f"MCP映射用户 '{username}' 已被禁用",
            status_code=status.HTTP_403_FORBIDDEN
        )
    
    return user


async def get_crm_user_from_jwt(
    token: str,
    db: AsyncSession,
) -> User:
    """
    从CRM JWT Token解析用户身份
    
    用于前端手动调用MCP接口时，使用CRM自身的JWT Token进行鉴权
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="无效的CRM JWT Token",
    )
    
    try:
        payload = jwt.decode(
            token, 
            app_settings.SECRET_KEY, 
            algorithms=[app_settings.ALGORITHM]
        )
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = await UserService.get_user_by_username(db, username)
    if user is None:
        raise credentials_exception
    
    return user


async def get_crm_user_from_enterprise_identity(
    request: Request,
    db: AsyncSession,
    current_user: User,
) -> User:
    """
    企业身份映射解析

    当MCP请求携带企业身份信息时，尝试将企业用户映射到CRM用户。
    如果映射成功，且与API Key解析出的用户不同，以企业身份映射为准。

    支持的请求头:
    - X-Enterprise-Platform: trae 或 codebuddy
    - X-Enterprise-User-Email: 企业用户邮箱
    - X-Enterprise-User-Id: 企业用户ID
    """
    if not mcp_settings.MCP_ENABLE_ENTERPRISE_AUTO_MAP:
        return current_user  # 未启用企业映射，使用API Key映射的用户

    # 检查是否携带企业身份信息
    platform = request.headers.get("X-Enterprise-Platform", "")
    email = request.headers.get("X-Enterprise-User-Email", "")
    user_id = request.headers.get("X-Enterprise-User-Id", "")

    if not platform and not email and not user_id:
        return current_user  # 没有企业身份信息，使用API Key映射的用户

    # 尝试解析企业用户身份
    from app.services.enterprise_identity_service import (
        EnterpriseIdentityService,
        EnterprisePlatform
    )

    resolved_user = None

    if platform == EnterprisePlatform.TRAE:
        resolved_user = await EnterpriseIdentityService.auto_resolve_enterprise_user(
            db=db,
            platform=EnterprisePlatform.TRAE,
            enterprise_email=email or None,
            enterprise_id=user_id or None
        )
    elif platform == EnterprisePlatform.WORKBUDDY:
        resolved_user = await EnterpriseIdentityService.auto_resolve_enterprise_user(
            db=db,
            platform=EnterprisePlatform.WORKBUDDY,
            enterprise_email=email or None,
            enterprise_id=user_id or None
        )
    else:
        # 未指定平台，尝试用邮箱和ID在所有平台中查找
        if email or user_id:
            # 先尝试TRAE
            resolved_user = await EnterpriseIdentityService.auto_resolve_enterprise_user(
                db=db,
                platform=EnterprisePlatform.TRAE,
                enterprise_email=email or None,
                enterprise_id=user_id or None
            )
            if not resolved_user:
                # 再尝试Workbuddy
                resolved_user = await EnterpriseIdentityService.auto_resolve_enterprise_user(
                    db=db,
                    platform=EnterprisePlatform.WORKBUDDY,
                    enterprise_email=email or None,
                    enterprise_id=user_id or None
                )

    if resolved_user:
        if not resolved_user.is_active:
            logger.warning(
                f"企业身份映射的用户已被禁用: "
                f"platform={platform}, email={email}, user_id={resolved_user.id}"
            )
            return current_user  # 用户被禁用，回退到API Key映射

        if resolved_user.id != current_user.id:
            logger.info(
                f"企业身份映射覆盖: "
                f"API Key映射用户={current_user.username}(id={current_user.id}), "
                f"企业映射用户={resolved_user.username}(id={resolved_user.id}), "
                f"platform={platform}, email={email}"
            )
        return resolved_user

    # 解析失败，记录日志但继续使用API Key映射的用户
    logger.warning(
        f"企业身份映射失败，使用API Key映射用户: "
        f"platform={platform}, email={email}, user_id={user_id}, "
        f"映射用户={current_user.username}"
    )
    return current_user


async def verify_mcp_request(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    MCP请求统一鉴权入口
    
    支持三种鉴权方式:
    1. MCP API Key (推荐) - 用于AI工具集成
    2. 企业身份映射 - 通过X-Enterprise-* 请求头解析企业用户
    3. CRM JWT Token - 用于手动调用
    
    鉴权优先级: 企业身份映射 > API Key > JWT Token
    """
    auth_header = request.headers.get("Authorization", "")
    user = None
    
    # 第一步：鉴权 - 验证API Key或JWT Token
    if auth_header.startswith("Bearer "):
        token = auth_header[7:]
        
        # 先尝试作为MCP API Key验证
        if token in mcp_settings.valid_api_keys:
            user = await get_crm_user_from_api_key(token, db)
        else:
            # 再尝试作为CRM JWT Token验证
            try:
                user = await get_crm_user_from_jwt(token, db)
            except HTTPException:
                pass
    
    # 尝试从 X-MCP-API-Key header 获取
    if user is None:
        mcp_api_key = request.headers.get("X-MCP-API-Key", "")
        if mcp_api_key and mcp_api_key in mcp_settings.valid_api_keys:
            user = await get_crm_user_from_api_key(mcp_api_key, db)
    
    if user is None:
        raise MCPAuthError(
            "鉴权失败: 请提供有效的MCP API Key或CRM JWT Token。"
            "使用方式: Authorization: Bearer <your_mcp_api_key>"
        )
    
    # 第二步：企业身份映射（如果携带了企业身份信息则进行覆盖）
    enterprise_user = await get_crm_user_from_enterprise_identity(request, db, user)
    
    return enterprise_user