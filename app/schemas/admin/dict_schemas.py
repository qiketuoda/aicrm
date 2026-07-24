"""系统字典管理数据模式"""

from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime

class DictionaryItemBase(BaseModel):
    category: str
    key: str
    value: str
    description: Optional[str] = ""
    sort_order: Optional[int] = 0
    is_active: Optional[bool] = True
    extra_data: Optional[Dict[str, Any]] = None

class DictionaryItemCreate(DictionaryItemBase):
    pass

class DictionaryItemUpdate(BaseModel):
    category: Optional[str] = None
    key: Optional[str] = None
    value: Optional[str] = None
    description: Optional[str] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None
    extra_data: Optional[Dict[str, Any]] = None

class DictionaryItem(DictionaryItemBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True