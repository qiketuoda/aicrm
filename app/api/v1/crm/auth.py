# 应用的配置关键，使用pydantic_settings

# 认证相关API
from fastapi.responses import JSONResponse, HTMLResponse, RedirectResponse
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
import uuid
import time
# 添加新的路由生成二维码
import qrcode
from io import BytesIO
import base64

from app.utils import (setup_event_handlers,
                       handle_wechat_login_callback,
                       handle_dingtalk_login_callback
)
from app.api.auth import (create_access_token, 
                          get_current_active_user
)
from app.core.config import settings
from app.database import get_db
from app.schemas import Token, User
from app.services import UserService
from app.services.crm.wechat_service import WeChatWorkService
from app.utils.cache_manager import cache_manager
from app.utils.logger import get_logger


router = APIRouter(prefix="/auth", tags=["CRM用户认证api"])

@router.post("/login", response_model=Token)
async def login_for_access_token(
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db)
):
    """登录获取访问令牌，支持普通用户和管理员用户"""
    login_attempt_key = f"login_attempts:{form_data.username}"
    attempt_count = cache_manager.get(login_attempt_key)
    
    if attempt_count is None:
        attempt_count = 0
    else:
        attempt_count = int(attempt_count)
        
    # 如果尝试次数超过了最大限制，则拒绝登录
    if attempt_count >= settings.LOGIN_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"登录尝试次数过多，请在 {settings.LOGIN_LOCKOUT_DURATION // 60} 分钟后再试",
            headers={"WWW-Authenticate": "Bearer"},
        )
    # 验证用户（包括普通用户和管理员用户）
    user = await UserService.authenticate_user(db, form_data.username, form_data.password)
    
    if not user:
        # 登录失败，增加尝试次数
        attempt_count += 1
        # 设置过期时间
        cache_manager.set(login_attempt_key, attempt_count, settings.LOGIN_LOCKOUT_DURATION)
        
        remaining_attempts = settings.LOGIN_MAX_ATTEMPTS - attempt_count
        
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"用户名或密码错误，您还可以尝试 {remaining_attempts} 次",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        # 登录成功，清除登录尝试次数记录
        cache_manager.delete(login_attempt_key)
    
    # 根据认证方式配置决定如何处理token
    auth_method = getattr(settings, 'AUTH_METHOD', 'cookie')  # 默认使用cookie方式
    # 根据用户类型生成不同的token
    if getattr(user, 'user_type') == "admin":
        # 管理员用户
        csrf_token = str(uuid.uuid4())
        
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={
                "sub": user.username,
                "csrf": csrf_token,
                "user_type": "admin",
                "session_id": str(uuid.uuid4())  # 添加唯一会话ID
            }, 
            expires_delta=access_token_expires
        )
        
        if auth_method == 'cookie':
            # 使用 HttpOnly Cookie 方式
            # 设置cookie
            response.set_cookie(
                key="access_token",
                value=f"Bearer {access_token}",
                httponly=True,  # 防止XSS攻击
                secure=False if settings.ENVIRONMENT == "DEV" else True,  # 生产环境启用HTTPS
                samesite="lax",  # CSRF保护
                max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                path="/"
            )
            
            # 设置CSRF token cookie
            response.set_cookie(
                key="csrf_token",
                value=csrf_token,
                httponly=False,  # 需要通过JS读取
                secure=False if settings.ENVIRONMENT == "DEV" else True,
                samesite="lax",
                max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                path="/"
            )
            
            # 对于cookie方式，不返回access_token给前端
            return {"access_token": "", "token_type": "bearer"}
        else:
            # 使用 localStorage + CSRF 方式
            return {"access_token": access_token, "token_type": "bearer"}
    else:
        # 普通用户
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={
                "sub": user.username,
                "user_type": "crm",
                "session_id": str(uuid.uuid4())  # 添加唯一会话ID
            }, 
            expires_delta=access_token_expires
        )
        # 根据认证方式配置决定如何返回token
        if auth_method == 'cookie':
            # 使用 HttpOnly Cookie 方式
            # 设置cookie
            response.set_cookie(
                key="access_token",
                value=f"Bearer {access_token}",
                httponly=True,  # 防止XSS攻击
                secure=False if settings.ENVIRONMENT == "DEV" else True,  # 生产环境启用HTTPS
                samesite="lax",  # CSRF保护
                max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                path="/"
            )
            
            # 对于cookie方式，不返回access_token给前端
            return {"access_token": "", "token_type": "bearer"}
        else:
            # 使用 localStorage 方式
            return {"access_token": access_token, "token_type": "bearer"}

@router.post("/logout")
async def logout(response: Response, request: Request):
    """
    登出，彻底清除cookie和相关缓存
    """
    # 获取当前设置的cookie域名（如果有的话）
    frontend_domain = getattr(settings, 'FRONTEND_DOMAIN', None)
    
    # 彻底清除access_token cookie
    response.delete_cookie(
        key="access_token",
        path="/",
        domain=frontend_domain,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        httponly=True,
        samesite="lax"
    )
    
    # 彻底清除csrf_token cookie
    response.delete_cookie(
        key="csrf_token",
        path="/",
        domain=frontend_domain,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        httponly=False,
        samesite="lax"
    )
    
    # 添加额外的安全头部
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    
    # 精准清除当前用户相关缓存
    try:
        from app.utils.cache_manager import cache_manager
        from jose import jwt
        
        # 从cookie中提取用户信息
        if "access_token" in request.cookies:
            cookie_token = request.cookies["access_token"]
            # 处理带Bearer前缀的token
            if cookie_token.startswith("Bearer "):
                token = cookie_token[7:]  # 移除"Bearer "前缀
            else:
                token = cookie_token
            
            # 解析JWT token获取用户信息
            try:
                payload = jwt.get_unverified_claims(token)
                username = payload.get("sub", "unknown")
                session_id = payload.get("session_id", "")
                
                # 使用增强的缓存清理方法
                cleared_count = cache_manager.clear_user_caches_by_identity(username)
                print(f"登出时清除了 {cleared_count} 个用户相关缓存项")
                
                # 如果有session_id，也清除相关缓存
                if session_id:
                    cache_manager.delete(f"session_{session_id}")
                            
            except Exception as e:
                # 如果解析失败，记录日志但不中断流程
                import logging
                logging.warning(f"解析登出用户token失败: {str(e)}")
                        
    except Exception as e:
        # 记录错误但不中断登出流程
        import logging
        logging.error(f"清除用户缓存时出错: {str(e)}")
    
    return {"message": "Successfully logged out"}






@router.get("/wechat/login")
async def wechat_login(request: Request):
    """
    企业微信登录 - 重定向到企业微信授权页面，先清除当前会话并生成随机state
    """
    # 创建响应对象来清除当前会话的Cookie，避免与企微登录冲突
    response = Response()
    
    # 清除当前登录会话的Cookie，避免与企微登录冲突
    response.delete_cookie(
        key="access_token",
        path="/",
        httponly=True,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    response.delete_cookie(
        key="csrf_token",
        path="/",
        httponly=False,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    response.delete_cookie(
        key="user_login_type",
        path="/",
        httponly=True,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    # 生成简单的state参数，只用于基本的CSRF防护
    import time
    import hashlib
    import secrets
    
    # 使用时间戳和随机数生成state
    timestamp = str(int(time.time()))
    random_token = secrets.token_urlsafe(8)
    state = f"crm_{timestamp}_{random_token}"
    
    wechat_service = WeChatWorkService()
    base_url = wechat_service.get_authorize_url()
    
    separator = "&" if "?" in base_url else "?"
    authorize_url = f"{base_url}{separator}state={state}"
    
    # 返回带有清除Cookie响应的重定向
    redirect_response = RedirectResponse(url=authorize_url)
    redirect_response.headers.update(response.headers)
    return redirect_response


@router.get("/wechat/callback")
async def wechat_login_callback(
    request: Request,
    code: str,
    state: str | None = None,
    db: AsyncSession = Depends(get_db)
):
    """
    企业微信登录回调处理，验证state参数
    """
    # 基本的state参数验证，只检查格式和时效性
    if state:
        try:
            # 检查state格式：crm_[timestamp]_[random_token]
            parts = state.split('_', 2)
            if len(parts) != 3 or parts[0] != 'crm':
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="无效的state参数格式"
                )
            
            timestamp_str = parts[1]
            timestamp = int(timestamp_str)
            current_time = int(time.time())
            
            # 检查时间戳是否在合理范围内（例如5分钟内）
            if current_time - timestamp > 300:  # 5分钟
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="state参数已过期"
                )
        except (ValueError, IndexError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="无效的state参数"
            )
    
    
    # 调用处理企微登录回调的函数
    result = await handle_wechat_login_callback(request, code, state, db)
    
    return result


# ============================================================
# TRAE / Workbuddy 企业身份绑定 API
# ============================================================

from pydantic import BaseModel, Field
from app.services.enterprise_identity_service import (
    EnterpriseIdentityService,
    EnterprisePlatform
)


class BindTraeIdentityRequest(BaseModel):
    """绑定TRAE企业身份请求"""
    trae_enterprise_id: str = Field(..., description="TRAE企业版用户ID")
    trae_enterprise_email: str = Field(..., description="TRAE企业版绑定邮箱")


class BindCodebuddyIdentityRequest(BaseModel):
    """绑定Workbuddy企业身份请求"""
    codebuddy_enterprise_id: str = Field(..., description="Workbuddy(CodeBuddy)企业版用户ID")
    codebuddy_enterprise_email: str = Field(..., description="Workbuddy企业版绑定邮箱")


class UnbindIdentityResponse(BaseModel):
    """解绑企业身份响应"""
    success: bool
    message: str


@router.post("/enterprise/trae/bind", response_model=dict)
async def bind_trae_identity(
    request: BindTraeIdentityRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    绑定TRAE企业身份到当前CRM用户

    将用户的TRAE企业版ID和邮箱绑定到CRM账户。
    绑定后，当用户通过TRAE Work企业版使用CRM MCP时，
    系统会自动识别并映射到当前CRM用户身份。
    """
    user = await EnterpriseIdentityService.bind_trae_identity(
        db=db,
        crm_user_id=current_user.id,
        trae_enterprise_id=request.trae_enterprise_id,
        trae_enterprise_email=request.trae_enterprise_email
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="TRAE企业身份绑定失败，该ID可能已被其他用户绑定"
        )

    return {
        "success": True,
        "message": "TRAE企业身份绑定成功",
        "data": {
            "trae_enterprise_id": user.trae_enterprise_id,
            "trae_enterprise_email": user.trae_enterprise_email
        }
    }


@router.post("/enterprise/codebuddy/bind", response_model=dict)
async def bind_codebuddy_identity(
    request: BindCodebuddyIdentityRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    绑定Workbuddy(CodeBuddy)企业身份到当前CRM用户

    将用户的Workbuddy企业版ID和邮箱绑定到CRM账户。
    绑定后，当用户通过Workbuddy企业版使用CRM MCP时，
    系统会自动识别并映射到当前CRM用户身份。
    """
    user = await EnterpriseIdentityService.bind_codebuddy_identity(
        db=db,
        crm_user_id=current_user.id,
        codebuddy_enterprise_id=request.codebuddy_enterprise_id,
        codebuddy_enterprise_email=request.codebuddy_enterprise_email
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Workbuddy企业身份绑定失败，该ID可能已被其他用户绑定"
        )

    return {
        "success": True,
        "message": "Workbuddy企业身份绑定成功",
        "data": {
            "codebuddy_enterprise_id": user.codebuddy_enterprise_id,
            "codebuddy_enterprise_email": user.codebuddy_enterprise_email
        }
    }


@router.post("/enterprise/trae/unbind", response_model=UnbindIdentityResponse)
async def unbind_trae_identity(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """解除TRAE企业身份绑定"""
    success = await EnterpriseIdentityService.unbind_trae_identity(
        db=db, crm_user_id=current_user.id
    )

    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="当前用户未绑定TRAE企业身份"
        )

    return {
        "success": True,
        "message": "TRAE企业身份已解除绑定"
    }


@router.post("/enterprise/codebuddy/unbind", response_model=UnbindIdentityResponse)
async def unbind_codebuddy_identity(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """解除Workbuddy企业身份绑定"""
    success = await EnterpriseIdentityService.unbind_codebuddy_identity(
        db=db, crm_user_id=current_user.id
    )

    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="当前用户未绑定Workbuddy企业身份"
        )

    return {
        "success": True,
        "message": "Workbuddy企业身份已解除绑定"
    }


@router.get("/enterprise/status", response_model=dict)
async def get_enterprise_identity_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    获取当前用户已绑定的企业身份状态

    返回：
    - trae: TRAE企业版绑定状态
    - codebuddy: Workbuddy企业版绑定状态
    """
    return {
        "trae": {
            "bound": bool(current_user.trae_enterprise_id),
            "enterprise_id": current_user.trae_enterprise_id,
            "email": current_user.trae_enterprise_email
        },
        "codebuddy": {
            "bound": bool(current_user.codebuddy_enterprise_id),
            "enterprise_id": current_user.codebuddy_enterprise_id,
            "email": current_user.codebuddy_enterprise_email
        }
    }


# ============================================================
# Workbuddy (CodeBuddy) OIDC 登录回调
# ============================================================

class CodebuddyConfig(BaseModel):
    """CodeBuddy OIDC 配置（用于前端构造授权URL）"""
    auth_url: str
    client_id: str
    redirect_uri: str
    scope: str


@router.get("/codebuddy/login-config", response_model=CodebuddyConfig)
async def get_codebuddy_login_config():
    """
    获取Workbuddy OIDC登录配置

    前端根据此配置构造授权URL，引导用户跳转至CodeBuddy授权页面。
    授权完成后，回调 /auth/codebuddy/callback 进行处理。
    """
    client_id = getattr(settings, "CODEBUDDY_CLIENT_ID", "")
    if not client_id:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="未配置CODEBUDDY_CLIENT_ID，请在环境变量中设置"
        )

    base_url = getattr(settings, "FRONTEND_URL", "").rstrip('/')
    redirect_uri = f"{base_url}/api/v1/crm/auth/codebuddy/callback"

    # 构造授权URL
    from urllib.parse import urlencode, quote
    params = urlencode({
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid",
        "state": f"codebuddy_{uuid.uuid4().hex[:8]}_{int(time.time())}",
        "response_mode": "query"
    })
    auth_url = f"https://tencent.sso.copilot.tencent.com/authorize?{params}"

    return {
        "auth_url": auth_url,
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "scope": "openid"
    }


@router.get("/codebuddy/callback")
async def codebuddy_oidc_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    db: AsyncSession = Depends(get_db)
):
    """
    Workbuddy OIDC登录回调

    处理用户从CodeBuddy授权页面回调后的流程：
    1. 验证state参数
    2. 用授权码交换访问令牌
    3. 获取用户信息（openid, email）
    4. 自动匹配或创建CRM用户
    5. 设置登录Cookie

    注意：此端点需要配置 CODEBUDDY_CLIENT_ID 和 CODEBUDDY_CLIENT_SECRET 环境变量
    """
    client_id = getattr(settings, "CODEBUDDY_CLIENT_ID", "")
    client_secret = getattr(settings, "CODEBUDDY_CLIENT_SECRET", "")

    if not client_id or not client_secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="未配置CODEBUDDY_CLIENT_ID或CODEBUDDY_CLIENT_SECRET"
        )

    if not code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="缺少授权码参数"
        )

    # 验证state参数
    if state:
        try:
            parts = state.split('_', 2)
            if len(parts) != 3 or parts[0] != 'codebuddy':
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="无效的state参数"
                )
            timestamp = int(parts[2])
            if int(time.time()) - timestamp > 300:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="state参数已过期"
                )
        except (ValueError, IndexError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="无效的state参数"
            )

    # 构造回调URI（需要与注册时一致）
    base_url = getattr(settings, "FRONTEND_URL", "").rstrip('/')
    redirect_uri = f"{base_url}/api/v1/crm/auth/codebuddy/callback"

    # 交换授权码获取访问令牌
    token_result = await EnterpriseIdentityService.get_codebuddy_access_token(
        client_id=client_id,
        client_secret=client_secret,
        code=code,
        redirect_uri=redirect_uri
    )

    if not token_result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="CodeBuddy授权码交换失败，请重新登录"
        )

    access_token = token_result.get("access_token", "")
    openid = token_result.get("openid", "")

    # 获取用户信息
    userinfo = await EnterpriseIdentityService.get_codebuddy_userinfo(access_token or "")
    user_email = userinfo.get("email", "") if userinfo else ""

    # 自动解析企业用户身份
    user = await EnterpriseIdentityService.auto_resolve_enterprise_user(
        db=db,
        platform=EnterprisePlatform.WORKBUDDY,
        enterprise_email=user_email,
        enterprise_id=openid
    )

    if not user:
        # 未找到匹配用户，需要用户手动绑定
        # 重定向到CRM绑定页面
        frontend_url = getattr(settings, "FRONTEND_URL", "").rstrip('/')
        bind_url = (
            f"{frontend_url}/login?enterprise=codebuddy"
            f"&openid={openid}"
            f"&email={user_email}"
            f"&error=未找到匹配的CRM用户，请先绑定企业身份"
        )
        return RedirectResponse(url=bind_url)

    # 生成登录令牌
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    jwt_token = create_access_token(
        data={
            "sub": user.username,
            "user_type": user.user_type,
            "session_id": str(uuid.uuid4()),
            "enterprise_platform": "codebuddy"
        },
        expires_delta=access_token_expires
    )

    # 设置Cookie
    response = RedirectResponse(
        url=f"{getattr(settings, 'FRONTEND_URL', '').rstrip('/')}/dashboard"
    )
    response.set_cookie(
        key="access_token",
        value=f"Bearer {jwt_token}",
        httponly=True,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )

    return response


# ========== 企微消息 Token 登录 ==========
from pydantic import BaseModel
from jose import jwt, JWTError
from sqlalchemy.future import select

class WeChatMessageLoginRequest(BaseModel):
    token: str


@router.post("/wechat-message-login")
async def wechat_message_login(
    response: Response,
    request: WeChatMessageLoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """使用企微消息临时 Token 登录"""
    try:
        # 验证 Token
        try:
            payload = jwt.decode(request.token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="无效或已过期的 Token"
            )
        
        # 验证 Token 类型
        token_type = payload.get("type")
        if token_type != "wechat_message":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="无效的 Token 类型"
            )
        
        # 获取用户信息
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Token 中缺少用户信息"
            )
        
        # 查询用户
        user_id_val: int = int(user_id) if user_id is not None else 0
        stmt = select(User).filter_by(id=user_id_val)
        result_user = await db.execute(stmt)
        user = result_user.scalar_one_or_none()
        
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="用户不存在"
            )
        
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="用户已禁用"
            )
        
        followup_id = payload.get("followup_id")
        
        # 根据用户类型生成新的正式 Token
        auth_method = getattr(settings, 'AUTH_METHOD', 'cookie')
        
        if getattr(user, 'user_type') == "admin":
            # 管理员用户
            csrf_token = str(uuid.uuid4())
            
            access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
            access_token = create_access_token(
                data={
                    "sub": user.username,
                    "csrf": csrf_token,
                    "user_type": "admin",
                    "session_id": str(uuid.uuid4())
                }, 
                expires_delta=access_token_expires
            )
            
            if auth_method == 'cookie':
                # 使用 HttpOnly Cookie 方式
                response.set_cookie(
                    key="access_token",
                    value=f"Bearer {access_token}",
                    httponly=True,
                    secure=False if settings.ENVIRONMENT == "DEV" else True,
                    samesite="lax",
                    max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                    path="/"
                )
                response.set_cookie(
                    key="csrf_token",
                    value=csrf_token,
                    httponly=False,
                    secure=False if settings.ENVIRONMENT == "DEV" else True,
                    samesite="lax",
                    max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                    path="/"
                )
                return {
                    "access_token": "", 
                    "token_type": "bearer",
                    "followup_id": followup_id
                }
            else:
                return {
                    "access_token": access_token, 
                    "token_type": "bearer",
                    "followup_id": followup_id
                }
        else:
            # 普通用户
            access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
            access_token = create_access_token(
                data={
                    "sub": user.username,
                    "user_type": "crm",
                    "session_id": str(uuid.uuid4())
                }, 
                expires_delta=access_token_expires
            )
            
            if auth_method == 'cookie':
                response.set_cookie(
                    key="access_token",
                    value=f"Bearer {access_token}",
                    httponly=True,
                    secure=False if settings.ENVIRONMENT == "DEV" else True,
                    samesite="lax",
                    max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                    path="/"
                )
                return {
                    "access_token": "", 
                    "token_type": "bearer",
                    "followup_id": followup_id
                }
            else:
                return {
                    "access_token": access_token, 
                    "token_type": "bearer",
                    "followup_id": followup_id
                }
                
    except HTTPException:
        raise
    except Exception as e:
        logger = get_logger(__name__)
        logger.error(f"企微消息登录失败: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="登录失败"
        )



#生成登录二维码
@router.get("/wechat/qrconnect-url")
async def wechat_qrconnect_url():
    """
    获取企业微信扫码登录URL
    """
    wechat_service = WeChatWorkService()
    qrconnect_url = wechat_service.get_qrconnect_url()
    return {"qrconnect_url": qrconnect_url}
    


@router.get("/wechat/js-config")
async def wechat_js_config():
    """
    获取企业微信JS-SDK配置参数
    """
    wechat_service = WeChatWorkService()
    return {
        "appid": wechat_service.corp_id,
        "agentid": wechat_service.agent_id,
        "redirect_uri": wechat_service.redirect_uri,
        "state": "wechat_login_" + str(uuid.uuid4())  # 使用唯一state值提高安全性
    }


@router.get("/wechat/js-sdk-config")
async def wechat_js_sdk_config(url: str, use_agent_ticket: bool = False):
    """
    获取企业微信JS-SDK签名配置
    :param url: 当前页面完整URL
    :param use_agent_ticket: 是否使用应用ticket，默认为False
    """
    try:
        wechat_service = WeChatWorkService()
        config = await wechat_service.generate_js_sdk_signature(url, use_agent_ticket)
        return {
            "code": 0,
            "message": "success",
            "data": config
        }
    except Exception as e:
        logger = get_logger(__name__)
        logger.error(f"获取JS-SDK配置失败: {str(e)}")
        return {
            "code": -1,
            "message": str(e),
            "data": None
        }




@router.get("/dingtalk/login")
async def dingtalk_login(request: Request):
    """
    钉钉登录 - 重定向到钉钉授权页面，先清除当前会话并生成随机state
    """
     # 创建响应对象来清除当前会话的Cookie
    response = Response()
    # 清除当前登录会话的Cookie，避免与钉钉登录冲突
    response.delete_cookie(
        key="access_token",
        path="/",
        httponly=True,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    response.delete_cookie(
        key="csrf_token",
        path="/",
        httponly=False,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    response.delete_cookie(
        key="user_login_type",
        path="/",
        httponly=True,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    # 生成随机state参数，强制全新授权请求
    import uuid
    random_state = f"dingtalk_{uuid.uuid4().hex[:8]}_{int(time.time())}"
    
    # 将state存储到缓存中，用于回调时验证
    state_cache_key = f"oauth_state:{random_state}"
    cache_manager.set(state_cache_key, "pending", 300)  # 5分钟过期
    
    redirect_uri = f"{settings.DINGTALK_REDIRECT_URI}/api/v1/crm/auth/dingtalk/callback"
    auth_url = f"https://oapi.dingtalk.com/connect/qrconnect?appid={settings.DINGTALK_APP_ID}&response_type=code&scope=snsapi_login&state={random_state}&redirect_uri={redirect_uri}"
    # 返回带有清除Cookie响应的重定向
    redirect_response = RedirectResponse(url=auth_url)
    redirect_response.headers.update(response.headers)
    return redirect_response



@router.get("/dingtalk/callback")
async def dingtalk_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    db: AsyncSession = Depends(get_db)
):
    """
    钉钉登录回调处理，验证state参数
    """
    # 验证state参数，防止CSRF攻击
    if state:
        state_cache_key = f"oauth_state:{state}"
        stored_state = cache_manager.get(state_cache_key)
        if not stored_state:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="无效的state参数，可能已过期或已被使用"
            )
        # 验证成功后删除state缓存
        cache_manager.delete(state_cache_key)
    
    # 在处理回调之前，再次确保清除当前的登录会话
    # 创建响应对象来清除当前会话的Cookie
    response = Response()
    
    # 清除当前登录会话的Cookie，避免与钉钉登录冲突
    response.delete_cookie(
        key="access_token",
        path="/",
        httponly=True,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    response.delete_cookie(
        key="csrf_token",
        path="/",
        httponly=False,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    response.delete_cookie(
        key="user_login_type",
        path="/",
        httponly=True,
        secure=False if settings.ENVIRONMENT == "DEV" else True,
        samesite="lax"
    )
    
    # 调用处理钉钉登录回调的函数
    result = await handle_dingtalk_login_callback(request, code or "", state, db)
    
    # 将清除Cookie的操作作为响应的一部分返回
    if hasattr(result, 'set_cookie'):
        # 如果result已经是Response对象，直接添加清除Cookie的指令
        for header_name, header_value in response.headers.items():
            result.headers[header_name] = header_value
    else:
        # 如果result是普通数据，需要创建新的响应对象
        from fastapi.responses import JSONResponse
        result_response = JSONResponse(content=result)
        result_response.headers.update(response.headers)
        return result_response
    
    return result


