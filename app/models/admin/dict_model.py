"""字典管理模型"""

from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text, JSON
from datetime import datetime
from app.database import Base

class SystemDictionary(Base):
    """系统字典模型 - 用于存储所有枚举值和配置项"""
    __tablename__ = "system_dictionaries"
    
    id = Column(Integer, primary_key=True, index=True)
    category = Column(String(50), index=True, comment="字典分类标识")
    key = Column(String(100), index=True, comment="字典键")
    value = Column(String(200), comment="字典值")
    description = Column(Text, comment="描述信息")
    sort_order = Column(Integer, default=0, comment="排序")
    is_active = Column(Boolean, default=True, comment="是否启用")
    extra_data = Column(JSON, nullable=True, comment="扩展数据")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 常用分类标识常量
    CATEGORY_INDUSTRY = "industry"  # 行业分类
    CATEGORY_COMPANY_SIZE = "company_size"  # 公司规模
    CATEGORY_OPPORTUNITY_STAGE = "opportunity_stage"  # 商机阶段
    CATEGORY_LEAD_LEVEL = "lead_level"  # 线索级别
    CATEGORY_LEAD_SOURCE = "lead_source"  # 线索来源
    CATEGORY_LEAD_STATUS = "lead_status"  # 线索状态
    CATEGORY_CONTRACT_STATUS = "contract_status"  # 合同状态
    CATEGORY_GENDER = "gender"  # 性别