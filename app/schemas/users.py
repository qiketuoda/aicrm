"""用户数据模型校验"""
# 用户Schema

from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime

# 基础用户模型
class UserBase(BaseModel):
    user_id: Optional[str] = None # 字符串形式的用户ID，用于前端展示
    username: str
    email:  Optional[str] = None
    full_name: Optional[str] = None
    department: Optional[str] = None
    position: Optional[str] = None
    is_active: bool = True
    user_type: str = "crm"
    is_superuser: bool = False
    is_admin: bool = False  # 添加is_admin字段
    phone: Optional[str] = None  # 添加手机号字段
    # 企业微信相关字段
    wechat_work_id: Optional[str] = None
    dingtalk_id: Optional[str] = None
    # TRAE 企业版身份字段
    trae_enterprise_id: Optional[str] = None  # TRAE企业版用户ID
    trae_enterprise_email: Optional[str] = None  # TRAE企业版绑定邮箱
    # Workbuddy(CodeBuddy) 企业版身份字段
    codebuddy_enterprise_id: Optional[str] = None  # Workbuddy企业版用户ID
    codebuddy_enterprise_email: Optional[str] = None  # Workbuddy企业版绑定邮箱
    # 扩展数据字段
    extra_data: Optional[Dict[str, Any]] = None


class UserCreate(UserBase):
    password: str


class UserUpdate(UserBase):
    id: Optional[int] = None
    password: Optional[str] = None


class UserInDBBase(UserBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class User(UserInDBBase):
    pass


class UserInDB(UserInDBBase):
    hashed_password: str

