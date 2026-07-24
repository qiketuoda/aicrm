"""联系人数据模型"""
# 联系人模型

from sqlalchemy import (Column, Integer, 
                        String, DateTime, 
                        Boolean, Text, 
                        ForeignKey, Numeric, 
                        JSON
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Contact(Base):
    """联系人模型"""
    __tablename__ = "contacts"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), index=True)
    email = Column(String(100), index=True)
    phone = Column(String(20))
    mobile = Column(String(20))
    job_title = Column(String(100))
    department = Column(String(50))
    birthday = Column(DateTime)
    notes = Column(Text)
    customer_id = Column(Integer, ForeignKey("customers.id"))
    assigned_to = Column(Integer, ForeignKey("users.id"))  # 恢复外键约束
    is_primary = Column(Boolean, default=False)  # 是否为主要联系人
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True)
    
    # 关联关系
    customer = relationship("Customer", back_populates="contacts")
    owner = relationship("User", back_populates="contacts")
    opportunities = relationship("Opportunity", back_populates="contact")
    follow_ups = relationship("FollowUp", back_populates="contact")
    contracts = relationship("Contract", back_populates="contact")  # 添加合同关联关系
    orders = relationship("Order", back_populates="contact")

    # 新增：联系人与商机的多对多关系
    opportunities_multi = relationship("Opportunity", secondary="opportunity_contacts", back_populates="contacts")
    
    # 新增：联系人与跟进记录的多对多关系
    follow_ups_multi = relationship("FollowUp", secondary="followup_contacts", back_populates="contacts")
    
    # 新增：联系人与合同的多对多关系
    contracts_multi = relationship("Contract", secondary="contract_contacts", back_populates="contacts")