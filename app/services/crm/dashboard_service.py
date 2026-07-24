"""数据看板服务类"""

from sqlalchemy.ext.asyncio import AsyncSession
from app.models import (
    DashboardReport, DashboardChart, DashboardKPI, DashboardDataCache,
    Lead, Customer, Opportunity, FollowUp, User
)
from app.schemas import (
    DashboardReportCreate, DashboardReportUpdate,
    DashboardChartCreate, DashboardChartUpdate,
    DashboardKPICreate, DashboardKPIUpdate,
    StatisticResult, SalesFunnelResult, 
    SalesPerformanceResult, CustomerAnalysisResult
)
from typing import List, Optional, Dict, Any
from sqlalchemy.future import select
from sqlalchemy import update, delete, and_, func, text
from datetime import datetime, timedelta
import json
import asyncio

class PermissionFilter:
    """权限过滤工具类"""
    
    @staticmethod
    async def get_user_department_users(db: AsyncSession, user_id: int) -> List[int]:
        """获取用户所在部门的所有用户ID"""
        # 获取用户信息
        stmt = select(User).where(User.id == user_id)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        
        if not user or not getattr(user, 'department_id'):
            return []
        
        # 获取部门所有用户
        stmt = select(User.id).where(User.department_id == getattr(user, 'department_id'))
        result = await db.execute(stmt)
        return [id[0] for id in result.fetchall()]
    
    @staticmethod
    def is_department_manager(user: User) -> bool:
        """判断用户是否为部门经理"""
        # 假设通过position字段判断是否为部门经理
        pos = getattr(user, 'position')
        return bool(pos and '经理' in pos)
    
    @staticmethod
    async def get_visible_user_ids(db: AsyncSession, user: User) -> List[int]:
        """获取用户可见的所有用户ID列表"""
        # 管理员可以查看所有数据
        if getattr(user, 'user_type') == "admin":
            return []  # 返回空列表表示不过滤
        
        # 部门经理可以查看本部门所有用户的数据
        if PermissionFilter.is_department_manager(user):
            return await PermissionFilter.get_user_department_users(db, getattr(user, 'id'))
        
        # 普通用户只能查看自己的数据
        return [getattr(user, 'id')]

class DashboardService:
    """数据看板服务类"""
    
    @staticmethod
    async def get_report(db: AsyncSession, report_id: int) -> Optional[DashboardReport]:
        """根据ID获取报告"""
        stmt = select(DashboardReport).where(DashboardReport.id == report_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_report_by_code(db: AsyncSession, code: str) -> Optional[DashboardReport]:
        """根据代码获取报告"""
        stmt = select(DashboardReport).where(DashboardReport.code == code)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_reports(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[DashboardReport]:
        """获取报告列表"""
        stmt = select(DashboardReport).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_report(db: AsyncSession, report: DashboardReportCreate) -> DashboardReport:
        """创建报告"""
        db_report = DashboardReport(**report.dict())
        db.add(db_report)
        await db.commit()
        await db.refresh(db_report)
        return db_report
    
    @staticmethod
    async def update_report(db: AsyncSession, report_id: int, report_update: DashboardReportUpdate) -> Optional[DashboardReport]:
        """更新报告"""
        stmt = select(DashboardReport).where(DashboardReport.id == report_id)
        result = await db.execute(stmt)
        db_report = result.scalar_one_or_none()
        
        if db_report is None:
            return None
            
        update_data = report_update.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_report, field, value)
            
        await db.commit()
        await db.refresh(db_report)
        return db_report
    
    @staticmethod
    async def delete_report(db: AsyncSession, report_id: int) -> bool:
        """删除报告"""
        stmt = delete(DashboardReport).where(DashboardReport.id == report_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    
    @staticmethod
    async def get_chart(db: AsyncSession, chart_id: int) -> Optional[DashboardChart]:
        """根据ID获取图表"""
        stmt = select(DashboardChart).where(DashboardChart.id == chart_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_charts_by_report(db: AsyncSession, report_id: int) -> List[DashboardChart]:
        """根据报告ID获取图表列表"""
        stmt = select(DashboardChart).where(DashboardChart.report_id == report_id).order_by(DashboardChart.order)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_chart(db: AsyncSession, chart: DashboardChartCreate) -> DashboardChart:
        """创建图表"""
        db_chart = DashboardChart(**chart.dict())
        db.add(db_chart)
        await db.commit()
        await db.refresh(db_chart)
        return db_chart
    
    @staticmethod
    async def update_chart(db: AsyncSession, chart_id: int, chart_update: DashboardChartUpdate) -> Optional[DashboardChart]:
        """更新图表"""
        stmt = select(DashboardChart).where(DashboardChart.id == chart_id)
        result = await db.execute(stmt)
        db_chart = result.scalar_one_or_none()
        
        if db_chart is None:
            return None
            
        update_data = chart_update.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_chart, field, value)
            
        await db.commit()
        await db.refresh(db_chart)
        return db_chart
    
    @staticmethod
    async def delete_chart(db: AsyncSession, chart_id: int) -> bool:
        """删除图表"""
        stmt = delete(DashboardChart).where(DashboardChart.id == chart_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    
    @staticmethod
    async def get_kpi(db: AsyncSession, kpi_id: int) -> Optional[DashboardKPI]:
        """根据ID获取KPI"""
        stmt = select(DashboardKPI).where(DashboardKPI.id == kpi_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_kpis_by_chart(db: AsyncSession, chart_id: int) -> List[DashboardKPI]:
        """根据图表ID获取KPI列表"""
        stmt = select(DashboardKPI).where(DashboardKPI.chart_id == chart_id)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_kpi(db: AsyncSession, kpi: DashboardKPICreate) -> DashboardKPI:
        """创建KPI"""
        db_kpi = DashboardKPI(**kpi.dict())
        db.add(db_kpi)
        await db.commit()
        await db.refresh(db_kpi)
        return db_kpi
    
    @staticmethod
    async def update_kpi(db: AsyncSession, kpi_id: int, kpi_update: DashboardKPIUpdate) -> Optional[DashboardKPI]:
        """更新KPI"""
        stmt = select(DashboardKPI).where(DashboardKPI.id == kpi_id)
        result = await db.execute(stmt)
        db_kpi = result.scalar_one_or_none()
        
        if db_kpi is None:
            return None
            
        update_data = kpi_update.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_kpi, field, value)
            
        await db.commit()
        await db.refresh(db_kpi)
        return db_kpi
    
    @staticmethod
    async def delete_kpi(db: AsyncSession, kpi_id: int) -> bool:
        """删除KPI"""
        stmt = delete(DashboardKPI).where(DashboardKPI.id == kpi_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    
    # 统计数据相关方法
    @staticmethod
    async def get_sales_funnel_stats(db: AsyncSession, days: int = 30, user: Optional[User] = None) -> SalesFunnelResult:
        """获取销售漏斗统计数据"""
        # 计算时间范围
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=days)
        
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 查询各阶段线索数量
        # 1. 总线索数
        stmt_leads = select(func.count(Lead.id)).where(
            Lead.created_at >= start_date
        )
        # 添加用户过滤
        if visible_user_ids:
            stmt_leads = stmt_leads.where(Lead.assigned_to.in_(visible_user_ids))
        result_leads = await db.execute(stmt_leads)
        total_leads = result_leads.scalar()
        
        # 2. 已转换的线索数
        stmt_converted = select(func.count(Lead.id)).where(
            and_(
                Lead.is_converted == True,
                Lead.created_at >= start_date
            )
        )
        # 添加用户过滤
        if visible_user_ids:
            stmt_converted = stmt_converted.where(Lead.assigned_to.in_(visible_user_ids))
        result_converted = await db.execute(stmt_converted)
        converted_leads = result_converted.scalar()
        
        # 3. 商机数
        stmt_opportunities = select(func.count(Opportunity.id)).where(
            Opportunity.created_at >= start_date
        )
        # 添加用户过滤
        if visible_user_ids:
            stmt_opportunities = stmt_opportunities.where(Opportunity.assigned_to.in_(visible_user_ids))
        result_opportunities = await db.execute(stmt_opportunities)
        total_opportunities = result_opportunities.scalar()
        
        # 4. 成交商机数
        stmt_won = select(func.count(Opportunity.id)).where(
            and_(
                Opportunity.opportunity_stage == "won",
                Opportunity.created_at >= start_date
            )
        )
        # 添加用户过滤
        if visible_user_ids:
            stmt_won = stmt_won.where(Opportunity.assigned_to.in_(visible_user_ids))
        result_won = await db.execute(stmt_won)
        won_opportunities = result_won.scalar()
        
        # 构造销售漏斗数据
        stages = ["线索", "意向客户", "商机", "成交"]
        counts = [total_leads or 0, converted_leads or 0, total_opportunities or 0, won_opportunities or 0]
        
        # 计算转化率
        conversion_rates = []
        if (total_leads or 0) > 0:
            t = total_leads or 0
            c = converted_leads or 0
            o = total_opportunities or 0
            w = won_opportunities or 0
            conversion_rates.append(100.0)
            conversion_rates.append(round(c / t * 100, 1))
            conversion_rates.append(round(o / c * 100, 1) if c > 0 else 0.0)
            conversion_rates.append(round(w / o * 100, 1) if o > 0 else 0.0)
        else:
            conversion_rates = [0.0, 0.0, 0.0, 0.0]
        
        return SalesFunnelResult(
            stages=stages,
            counts=counts,
            conversion_rates=conversion_rates
        )
    
    @staticmethod
    async def get_sales_performance_stats(db: AsyncSession, days: int = 30, user: Optional[User] = None) -> SalesPerformanceResult:
        """获取销售业绩统计数据"""
        # 按月统计最近6个月的数据
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=days)
        
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 获取周期列表（按月）
        periods = []
        actual_sales = []
        target_sales = []
        
        # 生成周期数据
        for i in range(6):
            # 计算每个月的开始和结束时间
            month_start = end_date.replace(day=1) - timedelta(days=30 * i)
            month_end = (month_start.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
            
            periods.insert(0, month_start.strftime("%Y-%m"))
            
            # 查询该月的实际销售额
            stmt_actual = select(func.coalesce(func.sum(Opportunity.amount), 0)).where(
                and_(
                    Opportunity.opportunity_stage == "won",
                    Opportunity.updated_at >= month_start,
                    Opportunity.updated_at <= month_end
                )
            )
            # 添加用户过滤
            if visible_user_ids:
                stmt_actual = stmt_actual.where(Opportunity.assigned_to.in_(visible_user_ids))
            result_actual = await db.execute(stmt_actual)
            actual_amount = float(result_actual.scalar() or 0)
            actual_sales.insert(0, actual_amount)
            
            # 目标销售额（示例数据，实际应该从目标设定表中获取）
            target_sales.insert(0, actual_amount * 1.2)  # 假设目标比实际高20%
        
        # 计算完成率
        completion_rates = []
        for actual, target in zip(actual_sales, target_sales):
            if target > 0:
                completion_rates.append(round(actual / target * 100, 1))
            else:
                completion_rates.append(0)
        
        return SalesPerformanceResult(
            periods=periods,
            actual_sales=actual_sales,
            target_sales=target_sales,
            completion_rates=completion_rates
        )
    
    @staticmethod
    async def get_customer_analysis_stats(db: AsyncSession, user: Optional[User] = None) -> CustomerAnalysisResult:
        """获取客户分析统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 1. 新客户（最近30天创建的）
        new_customer_stmt = select(func.count(Customer.id)).where(
            Customer.created_at >= datetime.utcnow() - timedelta(days=30)
        )
        # 添加用户过滤
        if visible_user_ids:
            new_customer_stmt = new_customer_stmt.where(Customer.assigned_to.in_(visible_user_ids))
        result_new = await db.execute(new_customer_stmt)
        new_customers = result_new.scalar()
        
        # 2. 活跃客户（有商机或跟进记录的）
        active_customer_stmt = select(func.count(Customer.id)).where(
            Customer.is_active == True
        )
        # 添加用户过滤
        if visible_user_ids:
            active_customer_stmt = active_customer_stmt.where(Customer.assigned_to.in_(visible_user_ids))
        result_active = await db.execute(active_customer_stmt)
        active_customers = result_active.scalar()
        
        # 3. 流失客户（标记为非活跃的）
        inactive_customer_stmt = select(func.count(Customer.id)).where(
            Customer.is_active == False
        )
        # 添加用户过滤
        if visible_user_ids:
            inactive_customer_stmt = inactive_customer_stmt.where(Customer.assigned_to.in_(visible_user_ids))
        result_inactive = await db.execute(inactive_customer_stmt)
        inactive_customers = result_inactive.scalar()
        
        # 4. 公海客户
        public_customer_stmt = select(func.count(Customer.id)).where(
            Customer.is_public == True
        )
        # 添加用户过滤
        if visible_user_ids:
            public_customer_stmt = public_customer_stmt.where(Customer.assigned_to.in_(visible_user_ids))
        result_public = await db.execute(public_customer_stmt)
        public_customers = result_public.scalar()
        
        # 构造数据
        categories = ["新客户", "活跃客户", "流失客户", "公海客户"]
        counts = [new_customers or 0, active_customers or 0, inactive_customers or 0, public_customers or 0]
        
        # 计算百分比
        total = sum(counts)
        percentages = [round(count / total * 100, 1) if total > 0 else 0 for count in counts]
        
        return CustomerAnalysisResult(
            categories=categories,
            counts=counts,
            percentages=percentages
        )
    
    @staticmethod
    async def get_sales_activity_stats(db: AsyncSession, days: int = 30, user: Optional[User] = None) -> StatisticResult:
        """获取销售活动统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 按周统计最近5周的跟进记录
        end_date = datetime.utcnow()
        labels = []
        values = []
        
        for i in range(5):
            # 计算每周的开始和结束时间
            week_start = end_date - timedelta(days=7 * (i + 1))
            week_end = end_date - timedelta(days=7 * i)
            
            labels.insert(0, f"{week_start.strftime('%m-%d')}至{week_end.strftime('%m-%d')}")
            
            # 查询该周的跟进记录数
            stmt = select(func.count(FollowUp.id)).where(
                and_(
                    FollowUp.created_at >= week_start,
                    FollowUp.created_at <= week_end
                )
            )
            # 添加用户过滤
            if visible_user_ids:
                stmt = stmt.where(FollowUp.created_by.in_(visible_user_ids))
            result = await db.execute(stmt)
            count = result.scalar()
            values.insert(0, float(count or 0))
        
        return StatisticResult(
            labels=labels,
            values=values
        )
    
    @staticmethod
    async def get_top_salespeople_stats(db: AsyncSession, limit: int = 5, user: Optional[User] = None) -> StatisticResult:
        """获取销售员排行榜数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 查询销售额最高的前N个销售员
        stmt = select(
            User.username,
            func.coalesce(func.sum(Opportunity.amount), 0).label('total_amount')
        ).select_from(
            User.__table__.join(Opportunity.__table__, User.id == Opportunity.assigned_to, isouter=True)
        ).where(
            Opportunity.opportunity_stage == "won"
        )
        
        # 添加用户过滤
        if visible_user_ids:
            stmt = stmt.where(User.id.in_(visible_user_ids))
        
        stmt = stmt.group_by(
            User.id, User.username
        ).order_by(
            func.coalesce(func.sum(Opportunity.amount), 0).desc()
        ).limit(limit)
        
        result = await db.execute(stmt)
        rows = result.fetchall()
        
        labels = [row[0] for row in rows]
        values = [float(row[1]) for row in rows]
        
        return StatisticResult(
            labels=labels,
            values=values
        )
    
    # 缓存相关方法
    @staticmethod
    async def get_cached_data(db: AsyncSession, cache_key: str) -> Optional[Dict[str, Any]]:
        """获取缓存数据"""
        stmt = select(DashboardDataCache).where(
            and_(
                DashboardDataCache.cache_key == cache_key,
                DashboardDataCache.expires_at > datetime.utcnow()
            )
        )
        result = await db.execute(stmt)
        cache_entry = result.scalar_one_or_none()
        
        if cache_entry:
            return json.loads(str(cache_entry.data))
        return None
    
    @staticmethod
    async def set_cached_data(db: AsyncSession, cache_key: str, data: Dict[str, Any], expire_minutes: int = 60):
        """设置缓存数据"""
        # 先删除已存在的缓存
        stmt = delete(DashboardDataCache).where(DashboardDataCache.cache_key == cache_key)
        await db.execute(stmt)
        
        # 创建新的缓存
        expires_at = datetime.utcnow() + timedelta(minutes=expire_minutes)
        cache_entry = DashboardDataCache(
            cache_key=cache_key,
            data=json.dumps(data),
            expires_at=expires_at
        )
        db.add(cache_entry)
        await db.commit()



    @staticmethod
    async def get_opportunity_funnel_stats(db: AsyncSession, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取商机漏斗统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 定义商机阶段
        opportunity_stages = [
            ("初步接触", "lead"),
            ("需求确认", "qualified"), 
            ("方案报价", "proposal"),
            ("谈判阶段", "negotiation"),
            ("成交", "won"),
            ("失败", "lost")
        ]
        
        # 查询各个阶段的商机数量
        funnel_data = []
        for stage_name, stage_value in opportunity_stages:
            stmt = select(func.count(Opportunity.id)).where(
                Opportunity.opportunity_stage == stage_value
            )
            # 添加用户过滤
            if visible_user_ids:
                stmt = stmt.where(Opportunity.assigned_to.in_(visible_user_ids))
            result = await db.execute(stmt)
            count = result.scalar()
            
            funnel_data.append({
                "name": stage_name,
                "value": count or 0  # 确保不会返回None
            })
        
        return funnel_data
    
    @staticmethod
    async def get_customer_trend_stats(db: AsyncSession, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取客户增长趋势统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 按周统计最近8周的新增客户数和成交客户数
        end_date = datetime.utcnow()
        trend_data = []
        
        for i in range(8):
            # 计算每周的开始和结束时间
            week_start = end_date - timedelta(weeks=i+1)
            week_end = end_date - timedelta(weeks=i)
            
            # 查询该周新增客户数
            new_customer_stmt = select(func.count(Customer.id)).where(
                and_(
                    Customer.created_at >= week_start,
                    Customer.created_at < week_end
                )
            )
            # 添加用户过滤
            if visible_user_ids:
                new_customer_stmt = new_customer_stmt.where(Customer.assigned_to.in_(visible_user_ids))
            result_new = await db.execute(new_customer_stmt)
            new_customers = result_new.scalar()
            
            # 查询该周成交客户数（通过商机成交关联的客户）
            closed_customer_stmt = select(func.count(Customer.id.distinct())).select_from(
                Customer.__table__.join(Opportunity.__table__, Customer.id == Opportunity.customer_id)
            ).where(
                and_(
                    Opportunity.opportunity_stage == "won",
                    Opportunity.updated_at >= week_start,
                    Opportunity.updated_at < week_end
                )
            )
            # 添加用户过滤
            if visible_user_ids:
                closed_customer_stmt = closed_customer_stmt.where(Opportunity.assigned_to.in_(visible_user_ids))
            result_closed = await db.execute(closed_customer_stmt)
            closed_customers = result_closed.scalar()
            
            trend_data.append({
                "name": f"{week_start.strftime('%m-%d')}",
                "新增客户": new_customers or 0,      # 确保不会返回None
                "成交客户": closed_customers or 0    # 确保不会返回None
            })
        
        # 反转顺序使时间从早到晚排列
        trend_data.reverse()
        return trend_data
    
    @staticmethod
    async def get_performance_ranking_stats(db: AsyncSession, limit: int = 10, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取业绩排行榜统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 查询销售额最高的前N个销售员
        stmt = select(
            User.username,
            func.coalesce(func.sum(Opportunity.amount), 0).label('total_amount')
        ).select_from(
            User.__table__.join(Opportunity.__table__, User.id == Opportunity.assigned_to, isouter=True)
        ).where(
            Opportunity.opportunity_stage == "won"
        )
        
        # 添加用户过滤
        if visible_user_ids:
            stmt = stmt.where(User.id.in_(visible_user_ids))
        
        stmt = stmt.group_by(
            User.id, User.username
        ).order_by(
            func.coalesce(func.sum(Opportunity.amount), 0).desc()
        ).limit(limit)
        
        result = await db.execute(stmt)
        rows = result.fetchall()
        
        ranking_data = []
        for row in rows:
            ranking_data.append({
                "name": row[0],
                "业绩": float(row[1]) if row[1] else 0.0  # 确保不会返回None
            })
        
        return ranking_data


    @staticmethod
    async def get_dashboard_statistics(db: AsyncSession, user: Optional[User] = None):
        """获取综合看板统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'is_admin', False)):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 获取客户总数
        customer_stmt = select(Customer.id)
        # 添加用户过滤
        if visible_user_ids:
            customer_stmt = customer_stmt.where(Customer.assigned_to.in_(visible_user_ids))
        customer_result = await db.execute(customer_stmt)
        customer_count = len(customer_result.fetchall())
        
        # 获取新增客户数（本周）
        today = datetime.now()
        start_of_week = today - timedelta(days=today.weekday())
        new_customers_stmt = select(Customer.id).where(
            Customer.created_at >= start_of_week
        )
        # 添加用户过滤
        if visible_user_ids:
            new_customers_stmt = new_customers_stmt.where(Customer.assigned_to.in_(visible_user_ids))
        new_customers_result = await db.execute(new_customers_stmt)
        new_customers_count = len(new_customers_result.fetchall())
        
        # 获取商机总数
        opportunity_stmt = select(Opportunity.id)
        # 添加用户过滤
        if visible_user_ids:
            opportunity_stmt = opportunity_stmt.where(Opportunity.assigned_to.in_(visible_user_ids))
        opportunity_result = await db.execute(opportunity_stmt)
        opportunity_count = len(opportunity_result.fetchall())
        
        # 获取总业绩
        total_revenue_stmt = select(func.sum(Opportunity.amount)).where(
            Opportunity.opportunity_stage == "won"
        )
        # 添加用户过滤
        if visible_user_ids:
            total_revenue_stmt = total_revenue_stmt.where(Opportunity.assigned_to.in_(visible_user_ids))
        total_revenue_result = await db.execute(total_revenue_stmt)
        total_revenue = total_revenue_result.scalar_one() or 0
        
        return {
            "customer_count": customer_count,
            "new_customers_count": new_customers_count,
            "opportunity_count": opportunity_count,
            "total_revenue": total_revenue
        }
    
    @staticmethod
    async def get_top10_opportunities_this_month(
        db: AsyncSession, 
        user_id: int, 
        start_date: datetime, 
        end_date: datetime
    ) -> List[Opportunity]:
        """获取指定用户当月新增的前10个商机"""
        stmt = select(Opportunity).where(
            Opportunity.assigned_to == user_id,
            Opportunity.created_at >= start_date,
            Opportunity.created_at <= end_date
        ).order_by(Opportunity.created_at.desc()).limit(10)
        
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def get_customer_industry_distribution(db: AsyncSession, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取客户行业分布统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 查询各行业客户数量
        stmt = select(
            Customer.industry,
            func.count(Customer.id).label('count')
        )
        
        # 添加用户过滤
        if visible_user_ids:
            stmt = stmt.where(Customer.assigned_to.in_(visible_user_ids))
        
        stmt = stmt.group_by(Customer.industry).order_by(func.count(Customer.id).desc())
        
        result = await db.execute(stmt)
        rows = result.fetchall()
        
        industry_data = []
        for row in rows:
            if row.industry:
                industry_data.append({
                    "name": row.industry,
                    "客户数": row.count
                })
        
        # 如果没有数据，返回空列表
        return industry_data
    
    @staticmethod
    async def get_customer_source_distribution(db: AsyncSession, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取客户来源分布统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 查询各来源客户数量（通过线索转换）
        stmt = select(
            Lead.lead_source,
            func.count(Customer.id).label('count')
        ).select_from(
            Customer.__table__.join(Lead.__table__, Customer.id == Lead.converted_customer_id)
        )
        
        # 添加用户过滤
        if visible_user_ids:
            stmt = stmt.where(Lead.assigned_to.in_(visible_user_ids))
        
        stmt = stmt.group_by(Lead.lead_source).order_by(func.count(Customer.id).desc())
        
        result = await db.execute(stmt)
        rows = result.fetchall()
        
        source_data = []
        for row in rows:
            if row.lead_source:
                source_data.append({
                    "name": row.lead_source,
                    "value": row.count
                })
        
        # 如果没有数据，返回空列表
        return source_data
    
    @staticmethod
    async def get_customer_retention_rate(db: AsyncSession, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取客户留存率趋势统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 计算最近6个月的留存率
        end_date = datetime.utcnow()
        retention_data = []
        
        for i in range(6):
            # 计算当前月份和上一个月份
            current_month = end_date - timedelta(days=30 * i)
            previous_month = end_date - timedelta(days=30 * (i + 1))
            
            # 计算月份的开始和结束
            current_month_start = current_month.replace(day=1)
            current_month_end = (current_month_start.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
            previous_month_start = previous_month.replace(day=1)
            previous_month_end = (previous_month_start.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
            
            # 查询上月份新增的客户数
            new_customers_stmt = select(func.count(Customer.id)).where(
                and_(
                    Customer.created_at >= previous_month_start,
                    Customer.created_at <= previous_month_end
                )
            )
            # 添加用户过滤
            if visible_user_ids:
                new_customers_stmt = new_customers_stmt.where(Customer.assigned_to.in_(visible_user_ids))
            new_customers_result = await db.execute(new_customers_stmt)
            new_customers_count = new_customers_result.scalar() or 0
            
            # 查询当前月份仍然活跃的客户数（从上月份新增的客户中）
            if new_customers_count > 0:
                retained_customers_stmt = select(func.count(Customer.id)).where(
                    and_(
                        Customer.created_at >= previous_month_start,
                        Customer.created_at <= previous_month_end,
                        Customer.is_active == True,
                        Customer.updated_at >= current_month_start
                    )
                )
                # 添加用户过滤
                if visible_user_ids:
                    retained_customers_stmt = retained_customers_stmt.where(Customer.assigned_to.in_(visible_user_ids))
                retained_customers_result = await db.execute(retained_customers_stmt)
                retained_customers_count = retained_customers_result.scalar() or 0
                
                # 计算留存率
                retention_rate = round((retained_customers_count / new_customers_count) * 100, 1)
            else:
                retention_rate = 0
            
            retention_data.insert(0, {
                "name": current_month_start.strftime('%Y-%m'),
                "客户留存率": retention_rate
            })
        
        return retention_data
    
    @staticmethod
    async def get_opportunity_value_distribution(db: AsyncSession, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取商机价值分布统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 定义价值区间
        value_ranges = [
            ("高价值(>50万)", 500000, float('inf')),
            ("中等价值(10-50万)", 100000, 500000),
            ("低价值(<10万)", 0, 100000)
        ]
        
        value_data = []
        for range_name, min_value, max_value in value_ranges:
            stmt = select(func.count(Opportunity.id))
            
            # 添加金额范围过滤
            if max_value == float('inf'):
                stmt = stmt.where(Opportunity.amount > min_value)
            else:
                stmt = stmt.where(and_(Opportunity.amount >= min_value, Opportunity.amount <= max_value))
            
            # 添加用户过滤
            if visible_user_ids:
                stmt = stmt.where(Opportunity.assigned_to.in_(visible_user_ids))
            
            result = await db.execute(stmt)
            count = result.scalar() or 0
            
            value_data.append({
                "name": range_name,
                "商机数": count
            })
        
        return value_data
    
    @staticmethod
    async def get_sales_performance_comparison(db: AsyncSession, user: Optional[User] = None) -> List[Dict[str, Any]]:
        """获取销售业绩对比统计数据"""
        # 获取用户可见的用户ID列表
        visible_user_ids = []
        if user and not (getattr(user, 'is_superuser', False) or getattr(user, 'user_type') == "admin"):
            visible_user_ids = await PermissionFilter.get_visible_user_ids(db, user)
        
        # 查询销售人员列表
        user_stmt = select(User.id, User.username)
        if visible_user_ids:
            user_stmt = user_stmt.where(User.id.in_(visible_user_ids))
        user_result = await db.execute(user_stmt)
        users = user_result.fetchall()
        
        performance_data = []
        for user_id, username in users:
            # 查询该销售人员的商机数
            total_opps_stmt = select(func.count(Opportunity.id)).where(
                Opportunity.assigned_to == user_id
            )
            total_opps_result = await db.execute(total_opps_stmt)
            total_opps = total_opps_result.scalar() or 0
            
            # 查询该销售人员的成交数
            won_opps_stmt = select(func.count(Opportunity.id)).where(
                and_(
                    Opportunity.assigned_to == user_id,
                    Opportunity.opportunity_stage == "won"
                )
            )
            won_opps_result = await db.execute(won_opps_stmt)
            won_opps = won_opps_result.scalar() or 0
            
            if total_opps > 0 or won_opps > 0:
                performance_data.append({
                    "name": username,
                    "商机数": total_opps,
                    "成交数": won_opps
                })
        
        # 按商机数降序排序
        performance_data.sort(key=lambda x: x["商机数"], reverse=True)
        
        # 限制返回前5个销售人员
        return performance_data[:5]