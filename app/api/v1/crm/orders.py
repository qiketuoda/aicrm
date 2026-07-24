"""
订单API路由
"""

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func
from sqlalchemy.orm import selectinload
from typing import List, Optional, Any

from app.database import get_db
from app.api.auth import get_current_active_user
from app.models.users import User
from app.models.orders import Order as OrderModel
from app.schemas.orders import Order, OrderCreate, OrderUpdate, OrderResponse
from app.services.crm.order_service import OrderService
from app.services.admin.permission_service import FineGrainedPermissionService
from app.services.crm import BusinessConstantsService
from app.core.config import settings


router = APIRouter(prefix="/crm", tags=["CRM订单管理api"])


@router.post("/orders", response_model=OrderResponse)
async def create_order(
    order: OrderCreate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    # 处理 assigned_to 逻辑
    user_type = getattr(current_user, '_user_type', 'crm')
    order_dict = order.dict()
    
    # 获取 assigned_to（如果前端提供了），否则默认为当前用户
    if 'assigned_to' in order_dict and order_dict['assigned_to'] is not None:
        assigned_to = order_dict['assigned_to']
    else:
        assigned_to = getattr(current_user, 'id')
    
    # 权限检查：普通用户只能创建自己的订单
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建订单")
    
    # 调用服务层创建订单，传入 assigned_to
    db_order = await OrderService.create_order(db=db, order=order, assigned_to=assigned_to)
    
    # 构建响应数据
    order_data = {
        "id": db_order.id,
        "order_number": db_order.order_number,
        "description": db_order.description,
        "amount": float(getattr(db_order, 'amount')) if getattr(db_order, 'amount') else None,
        "currency": db_order.currency,
        "order_date": db_order.order_date,
        "expected_delivery_date": db_order.expected_delivery_date,
        "actual_delivery_date": db_order.actual_delivery_date,
        "customer_id": db_order.customer_id,
        "contact_id": db_order.contact_id,
        "contract_id": db_order.contract_id,
        "assigned_to": db_order.assigned_to,
        "status": db_order.status,
        "created_at": db_order.created_at,
        "updated_at": db_order.updated_at,
        "customer_name": None,
        "customer_type": None,
        "customer_industry": None,
        "contract_number": None,
        "contract_name": None,
        "contract_amount": None,
        "contract_status": None,
        "contact_name": None,
        "contact_email": None,
        "contact_phone": None,
        "owner_username": None,
    }
    
    # 注意：新创建的订单可能还没有完全加载关联对象
    # 因此我们不会尝试访问可能未加载的关联对象
    
    # 添加关联对象的平铺数据（安全访问）
    try:
        if hasattr(db_order, 'customer') and db_order.customer:
            order_data["customer_name"] = db_order.customer.customer_name
            order_data["customer_type"] = db_order.customer.customer_type
            order_data["customer_industry"] = db_order.customer.industry
    except Exception:
        pass
    
    try:
        if hasattr(db_order, 'contract') and db_order.contract:
            order_data["contract_number"] = db_order.contract.contract_number
            order_data["contract_name"] = db_order.contract.name
            order_data["contract_amount"] = float(db_order.contract.amount) if db_order.contract.amount else None
            order_data["contract_status"] = db_order.contract.status
    except Exception:
        pass
    
    try:
        if hasattr(db_order, 'contact') and db_order.contact:
            order_data["contact_name"] = db_order.contact.name
            order_data["contact_email"] = db_order.contact.email
            order_data["contact_phone"] = db_order.contact.phone
    except Exception:
        pass
    
    try:
        if hasattr(db_order, 'owner') and db_order.owner:
            order_data["owner_username"] = db_order.owner.username
    except Exception:
        pass
    
    return OrderResponse.model_validate(order_data)



@router.get("/orders", response_model=List[OrderResponse])
async def read_orders(
    skip: int = 0, 
    limit: int = settings.LIST_API_DEFAULT_LIMIT_ORDER or 1000, 
    search: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    status: Optional[str] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_active_user),
    response: Response = Response()
):
    """获取订单列表（自动应用数据范围过滤）"""
    # 构建查询以计算总数
    from app.models.orders import Order as OrderModel
    from app.services.admin.permission_service import FineGrainedPermissionService
    
    # 构建基础查询
    query = select(OrderModel)
    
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
    user_type = getattr(current_user, '_user_type', 'crm')
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "order", OrderModel, user_type
    )
    
    # 计算总数
    count_query = select(func.count()).select_from(filtered_query.subquery())
    count_result = await db.execute(count_query)
    total = count_result.scalar()
    
    # 设置响应头，传递总数信息
    response.headers['X-Total-Count'] = str(total)
    response.headers['X-Page'] = str(skip // limit + 1)
    response.headers['X-Page-Size'] = str(limit)
    
    # 使用服务层获取订单列表
    orders = await OrderService.get_orders_with_filters_and_permissions(
        db=db,
        skip=skip,
        limit=limit,
        search=search,
        start_date=start_date,
        end_date=end_date,
        status=status,
        min_amount=min_amount,
        max_amount=max_amount,
        current_user=current_user
    )
        
    # 构建响应数据列表
    serialized_orders = []
    for order in orders:
        order_data = {
            "id": order.id,
            "order_number": order.order_number,
            "description": order.description,
            "amount": float(getattr(order, 'amount')) if getattr(order, 'amount') else None,
            "currency": order.currency,
            "order_date": order.order_date,
            "expected_delivery_date": order.expected_delivery_date,
            "actual_delivery_date": order.actual_delivery_date,
            "customer_id": order.customer_id,
            "contact_id": order.contact_id,
            "contract_id": order.contract_id,
            "assigned_to": order.assigned_to,
            "status": order.status,
            "created_at": order.created_at,
            "updated_at": order.updated_at,
            "customer_name": order.customer.customer_name if order.customer else None,
            "customer_type": order.customer.customer_type if order.customer else None,
            "customer_industry": order.customer.industry if order.customer else None,
            "contract_number": order.contract.contract_number if order.contract else None,
            "contract_name": order.contract.name if order.contract else None,
            "contract_amount": float(order.contract.amount) if order.contract and order.contract.amount else None,
            "contract_status": order.contract.status if order.contract else None,
            "contact_name": order.contact.name if order.contact else None,
            "contact_email": order.contact.email if order.contact else None,
            "contact_phone": order.contact.phone if order.contact else None,
            "owner_username": order.owner.username if order.owner else None,
        }
        
        serialized_orders.append(OrderResponse.model_validate(order_data))
        
    return serialized_orders



@router.get("/orders/{order_id}", response_model=OrderResponse)
async def read_order(
    order_id: int, 
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_active_user)
):
    """获取订单详情"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "order", order_id, OrderModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    db_order = await OrderService.get_order(db, order_id=order_id)
    if db_order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # 构建响应数据
    order_data = {
        "id": db_order.id,
        "order_number": db_order.order_number,
        "description": db_order.description,
        "amount": float(getattr(db_order, 'amount')) if getattr(db_order, 'amount') else None,
        "currency": db_order.currency,
        "order_date": db_order.order_date,
        "expected_delivery_date": db_order.expected_delivery_date,
        "actual_delivery_date": db_order.actual_delivery_date,
        "customer_id": db_order.customer_id,
        "contact_id": db_order.contact_id,
        "contract_id": db_order.contract_id,
        "assigned_to": db_order.assigned_to,
        "status": db_order.status,
        "created_at": db_order.created_at,
        "updated_at": db_order.updated_at,
        "customer_name": db_order.customer.customer_name if db_order.customer else None,
        "customer_type": db_order.customer.customer_type if db_order.customer else None,
        "customer_industry": db_order.customer.industry if db_order.customer else None,
        "contract_number": db_order.contract.contract_number if db_order.contract else None,
        "contract_name": db_order.contract.name if db_order.contract else None,
        "contract_amount": float(db_order.contract.amount) if db_order.contract and db_order.contract.amount else None,
        "contract_status": db_order.contract.status if db_order.contract else None,
        "contact_name": db_order.contact.name if db_order.contact else None,
        "contact_email": db_order.contact.email if db_order.contact else None,
        "contact_phone": db_order.contact.phone if db_order.contact else None,
        "owner_username": db_order.owner.username if db_order.owner else None,
    }
    
    return OrderResponse.model_validate(order_data)


@router.put("/orders/{order_id}", response_model=OrderResponse)
async def update_order(
    order_id: int, 
    order_update: OrderUpdate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    # 检查数据权限
    user_type = getattr(current_user, '_user_type', 'crm')
    
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "order", order_id, OrderModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 处理 assigned_to 逻辑
    order_update_dict = order_update.dict(exclude_unset=True)
    if 'assigned_to' in order_update_dict:
        assigned_to = order_update_dict['assigned_to']
        # 权限检查：普通用户只能将订单分配给自己
        if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
            raise HTTPException(status_code=403, detail="普通用户只能将订单分配给自己")
    
    db_order = await OrderService.update_order(db=db, order_id=order_id, order_update=order_update)
    if db_order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # 构建响应数据
    order_data = {
        "id": db_order.id,
        "order_number": db_order.order_number,
        "description": db_order.description,
        "amount": float(getattr(db_order, 'amount')) if getattr(db_order, 'amount') else None,
        "currency": db_order.currency,
        "order_date": db_order.order_date,
        "expected_delivery_date": db_order.expected_delivery_date,
        "actual_delivery_date": db_order.actual_delivery_date,
        "customer_id": db_order.customer_id,
        "contact_id": db_order.contact_id,
        "contract_id": db_order.contract_id,
        "assigned_to": db_order.assigned_to,
        "status": db_order.status,
        "created_at": db_order.created_at,
        "updated_at": db_order.updated_at,
        "customer_name": db_order.customer.customer_name if db_order.customer else None,
        "customer_type": db_order.customer.customer_type if db_order.customer else None,
        "customer_industry": db_order.customer.industry if db_order.customer else None,
        "contract_number": db_order.contract.contract_number if db_order.contract else None,
        "contract_name": db_order.contract.name if db_order.contract else None,
        "contract_amount": float(db_order.contract.amount) if db_order.contract and db_order.contract.amount else None,
        "contract_status": db_order.contract.status if db_order.contract else None,
        "contact_name": db_order.contact.name if db_order.contact else None,
        "contact_email": db_order.contact.email if db_order.contact else None,
        "contact_phone": db_order.contact.phone if db_order.contact else None,
        "owner_username": db_order.owner.username if db_order.owner else None,
    }
    
    return OrderResponse.model_validate(order_data)




@router.delete("/orders/{order_id}")
async def delete_order(order_id: int, db: AsyncSession = Depends(get_db)):
    result = await OrderService.delete_order(db=db, order_id=order_id)
    if not result:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"message": "Order deleted successfully"}


@router.get("/orders/{order_id}/invoices")
async def get_order_invoices(
    order_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取订单关联的发票列表（通过invoice.order_id）"""
    from app.models.invoices import Invoice
    from sqlalchemy import select
    stmt = select(Invoice).where(Invoice.order_id == order_id)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/orders/{order_id}/invoices")
async def update_order_invoices(
    order_id: int,
    request: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """更新订单关联的发票（设置invoice.order_id）"""
    from app.models.invoices import Invoice
    from sqlalchemy import select, update
    
    invoice_ids = request.get("invoice_ids", [])
    
    # 1. 将所有之前关联该订单的发票的order_id设为null
    stmt_clear = update(Invoice).where(Invoice.order_id == order_id).values(order_id=None)
    await db.execute(stmt_clear)
    
    # 2. 将新选择的发票的order_id设为当前订单id
    if invoice_ids:
        stmt_set = update(Invoice).where(Invoice.id.in_(invoice_ids)).values(order_id=order_id)
        await db.execute(stmt_set)
    
    await db.commit()
    
    return {
        "message": "Order invoices updated successfully",
        "result": {
            "order_id": order_id,
            "invoice_ids": invoice_ids,
            "associated_count": len(invoice_ids)
        }
    }


# 获取订单相关常量字段
@router.get("/orders/constants")
async def get_order_constants(db: AsyncSession = Depends(get_db)):
    """获取订单相关常量"""
    statuses = await BusinessConstantsService.get_order_statuses(db)
    
    return {
        "statuses": statuses
    }