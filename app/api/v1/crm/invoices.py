"""
发票API路由
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func
from typing import List, Optional
from fastapi import Query, Response


from app.database import get_db
from app.api.auth import get_current_active_user
from app.models.users import User
from app.models.invoices import Invoice as InvoiceModel
from app.schemas.invoices import Invoice, InvoiceCreate, InvoiceUpdate,InvoiceResponse
from app.services.crm.invoice_service import InvoiceService
from app.services.admin.permission_service import FineGrainedPermissionService
from app.core.config import settings



router = APIRouter(prefix="/crm", tags=["CRM发票管理api"])


@router.post("/invoices", response_model=InvoiceResponse)
async def create_invoice(
    invoice: InvoiceCreate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    try:
        # 处理 assigned_to 逻辑
        user_type = getattr(current_user, '_user_type', 'crm')
        invoice_dict = invoice.dict()
        
        # 获取 assigned_to（如果前端提供了），否则默认为当前用户
        if 'assigned_to' in invoice_dict and invoice_dict['assigned_to'] is not None:
            assigned_to = invoice_dict['assigned_to']
        else:
            assigned_to = getattr(current_user, 'id')
        
        # 权限检查：普通用户只能创建自己的发票
        if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
            raise HTTPException(status_code=403, detail="普通用户只能为自己创建发票")
        
        db_invoice = await InvoiceService.create_invoice(db=db, invoice=invoice, assigned_to=assigned_to)
        return db_invoice
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))



@router.get("/invoices", response_model=List[InvoiceResponse])
async def read_invoices(
    skip: int = 0, 
    limit: int = settings.LIST_API_DEFAULT_LIMIT_INVOICE or 1000, 
    customer_id: Optional[int] = Query(None, description="按客户ID筛选"),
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
    """获取发票列表（自动应用数据范围过滤）"""
    from app.models.invoices import Invoice as InvoiceModel
    from app.services.admin.permission_service import FineGrainedPermissionService
    
    # 构建查询以计算总数
    query = select(InvoiceModel)
    
    # 应用各种过滤条件
    if customer_id is not None:
        query = query.where(InvoiceModel.customer_id == customer_id)
    if status is not None:
        query = query.where(InvoiceModel.status == status)
    if search:
        query = await InvoiceService.apply_search_filter(query, search)
    if start_date or end_date:
        query = await InvoiceService.apply_date_range_filter(query, start_date, end_date)
    if min_amount is not None or max_amount is not None:
        query = await InvoiceService.apply_amount_range_filter(query, min_amount, max_amount)
    
    # 应用数据范围过滤
    user_type = getattr(current_user, '_user_type', 'crm')
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "invoice", InvoiceModel, user_type
    )
    
    # 计算总数
    count_query = select(func.count()).select_from(filtered_query.subquery())
    count_result = await db.execute(count_query)
    total = count_result.scalar()
    
    # 设置响应头，传递总数信息
    response.headers['X-Total-Count'] = str(total)
    response.headers['X-Page'] = str(skip // limit + 1)
    response.headers['X-Page-Size'] = str(limit)
    
    # 检查是否有特定筛选条件
    if customer_id is not None:
        invoices = await InvoiceService.get_invoices_by_customer(db, customer_id=customer_id, skip=skip, limit=limit)
    elif status is not None:
        invoices = await InvoiceService.get_invoices_by_status(db, status=status, skip=skip, limit=limit)
    else:
        # 使用服务层获取发票列表，包含权限控制
        invoices = await InvoiceService.get_invoices_with_filters_and_permissions(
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
        
    return invoices



@router.get("/invoices/{invoice_id}", response_model=InvoiceResponse)
async def read_invoice(
    invoice_id: int, 
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_active_user)
):
    """获取发票详情"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "invoice", invoice_id, InvoiceModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    db_invoice = await InvoiceService.get_invoice(db, invoice_id=invoice_id)
    if db_invoice is None:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    return db_invoice



@router.put("/invoices/{invoice_id}")
async def update_invoice(
    invoice_id: int, 
    invoice_update: InvoiceUpdate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    # 检查数据权限
    user_type = getattr(current_user, '_user_type', 'crm')
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "invoice", invoice_id, InvoiceModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 处理 assigned_to 逻辑
    invoice_update_dict = invoice_update.dict(exclude_unset=True)
    if 'assigned_to' in invoice_update_dict:
        assigned_to = invoice_update_dict['assigned_to']
        # 权限检查：普通用户只能将发票分配给自己
        if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
            raise HTTPException(status_code=403, detail="普通用户只能将发票分配给自己")
    
    db_invoice = await InvoiceService.update_invoice(db=db, invoice_id=invoice_id, invoice_update=invoice_update)
    if db_invoice is None:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    return db_invoice




@router.delete("/invoices/{invoice_id}")
async def delete_invoice(
    invoice_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    # 检查数据权限
    user_type = getattr(current_user, '_user_type', 'crm')
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "invoice", invoice_id, InvoiceModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    result = await InvoiceService.delete_invoice(db=db, invoice_id=invoice_id)
    if not result:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return {"message": "Invoice deleted successfully"}


@router.get("/invoices-total-amount/", response_model=float)
async def get_invoices_total_amount(
    status: Optional[str] = Query(None, description="按状态统计"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取发票总金额"""
    total = await InvoiceService.get_invoice_total_amount(db, status=status)
    return total