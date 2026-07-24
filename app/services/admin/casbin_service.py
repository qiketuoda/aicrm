"""Casbin 权限服务"""
from sqlalchemy import select
from app.core.casbin_manager import casbin_manager
from app.models.admin.admin_role import AdminRole
from app.database.database import SessionLocal

class CasbinPermissionService:
    """Casbin 权限服务"""
    
    @staticmethod
    async def sync_roles_with_casbin():
        """同步数据库角色到 Casbin"""
        if not casbin_manager.is_available():
            return False
        
        # 从数据库加载角色和权限
        async with SessionLocal() as db:
            result = await db.execute(select(AdminRole))
            roles = list(result.scalars().all())
            return casbin_manager.sync_roles(roles)
    
    @staticmethod
    def check_permission(user, resource, action, scope="self"):
        """检查用户权限"""
        return casbin_manager.check_permission(user, resource, action, scope)
    
    @staticmethod
    def add_policy(role, resource, action, scope="self"):
        """添加权限策略"""
        return casbin_manager.add_policy(role, resource, action, scope)
    
    @staticmethod
    def remove_policy(role, resource, action, scope="self"):
        """移除权限策略"""
        return casbin_manager.remove_policy(role, resource, action, scope)
    
    @staticmethod
    def add_role_for_user(user, role):
        """为用户添加角色"""
        return casbin_manager.add_role_for_user(user, role)
    
    @staticmethod
    def remove_role_for_user(user, role):
        """移除用户角色"""
        return casbin_manager.remove_role_for_user(user, role)
    
    @staticmethod
    def is_casbin_available():
        """检查 Casbin 是否可用"""
        return casbin_manager.is_available()


# # app/services/admin/casbin_service.py
# from app.core.casbin_manager import CasbinManager
# from app.models.admin.admin_role import AdminRole, AdminPermission

# class CasbinPermissionService:
#     @staticmethod
#     def sync_roles_with_casbin():
#         """同步数据库角色到 Casbin"""
#         casbin_manager = CasbinManager()
        
#         # 清除现有策略
#         casbin_manager.enforcer.clear_policy()
        
#         # 从数据库加载角色和权限
#         from app.database.database import SessionLocal
#         db = SessionLocal()
        
#         try:
#             roles = db.query(AdminRole).all()
#             for role in roles:
#                 for permission in role.permissions:
#                     # 添加权限策略
#                     casbin_manager.add_policy(
#                         role.code,
#                         permission.resource,
#                         permission.action,
#                         "all"  # 默认数据范围
#                     )
#         finally:
#             db.close()
        
#         # 重建角色链接
#         casbin_manager.enforcer.build_role_links()
    
#     @staticmethod
#     def check_permission(user, resource, action, scope="self"):
#         """检查用户权限"""
#         casbin_manager = CasbinManager()
#         return casbin_manager.check_permission(user, resource, action, scope)


        