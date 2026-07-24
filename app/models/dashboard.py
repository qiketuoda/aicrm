"""数据看板模型"""

from sqlalchemy import Column, Integer, String, DateTime, Numeric, Text, ForeignKey, Date, Boolean
from sqlalchemy.orm import relationship, Mapped, mapped_column
from datetime import datetime
from typing import Optional
from decimal import Decimal
from app.database import Base

class DashboardReport(Base):
    """数据看板报告模型"""
    __tablename__ = "dashboard_reports"
    
    __allow_unmapped__ = True  # 允邻未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # 报告名称
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)  # 报告代码
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # 报告描述
    report_type: Mapped[str] = mapped_column(String(50), nullable=False)  # 报告类型 (sales, customer, activity等)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)  # 是否激活
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关联关系
    charts = relationship("DashboardChart", back_populates="report")

class DashboardChart(Base):
    """数据看板图表模型"""
    __tablename__ = "dashboard_charts"
    
    __allow_unmapped__ = True  # 允邻未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    report_id: Mapped[int] = mapped_column(Integer, ForeignKey("dashboard_reports.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # 图表名称
    chart_type: Mapped[str] = mapped_column(String(50), nullable=False)  # 图表类型 (line, bar, pie, funnel等)
    data_source: Mapped[str] = mapped_column(String(100), nullable=False)  # 数据源
    config: Mapped[Optional[Text]] = mapped_column(Text, nullable=True)  # 图表配置(JSON格式)
    order: Mapped[int] = mapped_column(Integer, default=0)  # 排序
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)  # 是否激活
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关联关系
    report = relationship("DashboardReport", back_populates="charts")
    kpis = relationship("DashboardKPI", back_populates="chart")

class DashboardKPI(Base):
    """数据看板关键指标模型"""
    __tablename__ = "dashboard_kpis"
    
    __allow_unmapped__ = True  # 允邻未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    chart_id: Mapped[int] = mapped_column(Integer, ForeignKey("dashboard_charts.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # KPI名称
    code: Mapped[str] = mapped_column(String(50), nullable=False)  # KPI代码
    value: Mapped[Optional[Decimal]] = mapped_column(Numeric(20, 2), nullable=True)  # KPI值
    target: Mapped[Optional[Decimal]] = mapped_column(Numeric(20, 2), nullable=True)  # 目标值
    unit: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)  # 单位
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # 描述
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)  # 是否激活
    last_updated: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关联关系
    chart = relationship("DashboardChart", back_populates="kpis")

class DashboardDataCache(Base):
    """数据看板缓存模型"""
    __tablename__ = "dashboard_data_cache"
    
    __allow_unmapped__ = True  # 允邻未映射的注解，解决SQLAlchemy 2.0兼容性问题
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cache_key: Mapped[str] = mapped_column(String(200), unique=True, index=True, nullable=False)  # 缓存键
    data: Mapped[Text] = mapped_column(Text, nullable=False)  # 缓存数据(JSON格式)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)  # 过期时间
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)