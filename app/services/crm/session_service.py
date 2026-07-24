"""会话管理服务"""

import uuid
from datetime import datetime, timedelta
from typing import Optional, Dict, Any, List
from app.utils.cache_manager import cache_manager
from app.utils.logger import get_logger
from app.core.config import settings

logger = get_logger(__name__)


class SessionService:
    """会话管理服务类"""
    
    def __init__(self):
        # 从配置中获取会话相关配置
        self.session_expire_time = getattr(settings, 'SESSION_EXPIRE_TIME', 86400)  # 默认24小时
        self.temp_file_retention_time = getattr(settings, 'TEMP_FILE_RETENTION_TIME', 172800)  # 默认48小时
    
    def create_session(self, user_id: str, business_type: str, 
                     business_id: Optional[str] = None,
                     operation_type: str = "unknown",
                     metadata: Optional[Dict[str, Any]] = None) -> str:
        """
        创建新会话
        
        :param user_id: 用户ID
        :param business_type: 业务类型（如'contract', 'customer'等）
        :param business_id: 业务ID（如果是编辑操作）
        :param operation_type: 操作类型（'create', 'edit', 'delete'等）
        :param metadata: 扩展元数据
        :return: 会话ID
        """
        # 生成唯一会话ID
        session_id = str(uuid.uuid4())
        
        # 构造会话数据
        session_data = {
            'session_id': session_id,
            'user_id': user_id,
            'business_type': business_type,
            'business_id': business_id,
            'operation_type': operation_type,
            'created_at': datetime.utcnow(),
            'expires_at': datetime.utcnow() + timedelta(seconds=self.session_expire_time),
            'metadata': metadata or {}
        }
        
        # 存储到缓存中
        cache_key = f"session:{session_id}"
        cache_manager.set(cache_key, session_data, timeout=self.session_expire_time)
        
        # 记录审计日志
        self._log_session_operation(
            user_id=user_id,
            session_id=session_id,
            operation="CREATE_SESSION",
            business_type=business_type,
            business_id=business_id,
            details=f"创建会话，业务类型: {business_type}, 操作类型: {operation_type}"
        )
        
        logger.info(f"创建新会话: {session_id}, 用户: {user_id}, 业务类型: {business_type}")
        return session_id
    
    def validate_session(self, session_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        """
        验证会话有效性
        
        :param session_id: 会话ID
        :param user_id: 用户ID
        :return: 会话数据或None（如果无效）
        """
        if not session_id:
            return None
            
        cache_key = f"session:{session_id}"
        session_data = cache_manager.get(cache_key)
        
        if not session_data:
            return None
            
        # 验证用户权限
        if session_data.get('user_id') != user_id:
            logger.warning(f"会话用户权限验证失败: 会话用户 {session_data.get('user_id')} != 当前用户 {user_id}")
            # 记录审计日志
            self._log_session_operation(
                user_id=user_id,
                session_id=session_id,
                operation="ACCESS_DENIED",
                business_type=session_data.get('business_type'),
                business_id=session_data.get('business_id'),
                details=f"用户 {user_id} 尝试访问不属于自己的会话"
            )
            return None
            
        # 验证是否过期
        if datetime.utcnow() > session_data.get('expires_at'):
            logger.info(f"会话已过期: {session_id}")
            # 记录审计日志
            self._log_session_operation(
                user_id=session_data.get('user_id'),
                session_id=session_id,
                operation="EXPIRE_SESSION",
                business_type=session_data.get('business_type'),
                business_id=session_data.get('business_id'),
                details="会话过期"
            )
            # 删除过期会话
            cache_manager.delete(cache_key)
            return None
            
        return session_data
    
    def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        """
        获取会话信息（不进行权限验证）
        
        :param session_id: 会话ID
        :return: 会话数据或None
        """
        if not session_id:
            return None
            
        cache_key = f"session:{session_id}"
        return cache_manager.get(cache_key)
    
    def delete_session(self, session_id: str, user_id: Optional[str] = None) -> bool:
        """
        删除会话
        
        :param session_id: 会话ID
        :param user_id: 用户ID（可选，如果提供则进行权限验证）
        :return: 是否删除成功
        """
        if not session_id:
            return False
            
        cache_key = f"session:{session_id}"
        session_data = cache_manager.get(cache_key)
        
        if not session_data:
            return False
            
        # 如果提供了用户ID，则进行权限验证
        if user_id and session_data.get('user_id') != user_id:
            logger.warning(f"会话删除权限验证失败: 会话用户 {session_data.get('user_id')} != 当前用户 {user_id}")
            return False
            
        cache_manager.delete(cache_key)
        
        # 记录审计日志
        self._log_session_operation(
            user_id=session_data.get('user_id'),
            session_id=session_id,
            operation="DELETE_SESSION",
            business_type=session_data.get('business_type'),
            business_id=session_data.get('business_id'),
            details="手动删除会话"
        )
        
        logger.info(f"删除会话: {session_id}")
        return True
    
    def get_expired_sessions(self) -> List[Dict[str, Any]]:
        """
        获取所有过期会话
        
        :return: 过期会话列表
        """
        expired_sessions = []
        all_keys = cache_manager.list_keys()
        
        for key in all_keys:
            if key.startswith("session:"):
                session_data = cache_manager.get(key)
                if session_data and datetime.utcnow() > session_data.get('expires_at'):
                    expired_sessions.append(session_data)
                    
        return expired_sessions
    
    def cleanup_expired_sessions(self) -> int:
        """
        清理过期会话
        
        :return: 清理的会话数量
        """
        expired_sessions = self.get_expired_sessions()
        cleaned_count = 0
        
        for session in expired_sessions:
            session_id = str(session.get('session_id', ''))
            cache_key = f"session:{session_id}"
            
            # 记录审计日志
            self._log_session_operation(
                user_id=session.get('user_id', ''),
                session_id=session_id,
                operation="CLEANUP_SESSION",
                business_type=session.get('business_type', ''),
                business_id=session.get('business_id', ''),
                details="定时清理过期会话"
            )
            
            # 删除会话
            cache_manager.delete(cache_key)
            cleaned_count += 1
            
        logger.info(f"清理了 {cleaned_count} 个过期会话")
        return cleaned_count
    
    def get_user_sessions(self, user_id: str) -> List[Dict[str, Any]]:
        """
        获取指定用户的所有会话
        
        :param user_id: 用户ID
        :return: 用户会话列表
        """
        user_sessions = []
        all_keys = cache_manager.list_keys()
        
        for key in all_keys:
            if key.startswith("session:"):
                session_data = cache_manager.get(key)
                if session_data and session_data.get('user_id') == user_id:
                    user_sessions.append(session_data)
                    
        return user_sessions
    
    def get_session_statistics(self) -> Dict[str, Any]:
        """
        获取会话统计信息
        
        :return: 统计信息
        """
        all_keys = cache_manager.list_keys()
        total_sessions = 0
        active_sessions = 0
        expired_sessions = 0
        now = datetime.utcnow()
        
        for key in all_keys:
            if key.startswith("session:"):
                total_sessions += 1
                session_data = cache_manager.get(key)
                if session_data:
                    if now > session_data.get('expires_at'):
                        expired_sessions += 1
                    else:
                        active_sessions += 1
                        
        return {
            'total_sessions': total_sessions,
            'active_sessions': active_sessions,
            'expired_sessions': expired_sessions,
            'last_cleanup_time': getattr(self, '_last_cleanup_time', None)
        }
    
    def _log_session_operation(self, user_id: str, session_id: str, operation: str, 
                              business_type: str, business_id: Optional[str], details: str):
        """
        记录会话操作审计日志
        
        :param user_id: 用户ID
        :param session_id: 会话ID
        :param operation: 操作类型
        :param business_type: 业务类型
        :param business_id: 业务ID
        :param details: 详细信息
        """
        # 使用现有日志系统记录审计日志
        log_data = {
            'timestamp': datetime.utcnow(),
            'user_id': user_id,
            'session_id': session_id,
            'operation': operation,
            'business_type': business_type,
            'business_id': business_id,
            'details': details
        }
        
        logger.info(f"会话审计日志: {log_data}")


# 创建全局会话服务实例
session_service = SessionService()