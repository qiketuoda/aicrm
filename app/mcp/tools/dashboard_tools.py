"""
数据看板 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.dashboard_service import DashboardService
from app.mcp.registry import mcp_tool


class DashboardTools:
    """数据看板工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_get_dashboard_summary",
        description="获取CRM数据看板概览统计（客户数、商机数、合同数、跟进数等）",
        input_schema={
            "type": "object",
            "properties": {},
        },
    )
    async def get_dashboard_summary(args: Dict[str, Any], db: AsyncSession, user: User):
        """获取数据看板概览"""
        summary = await DashboardService.get_dashboard_statistics(db, user=user)
        return summary

    @staticmethod
    @mcp_tool(
        name="crm_get_dashboard_kpi",
        description="获取CRM关键KPI指标（新增客户、新增商机、新增合同等）",
        input_schema={
            "type": "object",
            "properties": {
                "days": {"type": "integer", "description": "统计天数，默认30天", "default": 30},
            },
        },
    )
    async def get_dashboard_kpi(args: Dict[str, Any], db: AsyncSession, user: User):
        days = args.get("days", 30)
        kpi = await DashboardService.get_sales_performance_stats(db, days=days, user=user)
        return kpi

    @staticmethod
    @mcp_tool(
        name="crm_get_opportunity_pipeline",
        description="获取商机管道统计（按阶段分组的商机数量和金额）",
        input_schema={
            "type": "object",
            "properties": {},
        },
    )
    async def get_opportunity_pipeline(args: Dict[str, Any], db: AsyncSession, user: User):
        pipeline = await DashboardService.get_opportunity_funnel_stats(db, user=user)
        return pipeline

    @staticmethod
    @mcp_tool(
        name="crm_get_upcoming_followups",
        description="获取即将到期的跟进任务",
        input_schema={
            "type": "object",
            "properties": {
                "days": {"type": "integer", "description": "未来几天内的跟进", "default": 7},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 20},
            },
        },
    )
    async def get_upcoming_followups(args: Dict[str, Any], db: AsyncSession, user: User):
        followups = await DashboardService.get_sales_activity_stats(db, days=args.get("days", 7), user=user)
        return {
            "total": len(followups) if isinstance(followups, list) else 0,
            "items": followups if isinstance(followups, list) else [],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_recent_activities",
        description="获取最近CRM活动记录（最新创建的客户、商机、跟进等）",
        input_schema={
            "type": "object",
            "properties": {
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 10},
            },
        },
    )
    async def get_recent_activities(args: Dict[str, Any], db: AsyncSession, user: User):
        from datetime import datetime, timedelta
        limit = args.get("limit", 10)
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=30)
        activities = await DashboardService.get_top10_opportunities_this_month(
            db, user_id=getattr(user, 'id'), start_date=start_date, end_date=end_date
        )
        return {
            "total": len(activities) if isinstance(activities, list) else 0,
            "items": activities if isinstance(activities, list) else [],
        }

if TYPE_CHECKING:
    from app.models.users import User
