"""管理员角色、权限、菜单数据模型校验"""

from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

# 权限相关模型
class AdminPermissionBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    resource: str
    action: str
    is_active: bool = True

class AdminPermissionCreate(AdminPermissionBase):
    pass

class AdminPermissionUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    resource: Optional[str] = None
    action: Optional[str] = None
    is_active: Optional[bool] = None

class AdminPermissionInDBBase(AdminPermissionBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class AdminPermission(AdminPermissionInDBBase):
    pass

# 角色相关模型
class AdminRoleBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    is_active: bool = True

class AdminRoleCreate(AdminRoleBase):
    pass

class AdminRoleUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None

class AdminRoleInDBBase(AdminRoleBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class AdminRole(AdminRoleInDBBase):
    permissions: List[AdminPermission] = []

# # 菜单相关模型
# class AdminMenuBase(BaseModel):
#     name: str
#     code: str
#     path: str
#     component: Optional[str] = None
#     icon: Optional[str] = None
#     parent_id: Optional[int] = None
#     order: int = 0
#     is_active: bool = True

# class AdminMenuCreate(AdminMenuBase):
#     pass

# class AdminMenuUpdate(AdminMenuBase):
#     name: Optional[str] = None
#     code: Optional[str] = None
#     path: Optional[str] = None

# class AdminMenuInDBBase(AdminMenuBase):
#     id: int
#     created_at: datetime
#     updated_at: datetime

#     class Config:
#         from_attributes = True

# class AdminMenu(AdminMenuInDBBase):
#     # 包含子菜单
#     children: List["AdminMenu"] = []
    
#     class Config:
#         from_attributes = True

# # 更新前向引用
# AdminMenu.model_rebuild()