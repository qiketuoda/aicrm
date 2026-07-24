"""文件存储数据模型校验"""

from pydantic import BaseModel
from typing import Optional
from datetime import datetime

# 基础文件存储模型
class FileStorageBase(BaseModel):
    user_id: str
    storage_path: str
    original_name: str
    file_size: int
    file_type: str
    description: Optional[str] = None


class FileStorageCreate(FileStorageBase):
    """创建文件存储模型"""
    pass


class FileStorageUpdate(BaseModel):
    """更新文件存储模型"""
    description: Optional[str] = None


class FileStorageInDBBase(FileStorageBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class FileStorage(FileStorageInDBBase):
    """文件存储响应模型"""
    pass


class FileStorageResponse(BaseModel):
    """文件存储响应模型"""
    code: int = 200
    message: str = "success"
    data: FileStorageInDBBase


class FileStorageListResponse(BaseModel):
    """文件存储列表响应模型"""
    code: int = 200
    message: str = "success"
    data: list[FileStorageInDBBase]