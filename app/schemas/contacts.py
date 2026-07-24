"""联系人数据模型校验"""
# 联系人Schema

from pydantic import BaseModel
from typing import Optional, Dict, Any,List
from datetime import datetime
from app.schemas.users import User
from app.schemas.customers import Customer

# 联系人模型
class ContactBase(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    mobile: Optional[str] = None
    job_title: Optional[str] = None
    department: Optional[str] = None
    birthday: Optional[datetime] = None
    notes: Optional[str] = None
    is_primary: bool = False
    # 扩展数据字段
    extra_data: Optional[Dict[str, Any]] = None


class ContactCreate(ContactBase):
    customer_id: Optional[int] = None


class ContactUpdate(ContactBase):
    customer_id: Optional[int] = None



class ContactInDBBase(ContactBase):
    id: int
    customer_id: Optional[int] = None
    assigned_to: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class Contact(ContactInDBBase):
    # 移除关系属性以避免懒加载问题
    # customer: Optional[Customer] = None
    # owner: Optional[User] = None
    pass

class ContactIdsRequest(BaseModel):
    """
    联系人ID列表请求模型
    """
    contact_ids: List[int] = []

    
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