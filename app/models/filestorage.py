from sqlalchemy import (
    Column, Integer, 
    String, Text, 
    DateTime,ForeignKey)
from datetime import datetime
from app.database import Base
from sqlalchemy.orm import relationship






class FileStorage(Base):
    """通用文件存储模型"""
    __tablename__ = "file_storages"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(50), ForeignKey("users.user_id"), comment="文件所有者ID")
    storage_path = Column(String(500), unique=True, comment="存储路径")
    original_name = Column(String(200), comment="原始文件名")
    file_size = Column(Integer, comment="文件大小(字节)")
    file_type = Column(String(100), comment="文件类型")
    description = Column(Text, nullable=True, comment="文件描述")
    created_at = Column(DateTime, default=datetime.utcnow, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, comment="更新时间")
    
    # 关联关系
    owner = relationship("User", backref="files")