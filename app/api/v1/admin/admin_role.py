"""管理员角色、权限、菜单相关API"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Any

from app.database import get_db
from app.services.admin import AdminRoleService, AdminPermissionService, AdminMenuService
from app.services.admin.casbin_service import CasbinPermissionService
from app.schemas.admin import (
    AdminRole, AdminRoleCreate, AdminRoleUpdate,
    AdminPermission, AdminPermissionCreate, AdminPermissionUpdate,
    AdminMenuResponse, AdminMenuCreate, AdminMenuUpdate
)
from app.api.auth import get_current_active_admin_user
from app.core.deps import PermissionChecker


# 角色管理路由
role_router = APIRouter(prefix="/admin", tags=["管理员角色管理api"])

@role_router.post("/roles", dependencies=[Depends(PermissionChecker("role", "create"))])
async def create_role(
    role: AdminRoleCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """创建角色"""
    # 检查角色代码是否已存在
    db_role = await AdminRoleService.get_role_by_code(db, code=role.code)
    if db_role:
        raise HTTPException(status_code=400, detail="Role code already registered")
    result = await AdminRoleService.create_role(db, role)
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    
    # 手动构建响应，避免异步关系加载问题
    return {
        "id": result.id,
        "name": result.name,
        "code": result.code,
        "description": result.description,
        "is_active": result.is_active,
        "created_at": result.created_at,
        "updated_at": result.updated_at,
        "permissions": []
    }


@role_router.get("/roles", dependencies=[Depends(PermissionChecker("role", "read"))])
async def read_roles(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """获取角色列表"""
    roles = await AdminRoleService.get_roles(db, skip=skip, limit=limit)
    
    # 手动构建角色列表响应，确保所有数据都已经加载
    roles_list = []
    for role in roles:
        role_dict: dict[str, Any] = {
            "id": role.id,
            "name": role.name,
            "code": role.code,
            "description": role.description,
            "is_active": role.is_active,
            "created_at": role.created_at,
            "updated_at": role.updated_at,
        }
        
        # 手动构建权限列表
        permissions_list = []
        if hasattr(role, 'permissions'):
            for perm in role.permissions:
                perm_dict = {
                    "id": perm.id,
                    "name": perm.name,
                    "code": perm.code,
                    "description": perm.description,
                    "resource": perm.resource,
                    "action": perm.action,
                    "data_scope": getattr(perm, 'data_scope', 'self'),
                    "is_active": perm.is_active,
                    "created_at": perm.created_at,
                    "updated_at": perm.updated_at
                }
                permissions_list.append(perm_dict)
        role_dict["permissions"] = permissions_list
        
        roles_list.append(role_dict)
    
    return roles_list


@role_router.get("/roles/{role_id}", dependencies=[Depends(PermissionChecker("role", "read"))])
async def read_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """获取角色详情"""
    db_role = await AdminRoleService.get_role(db, role_id=role_id)
    if db_role is None:
        raise HTTPException(status_code=404, detail="Role not found")
    
    # 手动构建角色详情响应，确保所有数据都已经加载
    role_dict: dict[str, Any] = {
        "id": db_role.id,
        "name": db_role.name,
        "code": db_role.code,
        "description": db_role.description,
        "is_active": db_role.is_active,
        "created_at": db_role.created_at,
        "updated_at": db_role.updated_at,
    }
    
    # 手动构建权限列表
    permissions_list = []
    if hasattr(db_role, 'permissions'):
        for perm in db_role.permissions:
            perm_dict = {
                "id": perm.id,
                "name": perm.name,
                "code": perm.code,
                "description": perm.description,
                "resource": perm.resource,
                "action": perm.action,
                "data_scope": getattr(perm, 'data_scope', 'self'),
                "is_active": perm.is_active,
                "created_at": perm.created_at,
                "updated_at": perm.updated_at
            }
            permissions_list.append(perm_dict)
    role_dict["permissions"] = permissions_list
    
    return role_dict



@role_router.put("/roles/{role_id}")
async def update_role(
    role_id: int,
    role: AdminRoleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """更新角色"""
    db_role = await AdminRoleService.update_role(db, role_id=role_id, role_update=role)
    if db_role is None:
        raise HTTPException(status_code=404, detail="Role not found")
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    
    # 手动构建响应，避免异步关系加载问题
    role_dict: dict[str, Any] = {
        "id": db_role.id,
        "name": db_role.name,
        "code": db_role.code,
        "description": db_role.description,
        "is_active": db_role.is_active,
        "created_at": db_role.created_at,
        "updated_at": db_role.updated_at,
    }
    
    # 手动构建权限列表
    permissions_list = []
    if hasattr(db_role, 'permissions'):
        for perm in db_role.permissions:
            perm_dict = {
                "id": perm.id,
                "name": perm.name,
                "code": perm.code,
                "description": perm.description,
                "resource": perm.resource,
                "action": perm.action,
                "data_scope": getattr(perm, 'data_scope', 'self'),
                "is_active": perm.is_active,
                "created_at": perm.created_at,
                "updated_at": perm.updated_at
            }
            permissions_list.append(perm_dict)
    role_dict["permissions"] = permissions_list
    
    return role_dict

@role_router.delete("/roles/{role_id}")
async def delete_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """删除角色"""
    result = await AdminRoleService.delete_role(db, role_id=role_id)
    if not result:
        raise HTTPException(status_code=404, detail="Role not found")
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    return {"message": "Role deleted successfully"}

@role_router.post("/roles/{role_id}/permissions/{permission_id}")
async def assign_permission_to_role(
    role_id: int,
    permission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """为角色分配权限"""
    result = await AdminRoleService.assign_permission_to_role(db, role_id=role_id, permission_id=permission_id)
    if not result:
        raise HTTPException(status_code=400, detail="Failed to assign permission to role")
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    return {"message": "Permission assigned to role successfully"}

@role_router.delete("/roles/{role_id}/permissions/{permission_id}")
async def remove_permission_from_role(
    role_id: int,
    permission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """移除角色的权限"""
    result = await AdminRoleService.remove_permission_from_role(db, role_id=role_id, permission_id=permission_id)
    if not result:
        raise HTTPException(status_code=400, detail="Failed to remove permission from role")
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    return {"message": "Permission removed from role successfully"}


@role_router.post("/casbin/sync")
async def sync_roles_with_casbin(
    current_user = Depends(get_current_active_admin_user)
):
    """手动同步角色到 Casbin"""
    result = await CasbinPermissionService.sync_roles_with_casbin()
    if result:
        return {"message": "Roles synced with Casbin successfully"}
    else:
        return {"message": "Failed to sync roles with Casbin"}





# 权限管理路由
permission_router = APIRouter(prefix="/admin", tags=["管理员权限管理api"])

@permission_router.post("/permissions/roles", response_model=AdminPermission)
async def create_permission(
    permission: AdminPermissionCreate,
    upsert: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """创建权限"""
    # 检查权限代码是否已存在
    db_permission = await AdminPermissionService.get_permission_by_code(db, code=permission.code)
    
    if db_permission:
        if upsert:
            # 如果upsert为True，则更新现有权限
            from app.schemas.admin.admin_role import AdminPermissionUpdate
            permission_update = AdminPermissionUpdate(**permission.dict())
            result = await AdminPermissionService.update_permission(db, db_permission.id, permission_update)
        else:
            raise HTTPException(status_code=400, detail="Permission code already registered")
    else:
        # 创建新权限
        result = await AdminPermissionService.create_permission(db, permission)
    
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    return result

@permission_router.get("/permissions/roles/{permission_id}", response_model=AdminPermission)
async def read_permission(
    permission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """获取权限详情"""
    db_permission = await AdminPermissionService.get_permission(db, permission_id=permission_id)
    if db_permission is None:
        raise HTTPException(status_code=404, detail="Permission not found")
    return db_permission

@permission_router.get("/permissions/roles", response_model=List[AdminPermission])
async def read_permissions(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """获取权限列表"""
    permissions = await AdminPermissionService.get_permissions(db, skip=skip, limit=limit)
    return permissions

@permission_router.put("/permissions/roles/{permission_id}", response_model=AdminPermission)
async def update_permission(
    permission_id: int,
    permission: AdminPermissionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """更新权限"""
    db_permission = await AdminPermissionService.update_permission(db, permission_id=permission_id, permission_update=permission)
    if db_permission is None:
        raise HTTPException(status_code=404, detail="Permission not found")
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    return db_permission

@permission_router.delete("/permissions/roles/{permission_id}")
async def delete_permission(
    permission_id: int,
    force: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """删除权限"""
    result = await AdminPermissionService.delete_permission(db, permission_id=permission_id, force=force)
    if not result:
        raise HTTPException(status_code=404, detail="Permission not found")
    # 同步到 Casbin
    await CasbinPermissionService.sync_roles_with_casbin()
    return {"message": "Permission deleted successfully"}






# 菜单管理路由
# menu_router = APIRouter(prefix="/admin", tags=["管理员菜单管理api"])

# @menu_router.post("/menus/roles", response_model=AdminMenu)
# async def create_menu(
#     menu: AdminMenuCreate,
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """创建菜单"""
#     # 检查菜单代码是否已存在
#     db_menu = await AdminMenuService.get_menu_by_code(db, code=menu.code)
#     if db_menu:
#         raise HTTPException(status_code=400, detail="Menu code already registered")
#     return await AdminMenuService.create_menu(db, menu)

# @menu_router.get("/menus/roles/{menu_id}", response_model=AdminMenu)
# async def read_menu(
#     menu_id: int,
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """获取菜单详情"""
#     db_menu = await AdminMenuService.get_menu(db, menu_id=menu_id)
#     if db_menu is None:
#         raise HTTPException(status_code=404, detail="Menu not found")
#     return db_menu

# @menu_router.get("/menus/roles", response_model=List[AdminMenu])
# async def read_menus(
#     parent_id: int = None,
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """获取菜单列表"""
#     menus = await AdminMenuService.get_menus(db, parent_id=parent_id)
#     return menus

# @menu_router.get("/menus/roles/tree", response_model=List[AdminMenu])
# async def read_menu_tree(
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """获取菜单树结构"""
#     menus = await AdminMenuService.get_menu_tree(db)
#     return menus

# @menu_router.put("/menus/roles/{menu_id}", response_model=AdminMenu)
# async def update_menu(
#     menu_id: int,
#     menu: AdminMenuUpdate,
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """更新菜单"""
#     db_menu = await AdminMenuService.update_menu(db, menu_id=menu_id, menu_update=menu)
#     if db_menu is None:
#         raise HTTPException(status_code=404, detail="Menu not found")
#     return db_menu

# @menu_router.delete("/menus/roles/{menu_id}")
# async def delete_menu(
#     menu_id: int,
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """删除菜单"""
#     result = await AdminMenuService.delete_menu(db, menu_id=menu_id)
#     if not result:
#         raise HTTPException(status_code=404, detail="Menu not found")
#     return {"message": "Menu deleted successfully"}

# @menu_router.post("/menus/roles/{menu_id}/permissions/{permission_id}")
# async def assign_permission_to_menu(
#     menu_id: int,
#     permission_id: int,
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """为菜单分配权限"""
#     result = await AdminMenuService.assign_permission_to_menu(db, menu_id=menu_id, permission_id=permission_id)
#     if not result:
#         raise HTTPException(status_code=400, detail="Failed to assign permission to menu")
#     return {"message": "Permission assigned to menu successfully"}

# @menu_router.delete("/menus/roles/{menu_id}/permissions/{permission_id}")
# async def remove_permission_from_menu(
#     menu_id: int,
#     permission_id: int,
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_admin_user)
# ):
#     """移除菜单的权限"""
#     result = await AdminMenuService.remove_permission_from_menu(db, menu_id=menu_id, permission_id=permission_id)
#     if not result:
#         raise HTTPException(status_code=400, detail="Failed to remove permission from menu")
#     return {"message": "Permission removed from menu successfully"}