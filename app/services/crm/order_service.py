"""
订单服务层
"""

from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_
from sqlalchemy.orm import selectinload
from app.models.orders import Order, OrderItem
from app.schemas.orders import OrderCreate, OrderUpdate
from datetime import datetime


class OrderService:
    @staticmethod
    async def get_orders(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[Order]:
        result = await db.execute(
            select(Order)
            .options(selectinload(Order.customer))
            .options(selectinload(Order.contract))
            .options(selectinload(Order.contact))
            .options(selectinload(Order.owner))
            .offset(skip)
            .limit(limit)
        )
        return list(result.scalars().all())
    
    @staticmethod
    async def get_orders_with_filters_and_permissions(db: AsyncSession, skip: int = 0, limit: int = 100, 
                                 search: Optional[str] = None,
                                 start_date: Optional[str] = None, 
                                 end_date: Optional[str] = None,
                                 status: Optional[str] = None,
                                 min_amount: Optional[float] = None,
                                 max_amount: Optional[float] = None,
                                 current_user: Optional[object] = None,
                                 user_type: Optional[str] = None) -> List[Order]:
        """获取带过滤条件和权限控制的订单列表，预加载关联对象"""
        from app.services.admin.permission_service import FineGrainedPermissionService
        from app.models.orders import Order as OrderModel
        
        # 构建基础查询
        query = select(Order)
        
        # 应用各种过滤条件
        if search:
            query = await OrderService.apply_search_filter(query, search)
        if start_date or end_date:
            query = await OrderService.apply_date_range_filter(query, start_date, end_date)
        if status:
            query = await OrderService.apply_status_filter(query, status)
        if min_amount is not None or max_amount is not None:
            query = await OrderService.apply_amount_range_filter(query, min_amount, max_amount)
        
        # 应用数据范围过滤
        if current_user:
            final_user_type = getattr(current_user, '_user_type', 'crm') if user_type is None else user_type
            query = await FineGrainedPermissionService.filter_by_data_scope(
                query, getattr(current_user, 'id', 0), "order", OrderModel, final_user_type
            )
        
        # 预加载关联对象
        query = query.options(selectinload(Order.customer))
        query = query.options(selectinload(Order.contract))
        query = query.options(selectinload(Order.contact))
        query = query.options(selectinload(Order.owner))
        
        # 执行查询
        result = await db.execute(
            query
            .offset(skip).limit(limit)
        )
        return list(result.scalars().all())

    @staticmethod
    async def get_order(db: AsyncSession, order_id: int) -> Optional[Order]:
        result = await db.execute(
            select(Order)
            .options(selectinload(Order.customer))
            .options(selectinload(Order.contract))
            .options(selectinload(Order.contact))
            .options(selectinload(Order.owner))
            .where(Order.id == order_id)
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def create_order(db: AsyncSession, order: OrderCreate, assigned_to: Optional[int] = None) -> Order:
        # 将OrderCreate对象转换为字典，排除未设置的字段
        order_data = order.dict(exclude_unset=True)
        # 验证customer_id是否有效（不能为0）
        if 'customer_id' in order_data and order_data['customer_id'] == 0:
            raise ValueError("Invalid customer_id: cannot be 0")
    
        # 生成订单编号（如果用户没有提供的话）
        if not order.order_number:
            from app.services.crm.number_service import number_service
            order_data['order_number'] = await number_service.generate_order_number(db)
    
        # 确保必需字段有默认值
        if 'status' not in order_data or order_data['status'] is None:
            order_data['status'] = 'pending'
        if 'currency' not in order_data or order_data['currency'] is None:
            order_data['currency'] = 'CNY'
        if 'created_at' not in order_data or order_data['created_at'] is None:
            order_data['created_at'] = datetime.utcnow()
        if 'updated_at' not in order_data or order_data['updated_at'] is None:
            order_data['updated_at'] = datetime.utcnow()
        
        # 排除assigned_to字段，避免重复传参
        order_data_clean = {k: v for k, v in order_data.items() if k not in ['assigned_to']}
        
        # 创建订单对象
        db_order = Order(**order_data_clean)
        
        # 设置assigned_to
        if assigned_to is not None:
            setattr(db_order, 'assigned_to', assigned_to)
        
        db.add(db_order)
        
        try:
            await db.commit()
            await db.refresh(db_order)
            return db_order
        except Exception as e:
            await db.rollback()
            raise e

    @staticmethod
    async def update_order(db: AsyncSession, order_id: int, order_update: OrderUpdate) -> Optional[Order]:
        # 获取订单
        result = await db.execute(
            select(Order)
            .options(selectinload(Order.customer))
            .options(selectinload(Order.contract))
            .options(selectinload(Order.contact))
            .options(selectinload(Order.owner))
            .where(Order.id == order_id)
        )
        db_order = result.scalar_one_or_none()
        
        if db_order:
            # 更新订单字段
            update_data = order_update.dict(exclude_unset=True)
            for key, value in update_data.items():
                setattr(db_order, key, value)
            
            setattr(db_order, 'updated_at', datetime.utcnow())
            
            try:
                await db.commit()
                await db.refresh(db_order)
            except Exception as e:
                await db.rollback()
                raise e
        
        return db_order

    @staticmethod
    async def delete_order(db: AsyncSession, order_id: int) -> bool:
        result = await db.execute(
            select(Order)
            .where(Order.id == order_id)
        )
        db_order = result.scalar_one_or_none()
        
        if db_order:
            try:
                await db.delete(db_order)
                await db.commit()
                return True
            except Exception as e:
                await db.rollback()
                raise e
        
        return False
    

    @staticmethod
    async def apply_search_filter(query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在订单编号、备注等字段中搜索
            search_filter = or_(
                Order.order_number.contains(search_term),
                Order.description.contains(search_term)
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(Order.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Order.created_at <= end_datetime)
        return query
    
    @staticmethod
    async def apply_status_filter(query, status: str):
        """应用状态过滤器"""
        if status:
            query = query.where(Order.status == status)
        return query
    
    @staticmethod
    async def apply_amount_range_filter(query, min_amount: Optional[float] = None, max_amount: Optional[float] = None):
        """应用金额范围过滤器"""
        if min_amount is not None:
            query = query.where(Order.amount >= min_amount)
        if max_amount is not None:
            query = query.where(Order.amount <= max_amount)
        return query
    
    @staticmethod
    async def get_orders_with_filters(db: AsyncSession, skip: int = 0, limit: int = 100, 
                                 search: Optional[str] = None,
                                 start_date: Optional[str] = None, 
                                 end_date: Optional[str] = None,
                                 status: Optional[str] = None,
                                 min_amount: Optional[float] = None,
                                 max_amount: Optional[float] = None) -> List[Order]:
        """获取带过滤条件的订单列表，预加载关联对象"""
        query = select(Order)
        
        # 应用各种过滤条件
        if search:
            query = await OrderService.apply_search_filter(query, search)
        if start_date or end_date:
            query = await OrderService.apply_date_range_filter(query, start_date, end_date)
        if status:
            query = await OrderService.apply_status_filter(query, status)
        if min_amount is not None or max_amount is not None:
            query = await OrderService.apply_amount_range_filter(query, min_amount, max_amount)
        
        # 预加载关联对象
        result = await db.execute(
            query
            .options(selectinload(Order.customer))
            .options(selectinload(Order.contract))
            .options(selectinload(Order.contact))
            .options(selectinload(Order.owner))
            .offset(skip).limit(limit)
        )
        return list(result.scalars().all())