"""管理员菜单服务类"""

from sqlalchemy.ext.asyncio import AsyncSession
from app.models.admin import AdminMenu
from app.models.admin.admin_role import permission_menus
from app.schemas.admin import AdminMenuCreate, AdminMenuUpdate, AdminMenuResponse
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy import update, delete, and_
from sqlalchemy.orm import selectinload

class AdminMenuService:
    """管理员菜单服务类"""
    
    @staticmethod
    async def get_menu(db: AsyncSession, menu_id: int) -> Optional[AdminMenu]:
        """根据ID获取菜单"""
        stmt = select(AdminMenu).where(AdminMenu.id == menu_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_menu_by_code(db: AsyncSession, code: str) -> Optional[AdminMenu]:
        """根据代码获取菜单"""
        stmt = select(AdminMenu).where(AdminMenu.code == code)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_menus(db: AsyncSession, parent_id: Optional[int] = None, user_type: Optional[str] = None, include_hidden: bool = False) -> List[AdminMenu]:
        """获取菜单列表，可按父级菜单筛选和用户类型筛选"""
        stmt = select(AdminMenu)
        
        # 根据父级菜单筛选
        if parent_id is not None:
            stmt = stmt.where(AdminMenu.parent_id == parent_id)
        else:
            stmt = stmt.where(AdminMenu.parent_id.is_(None))
            
        # 根据用户类型筛选
        if user_type:
            stmt = stmt.where(AdminMenu.user_type.in_(["both", user_type]))
            
        # 筛选活跃的菜单
        stmt = stmt.where(AdminMenu.is_active == True)
        
        # 根据参数决定是否过滤隐藏的菜单
        if not include_hidden:
            stmt = stmt.where(AdminMenu.hidden == False)
            
        stmt = stmt.order_by(AdminMenu.order)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def get_menu_tree(db: AsyncSession, user_type: Optional[str] = None, include_hidden: bool = False) -> List[AdminMenuResponse]:
        """获取菜单树结构，可按用户类型筛选"""
        # 分层查询菜单树，避免关系加载问题
        # 先查询顶级菜单
        top_stmt = select(AdminMenu).where(AdminMenu.parent_id.is_(None))
        
        # 根据用户类型筛选
        if user_type:
            # 管理员可以看到所有菜单项(user, admin, both)
            # 普通用户只能看到user和both类型的菜单项
            if user_type == "admin":
                top_stmt = top_stmt.where(AdminMenu.user_type.in_(["user", "admin", "both"]))
            else:
                top_stmt = top_stmt.where(AdminMenu.user_type.in_(["user", "both"]))
            
        # 筛选活跃的菜单
        top_stmt = top_stmt.where(AdminMenu.is_active == True)
        
        # 根据参数决定是否过滤隐藏的菜单
        if not include_hidden:
            top_stmt = top_stmt.where(AdminMenu.hidden == False)
            
        top_stmt = top_stmt.order_by(AdminMenu.order)
        top_result = await db.execute(top_stmt)
        top_menus = top_result.scalars().all()
        
        # 查询所有二级菜单
        if top_menus:
            parent_ids = [menu.id for menu in top_menus]
            second_stmt = select(AdminMenu).where(AdminMenu.parent_id.in_(parent_ids))\
                                          .where(AdminMenu.is_active == True)
            
            # 根据参数决定是否过滤隐藏的菜单
            if not include_hidden:
                second_stmt = second_stmt.where(AdminMenu.hidden == False)
                
            second_stmt = second_stmt.order_by(AdminMenu.parent_id, AdminMenu.order)
            second_result = await db.execute(second_stmt)
            second_menus = second_result.scalars().all()
            
            # 按父级ID分组二级菜单
            second_menus_by_parent = {}
            for menu in second_menus:
                if menu.parent_id not in second_menus_by_parent:
                    second_menus_by_parent[menu.parent_id] = []
                second_menus_by_parent[menu.parent_id].append(menu)
            
            # 查询所有三级菜单
            if second_menus:
                second_ids = [menu.id for menu in second_menus]
                third_stmt = select(AdminMenu).where(AdminMenu.parent_id.in_(second_ids))\
                                             .where(AdminMenu.is_active == True)
                
                # 根据参数决定是否过滤隐藏的菜单
                if not include_hidden:
                    third_stmt = third_stmt.where(AdminMenu.hidden == False)
                    
                third_stmt = third_stmt.order_by(AdminMenu.parent_id, AdminMenu.order)
                third_result = await db.execute(third_stmt)
                third_menus = third_result.scalars().all()
                
                # 按父级ID分组三级菜单
                third_menus_by_parent = {}
                for menu in third_menus:
                    if menu.parent_id not in third_menus_by_parent:
                        third_menus_by_parent[menu.parent_id] = []
                    third_menus_by_parent[menu.parent_id].append(menu)
                
                # 将三级菜单附加到二级菜单
                for menu in second_menus:
                    menu.children_data = third_menus_by_parent.get(menu.id, [])
            
            # 将二级菜单附加到顶级菜单
            for menu in top_menus:
                menu.children_data = second_menus_by_parent.get(menu.id, [])
        
        # 将SQLAlchemy模型转换为Pydantic模型
        return [AdminMenuService._convert_to_response_with_data(menu) for menu in top_menus]
    
    @staticmethod
    def _convert_to_response_with_data(menu: AdminMenu) -> AdminMenuResponse:
        """将带有预加载数据的SQLAlchemy模型转换为Pydantic响应模型"""
        # 递归转换子菜单（使用预加载的数据）
        children = []
        children_data = getattr(menu, 'children_data', [])
        if children_data:
            children = [
                AdminMenuService._convert_to_response_with_data(child) 
                for child in children_data
            ]
        
        return AdminMenuResponse(
            id=getattr(menu, 'id'),
            name=getattr(menu, 'name'),
            code=getattr(menu, 'code'),
            path=getattr(menu, 'path'),
            component=getattr(menu, 'component'),
            icon=getattr(menu, 'icon'),
            parent_id=getattr(menu, 'parent_id'),
            order=getattr(menu, 'order'),
            is_active=getattr(menu, 'is_active'),
            user_type=getattr(menu, 'user_type'),
            source=getattr(menu, 'source'),
            is_editable=getattr(menu, 'is_editable'),
            is_deletable=getattr(menu, 'is_deletable'),
            redirect=getattr(menu, 'redirect'),
            hidden=getattr(menu, 'hidden'),
            title_en=getattr(menu, 'title_en'),
            title_zh=getattr(menu, 'title_zh'),
            created_by=getattr(menu, 'created_by'),
            updated_by=getattr(menu, 'updated_by'),
            created_at=getattr(menu, 'created_at'),
            updated_at=getattr(menu, 'updated_at'),
            children=children,
        )
    
    @staticmethod
    async def update_menu_editable(db: AsyncSession, menu_id: int, is_editable: bool, is_deletable: Optional[bool] = None) -> Optional[AdminMenuResponse]:
        """更新菜单的可编辑属性"""
        db_menu = await AdminMenuService.get_menu(db, menu_id)
        if db_menu is None:
            return None
        
        # 直接更新菜单的可编辑属性，不检查当前是否可编辑
        if is_editable is not None:
            db_menu.is_editable = is_editable
        if is_deletable is not None:
            db_menu.is_deletable = is_deletable
        
        await db.commit()
        await db.refresh(db_menu)
        return AdminMenuService._convert_to_response_with_data(db_menu)
    
    @staticmethod
    async def create_menu(db: AsyncSession, menu: AdminMenuCreate, created_by: Optional[int] = None) -> AdminMenuResponse:
        """创建菜单"""
        menu_dict = menu.dict()
        if created_by:
            menu_dict['created_by'] = created_by
            menu_dict['updated_by'] = created_by
            
        db_menu = AdminMenu(**menu_dict)
        db.add(db_menu)
        await db.commit()
        await db.refresh(db_menu)
        return AdminMenuService._convert_to_response_with_data(db_menu)
    
    @staticmethod
    async def update_menu(db: AsyncSession, menu_id: int, menu_update: AdminMenuUpdate, updated_by: Optional[int] = None) -> Optional[AdminMenuResponse]:
        """更新菜单"""
        # 检查菜单是否存在
        db_menu = await AdminMenuService.get_menu(db, menu_id)
        if db_menu is None:
            return None
            
        # 检查菜单是否可编辑，但允许更新 hidden 属性
        update_data = menu_update.dict(exclude_unset=True)
        if not db_menu.is_editable:
            # 只允许更新 hidden 属性
            if len(update_data) > 1 or 'hidden' not in update_data:
                raise ValueError("This menu is not editable")
        
        # 更新菜单信息
        if updated_by:
            update_data['updated_by'] = updated_by
            
        for field, value in update_data.items():
            setattr(db_menu, field, value)
            
        await db.commit()
        await db.refresh(db_menu)
        return AdminMenuService._convert_to_response_with_data(db_menu)
    
    @staticmethod
    async def delete_menu(db: AsyncSession, menu_id: int) -> bool:
        """删除菜单"""
        db_menu = await AdminMenuService.get_menu(db, menu_id)
        if db_menu is None:
            return False
            
        # 检查菜单是否可删除
        if not db_menu.is_deletable:
            raise ValueError("This menu is not deletable")
            
        # 删除菜单
        await db.execute(delete(AdminMenu).where(AdminMenu.id == menu_id))
        await db.commit()
        return True
    
    @staticmethod
    async def assign_permission_to_menu(db: AsyncSession, menu_id: int, permission_id: int) -> bool:
        """为菜单分配权限"""
        # 检查关联是否已存在
        stmt = select(permission_menus).where(
            and_(
                permission_menus.c.admin_menu_id == menu_id,
                permission_menus.c.admin_permission_id == permission_id
            )
        )
        result = await db.execute(stmt)
        existing = result.fetchone()
        
        if existing:
            return True  # 关联已存在
            
        # 创建新的关联
        stmt = permission_menus.insert().values(
            admin_menu_id=menu_id,
            admin_permission_id=permission_id
        )
        await db.execute(stmt)
        await db.commit()
        return True
    
    @staticmethod
    async def remove_permission_from_menu(db: AsyncSession, menu_id: int, permission_id: int) -> bool:
        """移除菜单的权限"""
        stmt = delete(permission_menus).where(
            and_(
                permission_menus.c.admin_menu_id == menu_id,
                permission_menus.c.admin_permission_id == permission_id
            )
        )
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0