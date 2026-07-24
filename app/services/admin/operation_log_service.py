"""操作日志服务类"""

from sqlalchemy.ext.asyncio import AsyncSession
from app.models.admin import AdminOperationLog
from app.schemas.admin import AdminOperationLogCreate, AdminOperationLogUpdate
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy import update, delete, desc
from datetime import datetime, timedelta

class AdminOperationLogService:
    """管理员操作日志服务类"""
    
    @staticmethod
    async def get_operation_log(db: AsyncSession, log_id: int) -> Optional[AdminOperationLog]:
        """根据ID获取操作日志"""
        stmt = select(AdminOperationLog).where(AdminOperationLog.id == log_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_operation_logs(
        db: AsyncSession, 
        skip: int = 0, 
        limit: int = 100,
        user_id: Optional[int] = None,
        operation: Optional[str] = None,
        module: Optional[str] = None,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None
    ) -> List[AdminOperationLog]:
        """获取操作日志列表，支持多种筛选条件"""
        stmt = select(AdminOperationLog)
        
        if user_id is not None:
            stmt = stmt.where(AdminOperationLog.user_id == user_id)
            
        if operation is not None:
            stmt = stmt.where(AdminOperationLog.operation == operation)
            
        if module is not None:
            stmt = stmt.where(AdminOperationLog.module == module)
            
        if start_time is not None:
            stmt = stmt.where(AdminOperationLog.created_at >= start_time)
            
        if end_time is not None:
            stmt = stmt.where(AdminOperationLog.created_at <= end_time)
            
        stmt = stmt.order_by(desc(AdminOperationLog.created_at)).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_operation_log(db: AsyncSession, log: AdminOperationLogCreate) -> AdminOperationLog:
        """创建操作日志"""
        db_log = AdminOperationLog(**log.dict())
        db.add(db_log)
        await db.commit()
        await db.refresh(db_log)
        return db_log
    
    @staticmethod
    async def delete_operation_log(db: AsyncSession, log_id: int) -> bool:
        """删除操作日志"""
        stmt = delete(AdminOperationLog).where(AdminOperationLog.id == log_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    
    @staticmethod
    async def delete_operation_logs_before_date(db: AsyncSession, before_date: datetime) -> int:
        """删除指定日期之前的操作日志"""
        stmt = delete(AdminOperationLog).where(AdminOperationLog.created_at < before_date)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0)
    
    @staticmethod
    async def get_operation_stats(
        db: AsyncSession,
        days: int = 7
    ):
        """获取操作统计信息"""
        # 这里可以实现统计功能，如按天统计操作次数等
        pass