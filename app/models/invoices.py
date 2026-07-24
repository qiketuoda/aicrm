"""
发票数据模型
"""

from sqlalchemy import (
    Column, Integer, String, DateTime, 
    Boolean, Text, ForeignKey, Numeric, 
    Date
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Invoice(Base):
    """发票模型"""
    __tablename__ = "invoices"
    
    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(50), unique=True, index=True, comment="发票编号")
    amount = Column(Numeric(15, 2), comment="发票金额")
    currency = Column(String(3), default="CNY", comment="货币类型")
    
    # 时间信息
    issue_date = Column(Date, comment="开票日期")
    due_date = Column(Date, nullable=True, comment="到期日期")
    
    # 关联信息
    customer_id = Column(Integer, ForeignKey("customers.id"), comment="客户ID")
    contract_id = Column(Integer, ForeignKey("contracts.id"), nullable=True, comment="合同ID")
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=True, comment="订单ID")
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True, comment="负责人ID")
    
    # 发票类型
    invoice_type = Column(String(30), default="normal", comment="发票类型")
    # 类型可选值: normal(普通发票), vat(增值税发票), electronic(电子发票)
    
    # 发票状态
    status = Column(String(30), default="draft", comment="发票状态")
    # 状态可选值: draft(草稿), issued(已开具), paid(已支付), 
    # overdue(已逾期), cancelled(已作废)
    
    notes = Column(Text, nullable=True, comment="备注")
    
    created_at = Column(DateTime, default=datetime.utcnow, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, comment="更新时间")
    
    # 关联关系
    customer = relationship("Customer", back_populates="invoices")
    contract = relationship("Contract", back_populates="invoices")
    order = relationship("Order", back_populates="invoices")
    owner = relationship("User", back_populates="invoices")
    
    # 发票类型常量定义
    INVOICE_TYPE_NORMAL = "normal"        # 普通发票
    INVOICE_TYPE_VAT = "vat"              # 增值税发票
    INVOICE_TYPE_ELECTRONIC = "electronic"  # 电子发票
    
    # 发票类型列表
    INVOICE_TYPES = [
        INVOICE_TYPE_NORMAL,
        INVOICE_TYPE_VAT,
        INVOICE_TYPE_ELECTRONIC
    ]
    
    # 发票状态常量定义
    STATUS_DRAFT = "draft"          # 草稿
    STATUS_ISSUED = "issued"        # 已开具
    STATUS_PAID = "paid"            # 已支付
    STATUS_OVERDUE = "overdue"      # 已逾期
    STATUS_CANCELLED = "cancelled"  # 已作废
    
    # 所有状态列表
    STATUSES = [
        STATUS_DRAFT,
        STATUS_ISSUED,
        STATUS_PAID,
        STATUS_OVERDUE,
        STATUS_CANCELLED
    ]