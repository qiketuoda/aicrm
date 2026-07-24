"""通用工具模块"""

import logging
from typing import Any, Dict, Optional
from datetime import datetime

def setup_logger(name: str, level=logging.INFO) -> logging.Logger:
    """设置日志记录器"""
    logger = logging.getLogger(name)
    logger.setLevel(level)
    
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
        )
        handler.setFormatter(formatter)
        logger.addHandler(handler)
    
    return logger

def format_exception(e: Exception) -> str:
    """格式化异常信息"""
    return f"{type(e).__name__}: {str(e)}"

def safe_json_serialize(obj: Any) -> Any:
    """安全地序列化对象为JSON"""
    if isinstance(obj, datetime):
        return obj.isoformat()
    elif isinstance(obj, dict):
        return {key: safe_json_serialize(value) for key, value in obj.items()}
    elif isinstance(obj, (list, tuple)):
        return [safe_json_serialize(item) for item in obj]
    else:
        return obj

def mask_sensitive_data(data: Dict[str, Any], sensitive_fields: Optional[list[str]] = None) -> Dict[str, Any]:
    """遮蔽敏感数据"""
    if sensitive_fields is None:
        sensitive_fields = ['password', 'token', 'secret', 'key']
    
    masked_data = data.copy()
    for key, value in data.items():
        if any(sensitive_field in key.lower() for sensitive_field in sensitive_fields):
            masked_data[key] = "***"  # 遮蔽敏感信息
    return masked_data