"""商机数据模型"""
# 商机模型

from sqlalchemy import (Column, Integer, 
                        String, DateTime, 
                        Boolean, Text, 
                        ForeignKey, Numeric, 
                        JSON,Table,
                        UniqueConstraint
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base
from app.common.constants import OpportunityConstants



# 添加关联表定义
opportunity_contacts = Table(
    'opportunity_contacts',
    Base.metadata,
    Column('id', Integer, primary_key=True, index=True),
    Column('opportunity_id', Integer, ForeignKey('opportunities.id'), nullable=False),
    Column('contact_id', Integer, ForeignKey('contacts.id'), nullable=False),
    Column('is_primary', Boolean, default=False),  # 是否为主要联系人
    Column('created_at', DateTime, default=datetime.utcnow),
    Column('updated_at', DateTime, default=datetime.utcnow, onupdate=datetime.utcnow),
    # 确保一个商机中的联系人不重复
    UniqueConstraint('opportunity_id', 'contact_id', name='unique_opportunity_contact')
)



class Opportunity(Base):
    """商机模型"""
    __tablename__ = "opportunities"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), index=True)
    description = Column(Text)
    opportunity_stage = Column(String(30))  # 商机阶段
    expected_close_date = Column(DateTime)
    probability = Column(Integer)  # 成交概率（百分比）
    amount = Column(Numeric(12, 2))  # 金额
    currency = Column(String(3), default="CNY")  # 货币
    customer_id = Column(Integer, ForeignKey("customers.id"))
    contact_id = Column(Integer, ForeignKey("contacts.id"))
    assigned_to = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True)
    
    # 项目类别字段
    project_category = Column(String(50), index=True)
    
    # 关联关系
    customer = relationship("Customer", back_populates="opportunities")
    contact = relationship("Contact", back_populates="opportunities")
    owner = relationship("User", back_populates="opportunities")
    follow_ups = relationship("FollowUp", back_populates="opportunity")
    contracts = relationship("Contract", back_populates="opportunity")  # 添加合同关联关系
    
    # 新增：商机与联系人的多对多关系
    contacts = relationship("Contact", secondary="opportunity_contacts", back_populates="opportunities_multi")
    
    # 从常量模块获取定义，保持向后兼容
    STAGE_NEW = OpportunityConstants.STAGE_NEW
    STAGE_CONTACTED = OpportunityConstants.STAGE_CONTACTED
    STAGE_QUALIFIED = OpportunityConstants.STAGE_QUALIFIED
    STAGE_PROPOSAL = OpportunityConstants.STAGE_PROPOSAL
    STAGE_NEGOTIATION = OpportunityConstants.STAGE_NEGOTIATION
    STAGE_WON = OpportunityConstants.STAGE_WON
    STAGE_LOST = OpportunityConstants.STAGE_LOST
    
    # 所有阶段列表
    STAGES = OpportunityConstants.OPPORTUNITY_STAGES

    @classmethod
    async def get_stages(cls, db_session):
        """从字典管理系统获取商机阶段选项"""
        from app.services.admin import DictionaryService
        return await DictionaryService.get_dictionary_map(db_session, "opportunity_stage")
    
    @classmethod
    def get_default_stages(cls):
        """获取默认商机阶段（向后兼容）"""
        return {stage: stage for stage in cls.STAGES}



