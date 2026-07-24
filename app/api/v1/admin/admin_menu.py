"""管理员菜单相关API"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional

from app.database import get_db
from app.services.admin import AdminMenuService
from app.schemas.admin import AdminMenuResponse, AdminMenuCreate, AdminMenuUpdate
from app.api.auth import (
    get_current_active_admin_user, 
    get_current_active_admin_superuser,
    get_current_active_user
)
from app.models import User

# 菜单管理路由
menu_router = APIRouter(prefix="/admin", tags=["管理员菜单管理api"])


@menu_router.get("/menus/tree", response_model=List[AdminMenuResponse])
async def read_menu_tree(
    user_type: Optional[str] = None,
    include_hidden: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取菜单树结构"""
    # 根据当前用户类型确定要传给服务的user_type参数
    if user_type is None:
        # 如果没有明确指定user_type，则根据当前用户类型决定
        actual_user_type = getattr(current_user, '_user_type', 'crm')
        if actual_user_type == 'admin':
            # 管理员用户可以显式指定查看哪种类型的菜单
            pass
        else:
            # 普通用户只能查看自己的菜单
            user_type = 'user'
    
    menus = await AdminMenuService.get_menu_tree(db, user_type=user_type, include_hidden=include_hidden)
    return menus



@menu_router.post("/menus", response_model=AdminMenuResponse)
async def create_menu(
    menu: AdminMenuCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """创建菜单"""
    # 检查菜单代码是否已存在
    db_menu = await AdminMenuService.get_menu_by_code(db, code=menu.code)
    if db_menu:
        raise HTTPException(status_code=400, detail="Menu code already registered")
    return await AdminMenuService.create_menu(db, menu)

@menu_router.get("/menus/{menu_id}", response_model=AdminMenuResponse)
async def read_menu(
    menu_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """获取菜单详情"""
    db_menu = await AdminMenuService.get_menu(db, menu_id=menu_id)
    if db_menu is None:
        raise HTTPException(status_code=404, detail="Menu not found")
    return db_menu

@menu_router.get("/menus", response_model=List[AdminMenuResponse])
async def read_menus(
    parent_id: Optional[int] = None,
    user_type: Optional[str] = None,
    include_hidden: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取菜单列表"""
    # 根据当前用户类型确定要传给服务的user_type参数
    if user_type is None:
        # 如果没有明确指定user_type，则根据当前用户类型决定
        actual_user_type = getattr(current_user, '_user_type', 'crm')
        if actual_user_type != 'admin':
            # 普通用户只能查看自己的菜单
            user_type = 'user'
            
    menus = await AdminMenuService.get_menus(db, parent_id=parent_id, user_type=user_type, include_hidden=include_hidden)
    return menus



@menu_router.put("/menus/{menu_id}", response_model=AdminMenuResponse)
async def update_menu(
    menu_id: int,
    menu: AdminMenuUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """更新菜单"""
    db_menu = await AdminMenuService.update_menu(db, menu_id=menu_id, menu_update=menu)
    if db_menu is None:
        raise HTTPException(status_code=404, detail="Menu not found")
    return db_menu

@menu_router.delete("/menus/{menu_id}")
async def delete_menu(
    menu_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_superuser)  # 只有超级管理员可以删除菜单
):
    """删除菜单"""
    result = await AdminMenuService.delete_menu(db, menu_id=menu_id)
    if not result:
        raise HTTPException(status_code=404, detail="Menu not found")
    return {"message": "Menu deleted successfully"}

@menu_router.post("/menus/{menu_id}/permissions/{permission_id}")
async def assign_permission_to_menu(
    menu_id: int,
    permission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """为菜单分配权限"""
    result = await AdminMenuService.assign_permission_to_menu(db, menu_id=menu_id, permission_id=permission_id)
    if not result:
        raise HTTPException(status_code=400, detail="Failed to assign permission to menu")
    return {"message": "Permission assigned to menu successfully"}

@menu_router.delete("/menus/{menu_id}/permissions/{permission_id}")
async def remove_permission_from_menu(
    menu_id: int,
    permission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """移除菜单的权限"""
    result = await AdminMenuService.remove_permission_from_menu(db, menu_id=menu_id, permission_id=permission_id)
    if not result:
        raise HTTPException(status_code=400, detail="Failed to remove permission from menu")
    return {"message": "Permission removed from menu successfully"}

@menu_router.patch("/menus/{menu_id}/editable")
async def update_menu_editable(
    menu_id: int,
    is_editable: bool,
    is_deletable: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_superuser)  # 只有超级管理员可以修改菜单的可编辑属性
):
    """修改菜单的可编辑属性"""
    db_menu = await AdminMenuService.get_menu(db, menu_id=menu_id)
    if db_menu is None:
        raise HTTPException(status_code=404, detail="Menu not found")
    
    # 直接更新菜单的可编辑属性，不检查当前是否可编辑
    if is_editable is not None:
        db_menu.is_editable = is_editable
    if is_deletable is not None:
        db_menu.is_deletable = is_deletable
    
    await db.commit()
    await db.refresh(db_menu)
    return AdminMenuService._convert_to_response_with_data(db_menu)