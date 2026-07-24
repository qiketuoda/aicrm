"""商机数据模型校验"""
# 商机Schema

from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from datetime import datetime
from app.schemas.users import User
from app.schemas.customers import Customer
from app.schemas.contacts import Contact

# 商机模型
class OpportunityBase(BaseModel):
    name: str
    description: Optional[str] = None
    opportunity_stage: Optional[str] = None
    expected_close_date: Optional[datetime] = None
    probability: Optional[int] = None
    amount: Optional[float] = None
    currency: str = "CNY"
    # 扩展数据字段
    extra_data: Optional[Dict[str, Any]] = None
    # 项目类别字段
    project_category: Optional[str] = None

class OpportunityCreate(OpportunityBase):
    customer_id: Optional[int] = None
    contact_id: Optional[int] = None
    assigned_to: Optional[int] = None


class OpportunityUpdate(OpportunityBase):
    customer_id: Optional[int] = None
    contact_id: Optional[int] = None
    opportunity_stage: Optional[str] = None
    probability: Optional[int] = None
    amount: Optional[float] = None
    assigned_to: Optional[int] = None


class OpportunityInDBBase(OpportunityBase):
    id: int
    customer_id: Optional[int] = None
    contact_id: Optional[int] = None
    assigned_to: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class Opportunity(OpportunityInDBBase):
    customer: Optional[Customer] = None
    contact: Optional[Contact] = None
    owner: Optional[User] = None

class OpportunityForCustomerContactRequest(BaseModel):
    customerId: Optional[int] = None  # 前端驼峰命名
    contactId: Optional[int] = None  # 前端驼峰命名
    opportunityData: OpportunityCreate  # 前端驼峰命名


# 新增：创建响应模型，避免异步加载问题
class OpportunityCreateResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    opportunity_stage: Optional[str] = None
    expected_close_date: Optional[datetime] = None
    probability: Optional[int] = None
    amount: Optional[float] = None
    currency: str = "CNY"
    customer_id: Optional[int] = None
    contact_id: Optional[int] = None
    assigned_to: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    extra_data: Optional[Dict[str, Any]] = None
    project_category: Optional[str] = None

    class Config:
        from_attributes = True


class ContractIdsRequest(BaseModel):
    """
    合同ID列表请求模型
    """
    contract_ids: List[int] = []