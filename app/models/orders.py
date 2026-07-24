"""
订单数据模型
"""

from sqlalchemy import (
    Column, Integer, String, DateTime, 
    Boolean, Text, ForeignKey, Numeric, 
    JSON, Date
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base
from app.common.constants import OrderConstants



class Order(Base):
    """订单模型"""
    __tablename__ = "orders"
    
    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(50), unique=True, index=True, comment="订单编号")
    description = Column(Text, comment="订单描述")
    
    # 订单金额信息
    amount = Column(Numeric(15, 2), comment="订单金额")
    currency = Column(String(3), default="CNY", comment="货币类型")
    
    # 订单时间信息
    order_date = Column(Date, comment="下单日期")
    expected_delivery_date = Column(Date, comment="预计交付日期")
    actual_delivery_date = Column(Date, nullable=True, comment="实际交付日期")
    
    # 关联信息
    customer_id = Column(Integer, ForeignKey("customers.id"), comment="客户ID")
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=True, comment="联系人ID")
    contract_id = Column(Integer, ForeignKey("contracts.id"), nullable=True, comment="合同ID")
    assigned_to = Column(Integer, ForeignKey("users.id"), comment="负责人ID")
    
    # 订单状态
    status = Column(String(30), default="pending", comment="订单状态")
    # 状态可选值: pending(待处理), confirmed(已确认), processing(处理中), 
    # shipped(已发货), delivered(已交付), cancelled(已取消)
    
    created_at = Column(DateTime, default=datetime.utcnow, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, comment="更新时间")
    
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True, comment="扩展数据")
    
    # 关联关系
    customer = relationship("Customer", back_populates="orders")
    contact = relationship("Contact", back_populates="orders")
    owner = relationship("User", back_populates="orders")
    order_items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="order")
    contract = relationship("Contract", back_populates="orders")

    # 订单状态常量定义
     # 从常量模块获取定义，保持向后兼容
    STATUS_PENDING = OrderConstants.STATUS_PENDING  # 待处理
    STATUS_CONFIRMED = OrderConstants.STATUS_CONFIRMED  # 已确认
    STATUS_PROCESSING = OrderConstants.STATUS_PROCESSING  # 处理中
    STATUS_SHIPPED = OrderConstants.STATUS_SHIPPED  # 已发货
    STATUS_DELIVERED = OrderConstants.STATUS_DELIVERED  # 已交付
    STATUS_CANCELLED = OrderConstants.STATUS_CANCELLED  # 已取消
    
    # 所有状态列表
    STATUSES = OrderConstants.ORDER_STATUSES


class OrderItem(Base):
    """订单项模型"""
    __tablename__ = "order_items"
    
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), comment="订单ID")
    product_id = Column(Integer, ForeignKey("products.id"), comment="产品ID")
    
    quantity = Column(Integer, comment="数量")
    unit_price = Column(Numeric(15, 2), comment="单价")
    total_price = Column(Numeric(15, 2), comment="总价")
    
    created_at = Column(DateTime, default=datetime.utcnow, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, comment="更新时间")
    
    # 关联关系
    order = relationship("Order", back_populates="order_items")
    product = relationship("Product", back_populates="order_items")