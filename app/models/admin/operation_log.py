"""操作日志数据模型"""

from sqlalchemy import Column, Integer, String, DateTime, Text, ForeignKey, Integer
from sqlalchemy.orm import relationship, Mapped, mapped_column
from datetime import datetime
from typing import Optional
from app.database import Base

class AdminOperationLog(Base):
    """管理员操作日志模型"""
    __tablename__ = "admin_operation_logs"
    
    __allow_unmapped__ = True  # 允许未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    username: Mapped[str] = mapped_column(String(50), nullable=False)
    operation: Mapped[str] = mapped_column(String(100), nullable=False)  # 操作类型，如CREATE, UPDATE, DELETE
    module: Mapped[str] = mapped_column(String(100), nullable=False)     # 操作模块，如USER, ROLE, PERMISSION
    description: Mapped[str] = mapped_column(Text, nullable=False)       # 操作描述
    request_method: Mapped[str] = mapped_column(String(10), nullable=False)  # 请求方法，如GET, POST, PUT, DELETE
    request_url: Mapped[str] = mapped_column(Text, nullable=False)       # 请求URL
    request_params: Mapped[Optional[str]] = mapped_column(Text, nullable=True)   # 请求参数
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # IP地址
    user_agent: Mapped[Optional[str]] = mapped_column(Text, nullable=True)       # 用户代理
    status_code: Mapped[int] = mapped_column(Integer, nullable=False)    # 响应状态码
    duration: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)      # 执行时长（毫秒）
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # 关联关系
    user = relationship("User", back_populates="operation_logs")