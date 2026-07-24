# 企业微信登录工具模块
"""
企业微信登录工具模块
用于处理企业微信授权登录的回调和用户处理逻辑
"""
from typing import Optional
from fastapi import Depends, HTTPException, status, Response, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import timedelta
import uuid
from app.services.crm.wechat_service import WeChatWorkService
from app.core.config import settings
from app.database import get_db
from app.core.security import create_access_token
from app.utils.logger import get_logger


# 使用项目定义的日志服务
logger = get_logger(__name__)



async def handle_wechat_login_callback(
    request: Request,
    code: str,
    state: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """
    处理企业微信登录回调
    """
    try:
        # 获取企业微信用户信息
        wechat_service = WeChatWorkService()
        wechat_user_info = await wechat_service.get_user_info(code)
        
        from app.models.users import User
        # 获取或创建系统用户
        user = await wechat_service.get_or_create_user(db, wechat_user_info)
        # 确保user是正确的对象类型
        if not isinstance(user, User):
            raise Exception(f"Expected User object, got {type(user)}")
        # 生成访问令牌
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        
        # 判断是普通用户还是管理员用户（使用新的user_type字段）
        is_admin = getattr(user, 'user_type') == "admin"
        
        # 生成CSRF token（仅对管理员用户）
        csrf_token = None
        if is_admin:
            csrf_token = str(uuid.uuid4())
        
        # 创建token数据
        token_data = {
            "sub": getattr(user, 'username'),
            "user_type": getattr(user, 'user_type')
        }
        
        # 如果是管理员用户，添加CSRF token
        if csrf_token:
            token_data["csrf"] = csrf_token
        
        access_token = create_access_token(
            data=token_data, 
            expires_delta=access_token_expires
        )
        
        # 创建响应并设置cookie
        # 修改这里：使用完整的URL而不是相对路径
        frontend_url = settings.FRONTEND_URL.rstrip('/') if settings.FRONTEND_URL else ''
        redirect_url = f"{frontend_url}/dashboard" if frontend_url else "/dashboard"
        response = RedirectResponse(url=redirect_url)
        
        # 设置cookie
        response.set_cookie(
            key="access_token",
            value=f"Bearer {access_token}",
            httponly=True,
            secure=False if settings.ENVIRONMENT == "DEV" else True,
            samesite="lax",
            max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
        )
        
        # 为管理员用户设置CSRF token cookie
        if csrf_token:
            response.set_cookie(
                key="csrf_token",
                value=csrf_token,
                httponly=False,  # 需要通过JS读取
                secure=False if settings.ENVIRONMENT == "DEV" else True,
                samesite="lax",
                max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
            )
        
        return response
        
    except Exception as e:
        # 记录详细的错误信息
        logger.error(f"企业微信登录失败: {str(e)}", exc_info=True)
        # 出错时重定向到登录页面并显示错误信息
        frontend_url = settings.FRONTEND_URL.rstrip('/') if settings.FRONTEND_URL else ''
        error_redirect_url = f"{frontend_url}/login?error=企业微信登录失败: {str(e)}" if frontend_url else f"/login?error=企业微信登录失败: {str(e)}"
        return RedirectResponse(url=error_redirect_url)