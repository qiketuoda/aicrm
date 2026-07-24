"""操作日志数据模型校验"""

from pydantic import BaseModel
from typing import Optional
from datetime import datetime

# 操作日志相关模型
class AdminOperationLogBase(BaseModel):
    user_id: int
    username: str
    operation: str
    module: str
    description: str
    request_method: str
    request_url: str
    request_params: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    status_code: int
    duration: Optional[int] = None

class AdminOperationLogCreate(AdminOperationLogBase):
    pass

class AdminOperationLogUpdate(AdminOperationLogBase):
    pass

class AdminOperationLogInDBBase(AdminOperationLogBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class AdminOperationLog(AdminOperationLogInDBBase):
    pass