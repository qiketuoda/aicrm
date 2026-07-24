"""
发票数据校验模型 (schemas)
"""

from typing import List, Optional
from datetime import date,datetime
from pydantic import BaseModel
from app.schemas.customers import Customer
from app.schemas.contracts import ContractBase
from app.schemas.users import User


class InvoiceBase(BaseModel):
    invoice_number: Optional[str] = None
    amount: Optional[float] = None
    currency: Optional[str] = "CNY"
    issue_date: Optional[date] = None
    due_date: Optional[date] = None
    customer_id: int
    contract_id: Optional[int] = None
    order_id: Optional[int] = None
    assigned_to: Optional[int] = None
    invoice_type: Optional[str] = "normal"  # 发票类型
    status: Optional[str] = "draft"
    notes: Optional[str] = None

class InvoiceCreate(BaseModel):
    invoice_number: str
    amount: float
    currency: Optional[str] = "CNY"
    issue_date: date
    due_date: Optional[date] = None
    customer_id: int
    contract_id: Optional[int] = None
    order_id: Optional[int] = None
    assigned_to: Optional[int] = None
    invoice_type: Optional[str] = "normal"
    status: Optional[str] = "draft"
    notes: Optional[str] = None

class InvoiceUpdate(BaseModel):
    invoice_number: Optional[str] = None
    amount: Optional[float] = None
    currency: Optional[str] = "CNY"
    issue_date: Optional[date] = None
    due_date: Optional[date] = None
    customer_id: Optional[int] = None
    contract_id: Optional[int] = None
    order_id: Optional[int] = None
    assigned_to: Optional[int] = None
    invoice_type: Optional[str] = "normal"
    status: Optional[str] = "draft"
    notes: Optional[str] = None

class InvoiceInDBBase(InvoiceBase):
    id: int
    created_at: datetime  # 改为 datetime 类型
    updated_at: datetime  # 改为 datetime 类型
    
    class Config:
        from_attributes = True

class Invoice(InvoiceInDBBase):
    customer: Optional[Customer] = None
    contract: Optional[ContractBase] = None
    owner: Optional[User] = None

class InvoiceResponse(InvoiceBase):
    id: int
    created_at: datetime
    updated_at: datetime
    # 平铺模式：直接包含关联字段的名称
    customer_name: Optional[str] = None
    contract_name: Optional[str] = None
    owner_username: Optional[str] = None