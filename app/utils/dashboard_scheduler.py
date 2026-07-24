"""数据看板定时任务"""

import asyncio
import logging
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.database import get_db, engine
from app.services.crm.dashboard_service import DashboardService
from app.models import (
    Lead, Customer, Opportunity, FollowUp
)
from sqlalchemy import func, and_

logger = logging.getLogger(__name__)

class DashboardScheduler:
    """数据看板定时任务调度器"""
    
    def __init__(self):
        self.running = False
        self.task = None
    
    async def start(self):
        """启动定时任务"""
        if not self.running:
            self.running = True
            self.task = asyncio.create_task(self._run_scheduler())
            logger.info("Dashboard scheduler started")
    
    async def stop(self):
        """停止定时任务"""
        if self.running:
            self.running = False
            if self.task:
                self.task.cancel()
                try:
                    await self.task
                except asyncio.CancelledError:
                    pass
            logger.info("Dashboard scheduler stopped")
    
    async def _run_scheduler(self):
        """运行调度器"""
        while self.running:
            try:
                # 每小时执行一次统计更新
                await self._update_statistics()
                await asyncio.sleep(3600)  # 等待1小时
            except Exception as e:
                logger.error(f"Error in dashboard scheduler: {e}")
                await asyncio.sleep(60)  # 出错后等待1分钟再重试
    
    async def _update_statistics(self):
        """更新统计数据"""
        logger.info("Updating dashboard statistics")
        
        try:
            # 创建数据库会话
            async with AsyncSession(engine) as db:
                # 更新销售漏斗数据
                sales_funnel_data = await DashboardService.get_sales_funnel_stats(db)
                await DashboardService.set_cached_data(
                    db, 
                    "sales_funnel_stats", 
                    sales_funnel_data.dict(), 
                    expire_minutes=120
                )
                
                # 更新销售业绩数据
                sales_performance_data = await DashboardService.get_sales_performance_stats(db)
                await DashboardService.set_cached_data(
                    db, 
                    "sales_performance_stats", 
                    sales_performance_data.dict(), 
                    expire_minutes=120
                )
                
                # 更新客户分析数据
                customer_analysis_data = await DashboardService.get_customer_analysis_stats(db)
                await DashboardService.set_cached_data(
                    db, 
                    "customer_analysis_stats", 
                    customer_analysis_data.dict(), 
                    expire_minutes=120
                )
                
                # 更新销售活动数据
                sales_activity_data = await DashboardService.get_sales_activity_stats(db)
                await DashboardService.set_cached_data(
                    db, 
                    "sales_activity_stats", 
                    sales_activity_data.dict(), 
                    expire_minutes=120
                )
                
                # 更新销售员排行榜数据
                top_salespeople_data = await DashboardService.get_top_salespeople_stats(db)
                await DashboardService.set_cached_data(
                    db, 
                    "top_salespeople_stats", 
                    top_salespeople_data.dict(), 
                    expire_minutes=120
                )
                
                logger.info("Dashboard statistics updated successfully")
                
        except Exception as e:
            logger.error(f"Error updating dashboard statistics: {e}")


# 实例化调度器
dashboard_scheduler = DashboardScheduler()