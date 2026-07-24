"""线索数据模型"""
# 线索模型

from sqlalchemy import (Column, Integer, 
                        String, DateTime, 
                        Boolean, Text, 
                        ForeignKey, Numeric, 
                        JSON
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base
from app.common.constants import LeadConstants



class Lead(Base):
    """线索模型"""
    __tablename__ = "leads"
    
    id = Column(Integer, primary_key=True, index=True)
    company = Column(String(100), index=True)
    contact_name = Column(String(100), index=True)
    email = Column(String(100))
    phone = Column(String(20))
    website = Column(String(100))
    industry = Column(String(50))
    lead_source = Column(String(50))  # 线索来源
    lead_status = Column(String(20), default="new")  # 线索状态
    lead_score = Column(Integer, default=0)  # 线索评分
    notes = Column(Text)
    assigned_to = Column(Integer, ForeignKey("users.id"))  # 分配给哪个用户
    assigned_to_type=Column(String(20), default="crm") #'crm' 或 'admin'
    is_converted = Column(Boolean, default=False)  # 是否已转换为客户
    converted_customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)  # 转换后的客户ID
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True)
    
    # 关联关系
    owner = relationship("User", back_populates="leads")
    customer = relationship("Customer", back_populates="converted_from_lead")
    follow_ups = relationship("FollowUp", back_populates="lead")


    # 从常量模块获取定义，保持向后兼容
    LEAD_SOURCE_WEBSITE = LeadConstants.LEAD_SOURCE_WEBSITE
    LEAD_SOURCE_PHONE = LeadConstants.LEAD_SOURCE_PHONE
    LEAD_SOURCE_EMAIL = LeadConstants.LEAD_SOURCE_EMAIL
    LEAD_SOURCE_REFERRAL = LeadConstants.LEAD_SOURCE_REFERRAL
    LEAD_SOURCE_ADVERTISING = LeadConstants.LEAD_SOURCE_ADVERTISING
    LEAD_SOURCE_OTHER = LeadConstants.LEAD_SOURCE_OTHER
    
    # 所有线索来源列表
    LEAD_SOURCES = LeadConstants.LEAD_SOURCES
    
    # 线索状态常量
    LEAD_STATUS_NEW = LeadConstants.LEAD_STATUS_NEW
    LEAD_STATUS_CONTACTED = LeadConstants.LEAD_STATUS_CONTACTED
    LEAD_STATUS_QUALIFIED = LeadConstants.LEAD_STATUS_QUALIFIED
    LEAD_STATUS_UNQUALIFIED = LeadConstants.LEAD_STATUS_UNQUALIFIED
    
    # 所有线索状态列表
    LEAD_STATUSES = LeadConstants.LEAD_STATUSES