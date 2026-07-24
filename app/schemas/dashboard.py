"""数据看板数据模型校验"""

from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime

# 数据看板报告相关模型
class DashboardReportBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    report_type: str
    is_active: bool = True

class DashboardReportCreate(DashboardReportBase):
    pass

class DashboardReportUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    report_type: Optional[str] = None
    is_active: Optional[bool] = None

class DashboardReportInDBBase(DashboardReportBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class DashboardReport(DashboardReportInDBBase):
    pass

# 数据看板图表相关模型
class DashboardChartBase(BaseModel):
    report_id: int
    name: str
    chart_type: str
    data_source: str
    config: Optional[Dict[str, Any]] = None
    order: int = 0
    is_active: bool = True

class DashboardChartCreate(DashboardChartBase):
    pass

class DashboardChartUpdate(BaseModel):
    report_id: Optional[int] = None
    name: Optional[str] = None
    chart_type: Optional[str] = None
    data_source: Optional[str] = None
    config: Optional[Dict[str, Any]] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None

class DashboardChartInDBBase(DashboardChartBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class DashboardChart(DashboardChartInDBBase):
    pass

# 数据看板KPI相关模型
class DashboardKPIBase(BaseModel):
    chart_id: int
    name: str
    code: str
    value: Optional[float] = None
    target: Optional[float] = None
    unit: Optional[str] = None
    description: Optional[str] = None
    is_active: bool = True

class DashboardKPICreate(DashboardKPIBase):
    pass

class DashboardKPIUpdate(BaseModel):
    chart_id: Optional[int] = None
    name: Optional[str] = None
    code: Optional[str] = None
    value: Optional[float] = None
    target: Optional[float] = None
    unit: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None

class DashboardKPIInDBBase(DashboardKPIBase):
    id: int
    last_updated: datetime

    class Config:
        from_attributes = True

class DashboardKPI(DashboardKPIInDBBase):
    pass

# 数据统计结果模型
class StatisticResult(BaseModel):
    """通用统计结果模型"""
    labels: List[str]
    values: List[float]
    extras: Optional[Dict[str, Any]] = None

class SalesFunnelResult(BaseModel):
    """销售漏斗统计结果"""
    stages: List[str]
    counts: List[int]
    conversion_rates: List[float]

class SalesPerformanceResult(BaseModel):
    """销售业绩统计结果"""
    periods: List[str]
    actual_sales: List[float]
    target_sales: List[float]
    completion_rates: List[float]

class CustomerAnalysisResult(BaseModel):
    """客户分析统计结果"""
    categories: List[str]
    counts: List[int]
    percentages: List[float]


# 新增的数据模型
class OpportunityFunnelData(BaseModel):
    """商机漏斗数据"""
    name: str
    value: int

class CustomerTrendData(BaseModel):
    """客户趋势数据"""
    name: str
    新增客户: int
    成交客户: int

class PerformanceRankingData(BaseModel):
    """业绩排行数据"""
    name: str
    业绩: float