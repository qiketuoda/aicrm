"""
订单数据校验模型 (schemas)
"""

from typing import List, Optional
from datetime import date,datetime
from pydantic import BaseModel
from app.schemas.customers import Customer
from app.schemas.users import User
from app.schemas.contacts import Contact

# 订单项基础模型
class OrderItemBase(BaseModel):
    product_id: int
    quantity: int
    unit_price: float

class OrderItemCreate(OrderItemBase):
    pass

class OrderItemUpdate(OrderItemBase):
    pass

class OrderItemInDBBase(OrderItemBase):
    id: int
    order_id: int
    total_price: float
    
    class Config:
        from_attributes = True

class OrderItem(OrderItemInDBBase):
    pass

# 订单基础模型
class OrderBase(BaseModel):
    order_number: Optional[str] = None
    description: Optional[str] = None
    amount: Optional[float] = None
    currency: Optional[str] = "CNY"
    order_date: Optional[date] = None
    expected_delivery_date: Optional[date] = None
    actual_delivery_date: Optional[date] = None
    customer_id: Optional[int] = None
    contact_id: Optional[int] = None
    contract_id: Optional[int] = None
    assigned_to: Optional[int] = None
    status: Optional[str] = "pending"

class OrderCreate(OrderBase):
    order_number: Optional[str] = None
    order_date: Optional[date] = None
    customer_id: Optional[int] = None  # 修改为可选字段
    contract_id: Optional[int] = None  # 修改为可选字段
    contact_id: Optional[int] = None

class OrderUpdate(OrderBase):
    order_number: Optional[str] = None
    order_date: Optional[date] = None
    customer_id: Optional[int] = None
    contract_id: Optional[int] = None
    contact_id: Optional[int] = None


class OrderInDBBase(OrderBase):
    id: int
    created_at: datetime  # 改为 datetime 类型
    updated_at: datetime  # 改为 datetime 类型
    
    class Config:
        from_attributes = True

from app.schemas.contracts import ContractResponseData as Contract

class Order(OrderInDBBase):
    # 添加关联属性
    customer: Optional[Customer] = None
    contract: Optional[Contract] = None
    contact: Optional[Contact] = None
    owner: Optional[User] = None
    

# 订单响应模型（包含关联字段的平铺结构）
class OrderResponse(OrderInDBBase):
    # 关联字段的平铺数据
    customer_name: Optional[str] = None
    customer_type: Optional[str] = None
    customer_industry: Optional[str] = None
    contract_number: Optional[str] = None
    contract_name: Optional[str] = None
    contract_amount: Optional[float] = None
    contract_status: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    owner_username: Optional[str] = None