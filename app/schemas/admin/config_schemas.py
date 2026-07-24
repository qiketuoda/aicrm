from pydantic import BaseModel
from typing import Optional, Any

class ConfigItem(BaseModel):
    key: str
    value: Optional[str] = None
    default_value: Optional[str] = None
    description: Optional[str] = None
    is_sensitive: bool = False
    category: Optional[str] = None

class ConfigUpdate(BaseModel):
    key: str
    value: str

class ConfigListResponse(BaseModel):
    items: list[ConfigItem]