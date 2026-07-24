"""线索数据模型校验"""
# 线索Schema

from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime
from app.schemas.users import User

# 线索模型
class LeadBase(BaseModel):
    company: Optional[str] = None
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    lead_source: Optional[str] = None
    lead_status: str = "new"
    lead_score: Optional[int] = 0
    notes: Optional[str] = None
    # 扩展数据字段
    extra_data: Optional[Dict[str, Any]] = None


class LeadCreate(LeadBase):
    pass


class LeadUpdate(BaseModel):
    company: Optional[str] = None
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    lead_source: Optional[str] = None
    lead_status: Optional[str] = None
    lead_score: Optional[int] = None
    notes: Optional[str] = None
    extra_data: Optional[Dict[str, Any]] = None
    is_converted: Optional[bool] = None
    converted_customer_id: Optional[int] = None


class LeadInDBBase(LeadBase):
    id: int
    assigned_to: Optional[int] = None
    is_converted: bool = False
    converted_customer_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class Lead(LeadInDBBase):
    owner: Optional[User] = None