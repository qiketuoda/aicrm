"""管理员角色、权限、菜单服务类"""

from sqlalchemy.ext.asyncio import AsyncSession
from app.models.admin import AdminRole, AdminPermission, AdminMenu, admin_user_roles, role_permissions, permission_menus
from app.schemas.admin import AdminRoleCreate, AdminRoleUpdate, AdminPermissionCreate, AdminPermissionUpdate, AdminMenuCreate, AdminMenuUpdate
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy import update, delete, and_
from sqlalchemy.orm import selectinload

class AdminRoleService:
    """管理员角色服务类"""
    
    @staticmethod
    async def get_role(db: AsyncSession, role_id: int) -> Optional[AdminRole]:
        """根据ID获取角色"""
        stmt = select(AdminRole).options(
            selectinload(AdminRole.permissions)
        ).where(AdminRole.id == role_id)
        result = await db.execute(stmt)
        role = result.scalar_one_or_none()
        
        # 确保权限已经加载完成
        if role:
            # 访问permissions属性以确保加载完成
            _ = len(role.permissions)
        
        return role
    
    @staticmethod
    async def get_role_by_code(db: AsyncSession, code: str) -> Optional[AdminRole]:
        """根据代码获取角色"""
        stmt = select(AdminRole).where(AdminRole.code == code)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_roles(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[AdminRole]:
        """获取角色列表"""
        stmt = select(AdminRole).options(
            selectinload(AdminRole.permissions)
        ).offset(skip).limit(limit)
        result = await db.execute(stmt)
        roles = result.scalars().all()
        
        # 确保权限已经加载完成
        for role in roles:
            if hasattr(role, 'permissions'):
                _ = len(role.permissions)
        
        return list(roles)
    
    @staticmethod
    async def create_role(db: AsyncSession, role: AdminRoleCreate) -> AdminRole:
        """创建角色"""
        db_role = AdminRole(**role.dict())
        db.add(db_role)
        await db.commit()
        await db.refresh(db_role)
        return db_role
    
    @staticmethod
    async def update_role(db: AsyncSession, role_id: int, role_update: AdminRoleUpdate) -> Optional[AdminRole]:
        """更新角色"""
        stmt = select(AdminRole).where(AdminRole.id == role_id)
        result = await db.execute(stmt)
        db_role = result.scalar_one_or_none()
        
        if db_role is None:
            return None
            
        update_data = role_update.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_role, field, value)
            
        await db.commit()
        await db.refresh(db_role)
        return db_role
    
    @staticmethod
    async def delete_role(db: AsyncSession, role_id: int) -> bool:
        """删除角色"""
        stmt = delete(AdminRole).where(AdminRole.id == role_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    
    @staticmethod
    async def assign_permission_to_role(db: AsyncSession, role_id: int, permission_id: int) -> bool:
        """为角色分配权限"""
        # 检查关联是否已存在
        stmt = select(role_permissions).where(
            and_(
                role_permissions.c.admin_role_id == role_id,
                role_permissions.c.admin_permission_id == permission_id
            )
        )
        result = await db.execute(stmt)
        existing = result.fetchone()
        
        if existing:
            return True  # 关联已存在
            
        # 创建新的关联
        stmt = role_permissions.insert().values(
            admin_role_id=role_id,
            admin_permission_id=permission_id
        )
        await db.execute(stmt)
        await db.commit()
        return True
    
    @staticmethod
    async def remove_permission_from_role(db: AsyncSession, role_id: int, permission_id: int) -> bool:
        """移除角色的权限"""
        stmt = delete(role_permissions).where(
            and_(
                role_permissions.c.admin_role_id == role_id,
                role_permissions.c.admin_permission_id == permission_id
            )
        )
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0

class AdminPermissionService:
    """管理员权限服务类"""
    
    @staticmethod
    async def get_permission(db: AsyncSession, permission_id: int) -> Optional[AdminPermission]:
        """根据ID获取权限"""
        stmt = select(AdminPermission).where(AdminPermission.id == permission_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_permission_by_code(db: AsyncSession, code: str) -> Optional[AdminPermission]:
        """根据代码获取权限"""
        stmt = select(AdminPermission).where(AdminPermission.code == code)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_permissions(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[AdminPermission]:
        """获取权限列表"""
        stmt = select(AdminPermission).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_permission(db: AsyncSession, permission: AdminPermissionCreate) -> AdminPermission:
        """创建权限"""
        db_permission = AdminPermission(**permission.dict())
        db.add(db_permission)
        await db.commit()
        await db.refresh(db_permission)
        return db_permission
    
    @staticmethod
    async def update_permission(db: AsyncSession, permission_id: int, permission_update: AdminPermissionUpdate) -> Optional[AdminPermission]:
        """更新权限"""
        stmt = select(AdminPermission).where(AdminPermission.id == permission_id)
        result = await db.execute(stmt)
        db_permission = result.scalar_one_or_none()
        
        if db_permission is None:
            return None
            
        update_data = permission_update.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_permission, field, value)
            
        await db.commit()
        await db.refresh(db_permission)
        return db_permission
    
    @staticmethod
    async def delete_permission(db: AsyncSession, permission_id: int, force: bool = False) -> bool:
        """删除权限"""
        from sqlalchemy import func
        from fastapi import HTTPException
        
        # 检查是否存在关联的角色权限
        stmt = select(func.count()).select_from(role_permissions).where(role_permissions.c.admin_permission_id == permission_id)
        count_result = await db.execute(stmt)
        usage_count = count_result.scalar()
        
        if (usage_count or 0) > 0 and not force:
            raise HTTPException(
                status_code=400,
                detail=f"该权限已分配给 {usage_count} 个角色，请先解除关联后再删除，或使用 force 参数强制删除"
            )
        
        # 如果是强制删除或没有关联，则删除关联记录和权限
        if (usage_count or 0) > 0:
            # 删除关联记录
            stmt = delete(role_permissions).where(role_permissions.c.admin_permission_id == permission_id)
            await db.execute(stmt)
        
        # 删除权限记录
        stmt = delete(AdminPermission).where(AdminPermission.id == permission_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0

