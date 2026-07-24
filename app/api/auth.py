# 用户登录和鉴权模块
"""
用户登录鉴权和依赖注入聚合模块
"""


from app.core.security import (verify_password, get_password_hash, 
                               create_access_token
)
from app.core.deps import (get_current_user, get_current_active_user, 
                           get_current_active_admin_user,
                           get_current_active_superuser,
                           get_current_active_admin_superuser
)


# 保留向后兼容的导入
__all__ = [
    "verify_password",
    "get_password_hash",
    "create_access_token",
    "get_current_user",
    "get_current_active_user",
    "get_current_active_admin_user",
    "get_current_active_superuser",
    "get_current_active_admin_superuser",
]
