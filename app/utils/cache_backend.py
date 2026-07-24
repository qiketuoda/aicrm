# app/utils/cache_backend.py
"""缓存后端抽象类"""
from abc import ABC, abstractmethod
from typing import Any, Optional,List
import json
import time
import re
from app.utils.logger import get_logger

logger = get_logger(__name__)

class CacheBackend(ABC):
    """缓存后端抽象基类"""
    
    @abstractmethod
    def get(self, key: str) -> Optional[Any]:
        """获取缓存值"""
        pass
    
    @abstractmethod
    def set(self, key: str, value: Any, timeout: Optional[int] = None) -> None:
        """设置缓存值"""
        pass
    
    @abstractmethod
    def delete(self, key: str) -> None:
        """删除缓存值"""
        pass
    
    @abstractmethod
    def clear(self) -> None:
        """清空缓存"""
        pass
    
    @abstractmethod
    def list_keys(self) -> List[str]:
        """列出所有缓存键"""
        pass

    @abstractmethod
    def incr(self, key: str, amount: int = 1) -> int:
        """原子递增并返回新值"""
        pass


class MemoryCache(CacheBackend):
    """内存缓存实现"""
    
    def __init__(self):
        self._cache = {}
    
    def get(self, key: str) -> Optional[Any]:
        if key in self._cache:
            value, expiry = self._cache[key]
            if expiry is None or expiry > time.time():
                return value
            else:
                del self._cache[key]
        return None
    
    def set(self, key: str, value: Any, timeout: Optional[int] = None) -> None:
        expiry = None
        if timeout is not None:
            expiry = time.time() + timeout
        self._cache[key] = (value, expiry)
    
    def delete(self, key: str) -> None:
        if key in self._cache:
            del self._cache[key]
    
    def clear(self) -> None:
        self._cache.clear()
    
    def incr(self, key: str, amount: int = 1) -> int:
        """原子递增并返回新值（内存实现）"""
        current_time = time.time()
        if key in self._cache:
            value, expiry = self._cache[key]
            if expiry is None or expiry > current_time:
                new_val = value + amount if isinstance(value, (int, float)) else amount
            else:
                del self._cache[key]
                new_val = amount
        else:
            new_val = amount
        return int(new_val)

    def list_keys(self) -> List[str]:
        """列出所有未过期的缓存键"""
        current_time = time.time()
        keys = []
        expired_keys = []
        
        for key, (_, expiry) in self._cache.items():
            if expiry is None or expiry > current_time:
                keys.append(key)
            else:
                expired_keys.append(key)
        
        # 清理过期的键
        for key in expired_keys:
            del self._cache[key]
        
        return keys


class RedisCache(CacheBackend):
    """Redis缓存实现"""
    
    def __init__(self, redis_url: str, redis_db: int = 0):
        try:
            import redis
            # 从URL中提取数据库索引，如果URL中已包含则使用URL中的，否则使用参数指定的
            db_index = self._extract_db_index_from_url(redis_url)
            if db_index is None:
                # 如果URL中没有指定数据库索引，则使用参数或默认值
                db_index = redis_db
                # 更新URL以包含数据库索引
                if not redis_url.endswith(f"/{db_index}"):
                    if redis_url.endswith("/"):
                        redis_url = f"{redis_url}{db_index}"
                    else:
                        redis_url = f"{redis_url}/{db_index}"
            
            self._client = redis.from_url(redis_url)
        except ImportError:
            raise ImportError("需要安装redis包: pip install redis")
        except Exception as e:
            raise Exception(f"Redis连接失败: {str(e)}")
    
    def _extract_db_index_from_url(self, redis_url: str) -> Optional[int]:
        """从Redis URL中提取数据库索引"""
        # 匹配 redis://host:port/db 或 rediss://host:port/db 格式
        match = re.search(r'(?:redis|rediss)://[^/]+/(\d+)', redis_url)
        if match:
            return int(match.group(1))
        return None
    
    def get(self, key: str) -> Optional[Any]:
        try:
            value = self._client.get(key)
            if value is not None:
                return json.loads(value)
            return None
        except Exception:
            return None
    
    def set(self, key: str, value: Any, timeout: Optional[int] = None) -> None:
        try:
            serialized_value = json.dumps(value, default=str)
            if timeout is not None:
                self._client.setex(key, timeout, serialized_value)
            else:
                self._client.set(key, serialized_value)
        except Exception:
            pass
    
    def delete(self, key: str) -> None:
        try:
            self._client.delete(key)
        except Exception:
            pass
    
    def clear(self) -> None:
        try:
            self._client.flushdb()
        except Exception:
            pass

    def incr(self, key: str, amount: int = 1) -> int:
        """原子递增并返回新值（Redis INCR 原生原子操作，值为整数）"""
        try:
            result = self._client.incr(key, amount)
            return int(result) if result is not None else 0
        except Exception as e:
            logger.error(f"Redis incr 失败: {str(e)}")
            return 0

    def list_keys(self) -> List[str]:
        """列出所有缓存键"""
        try:
            keys = self._client.keys('*')
            return [key.decode('utf-8') if isinstance(key, bytes) else str(key) for key in keys]
        except Exception as e:
            # 记录详细的错误信息，便于调试
            logger.error(f"Failed to list Redis cache keys: {str(e)}")
            return []