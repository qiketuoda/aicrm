"""部门数据模型校验"""

from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

# 部门相关模型
class DepartmentBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    parent_id: Optional[int] = None
    order: int = 0
    is_active: bool = True

class DepartmentCreate(DepartmentBase):
    pass

class DepartmentUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    parent_id: Optional[int] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None

class DepartmentInDBBase(DepartmentBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class Department(DepartmentInDBBase):
    # 包含子部门
    children: List["Department"] = []

# 更新前向引用
Department.model_rebuild()