"""导入模板数据模型"""
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class BulkImportTemplate(Base):
    """
    批量导入模板配置模型
    """
    __tablename__ = "bulk_import_templates"
    
    id = Column(Integer, primary_key=True, index=True)
    # 模板名称
    name = Column(String(100), nullable=False)
    # 模板编码（唯一标识）
    code = Column(String(50), unique=True, index=True, nullable=False)
    # 对应的实体类型（如：customer, user, department等）
    entity_type = Column(String(50), nullable=False)
    # 描述信息
    description = Column(Text)
    # 字段配置（JSON格式存储字段定义）
    field_config = Column(JSON, nullable=False)
    # 是否启用
    is_active = Column(Boolean, default=True)
    # 创建时间
    created_at = Column(DateTime, default=datetime.utcnow)
    # 更新时间
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def __repr__(self):
        return f"<BulkImportTemplate(id={self.id}, name='{self.name}', entity_type='{self.entity_type}')>"