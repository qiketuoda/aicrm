"""客户数据模型校验"""
# 客户Schema

from pydantic import BaseModel
from typing import Optional, Dict, Any,List
from datetime import datetime


# 客户模型
class CustomerBase(BaseModel):
    customer_name: str
    customer_type: Optional[str] = None
    industry: Optional[str] = None
    company_size: Optional[str] = None  # 规模等级
    total_size: Optional[int] = None  # 整体规模
    senior_three_size: Optional[int] = None  # 高三人数规模
    annual_revenue: Optional[float] = None
    website: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    zipcode: Optional[str] = None
    phone: Optional[str] = None
    fax: Optional[str] = None
    description: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool = True
    is_public: bool = False
    assigned_to_type: Optional[str] = None
    assigned_to: Optional[int] = None
    entered_public_at: Optional[datetime] = None
    # 扩展数据字段
    extra_data: Optional[Dict[str, Any]] = None
    # 客户子类型字段
    customer_subtype: Optional[str] = None
    # 客情状态字段
    relationship_status: Optional[str] = None


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(CustomerBase):
    is_active: Optional[bool] = True
    is_public: Optional[bool] = False
    entered_public_at: Optional[datetime] = None
    

class Customer(CustomerBase):
    id: int
    assigned_to: int
    assigned_to_type: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ImportResult(BaseModel):
    """
    批量导入结果模型
    """
    success_count: int
    fail_count: int
    total_count: int
    errors: List[Dict[str, Any]] = []
    data: List[Dict[str, Any]] = []

class ValidationResult(BaseModel):
    """
    数据验证结果模型
    """
    is_valid: bool
    total_count: int
    valid_count: int
    invalid_count: int
    errors: List[Dict[str, Any]] = []
    data: List[Dict[str, Any]] = []
# class Customer(CustomerInDBBase):
#     owner: Optional[User] = None