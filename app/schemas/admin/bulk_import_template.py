# app/schemas/bulk_import_template.py
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import ConfigDict


class FieldDefinition(BaseModel):
    """字段定义"""
    name: str  # 字段显示名称
    code: str  # 字段编码
    data_type: str  # 数据类型 (string, integer, float, date, boolean等)
    is_required: bool = False  # 是否必填
    description: Optional[str] = None  # 字段说明
    default_value: Optional[Any] = None  # 默认值
    validation_rule: Optional[str] = None  # 验证规则（正则表达式等）

class BulkImportTemplateBase(BaseModel):
    name: str
    code: str
    entity_type: str
    description: Optional[str] = None
    field_config: List[FieldDefinition]
    is_active: bool = True

class BulkImportTemplateCreate(BulkImportTemplateBase):
    pass

class BulkImportTemplateUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    entity_type: Optional[str] = None
    description: Optional[str] = None
    field_config: Optional[List[FieldDefinition]] = None
    is_active: Optional[bool] = None

class BulkImportTemplateInDB(BulkImportTemplateBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        model_config = ConfigDict(from_attributes=True)

class BulkImportTemplateResponse(BulkImportTemplateInDB):
    pass