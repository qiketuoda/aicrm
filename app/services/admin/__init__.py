# 管理员服务模块

from .admin_role_service import AdminRoleService, AdminPermissionService
from .department_service import DepartmentService
from .operation_log_service import AdminOperationLogService
from .config_service import ConfigService
from .dictionaries_service import DictionaryService
from .admin_menu_service import AdminMenuService
from .permission_service import FineGrainedPermissionService


__all__ = [
    # "AdminUserService",
    "AdminRoleService",
    "AdminPermissionService",
    "DepartmentService",
    "AdminOperationLogService",
    "ConfigService",
    "DictionaryService",
    "AdminMenuService",
    "FineGrainedPermissionService"
]