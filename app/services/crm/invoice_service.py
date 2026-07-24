"""
发票服务层
"""

from typing import List, Optional, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func
from sqlalchemy.orm import selectinload
from app.models.invoices import Invoice
from app.schemas.invoices import InvoiceCreate, InvoiceUpdate,InvoiceResponse
from datetime import datetime


class InvoiceService:
    @staticmethod
    def _to_invoice_response(invoice: Any, customer_name: Any = None, contract_name: Any = None, owner_username: Any = None) -> InvoiceResponse:
        """将 Invoice ORM 对象转换为 InvoiceResponse 平铺格式"""
        return InvoiceResponse(
            id=getattr(invoice, 'id'),
            invoice_number=getattr(invoice, 'invoice_number'),
            amount=float(getattr(invoice, 'amount') or 0),
            currency=getattr(invoice, 'currency') or "CNY",
            issue_date=getattr(invoice, 'issue_date'),
            due_date=getattr(invoice, 'due_date'),
            customer_id=getattr(invoice, 'customer_id'),
            contract_id=getattr(invoice, 'contract_id'),
            order_id=getattr(invoice, 'order_id'),
            invoice_type=getattr(invoice, 'invoice_type') or "normal",
            assigned_to=getattr(invoice, 'assigned_to'),
            status=getattr(invoice, 'status') or "draft",
            notes=getattr(invoice, 'notes'),
            created_at=getattr(invoice, 'created_at'),
            updated_at=getattr(invoice, 'updated_at'),
            customer_name=customer_name,
            contract_name=contract_name,
            owner_username=owner_username
        )

    @staticmethod
    async def get_invoices(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[InvoiceResponse]:
        result = await db.execute(
            select(Invoice)
            .options(selectinload(Invoice.customer))
            .options(selectinload(Invoice.contract))
            .options(selectinload(Invoice.order))
            .options(selectinload(Invoice.owner))
            .offset(skip).limit(limit)
        )
        invoices = result.scalars().all()
        
        # 转换为平铺格式
        flat_invoices = []
        for invoice in invoices:
            customer_name = getattr(invoice.customer, 'customer_name', None) if invoice.customer else None
            contract_name = getattr(invoice.contract, 'contract_name', None) if invoice.contract else None
            owner_username = getattr(invoice.owner, 'username', None) if invoice.owner else None
            
            flat_invoice = InvoiceService._to_invoice_response(invoice, customer_name, contract_name, owner_username)
            flat_invoices.append(flat_invoice)
        
        return flat_invoices

    @staticmethod
    async def get_invoice(db: AsyncSession, invoice_id: int) -> Optional[InvoiceResponse]:
        result = await db.execute(
            select(Invoice)
            .options(selectinload(Invoice.customer))
            .options(selectinload(Invoice.contract))
            .options(selectinload(Invoice.order))
            .options(selectinload(Invoice.owner))
            .where(Invoice.id == invoice_id)
        )
        invoice = result.scalar_one_or_none()
        
        if invoice:
            customer_name = getattr(invoice.customer, 'customer_name', None) if invoice.customer else None
            contract_name = getattr(invoice.contract, 'contract_name', None) if invoice.contract else None
            owner_username = getattr(invoice.owner, 'username', None) if invoice.owner else None
            
            return InvoiceService._to_invoice_response(invoice, customer_name, contract_name, owner_username)
        
        return None

    @staticmethod
    async def create_invoice(db: AsyncSession, invoice: InvoiceCreate, assigned_to: Optional[int] = None) -> InvoiceResponse:
        # 检查发票号是否已存在
        existing_invoice = await db.execute(
            select(Invoice).where(Invoice.invoice_number == invoice.invoice_number)
        )
        if existing_invoice.scalar_one_or_none():
            raise ValueError(f"发票号 {invoice.invoice_number} 已存在")
        
        # 将InvoiceCreate对象转换为字典，排除未设置的字段
        invoice_data = invoice.dict(exclude_unset=True)
        
        # 确保必需字段有默认值
        if 'status' not in invoice_data or invoice_data['status'] is None:
            invoice_data['status'] = 'pending'
        if 'currency' not in invoice_data or invoice_data['currency'] is None:
            invoice_data['currency'] = 'CNY'
        if 'created_at' not in invoice_data or invoice_data['created_at'] is None:
            invoice_data['created_at'] = datetime.utcnow()
        if 'updated_at' not in invoice_data or invoice_data['updated_at'] is None:
            invoice_data['updated_at'] = datetime.utcnow()
        
        # 排除assigned_to字段，避免重复传参
        invoice_data_clean = {k: v for k, v in invoice_data.items() if k not in ['assigned_to']}
        
        # 创建发票对象
        db_invoice = Invoice(**invoice_data_clean)
        
        # 设置assigned_to
        if assigned_to is not None:
            setattr(db_invoice, 'assigned_to', assigned_to)
        
        db.add(db_invoice)
        
        try:
            await db.commit()
            # 刷新对象以获取ID和其他自动生成的字段
            await db.refresh(db_invoice)
            
            # 重新查询以获取带有预加载关联对象的发票
            result = await db.execute(
                select(Invoice)
                .options(selectinload(Invoice.customer))
                .options(selectinload(Invoice.contract))
                .options(selectinload(Invoice.order))
                .options(selectinload(Invoice.owner))
                .where(Invoice.id == db_invoice.id)
            )
            invoice_with_relations = result.scalar_one_or_none()
            
            # 转换为平铺格式
            customer_name = getattr(getattr(invoice_with_relations, 'customer', None), 'customer_name', None)
            contract_name = getattr(getattr(invoice_with_relations, 'contract', None), 'contract_name', None)
            owner_username = getattr(getattr(invoice_with_relations, 'owner', None), 'username', None)
            
            return InvoiceService._to_invoice_response(invoice_with_relations, customer_name, contract_name, owner_username)
        except Exception as e:
            await db.rollback()
            raise e

    @staticmethod
    async def update_invoice(db: AsyncSession, invoice_id: int, invoice_update: InvoiceUpdate) -> Optional[InvoiceResponse]:
        # 获取发票，预加载关联对象
        result = await db.execute(
            select(Invoice)
            .options(selectinload(Invoice.customer))
            .options(selectinload(Invoice.contract))
            .options(selectinload(Invoice.order))
            .options(selectinload(Invoice.owner))
            .where(Invoice.id == invoice_id)
        )
        db_invoice = result.scalar_one_or_none()
        
        if db_invoice:
            # 更新发票字段
            update_data = invoice_update.dict(exclude_unset=True)
            for key, value in update_data.items():
                setattr(db_invoice, key, value)
            
            setattr(db_invoice, 'updated_at', datetime.utcnow())
            
            try:
                await db.commit()
                await db.refresh(db_invoice)
            except Exception as e:
                await db.rollback()
                raise e
        
        if db_invoice:
            # 转换为平铺格式
            customer_name = getattr(db_invoice.customer, 'customer_name', None) if db_invoice.customer else None
            contract_name = getattr(db_invoice.contract, 'contract_name', None) if db_invoice.contract else None
            owner_username = getattr(db_invoice.owner, 'username', None) if db_invoice.owner else None
            
            return InvoiceService._to_invoice_response(db_invoice, customer_name, contract_name, owner_username)
        
        return None

    @staticmethod
    async def delete_invoice(db: AsyncSession, invoice_id: int) -> bool:
        result = await db.execute(select(Invoice).where(Invoice.id == invoice_id))
        db_invoice = result.scalar_one_or_none()
        
        if db_invoice:
            try:
                await db.delete(db_invoice)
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
            # 在发票编号、备注等字段中搜索
            search_filter = or_(
                Invoice.invoice_number.contains(search_term),
                Invoice.notes.contains(search_term)  # 修正：使用notes而不是remarks
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(Invoice.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Invoice.created_at <= end_datetime)
        return query
    
    @staticmethod
    async def apply_status_filter(query, status: str):
        """应用状态过滤器"""
        if status:
            query = query.where(Invoice.status == status)
        return query
    
    @staticmethod
    async def apply_amount_range_filter(query, min_amount: Optional[float] = None, max_amount: Optional[float] = None):
        """应用金额范围过滤器"""
        if min_amount is not None:
            query = query.where(Invoice.amount >= min_amount)
        if max_amount is not None:
            query = query.where(Invoice.amount <= max_amount)
        return query
    
    @staticmethod
    async def get_invoices_with_filters_and_permissions(db: AsyncSession, skip: int = 0, limit: int = 100, 
                                 search: Optional[str] = None,
                                 start_date: Optional[str] = None, 
                                 end_date: Optional[str] = None,
                                 status: Optional[str] = None,
                                 min_amount: Optional[float] = None,
                                 max_amount: Optional[float] = None,
                                 current_user: Optional[object] = None,
                                 user_type: Optional[str] = None) -> List[InvoiceResponse]:
        """获取带过滤条件和权限控制的发票列表，预加载关联对象"""
        from app.services.admin.permission_service import FineGrainedPermissionService
        from app.models.invoices import Invoice as InvoiceModel
        
        # 构建基础查询
        query = select(Invoice)
        
        # 应用各种过滤条件
        if search:
            query = await InvoiceService.apply_search_filter(query, search)
        if start_date or end_date:
            query = await InvoiceService.apply_date_range_filter(query, start_date, end_date)
        if status:
            query = await InvoiceService.apply_status_filter(query, status)
        if min_amount is not None or max_amount is not None:
            query = await InvoiceService.apply_amount_range_filter(query, min_amount, max_amount)
        
        # 预加载关联对象
        query = query.options(selectinload(Invoice.customer))
        query = query.options(selectinload(Invoice.contract))
        query = query.options(selectinload(Invoice.order))
        query = query.options(selectinload(Invoice.owner))
        
        # 应用数据范围过滤
        if current_user:
            user_type = user_type or getattr(current_user, '_user_type', 'crm')
            query = await FineGrainedPermissionService.filter_by_data_scope(
                query, getattr(current_user, 'id', 0), "invoice", InvoiceModel, user_type
            )
        
        # 执行查询
        result = await db.execute(
            query
            .offset(skip).limit(limit)
        )
        invoices = result.scalars().all()
        
        # 转换为平铺格式
        flat_invoices = []
        for invoice in invoices:
            customer_name = getattr(invoice.customer, 'customer_name', None) if invoice.customer else None
            contract_name = getattr(invoice.contract, 'contract_name', None) if invoice.contract else None
            owner_username = getattr(invoice.owner, 'username', None) if invoice.owner else None
            
            flat_invoice = InvoiceService._to_invoice_response(invoice, customer_name, contract_name, owner_username)
            flat_invoices.append(flat_invoice)
        
        return flat_invoices

    # 新增功能：根据客户ID筛选发票
    @staticmethod
    async def get_invoices_by_customer(db: AsyncSession, customer_id: int, skip: int = 0, limit: int = 100) -> List[InvoiceResponse]:
        result = await db.execute(
            select(Invoice)
            .options(selectinload(Invoice.customer))
            .options(selectinload(Invoice.contract))
            .options(selectinload(Invoice.order))
            .options(selectinload(Invoice.owner))
            .where(Invoice.customer_id == customer_id)
            .offset(skip).limit(limit)
        )
        invoices = result.scalars().all()
        
        # 转换为平铺格式
        flat_invoices = []
        for invoice in invoices:
            customer_name = getattr(invoice.customer, 'customer_name', None) if invoice.customer else None
            contract_name = getattr(invoice.contract, 'contract_name', None) if invoice.contract else None
            owner_username = getattr(invoice.owner, 'username', None) if invoice.owner else None
            
            flat_invoice = InvoiceService._to_invoice_response(invoice, customer_name, contract_name, owner_username)
            flat_invoices.append(flat_invoice)
        
        return flat_invoices

    # 新增功能：根据状态筛选发票
    @staticmethod
    async def get_invoices_by_status(db: AsyncSession, status: str, skip: int = 0, limit: int = 100) -> List[InvoiceResponse]:
        result = await db.execute(
            select(Invoice)
            .options(selectinload(Invoice.customer))
            .options(selectinload(Invoice.contract))
            .options(selectinload(Invoice.order))
            .options(selectinload(Invoice.owner))
            .where(Invoice.status == status)
            .offset(skip).limit(limit)
        )
        invoices = result.scalars().all()
        
        # 转换为平铺格式
        flat_invoices = []
        for invoice in invoices:
            customer_name = getattr(invoice.customer, 'customer_name', None) if invoice.customer else None
            contract_name = getattr(invoice.contract, 'contract_name', None) if invoice.contract else None
            owner_username = getattr(invoice.owner, 'username', None) if invoice.owner else None
            
            flat_invoice = InvoiceService._to_invoice_response(invoice, customer_name, contract_name, owner_username)
            flat_invoices.append(flat_invoice)
        
        return flat_invoices

    # 新增功能：统计发票总金额
    @staticmethod
    async def get_invoice_total_amount(db: AsyncSession, status: Optional[str] = None) -> float:
        if status:
            stmt = select(func.sum(Invoice.amount)).where(Invoice.status == status)
        else:
            stmt = select(func.sum(Invoice.amount))
        
        result = await db.execute(stmt)
        total = result.scalar_one_or_none()
        return float(total) if total else 0.0
    

    @staticmethod
    async def apply_search_filter(query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在发票编号、备注等字段中搜索
            search_filter = or_(
                Invoice.invoice_number.contains(search_term),
                Invoice.notes.contains(search_term)  # 修正：使用notes而不是remarks
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(Invoice.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Invoice.created_at <= end_datetime)
        return query
    
    @staticmethod
    async def apply_status_filter(query, status: str):
        """应用状态过滤器"""
        if status:
            query = query.where(Invoice.status == status)
        return query
    
    @staticmethod
    async def apply_amount_range_filter(query, min_amount: Optional[float] = None, max_amount: Optional[float] = None):
        """应用金额范围过滤器"""
        if min_amount is not None:
            query = query.where(Invoice.amount >= min_amount)
        if max_amount is not None:
            query = query.where(Invoice.amount <= max_amount)
        return query
    
    @staticmethod
    async def get_invoices_with_filters_and_permissions(db: AsyncSession, skip: int = 0, limit: int = 100, 
                                 search: Optional[str] = None,
                                 start_date: Optional[str] = None, 
                                 end_date: Optional[str] = None,
                                 status: Optional[str] = None,
                                 min_amount: Optional[float] = None,
                                 max_amount: Optional[float] = None,
                                 current_user: Optional[object] = None,
                                 user_type: Optional[str] = None) -> List[Invoice]:
        """获取带过滤条件和权限控制的发票列表，预加载关联对象"""
        from app.services.admin.permission_service import FineGrainedPermissionService
        from app.models.invoices import Invoice as InvoiceModel
        
        # 构建基础查询
        query = select(Invoice)
        
        # 应用各种过滤条件
        if search:
            query = await InvoiceService.apply_search_filter(query, search)
        if start_date or end_date:
            query = await InvoiceService.apply_date_range_filter(query, start_date, end_date)
        if status:
            query = await InvoiceService.apply_status_filter(query, status)
        if min_amount is not None or max_amount is not None:
            query = await InvoiceService.apply_amount_range_filter(query, min_amount, max_amount)
        
        # 预加载关联对象
        query = query.options(selectinload(Invoice.customer))
        query = query.options(selectinload(Invoice.contract))
        query = query.options(selectinload(Invoice.order))
        query = query.options(selectinload(Invoice.owner))
        
        # 应用数据范围过滤
        if current_user:
            user_type = user_type or getattr(current_user, '_user_type', 'crm')
            query = await FineGrainedPermissionService.filter_by_data_scope(
                query, getattr(current_user, 'id', 0), "invoice", InvoiceModel, user_type
            )
        
        # 执行查询
        result = await db.execute(
            query
            .offset(skip).limit(limit)
        )
        return list(result.scalars().all())