"""
精细化权限服务
"""
from app.core.config import settings
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import or_, and_
from sqlalchemy.orm import selectinload


class FineGrainedPermissionService:
    """精细化权限服务"""
    
    # 引入权限配置
    PERMISSION_CONFIG = settings.PERMISSION_CONFIG
    
    @staticmethod
    def validate_permission_config(resource: str, action: str, data_scope: str ) -> bool:
        """验证权限配置是否有效"""
        config = FineGrainedPermissionService.PERMISSION_CONFIG
        
        if resource not in config:
            return False
        
        if action not in config[resource]["actions"]:
            return False
        
        if data_scope and data_scope not in config[resource]["data_scopes"]:
            return False
        
        return True
    
    @staticmethod
    async def check_api_permission(user_id: int, resource: str, action: str, data_scope: str | None = None) -> bool:
        """检查用户对指定API的权限"""
        # 首先验证配置
        if not FineGrainedPermissionService.validate_permission_config(resource, action, data_scope or ""):
            return False
        
        # 尝试使用 Casbin 检查权限
        try:
            from app.services.admin.casbin_service import CasbinPermissionService
            if CasbinPermissionService.is_casbin_available():
                user_identifier = f"user:{user_id}"
                if CasbinPermissionService.check_permission(user_identifier, resource, action, data_scope or "self"):
                    return True
        except Exception as e:
            # Casbin 检查失败，继续使用旧的权限检查
            from app.utils.logger import get_logger
            logger = get_logger(__name__)
            logger.warning(f"Casbin 权限检查失败，使用旧的权限检查: {str(e)}")
        
        # 从数据库获取用户信息
        from app.database.database import SessionLocal
        from app.models import User
        from sqlalchemy.future import select
    
        db = SessionLocal()
        try:
            # 获取用户信息
            user_stmt = select(User).where(User.id == user_id)
            user_result = await db.execute(user_stmt)
            user = user_result.scalar_one_or_none()
            
            if not user:
                return False
            
            # 超级用户拥有所有权限
            if user.is_superuser is True:
                return True
            
            # 管理员用户需要检查角色权限
            if str(user.user_type) == "admin":

                 # 查询用户的角色
                from app.models.admin.admin_role import AdminRole
                
                # 获取用户的所有角色及其权限
                roles_stmt = select(AdminRole).options(
                    selectinload(AdminRole.permissions)
                ).where(AdminRole.users.any(User.id == user_id))
                roles_result = await db.execute(roles_stmt)
                roles = roles_result.scalars().all()
                
                for role in roles:
                    # 检查角色是否有对应权限
                    for permission in role.permissions:
                        if permission.resource == resource and permission.action == action:
                            return True
                
                return False
            
            # CRM用户的权限
            if str(user.user_type) == "crm":
                # CRM用户默认拥有对自己数据的操作权限
                # 具体权限控制在数据范围过滤中实现
                return True
            
            return False
            
        except Exception as e:
                # 发生异常时返回False
                from app.utils.logger import get_logger
                logger = get_logger(__name__)
                logger.error(f"权限检查失败: {str(e)}")
                return False
        finally:
            await db.close()
    
    @staticmethod
    async def get_data_scope(user_id: int, resource: str, user_type: str = "crm") -> str:
        """获取用户对指定资源的数据范围"""
        # 验证资源是否在配置中
        if resource not in FineGrainedPermissionService.PERMISSION_CONFIG:
            return "self"  # 默认返回最小权限
        
        # 根据用户类型决定数据范围
        if user_type == "admin":
            return "all"  # 管理员可以看到所有数据
        elif user_type == "crm":
            return "self"  # CRM用户只能看到自己的数据
        
        return "self"  # 默认返回最小权限
    
    @staticmethod
    async def filter_by_data_scope(query, user_id: int, resource: str, model_class, user_type: str = "crm"):
        """根据数据范围过滤查询"""
        # 获取用户的数据范围
        data_scope = await FineGrainedPermissionService.get_data_scope(user_id, resource, user_type)
        
        # 获取资源配置
        config = FineGrainedPermissionService.PERMISSION_CONFIG.get(resource, {})
        assigned_to_field = config.get("assigned_to_field", "assigned_to")
        public_field = config.get("public_field")
        
        # 管理员用户可以看到所有数据
        if user_type == "admin":
            return query
        
        # CRM用户的数据范围控制
        if user_type == "crm":
            # 特殊处理：公海客户对所有用户可见
            if resource == "customer" and public_field:
                # 公海客户可见 + 自己分配的数据
                return query.where(
                    or_(
                        getattr(model_class, public_field) == True,
                        getattr(model_class, assigned_to_field) == user_id
                    )
                )
            
            # 产品对所有用户可见
            elif resource == "product":
                return query  # 不进行过滤
            
            # 其他资源：只能看到自己分配的数据
            else:
                return query.where(getattr(model_class, assigned_to_field) == user_id)
        
        # 默认情况：只能看到自己分配的数据
        return query.where(getattr(model_class, assigned_to_field) == user_id)
    
    @staticmethod
    async def check_data_permission(user_id: int, resource: str, data_id: int, model_class, db: AsyncSession, user_type: str = "crm") -> bool:
        """检查用户对指定数据的操作权限"""
        # 管理员用户有所有权限
        if user_type == "admin":
            return True
        
        # 获取资源配置
        config = FineGrainedPermissionService.PERMISSION_CONFIG.get(resource, {})
        assigned_to_field = config.get("assigned_to_field", "assigned_to")
        public_field = config.get("public_field")
        
        # 查询数据
        from sqlalchemy import select
        stmt = select(model_class).where(model_class.id == data_id)
        result = await db.execute(stmt)
        data = result.scalar_one_or_none()
        
        if not data:
            return False
        
        # CRM用户的权限检查
        if user_type == "crm":
            # 特殊处理：公海客户对所有用户可见
            if resource == "customer" and public_field:
                is_public = getattr(data, public_field, False)
                assigned_to = getattr(data, assigned_to_field, None)
                return is_public or (assigned_to == user_id)
            
            # 产品对所有用户可见
            elif resource == "product":
                return True
            
            # 其他资源：只能操作自己分配的数据
            else:
                assigned_to = getattr(data, assigned_to_field, None)
                return assigned_to == user_id
        
        # 默认情况：只能操作自己分配的数据
        assigned_to = getattr(data, assigned_to_field, None)
        return assigned_to == user_id




# """
# 精细化权限服务
# """
# from app.core.config import settings
# from sqlalchemy.ext.asyncio import AsyncSession
# from sqlalchemy.orm import Query
# from sqlalchemy import or_, and_



# class FineGrainedPermissionService:
#     """精细化权限服务"""
    
#     # 引入权限配置
#     PERMISSION_CONFIG = settings.PERMISSION_CONFIG
    
#     @staticmethod
#     def validate_permission_config(resource: str, action: str, data_scope: str = None) -> bool:
#         """验证权限配置是否有效"""
#         config = FineGrainedPermissionService.PERMISSION_CONFIG
        
#         if resource not in config:
#             return False
        
#         if action not in config[resource]["actions"]:
#             return False
        
#         if data_scope and data_scope not in config[resource]["data_scopes"]:
#             return False
        
#         return True
    
#     @staticmethod
#     async def check_api_permission(user_id: int, resource: str, action: str) -> bool:
#         """检查用户对指定API的权限"""
#         # 首先验证配置
#         if not FineGrainedPermissionService.validate_permission_config(resource, action):
#             return False
        
#         # 实际的数据库权限检查逻辑
#         # 查询用户角色 -> 查询角色权限 -> 检查是否有权限
#         # 这里暂时返回True，后续实现完整的权限检查逻辑
#         return True
    
#     @staticmethod
#     async def get_data_scope(user_id: int, resource: str, user_type: str = "crm") -> str:
#         """获取用户对指定资源的数据范围"""
#         # 验证资源是否在配置中
#         if resource not in FineGrainedPermissionService.PERMISSION_CONFIG:
#             return "self"  # 默认返回最小权限
        
#         # 根据用户类型决定数据范围
#         if user_type == "admin":
#             return "all"  # 管理员可以看到所有数据
#         elif user_type == "crm":
#             return "self"  # CRM用户只能看到自己的数据
        
#         return "self"  # 默认返回最小权限
    
#     async def filter_by_data_scope(query, user_id: int, resource: str, model_class, user_type: str = "crm"):
#         """根据数据范围过滤查询"""
#         # 获取用户的数据范围
#         data_scope = await FineGrainedPermissionService.get_data_scope(user_id, resource, user_type)
        
#         # 获取资源配置
#         config = FineGrainedPermissionService.PERMISSION_CONFIG.get(resource, {})
#         assigned_to_field = config.get("assigned_to_field", "assigned_to")
#         public_field = config.get("public_field")
        
#         # 管理员用户可以看到所有数据
#         if user_type == "admin":
#             return query
        
#         # CRM用户的数据范围控制
#         if user_type == "crm":
#             # 特殊处理：公海客户对所有用户可见
#             if resource == "customer" and public_field:
#                 # 公海客户可见 + 自己分配的数据
#                 from sqlalchemy import or_
#                 return query.where(
#                     or_(
#                         getattr(model_class, public_field) == True,
#                         getattr(model_class, assigned_to_field) == user_id
#                     )
#                 )
            
#             # 产品对所有用户可见
#             elif resource == "product":
#                 return query  # 不进行过滤
            
#             # 其他资源：只能看到自己分配的数据
#             else:
#                 return query.where(getattr(model_class, assigned_to_field) == user_id)
        
#         # 默认情况：只能看到自己分配的数据
#         return query.where(getattr(model_class, assigned_to_field) == user_id)
    
#     @staticmethod
#     async def check_data_permission(user_id: int, resource: str, data_id: int, model_class, db: AsyncSession, user_type: str = "crm") -> bool:
#         """检查用户对指定数据的操作权限"""
#         # 管理员用户有所有权限
#         if user_type == "admin":
#             return True
        
#         # 获取资源配置
#         config = FineGrainedPermissionService.PERMISSION_CONFIG.get(resource, {})
#         assigned_to_field = config.get("assigned_to_field", "assigned_to")
#         public_field = config.get("public_field")
        
#         # 查询数据
#         from sqlalchemy import select
#         stmt = select(model_class).where(model_class.id == data_id)
#         result = await db.execute(stmt)
#         data = result.scalar_one_or_none()
        
#         if not data:
#             return False
        
#         # CRM用户的权限检查
#         if user_type == "crm":
#             # 特殊处理：公海客户对所有用户可见
#             if resource == "customer" and public_field:
#                 is_public = getattr(data, public_field, False)
#                 assigned_to = getattr(data, assigned_to_field, None)
#                 return is_public or (assigned_to == user_id)
            
#             # 产品对所有用户可见
#             elif resource == "product":
#                 return True
            
#             # 其他资源：只能操作自己分配的数据
#             else:
#                 assigned_to = getattr(data, assigned_to_field, None)
#                 return assigned_to == user_id
        
#         # 默认情况：只能操作自己分配的数据
#         assigned_to = getattr(data, assigned_to_field, None)
#         return assigned_to == user_id
