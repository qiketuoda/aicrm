# 跟进记录Schema

from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime
from app.schemas.users import User
from app.schemas.leads import Lead
from app.schemas.customers import Customer
from app.schemas.contacts import Contact
from app.schemas.opportunities import Opportunity

# 跟进记录模型
class FollowUpBase(BaseModel):
    subject: str
    content: Optional[str] = None
    follow_up_type: Optional[str] = Field(default=None, alias='followUpType')
    follow_up_status: Optional[str] = Field(default=None, alias='followUpStatus')
    scheduled_time: Optional[datetime] = Field(default=None, alias='scheduledTime')
    completed_time: Optional[datetime] = Field(default=None, alias='completedTime')
    # 扩展数据字段
    extra_data: Optional[Dict[str, Any]] = None
    # ========== 企微同步相关字段 ==========
    sync_to_wechat_work: Optional[bool] = Field(default=False, alias='syncToWechatWork')
    push_strategy: Optional[str] = Field(default="self_and_leader", alias='pushStrategy')
    push_user_ids: Optional[list[str]] = Field(default=None, alias='pushUserIds')

    class Config:
        from_attributes = True
        populate_by_name = True


class FollowUpCreate(FollowUpBase):
    lead_id: Optional[int] = Field(default=None, alias='leadId')
    customer_id: Optional[int] = Field(default=None, alias='customerId')
    contact_id: Optional[int] = Field(default=None, alias='contactId')
    opportunity_id: Optional[int] = Field(default=None, alias='opportunityId')


class FollowUpUpdate(FollowUpBase):
    lead_id: Optional[int] = Field(default=None, alias='leadId')
    customer_id: Optional[int] = Field(default=None, alias='customerId')
    contact_id: Optional[int] = Field(default=None, alias='contactId')
    opportunity_id: Optional[int] = Field(default=None, alias='opportunityId')
    follow_up_status: Optional[str] = Field(default=None, alias='followUpStatus')
    completed_time: Optional[datetime] = Field(default=None, alias='completedTime')
    assigned_to: Optional[int] = Field(default=None, alias='assignedTo')


class FollowUpInDBBase(FollowUpBase):
    id: int
    lead_id: Optional[int] = Field(default=None, alias='leadId')
    customer_id: Optional[int] = Field(default=None, alias='customerId')
    contact_id: Optional[int] = Field(default=None, alias='contactId')
    opportunity_id: Optional[int] = Field(default=None, alias='opportunityId')
    assigned_to: Optional[int] = Field(default=None, alias='assignedTo')
    created_at: datetime
    updated_at: datetime
    # ========== 企微同步相关字段 ==========
    sync_to_wechat_work: Optional[bool] = Field(default=False, alias='syncToWechatWork')
    push_strategy: Optional[str] = Field(default=None, alias='pushStrategy')
    push_user_ids: Optional[list[str]] = Field(default=None, alias='pushUserIds')
    last_synced_at: Optional[datetime] = Field(default=None, alias='lastSyncedAt')
    sync_status: Optional[str] = Field(default=None, alias='syncStatus')
    sync_error_message: Optional[str] = Field(default=None, alias='syncErrorMessage')
    wechat_message_ids: Optional[list[str]] = Field(default=None, alias='wechatMessageIds')
    pushed_user_ids: Optional[list[str]] = Field(default=None, alias='pushedUserIds')


class FollowUp(FollowUpInDBBase):
    lead: Optional[Lead] = None
    customer: Optional[Customer] = None
    contact: Optional[Contact] = None
    opportunity: Optional[Opportunity] = None
    owner: Optional[User] = None
