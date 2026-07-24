"""跟进记录数据模型"""
# 跟进记录模型

from sqlalchemy import (Column, Integer, 
                        String, DateTime, 
                        Boolean, Text, 
                        ForeignKey, Numeric, 
                        JSON, Table, UniqueConstraint
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base
from app.common.constants import FollowUpConstants


# 添加跟进记录与联系人的多对多关联表
followup_contacts = Table(
    'followup_contacts',
    Base.metadata,
    Column('id', Integer, primary_key=True, index=True),
    Column('followup_id', Integer, ForeignKey('follow_ups.id'), nullable=False),
    Column('contact_id', Integer, ForeignKey('contacts.id'), nullable=False),
    Column('is_primary', Boolean, default=False),  # 是否为主要联系人
    Column('created_at', DateTime, default=datetime.utcnow),
    Column('updated_at', DateTime, default=datetime.utcnow, onupdate=datetime.utcnow),
    # 确保一个跟进记录中的联系人不重复
    UniqueConstraint('followup_id', 'contact_id', name='unique_followup_contact')
)


class FollowUp(Base):
    """跟进记录模型"""
    __tablename__ = "follow_ups"
    
    id = Column(Integer, primary_key=True, index=True)
    subject = Column(String(100))
    content = Column(Text)
    follow_up_type = Column(String(30))  # 跟进类型（电话、邮件、会议等）
    follow_up_status = Column(String(30))  # 跟进状态
    scheduled_time = Column(DateTime)  # 计划时间
    completed_time = Column(DateTime)  # 完成时间
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=True)  # 保留单个联系人字段，用于向后兼容
    opportunity_id = Column(Integer, ForeignKey("opportunities.id"), nullable=True)
    assigned_to = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True)
    
    # ========== 企微同步相关字段 ==========
    sync_to_wechat_work = Column(Boolean, default=False, nullable=False, index=True, doc="是否同步到企微")
    push_strategy = Column(String(50), default="self_and_leader", nullable=True, doc="推送策略: self_only/self_and_leader/self_leader_team/custom")
    push_user_ids = Column(JSON, nullable=True, doc="自定义推送的用户ID列表，JSON数组")
    last_synced_at = Column(DateTime, nullable=True, doc="最后同步时间")
    sync_status = Column(String(20), nullable=True, doc="同步状态: pending/syncing/success/partial_success/failed")
    sync_error_message = Column(Text, nullable=True, doc="同步错误信息")
    wechat_message_ids = Column(JSON, nullable=True, doc="企微消息ID列表，JSON数组，用于后续撤回/更新")
    pushed_user_ids = Column(JSON, nullable=True, doc="实际推送成功的用户ID列表，JSON数组")
    
    # 关联关系
    lead = relationship("Lead", back_populates="follow_ups")
    customer = relationship("Customer", back_populates="follow_ups")
    contact = relationship("Contact", back_populates="follow_ups")  # 单个联系人关系，用于向后兼容
    opportunity = relationship("Opportunity", back_populates="follow_ups")
    owner = relationship("User", back_populates="follow_ups")
    
    # 新增：跟进记录与联系人的多对多关系
    contacts = relationship("Contact", secondary="followup_contacts", back_populates="follow_ups_multi")


    # 从常量模块获取定义，保持向后兼容
    FOLLOW_UP_TYPE_CALL = FollowUpConstants.FOLLOW_UP_TYPE_CALL
    FOLLOW_UP_TYPE_EMAIL = FollowUpConstants.FOLLOW_UP_TYPE_EMAIL
    FOLLOW_UP_TYPE_MEETING = FollowUpConstants.FOLLOW_UP_TYPE_MEETING
    FOLLOW_UP_TYPE_VISIT = FollowUpConstants.FOLLOW_UP_TYPE_VISIT
    FOLLOW_UP_TYPE_OTHER = FollowUpConstants.FOLLOW_UP_TYPE_OTHER
    
    # 所有跟进类型列表
    FOLLOW_UP_TYPES = FollowUpConstants.FOLLOW_UP_TYPES
    
    # 跟进状态常量
    FOLLOW_UP_STATUS_SCHEDULED = FollowUpConstants.FOLLOW_UP_STATUS_SCHEDULED
    FOLLOW_UP_STATUS_COMPLETED = FollowUpConstants.FOLLOW_UP_STATUS_COMPLETED
    FOLLOW_UP_STATUS_CANCELLED = FollowUpConstants.FOLLOW_UP_STATUS_CANCELLED
    
    # 所有跟进状态列表
    FOLLOW_UP_STATUSES = FollowUpConstants.FOLLOW_UP_STATUSES