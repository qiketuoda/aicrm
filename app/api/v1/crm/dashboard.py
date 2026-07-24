"""数据看板相关API"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from datetime import datetime, timedelta

from app.database import get_db
from app.services.crm.dashboard_service import DashboardService
from app.schemas.dashboard import (
    DashboardReport, DashboardReportCreate, DashboardReportUpdate,
    DashboardChart, DashboardChartCreate, DashboardChartUpdate,
    DashboardKPI, DashboardKPICreate, DashboardKPIUpdate,
    SalesFunnelResult, SalesPerformanceResult, CustomerAnalysisResult,
    StatisticResult, OpportunityFunnelData, CustomerTrendData,
      PerformanceRankingData
)
from app.api.auth import get_current_active_user, get_current_active_superuser
from app.models import User



# 数据看板路由
dashboard_router = APIRouter(prefix="/dashboard", tags=["CRM数据看板api"])

@dashboard_router.get("/reports/{report_id}", response_model=DashboardReport)
async def read_report(
    report_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取报告详情"""
    db_report = await DashboardService.get_report(db, report_id=report_id)
    if db_report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return db_report

@dashboard_router.get("/reports", response_model=List[DashboardReport])
async def read_reports(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取报告列表"""
    reports = await DashboardService.get_reports(db, skip=skip, limit=limit)
    return reports

@dashboard_router.post("/reports", response_model=DashboardReport)
async def create_report(
    report: DashboardReportCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以创建报告
):
    """创建报告"""
    # 检查报告代码是否已存在
    db_report = await DashboardService.get_report_by_code(db, code=report.code)
    if db_report:
        raise HTTPException(status_code=400, detail="Report code already registered")
    return await DashboardService.create_report(db, report)

@dashboard_router.put("/reports/{report_id}", response_model=DashboardReport)
async def update_report(
    report_id: int,
    report: DashboardReportUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以更新报告
):
    """更新报告"""
    db_report = await DashboardService.update_report(db, report_id=report_id, report_update=report)
    if db_report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return db_report

@dashboard_router.delete("/reports/{report_id}")
async def delete_report(
    report_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以删除报告
):
    """删除报告"""
    result = await DashboardService.delete_report(db, report_id=report_id)
    if not result:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"message": "Report deleted successfully"}

@dashboard_router.get("/reports/{report_id}/charts", response_model=List[DashboardChart])
async def read_charts_by_report(
    report_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """根据报告ID获取图表列表"""
    charts = await DashboardService.get_charts_by_report(db, report_id=report_id)
    return charts

@dashboard_router.post("/charts", response_model=DashboardChart)
async def create_chart(
    chart: DashboardChartCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以创建图表
):
    """创建图表"""
    return await DashboardService.create_chart(db, chart)

@dashboard_router.put("/charts/{chart_id}", response_model=DashboardChart)
async def update_chart(
    chart_id: int,
    chart: DashboardChartUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以更新图表
):
    """更新图表"""
    db_chart = await DashboardService.update_chart(db, chart_id=chart_id, chart_update=chart)
    if db_chart is None:
        raise HTTPException(status_code=404, detail="Chart not found")
    return db_chart

@dashboard_router.delete("/charts/{chart_id}")
async def delete_chart(
    chart_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以删除图表
):
    """删除图表"""
    result = await DashboardService.delete_chart(db, chart_id=chart_id)
    if not result:
        raise HTTPException(status_code=404, detail="Chart not found")
    return {"message": "Chart deleted successfully"}

@dashboard_router.get("/charts/{chart_id}/kpis", response_model=List[DashboardKPI])
async def read_kpis_by_chart(
    chart_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """根据图表ID获取KPI列表"""
    kpis = await DashboardService.get_kpis_by_chart(db, chart_id=chart_id)
    return kpis

@dashboard_router.post("/kpis", response_model=DashboardKPI)
async def create_kpi(
    kpi: DashboardKPICreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以创建KPI
):
    """创建KPI"""
    return await DashboardService.create_kpi(db, kpi)

@dashboard_router.put("/kpis/{kpi_id}", response_model=DashboardKPI)
async def update_kpi(
    kpi_id: int,
    kpi: DashboardKPIUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以更新KPI
):
    """更新KPI"""
    db_kpi = await DashboardService.update_kpi(db, kpi_id=kpi_id, kpi_update=kpi)
    if db_kpi is None:
        raise HTTPException(status_code=404, detail="KPI not found")
    return db_kpi

@dashboard_router.delete("/kpis/{kpi_id}")
async def delete_kpi(
    kpi_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)  # 只有超级管理员可以删除KPI
):
    """删除KPI"""
    result = await DashboardService.delete_kpi(db, kpi_id=kpi_id)
    if not result:
        raise HTTPException(status_code=404, detail="KPI not found")
    return {"message": "KPI deleted successfully"}

# 统计数据API (所有活跃用户都可以访问)
@dashboard_router.get("/stats/sales-funnel", response_model=SalesFunnelResult)
async def get_sales_funnel_stats(
    days: int = 30,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取销售漏斗统计数据"""
    return await DashboardService.get_sales_funnel_stats(db, days=days, user=current_user)

@dashboard_router.get("/stats/sales-performance", response_model=SalesPerformanceResult)
async def get_sales_performance_stats(
    days: int = 30,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取销售业绩统计数据"""
    return await DashboardService.get_sales_performance_stats(db, days=days, user=current_user)

@dashboard_router.get("/stats/customer-analysis", response_model=CustomerAnalysisResult)
async def get_customer_analysis_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取客户分析统计数据"""
    return await DashboardService.get_customer_analysis_stats(db, user=current_user)

@dashboard_router.get("/stats/sales-activity", response_model=StatisticResult)
async def get_sales_activity_stats(
    days: int = 30,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取销售活动统计数据"""
    return await DashboardService.get_sales_activity_stats(db, days=days, user=current_user)

@dashboard_router.get("/stats/top-salespeople", response_model=StatisticResult)
async def get_top_salespeople_stats(
    limit: int = 5,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取销售员排行榜数据"""
    return await DashboardService.get_top_salespeople_stats(db, limit=limit, user=current_user)


# 新增的统计数据API端点
@dashboard_router.get("/stats/opportunity-funnel", response_model=List[OpportunityFunnelData])
async def get_opportunity_funnel_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取商机漏斗统计数据"""
    return await DashboardService.get_opportunity_funnel_stats(db, user=current_user)

@dashboard_router.get("/stats/customer-trend", response_model=List[CustomerTrendData])
async def get_customer_trend_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取客户增长趋势统计数据"""
    return await DashboardService.get_customer_trend_stats(db, user=current_user)

@dashboard_router.get("/stats/performance-ranking", response_model=List[PerformanceRankingData])
async def get_performance_ranking_stats(
    limit: int = 10,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取业绩排行榜统计数据"""
    return await DashboardService.get_performance_ranking_stats(db, limit=limit, user=current_user)





@dashboard_router.get("/statistics")
async def get_dashboard_statistics(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取综合看板统计数据"""
    try:
        statistics = await DashboardService.get_dashboard_statistics(db, user=current_user)
        return {
            "success": True,
            "data": statistics,
            "message": "获取成功"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@dashboard_router.get("/top10_opportunities_this_month")
async def get_top10_opportunities_this_month(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取当前用户当月新增的前10个商机"""
    try:
        # 获取当前月份的开始和结束日期
        today = datetime.now()
        first_day_of_month = today.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        last_day_of_month = (first_day_of_month + timedelta(days=31)).replace(day=1) - timedelta(seconds=1)
        
        # 从认证信息获取当前用户ID
        current_user_id = getattr(current_user, 'id')
        
        # 调用服务方法获取数据
        opportunities = await DashboardService.get_top10_opportunities_this_month(
            db, 
            current_user_id, 
            first_day_of_month, 
            last_day_of_month
        )
        
        return {
            "success": True,
            "data": opportunities,
            "message": "获取成功"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# 新增的客户分析API端点
@dashboard_router.get("/stats/customer-industry-distribution")
async def get_customer_industry_distribution(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取客户行业分布统计数据"""
    return await DashboardService.get_customer_industry_distribution(db, user=current_user)

@dashboard_router.get("/stats/customer-source-distribution")
async def get_customer_source_distribution(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取客户来源分布统计数据"""
    return await DashboardService.get_customer_source_distribution(db, user=current_user)

@dashboard_router.get("/stats/customer-retention-rate")
async def get_customer_retention_rate(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取客户留存率趋势统计数据"""
    return await DashboardService.get_customer_retention_rate(db, user=current_user)


# 新增的商机分析API端点
@dashboard_router.get("/stats/opportunity-value-distribution")
async def get_opportunity_value_distribution(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取商机价值分布统计数据"""
    return await DashboardService.get_opportunity_value_distribution(db, user=current_user)

@dashboard_router.get("/stats/sales-performance-comparison")
async def get_sales_performance_comparison(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取销售业绩对比统计数据"""
    return await DashboardService.get_sales_performance_comparison(db, user=current_user)