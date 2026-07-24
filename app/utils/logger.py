"""
fastapi日志模块
"""

import logging
import os
from logging.handlers import TimedRotatingFileHandler, RotatingFileHandler
from typing import Optional
from app.core.config import settings

def setup_logger(name: str, level: int = logging.INFO, 
                 format_string: Optional[str] = None) -> logging.Logger:
    """设置日志记录器"""
    if format_string is None:
        format_string = '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    
    logger = logging.getLogger(name)
    logger.setLevel(level)
    
    # 避免重复添加处理器
    if not logger.handlers:
        # 控制台处理器
        console_handler = logging.StreamHandler()
        console_formatter = logging.Formatter(format_string)
        console_handler.setFormatter(console_formatter)
        logger.addHandler(console_handler)
        
        # 文件处理器（如果指定了日志文件路径）
        if hasattr(settings, 'LOG_FILE_PATH') and settings.LOG_FILE_PATH:
            # 创建日志目录（如果不存在）
            log_dir = os.path.dirname(settings.LOG_FILE_PATH)
            if log_dir and not os.path.exists(log_dir):
                os.makedirs(log_dir)
                
            # Windows 下 TimedRotatingFileHandler 轮转时可能因文件锁失败，
            # 优先使用按大小轮转的 RotatingFileHandler（不改名当前文件，更安全）
            try:
                file_handler = RotatingFileHandler(
                    settings.LOG_FILE_PATH,
                    maxBytes=10 * 1024 * 1024,  # 10MB
                    backupCount=7,
                    encoding='utf-8'
                )
            except Exception:
                # 如果文件处理器创建失败（如权限不足），回退到仅控制台日志
                file_handler = logging.StreamHandler()
            file_handler.setFormatter(console_formatter)
            logger.addHandler(file_handler)
    
    return logger

def get_logger(name: str) -> logging.Logger:
    """
    获取配置好的日志记录器，根据环境配置决定日志级别
    
    Args:
        name (str): 日志记录器名称
        
    Returns:
        logging.Logger: 配置好的日志记录器
    """
    # 根据配置决定日志级别
    if hasattr(settings, 'ENABLE_DETAILED_LOGGING') and settings.ENABLE_DETAILED_LOGGING:
        level = logging.DEBUG
    else:
        level = logging.INFO
        
    return setup_logger(name, level)

# 创建默认的日志记录器
default_logger = setup_logger("CRM_APP")