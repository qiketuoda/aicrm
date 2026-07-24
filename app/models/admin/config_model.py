"""系统配置管理模型"""

# from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text, JSON
# from sqlalchemy.orm import relationship
# from datetime import datetime
# from app.database import Base



# 配置管理的数据模型，暂不启用，只使用系统环境变量.env获取的
# class SystemConfig(Base):
#     """系统配置模型 - 用于存储系统配置项"""
#     __tablename__ = "system_configs"
#     id = Column(Integer, primary_key=True, index=True)
#     key = Column(String(100), index=True, comment="配置项标识")
#     value = Column(Text, comment="配置项值")
#     description = Column(Text, comment="描述信息")
#     created_at = Column(DateTime, default=datetime.utcnow)
#     updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
#     encryption_key = Column(String(100), comment="加密密钥")


