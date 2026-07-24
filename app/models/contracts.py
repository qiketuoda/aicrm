"""合同数据模型"""

from sqlalchemy import (
    Column, Integer, String, DateTime, Boolean, Text, 
    ForeignKey, Numeric, JSON, Date, Table, UniqueConstraint
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base
from app.common.constants import ContractConstants,ContractApprovalConstants


# 添加合同与联系人的关联表
contract_contacts = Table(
    'contract_contacts',
    Base.metadata,
    Column('id', Integer, primary_key=True, index=True),
    Column('contract_id', Integer, ForeignKey('contracts.id'), nullable=False),
    Column('contact_id', Integer, ForeignKey('contacts.id'), nullable=False),
    Column('is_primary', Boolean, default=False),  # 是否为主要联系人
    Column('created_at', DateTime, default=datetime.utcnow),
    Column('updated_at', DateTime, default=datetime.utcnow, onupdate=datetime.utcnow),
    # 确保一个合同中的联系人不重复
    UniqueConstraint('contract_id', 'contact_id', name='unique_contract_contact')
)

class Contract(Base):
    """合同模型"""
    __tablename__ = "contracts"
    
    id = Column(Integer, primary_key=True, index=True)
    contract_number = Column(String(50), unique=True, index=True, comment="合同编号")
    name = Column(String(200), index=True, comment="合同名称")
    description = Column(Text, comment="合同描述")
    
    # 合同金额信息
    amount = Column(Numeric(15, 2), comment="合同金额")
    currency = Column(String(3), default="CNY", comment="货币类型")
    
    # 合同时间信息
    signing_date = Column(Date, comment="签署日期")
    effective_date = Column(Date, comment="生效日期")
    expiration_date = Column(Date, comment="截止日期")
    
    # 关联信息
    customer_id = Column(Integer, ForeignKey("customers.id"), comment="客户ID")
    opportunity_id = Column(Integer, ForeignKey("opportunities.id"), nullable=True, comment="商机ID")
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=True, comment="联系人ID")
    assigned_to = Column(Integer, ForeignKey("users.id"), comment="负责人ID")
    
    # 合同状态
    status = Column(String(30), default="draft", comment="合同状态")
    # 状态可选值: draft(草稿), pending_approval(待审批), approved(已审批), 
    # signed(已签署), active(执行中), completed(已完成), terminated(已终止)
    
    # 第三方系统信息
    wechat_approval_id = Column(String(100), nullable=True, comment="企微审批ID")
    e_sign_provider = Column(String(50), nullable=True, comment="电子签章提供商")
    e_sign_contract_id = Column(String(100), nullable=True, comment="电子签章合同ID")
    
    # 企微自建应用审批相关字段
    approval_third_no = Column(String(100), nullable=True, comment="企微审批单号(thirdNo)")
    approval_template_id = Column(String(100), nullable=True, comment="审批模板ID")
    approval_initiated_at = Column(DateTime, nullable=True, comment="审批发起时间")
    
    created_at = Column(DateTime, default=datetime.utcnow, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, comment="更新时间")
    
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True, comment="扩展数据")
    
    # 关联关系
    customer = relationship("Customer", back_populates="contracts")
    opportunity = relationship("Opportunity", back_populates="contracts")
    contact = relationship("Contact", back_populates="contracts")
    owner = relationship("User", back_populates="contracts")
    attachments = relationship("ContractAttachment", back_populates="contract", cascade="all, delete-orphan")
    approvals = relationship("ContractApproval", back_populates="contract", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="contract")
    orders = relationship("Order", back_populates="contract", foreign_keys="Order.contract_id")
    
    # 新增：合同与联系人的多对多关系
    contacts = relationship("Contact", secondary="contract_contacts", back_populates="contracts_multi")
    
    # 从常量模块获取定义，保持向后兼容
    STATUS_DRAFT = ContractConstants.STATUS_DRAFT  # 草稿
    STATUS_PENDING_APPROVAL = ContractConstants.STATUS_PENDING_APPROVAL  # 待审批
    STATUS_APPROVED = ContractConstants.STATUS_APPROVED  # 已审批
    STATUS_SIGNED = ContractConstants.STATUS_SIGNED  # 已签署
    STATUS_ACTIVE = ContractConstants.STATUS_ACTIVE  # 执行中
    STATUS_COMPLETED = ContractConstants.STATUS_COMPLETED  # 已完成
    STATUS_TERMINATED = ContractConstants.STATUS_TERMINATED  # 已终止
    
    # 所有状态列表
    STATUSES = ContractConstants.CONTRACT_STATUSES


class ContractAttachment(Base):
    """合同附件模型"""
    __tablename__ = "contract_attachments"
    
    id = Column(Integer, primary_key=True, index=True)
    contract_id = Column(Integer, ForeignKey("contracts.id"), comment="合同ID")
    name = Column(String(200), comment="附件名称")
    storage_path = Column(String(500), comment="存储路径")
    file_size = Column(Integer, comment="文件大小(字节)")
    file_type = Column(String(100), comment="文件类型")
    description = Column(Text, nullable=True, comment="附件描述")
    uploaded_by = Column(String(50), ForeignKey("users.user_id"), comment="上传人ID")
    uploaded_at = Column(DateTime, default=datetime.utcnow, comment="上传时间")
    
    # 新增关联字段（可选）
    file_storage_id = Column(Integer, ForeignKey("file_storages.id"), nullable=True)
    # 关联关系
    contract = relationship("Contract", back_populates="attachments")
    uploader = relationship("User", primaryjoin="ContractAttachment.uploaded_by == User.user_id")
    file_storage = relationship("FileStorage", backref="contract_attachments", lazy="noload")  # 可选关联


class ContractApproval(Base):
    """合同审批记录模型"""
    __tablename__ = "contract_approvals"
    
    id = Column(Integer, primary_key=True, index=True)
    contract_id = Column(Integer, ForeignKey("contracts.id"), comment="合同ID")
    # 审批系统信息
    approval_system = Column(String(50), comment="审批系统(wechat_work等)")
    approval_id = Column(String(100), comment="审批系统中的审批ID")
    approval_status = Column(String(30), comment="审批状态")
    
    # 审批结果信息
    result = Column(String(20), comment="审批结果(approved/rejected)")
    approver = Column(String(100), comment="审批人")
    approver_id = Column(String(100), nullable=True, comment="审批人在系统中的ID")
    approval_date = Column(DateTime, nullable=True, comment="审批日期")
    comments = Column(Text, nullable=True, comment="审批意见")
    
    created_at = Column(DateTime, default=datetime.utcnow, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, comment="更新时间")
    
    # 关联关系
    contract = relationship("Contract", back_populates="approvals")
    
    # 审批状态常量
    STATUS_PENDING = ContractApprovalConstants.STATUS_PENDING
    STATUS_APPROVED = ContractApprovalConstants.STATUS_APPROVED
    STATUS_REJECTED = ContractApprovalConstants.STATUS_REJECTED
    STATUS_CANCELLED = ContractApprovalConstants.STATUS_CANCELLED
    
    # 审批结果常量
    RESULT_APPROVED = ContractApprovalConstants.RESULT_APPROVED
    RESULT_REJECTED = ContractApprovalConstants.RESULT_REJECTED

