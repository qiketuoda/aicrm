# 钉钉登录工具模块
"""
钉钉登录工具模块
用于处理钉钉授权登录的回调和用户处理逻辑
"""
from fastapi import Depends, HTTPException, status, Response, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import timedelta
import uuid
from typing import Optional
from app.services.crm.dingtalk_service import DingTalkService
from app.core.config import settings
from app.database import get_db
from app.core.security import create_access_token

async def handle_dingtalk_login_callback(
    request: Request,
    code: str,
    state: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """
    处理钉钉登录回调
    """
    try:
        # 获取钉钉用户信息
        dingtalk_service = DingTalkService()
        user_info = await dingtalk_service.get_user_info(code)
        
        # 获取或创建系统用户（可能是普通用户或管理员用户）
        user = await dingtalk_service.get_or_create_user(db, user_info)
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="钉钉登录用户创建失败")
        
        # 生成访问令牌
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        
        # 判断是普通用户还是管理员用户（使用新的user_type字段）
        is_admin = getattr(user, 'user_type') == "admin"
        
        # 生成CSRF token
        csrf_token = str(uuid.uuid4())
        
        access_token = create_access_token(
            data={
                "sub": getattr(user, 'username'),
                "csrf": csrf_token,  # 将CSRF token嵌入JWT中
                "is_admin": is_admin
            }, 
            expires_delta=access_token_expires
        )
        
        # 创建响应并设置cookie
        response = RedirectResponse(url="/dashboard")
        
        # 设置cookie
        response.set_cookie(
            key="access_token",
            value=f"Bearer {access_token}",
            httponly=True,
            secure=False if settings.ENVIRONMENT == "DEV" else True,
            samesite="lax",
            max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
        )
        
        # 设置CSRF token cookie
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
        # 出错时重定向到登录页面并显示错误信息
        return RedirectResponse(url=f"/login?error=钉钉登录失败: {str(e)}")








# # 钉钉登录工具模块
# """
# 钉钉登录工具模块
# 用于处理钉钉授权登录的回调和用户处理逻辑
# """
# from fastapi import Depends, HTTPException, status, Response, Request
# from fastapi.responses import RedirectResponse
# from sqlalchemy.ext.asyncio import AsyncSession
# from datetime import timedelta
# from app.services.crm.dingtalk_service import DingTalkService
# from app.core.config import settings
# from app.database import get_db
# from app.core.security import create_access_token

# async def handle_dingtalk_login_callback(
#     request: Request,
#     code: str,
#     state: str = None,
#     db: AsyncSession = Depends(get_db)
# ):
#     """
#     处理钉钉登录回调
#     """
#     try:
#         # 获取钉钉用户信息
#         dingtalk_service = DingTalkService()
#         user_info = await dingtalk_service.get_user_info(code)
        
#         # 获取或创建系统用户
#         from app.models.users import User
#         user = await dingtalk_service.get_or_create_user(db, user_info)
        
#         # 生成访问令牌
#         access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
#         access_token = create_access_token(
#             data={"sub": user.username}, 
#             expires_delta=access_token_expires
#         )
        
#         # 创建响应并设置cookie
#         response = RedirectResponse(url="/dashboard")
        
#         # 设置cookie
#         response.set_cookie(
#             key="access_token",
#             value=f"Bearer {access_token}",
#             httponly=True,
#             secure=False if settings.ENVIRONMENT == "DEV" else True,
#             samesite="lax",
#             max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
#         )
        
#         return response
        
#     except Exception as e:
#         # 出错时重定向到登录页面并显示错误信息
#         return RedirectResponse(url=f"/login?error=钉钉登录失败: {str(e)}")