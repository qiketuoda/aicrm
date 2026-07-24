"""用户数据模型"""
# 用户模型

from sqlalchemy import (Column, Integer, 
                        String, DateTime, 
                        Boolean, Text, 
                        ForeignKey, Numeric, 
                        JSON
)
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base




class User(Base):
    """用户模型"""
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(50), unique=True, index=True, nullable=False) # 用于前端展示的字符串ID
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=False, index=True, nullable=True)
    hashed_password = Column(String(100), nullable=False)
    full_name = Column(String(100))
    is_active = Column(Boolean, default=True)
    user_type = Column(String(20), default="crm")  # "admin" or "crm"
    is_superuser = Column(Boolean, default=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    department_name = Column(String(50), nullable=True)
    leader_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True, doc="直属领导ID")
    position_id = Column(String(50),  nullable=True) # ForeignKey("positions.id"),外键约束，数据库里没positions这表
    position = Column(String(50), default="")
    phone = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    wechat_work_id = Column(String, unique=True, index=True, nullable=True)  # 企业微信用户ID
    dingtalk_id = Column(String, unique=True, index=True, nullable=True)  # 钉钉用户ID
    trae_enterprise_id = Column(String, unique=True, index=True, nullable=True)  # TRAE企业版用户ID
    trae_enterprise_email = Column(String, unique=True, index=True, nullable=True)  # TRAE企业版绑定邮箱
    codebuddy_enterprise_id = Column(String, unique=True, index=True, nullable=True)  # Workbuddy(CodeBuddy)企业版用户ID
    codebuddy_enterprise_email = Column(String, unique=True, index=True, nullable=True)  # Workbuddy企业版绑定邮箱
    # 扩展字段，用于存放额外的JSON数据
    extra_data = Column(JSON, nullable=True)
    
    # 关联关系
    leads = relationship("Lead", back_populates="owner")
    customers = relationship("Customer", back_populates="owner")
    opportunities = relationship("Opportunity", back_populates="owner")
    contacts = relationship("Contact", back_populates="owner")
    follow_ups = relationship("FollowUp", back_populates="owner")
    contracts = relationship("Contract", back_populates="owner")  # 添加合同关联关系
    orders = relationship("Order", back_populates="owner")
    products = relationship("Product", back_populates="user")
    invoices = relationship("Invoice", back_populates="owner")


    # 管理员特有的关联关系
    roles = relationship("AdminRole", secondary="admin_user_roles", back_populates="users")
    operation_logs = relationship("AdminOperationLog", back_populates="user")
    #添加与部门的关联关系
    department = relationship("Department", back_populates="users", foreign_keys=[department_id])
    # 直属领导关系（自关联）
    leader = relationship("User", remote_side=[id], foreign_keys=[leader_id])
    @property
    def is_admin(self):
        """判断是否为管理员用户"""
        return self.user_type == "admin"


    
