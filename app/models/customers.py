"""客户数据模型"""
# 客户模型

from sqlalchemy import (Column, Integer, 
                        String, DateTime, 
                        Boolean, Text, 
                        ForeignKey, Numeric, 
                        JSON,Index
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base
from app.common.constants import CustomerConstants

class Customer(Base):
    """客户模型"""
    __tablename__ = "customers"
    
    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String(100), index=True)
    customer_type = Column(String(20), default='company') #增加客户类型字段，分为企业客户company和个人客户individual
    
    # 添加企业客户名称唯一约束
    __table_args__ = (
        Index('idx_company_customer_name', 'customer_name', unique=True, postgresql_where=(customer_type == 'company')),
    )
    industry = Column(String(50), nullable=True)
    company_size = Column(String(50), nullable=True)  # 公司规模等级 - 已改为字符串类型
    total_size = Column(Integer, nullable=True)  # 整体规模（手动填写）
    senior_three_size = Column(Integer, nullable=True)  # 高三人数规模
    annual_revenue = Column(Numeric(15, 2))  # 年收入
    website = Column(String(100))
    address = Column(String(200))
    city = Column(String(50))
    state = Column(String(50))
    country = Column(String(50))
    zipcode = Column(String(20))
    phone = Column(String(20))
    fax = Column(String(20))
    description = Column(Text)
    notes = Column(Text)
    assigned_to = Column(Integer, ForeignKey("users.id"))
    assigned_to_type = Column(String(20), default='crm')  # 'crm' 或 'admin'
    is_active = Column(Boolean, default=True)  # 是否是活跃客户
    is_public = Column(Boolean, default=False)  # 是否在公海
    entered_public_at = Column(DateTime, nullable=True)  # 进入公海时间
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    # 客户子类型字段
    customer_subtype = Column(String(50), nullable=True)
    
    # 客情状态字段
    relationship_status = Column(String(20), nullable=True)
    
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True)
    
    # 关联关系    
    contacts = relationship("Contact", back_populates="customer")
    opportunities = relationship("Opportunity", back_populates="customer")
    follow_ups = relationship("FollowUp", back_populates="customer")
    converted_from_lead = relationship("Lead", back_populates="customer")
    contracts = relationship("Contract", back_populates="customer")  # 添加合同关联关系
    orders = relationship("Order", back_populates="customer")
    invoices = relationship("Invoice", back_populates="customer")
    owner = relationship("User", back_populates="customers")

    # 从常量模块获取定义，保持向后兼容
    SIZE_1_10 = CustomerConstants.SIZE_1_10
    SIZE_11_50 = CustomerConstants.SIZE_11_50
    SIZE_51_100 = CustomerConstants.SIZE_51_100
    SIZE_101_500 = CustomerConstants.SIZE_101_500
    SIZE_501_1000 = CustomerConstants.SIZE_501_1000
    SIZE_1000_PLUS = CustomerConstants.SIZE_1000_PLUS
    
    # 所有规模列表
    SIZES = CustomerConstants.COMPANY_SIZES
    
    # 行业常量定义
    INDUSTRY_TECHNOLOGY = CustomerConstants.INDUSTRY_TECHNOLOGY
    INDUSTRY_FINANCE = CustomerConstants.INDUSTRY_FINANCE
    INDUSTRY_MANUFACTURING = CustomerConstants.INDUSTRY_MANUFACTURING
    INDUSTRY_HEALTHCARE = CustomerConstants.INDUSTRY_HEALTHCARE
    INDUSTRY_EDUCATION = CustomerConstants.INDUSTRY_EDUCATION
    INDUSTRY_RETAIL = CustomerConstants.INDUSTRY_RETAIL
    INDUSTRY_OTHER = CustomerConstants.INDUSTRY_OTHER
    
    # 所有行业列表
    INDUSTRIES = CustomerConstants.INDUSTRIES


    @classmethod
    async def get_company_sizes(cls, db_session):
        """从字典管理系统获取公司规模选项"""
        from app.services.admin import DictionaryService
        return await DictionaryService.get_dictionary_map(db_session, "company_size")
    
    @classmethod
    async def get_industries(cls, db_session):
        """从字典管理系统获取行业选项"""
        from app.services.admin import DictionaryService
        return await DictionaryService.get_dictionary_map(db_session, "industry")