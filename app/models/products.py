"""
产品数据模型
"""

from sqlalchemy import (
    Column, Integer, String, DateTime, 
    Boolean, Text, ForeignKey, Numeric, 
    JSON
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Product(Base):
    """产品模型"""
    __tablename__ = "products"
    
    id = Column(Integer, primary_key=True, index=True)
    product_code = Column(String(50), unique=True, index=True, comment="产品编码")
    name = Column(String(200), index=True, comment="产品名称")
    description = Column(Text, comment="产品描述")
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True, comment="负责人ID")

    
    # 产品分类和属性
    category = Column(String(100), comment="产品分类")
    brand = Column(String(100), comment="品牌")
    model = Column(String(100), comment="型号")
    unit = Column(String(50), comment="计量单位")

    
    # 价格信息
    unit_price = Column(Numeric(15, 2), comment="单价")
    currency = Column(String(3), default="CNY", comment="货币类型")
    
    # 库存信息
    stock_quantity = Column(Integer, default=0, comment="库存数量")
    min_stock_level = Column(Integer, default=0, comment="最低库存")
    
    # 产品状态
    status = Column(String(20), default="active", comment="产品状态")
    # 状态可选值: active(启用), inactive(停用)
    
    created_at = Column(DateTime, default=datetime.utcnow, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, comment="更新时间")
    
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True, comment="扩展数据")
    
    # 关联关系
    user = relationship("User", back_populates="products")
    order_items = relationship("OrderItem", back_populates="product")
    
    # 产品状态常量定义
    STATUS_ACTIVE = "active"        # 启用
    STATUS_INACTIVE = "inactive"    # 停用
    
    # 所有状态列表
    STATUSES = [
        STATUS_ACTIVE,
        STATUS_INACTIVE
    ]