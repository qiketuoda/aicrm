"""管理员角色、权限、菜单数据模型"""

from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text, ForeignKey, Table
from sqlalchemy.orm import relationship, Mapped, mapped_column
from datetime import datetime
from typing import List, Optional
from app.database import Base

# 管理员用户和角色关联表
admin_user_roles = Table(
    "admin_user_roles",
    Base.metadata,
    Column("admin_user_id", Integer, ForeignKey("users.id"), primary_key=True),
    Column("admin_role_id", Integer, ForeignKey("admin_roles.id"), primary_key=True),
    extend_existing=True
)

# 角色和权限关联表
role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("admin_role_id", Integer, ForeignKey("admin_roles.id"), primary_key=True),
    Column("admin_permission_id", Integer, ForeignKey("admin_permissions.id"), primary_key=True),
    extend_existing=True
)

# 权限和菜单关联表
permission_menus = Table(
    "permission_menus",
    Base.metadata,
    Column("admin_permission_id", Integer, ForeignKey("admin_permissions.id"), primary_key=True),
    Column("admin_menu_id", Integer, ForeignKey("admin_menus.id"), primary_key=True),
    extend_existing=True
)

class AdminRole(Base):
    """管理员角色模型"""
    __tablename__ = "admin_roles"
    
    __allow_unmapped__ = True  # 允许未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关联关系
    users = relationship("User", secondary=admin_user_roles, back_populates="roles")
    permissions = relationship("AdminPermission", secondary=role_permissions, back_populates="roles")

class AdminPermission(Base):
    """管理员权限模型"""
    __tablename__ = "admin_permissions"
    
    __allow_unmapped__ = True  # 允许未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    code: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resource: Mapped[str] = mapped_column(String(100), nullable=False)  # 资源标识，如"user:list"
    action: Mapped[str] = mapped_column(String(50), nullable=False)     # 操作标识，如"read","write","delete"
    data_scope: Mapped[str] = mapped_column(String(50), default="self", nullable=False)  # 数据范围，如"all","department","self"
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关联关系
    roles = relationship("AdminRole", secondary=role_permissions, back_populates="permissions")
    menus = relationship("AdminMenu", secondary=permission_menus, back_populates="permissions")

