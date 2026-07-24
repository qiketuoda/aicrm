"""合同管理数据验证模型"""

from typing import Optional, List, Union
from datetime import date, datetime
from pydantic import BaseModel, Field
from decimal import Decimal
from pydantic import ConfigDict


class ContractBase(BaseModel):
    """合同基础模型"""
    contract_number: Optional[str] = Field(None, max_length=50, description="合同编号（留空自动生成）")
    name: str = Field(..., max_length=200, description="合同名称")
    description: Optional[str] = Field(None, description="合同描述")
    amount: Decimal = Field(..., description="合同金额")
    currency: str = Field("CNY", max_length=3, description="货币类型")
    signing_date: Optional[date] = Field(None, description="签署日期")
    effective_date: Optional[date] = Field(None, description="生效日期")
    expiration_date: Optional[date] = Field(None, description="截止日期")
    customer_id: int = Field(..., description="客户ID")
    opportunity_id: Optional[int] = Field(None, description="商机ID")
    contact_id: Optional[int] = Field(None, description="联系人ID")
    assigned_to: Optional[int] = Field(None, description="负责人ID")


class ContractInDBBase(ContractBase):
    """数据库中的合同基础模型"""
    id: int
    status: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        model_config = ConfigDict(from_attributes=True)


class Contract(ContractInDBBase):
    """合同模型"""
    pass


class ContractCreate(ContractBase):
    """创建合同模型"""
    status: str = Field(default="draft", description="合同状态")


class ContractUpdate(ContractBase):
    """更新合同模型"""
    contract_number: Optional[str] = Field(None, max_length=50, description="合同编号")
    name: str = Field(..., max_length=200, description="合同名称")
    amount: Decimal = Field(..., description="合同金额")
    customer_id: int = Field(..., description="客户ID")
    status: Optional[str] = Field(None, description="合同状态")


class ContractQuery(BaseModel):
    """合同查询模型"""
    customer_id: Optional[int] = Field(None, description="客户ID")
    status: Optional[str] = Field(None, description="合同状态")
    contract_number: Optional[str] = Field(None, description="合同编号")
    name: Optional[str] = Field(None, description="合同名称")
    search: Optional[str] = Field(None, description="搜索关键词")
    opportunity_id: Optional[int] = Field(None, description="商机ID")
    assigned_to: Optional[int] = Field(None, description="负责人ID")
    min_amount: Optional[Decimal] = Field(None, description="最小金额")
    max_amount: Optional[Decimal] = Field(None, description="最大金额")
    signing_date_start: Optional[date] = Field(None, description="签署开始日期")
    signing_date_end: Optional[date] = Field(None, description="签署结束日期")
    effective_date_start: Optional[date] = Field(None, description="生效开始日期")
    effective_date_end: Optional[date] = Field(None, description="生效结束日期")
    expiration_date_start: Optional[date] = Field(None, description="到期开始日期")
    expiration_date_end: Optional[date] = Field(None, description="到期结束日期")
    page: int = Field(1, ge=1, description="页码")
    page_size: int = Field(20, ge=1, le=100, description="每页数量")
    order_by: Optional[str] = Field(None, description="排序字段")
    order_desc: bool = Field(False, description="是否降序")
    start_date: Optional[date] = Field(None, description="开始日期")
    end_date: Optional[date] = Field(None, description="结束日期")


class ContractResponseData(ContractBase):
    """合同响应数据模型"""
    id: int
    status: str
    wechat_approval_id: Optional[str] = None
    e_sign_provider: Optional[str] = None
    e_sign_contract_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        model_config = ConfigDict(from_attributes=True)


class ContractResponse(BaseModel):
    """合同响应模型"""
    code: int = 200
    message: str = "success"
    data: ContractResponseData

class ContractListData(BaseModel):
    """合同列表数据模型"""
    items: List[ContractResponseData] = []
    total: int = 0
    page: int = 1
    page_size: int = 20

class ContractListResponse(BaseModel):
    """合同列表响应模型"""
    code: int = 200
    message: str = "success"
    data: ContractListData



class ContractAttachmentBase(BaseModel):
    """合同附件基础模型"""
    contract_id: int = Field(..., description="合同ID")
    name: str = Field(..., max_length=200, description="附件名称")
    storage_path: str = Field(..., max_length=500, description="存储路径")
    file_size: int = Field(..., description="文件大小(字节)")
    file_type: str = Field(..., max_length=100, description="文件类型")
    description: Optional[str] = Field(None, description="附件描述")
    uploaded_by: str = Field(..., description="上传人ID")


class ContractAttachmentCreate(ContractAttachmentBase):
    """创建合同附件模型"""
    pass


class ContractAttachmentResponseData(ContractAttachmentBase):
    """合同附件响应数据模型"""
    id: int
    uploaded_at: datetime
    
    class Config:
        model_config = ConfigDict(from_attributes=True)


class ContractAttachmentResponse(BaseModel):
    """合同附件响应模型"""
    code: int = 200
    message: str = "success"
    data: ContractAttachmentResponseData


class ContractApprovalBase(BaseModel):
    """合同审批基础模型"""
    contract_id: int = Field(..., description="合同ID")
    approval_system: str = Field(..., max_length=50, description="审批系统(wechat_work等)")
    approval_id: str = Field(..., max_length=100, description="审批系统中的审批ID")
    approval_status: str = Field(..., max_length=30, description="审批状态")
    result: Optional[str] = Field(None, max_length=20, description="审批结果(approved/rejected)")
    approver: str = Field(..., max_length=100, description="审批人")
    approver_id: Optional[str] = Field(None, max_length=100, description="审批人在系统中的ID")
    approval_date: Optional[datetime] = Field(None, description="审批日期")
    comments: Optional[str] = Field(None, description="审批意见")


class ContractApprovalCreate(ContractApprovalBase):
    """创建合同审批记录模型"""
    pass


class ContractApprovalResponseData(ContractApprovalBase):
    """合同审批记录响应数据模型"""
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        model_config = ConfigDict(from_attributes=True)


class ContractApprovalResponse(BaseModel):
    """合同审批记录响应模型"""
    code: int = 200
    message: str = "success"
    data: ContractApprovalResponseData


class TempFile(BaseModel):
    """临时文件模型"""
    temp_file_id: Optional[int] = Field(None, description="临时文件ID")
    file_name: Optional[str] = Field(None, max_length=200, description="文件名")
    file_size: Optional[int] = Field(None, description="文件大小")
    file_type: Optional[str] = Field(None, max_length=100, description="文件类型")
    description: Optional[str] = Field(None, description="文件描述")
    # 额外的字段，用于支持不使用临时文件记录的情况
    storage_path: Optional[str] = Field(None, max_length=500, description="存储路径")
    original_name: Optional[str] = Field(None, max_length=200, description="原始文件名")
    name: Optional[str] = Field(None, max_length=200, description="文件名")
    size: Optional[int] = Field(None, description="文件大小")
    content_type: Optional[str] = Field(None, max_length=100, description="文件类型")


class ContractCreateWithAttachments(BaseModel):
    """创建合同带附件模型"""
    # 合同基本信息
    contract_number: str = Field(..., max_length=100, description="合同编号")
    name: str = Field(..., max_length=200, description="合同名称")
    description: Optional[str] = Field(None, max_length=1000, description="合同描述")
    amount: float = Field(..., description="合同金额")
    currency: str = Field(..., max_length=10, description="货币类型")
    signing_date: Optional[datetime] = Field(None, description="签署日期")
    effective_date: Optional[datetime] = Field(None, description="生效日期")
    expiration_date: Optional[datetime] = Field(None, description="截止日期")
    customer_id: int = Field(..., description="客户ID")
    opportunity_id: Optional[int] = Field(None, description="商机ID")
    contact_id: Optional[int] = Field(None, description="联系人ID")
    assigned_to: Optional[int] = Field(None, description="负责人ID")
    status: str = Field(default="draft", description="合同状态")  # 使用字符串默认值
    
    # 临时附件信息
    temp_attachments: Optional[List[TempFile]] = Field(None, description="临时附件列表")
    session_id: Optional[str] = Field(None, description="会话ID")


class OrderIdsRequest(BaseModel):
    """
    订单ID列表请求模型
    """
    order_ids: List[int] = []