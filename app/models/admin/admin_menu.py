"""管理员菜单数据模型"""

from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text, ForeignKey, Table
from sqlalchemy.orm import relationship, Mapped, mapped_column
from datetime import datetime
from typing import List, Optional
from app.database import Base



# 权限和菜单关联表
permission_menus = Table(
    "permission_menus",
    Base.metadata,
    Column("admin_permission_id", Integer, ForeignKey("admin_permissions.id"), primary_key=True),
    Column("admin_menu_id", Integer, ForeignKey("admin_menus.id"), primary_key=True),
    extend_existing=True
)




class AdminMenu(Base):
    """管理员菜单模型"""
    __tablename__ = "admin_menus"
    
    __allow_unmapped__ = True  # 允许未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    code: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    path: Mapped[str] = mapped_column(String(200), nullable=False)      # 菜单路径
    component: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)  # 前端组件
    icon: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)        # 图标
    parent_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("admin_menus.id"), nullable=True)
    order: Mapped[int] = mapped_column(Integer, default=0)              # 排序
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    user_type: Mapped[str] = mapped_column(String(20), default="admin")  # 用户类型: admin/user/both
    source: Mapped[str] = mapped_column(String(20), default="api")      # 菜单来源: code/api
    is_editable: Mapped[bool] = mapped_column(Boolean, default=True)    # 是否可编辑
    is_deletable: Mapped[bool] = mapped_column(Boolean, default=True)   # 是否可删除
    redirect: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)  # 重定向路径
    hidden: Mapped[bool] = mapped_column(Boolean, default=False)        # 是否隐藏
    title_en: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)   # 英文标题
    title_zh: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)   # 中文标题
    created_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)  # 创建者
    updated_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)  # 更新者
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关联关系
    permissions = relationship("AdminPermission", secondary=permission_menus, back_populates="menus")
    parent = relationship("AdminMenu", remote_side=[id], back_populates="children")
    children = relationship("AdminMenu", back_populates="parent", lazy="selectin")
    creator = relationship("User", foreign_keys=[created_by])
    updater = relationship("User", foreign_keys=[updated_by])