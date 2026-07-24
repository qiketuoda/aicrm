"""
产品数据校验模型 (schemas)
"""

from typing import Optional, Dict, Any
from datetime import date, datetime
from pydantic import BaseModel
from app.schemas.users import User

# 产品基础模型
class ProductBase(BaseModel):
    product_code: Optional[str] = None
    name: str
    description: Optional[str] = None
    assigned_to: Optional[int] = None
    extra_data: Optional[Dict[str, Any]] = None
    category: Optional[str] = None
    brand: Optional[str] = None
    unit: Optional[str] = None
    model: Optional[str] = None
    unit_price: float
    currency: Optional[str] = "CNY"
    stock_quantity: Optional[int] = 0
    min_stock_level: Optional[int] = 0
    created_at: Optional[date] = None
    updated_at: Optional[date] = None
    status: Optional[str] = "active"

class ProductCreate(BaseModel):
    product_code: str
    name: str
    description: Optional[str] = None
    assigned_to: Optional[int] = None
    extra_data: Optional[Dict[str, Any]] = None
    category: Optional[str] = None
    brand: Optional[str] = None
    unit: Optional[str] = None
    model: Optional[str] = None
    unit_price: float
    currency: Optional[str] = "CNY"
    stock_quantity: Optional[int] = 0
    min_stock_level: Optional[int] = 0
    status: Optional[str] = "active"

class ProductUpdate(ProductBase):
    pass

class ProductInDBBase(BaseModel):
    id: int
    product_code: Optional[str] = None
    name: str
    description: Optional[str] = None
    assigned_to: Optional[int] = None
    extra_data: Optional[Dict[str, Any]] = None
    category: Optional[str] = None
    brand: Optional[str] = None
    unit: Optional[str] = None
    model: Optional[str] = None
    unit_price: float
    currency: Optional[str] = "CNY"
    stock_quantity: Optional[int] = 0
    min_stock_level: Optional[int] = 0
    created_at: datetime
    updated_at: datetime
    status: Optional[str] = "active"
    
    class Config:
        from_attributes = True

class Product(ProductInDBBase):
    user: Optional[User] = None