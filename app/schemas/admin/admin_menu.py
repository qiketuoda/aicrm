"""管理员菜单数据模型校验"""

from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime



# 菜单相关模型
class AdminMenuBase(BaseModel):
    name: str
    code: str
    path: str
    component: Optional[str] = None
    icon: Optional[str] = None
    parent_id: Optional[int] = None
    order: int = 0
    is_active: bool = True
    user_type: str = "admin"
    source: str = "api"  # 菜单来源: code/api
    is_editable: bool = True
    is_deletable: bool = True
    redirect: Optional[str] = None
    hidden: bool = False
    title_en: Optional[str] = None
    title_zh: Optional[str] = None

class AdminMenuCreate(AdminMenuBase):
    pass

class AdminMenuUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    path: Optional[str] = None
    component: Optional[str] = None
    icon: Optional[str] = None
    parent_id: Optional[int] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None
    user_type: Optional[str] = None
    source: Optional[str] = None
    is_editable: Optional[bool] = None
    is_deletable: Optional[bool] = None
    redirect: Optional[str] = None
    hidden: Optional[bool] = None
    title_en: Optional[str] = None
    title_zh: Optional[str] = None


class AdminMenuInDBBase(AdminMenuBase):
    id: int
    created_by: Optional[int] = None
    updated_by: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# 用于API响应的菜单模型，避免直接暴露SQLAlchemy关系
class AdminMenuResponse(AdminMenuInDBBase):
    # 不直接使用SQLAlchemy关系属性，而是使用普通列表
    children: List["AdminMenuResponse"] = []

# 更新前向引用
AdminMenuResponse.model_rebuild()