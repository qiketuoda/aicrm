"""操作日志相关API"""

from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from datetime import datetime, timedelta

from app.database import get_db
from app.services.admin import AdminOperationLogService
from app.schemas.admin import (
    AdminOperationLog, AdminOperationLogCreate
)
from app.api.auth import get_current_active_admin_user,get_current_active_admin_superuser

# 操作日志管理路由
log_router = APIRouter(prefix="/admin", tags=["管理员操作日志管理api"])

@log_router.get("/logs/{log_id}", response_model=AdminOperationLog)
async def read_operation_log(
    log_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """获取操作日志详情"""
    db_log = await AdminOperationLogService.get_operation_log(db, log_id=log_id)
    if db_log is None:
        raise HTTPException(status_code=404, detail="Operation log not found")
    return db_log

@log_router.get("/logs", response_model=List[AdminOperationLog])
async def read_operation_logs(
    skip: int = 0,
    limit: int = 100,
    user_id: Optional[int] = None,
    operation: Optional[str] = None,
    module: Optional[str] = None,
    start_time: Optional[datetime] = None,
    end_time: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_user)
):
    """获取操作日志列表"""
    logs = await AdminOperationLogService.get_operation_logs(
        db, 
        skip=skip, 
        limit=limit,
        user_id=user_id,
        operation=operation,
        module=module,
        start_time=start_time,
        end_time=end_time
    )
    return logs

@log_router.delete("/logs/{log_id}")
async def delete_operation_log(
    log_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """删除操作日志（仅超级管理员）"""
    result = await AdminOperationLogService.delete_operation_log(db, log_id=log_id)
    if not result:
        raise HTTPException(status_code=404, detail="Operation log not found")
    return {"message": "Operation log deleted successfully"}

@log_router.delete("/logs")
async def delete_operation_logs_before_date(
    before_date: datetime,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """删除指定日期之前的操作日志（仅超级管理员）"""
    count = await AdminOperationLogService.delete_operation_logs_before_date(db, before_date=before_date)
    return {"message": f"Deleted {count} operation logs"}