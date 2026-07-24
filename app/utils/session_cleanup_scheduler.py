"""会话管理定时任务调度器"""

import asyncio
import time
from datetime import datetime
from app.services.crm.session_service import session_service
from app.utils.logger import get_logger
from app.core.config import settings

logger = get_logger(__name__)


class SessionCleanupScheduler:
    """会话清理调度器"""
    
    def __init__(self):
        self.is_running = False
        self.cleanup_interval = getattr(settings, 'SESSION_CLEANUP_INTERVAL', 3600)  # 默认1小时
    
    async def start(self):
        """启动定时清理任务"""
        self.is_running = True
        logger.info("启动会话清理调度器")
        
        while self.is_running:
            try:
                # 执行清理任务
                cleaned_count = session_service.cleanup_expired_sessions()
                setattr(session_service, '_last_cleanup_time', datetime.utcnow())
                
                if cleaned_count > 0:
                    logger.info(f"清理了 {cleaned_count} 个过期会话")
                    
            except Exception as e:
                logger.error(f"会话清理任务执行出错: {str(e)}")
            
            # 等待下次执行
            await asyncio.sleep(self.cleanup_interval)
    
    def stop(self):
        """停止定时清理任务"""
        self.is_running = False
        logger.info("停止会话清理调度器")


# 创建全局调度器实例
session_cleanup_scheduler = SessionCleanupScheduler()