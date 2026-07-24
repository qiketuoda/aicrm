"""字典管理服务"""

from typing import List, Optional, Dict, Any
from app.models.admin import SystemDictionary
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime
from app.utils.cache_manager import cache_manager
import json


class DictionaryService:
    """字典管理服务类"""
    
    CACHE_PREFIX = "dict:"  # 与CACHE_CONFIG中的'dict:*'匹配
    CACHE_EXPIRE = 3600  # 缓存过期时间，单位秒
    
    @staticmethod
    async def get_dictionary_items(db: AsyncSession, category: str, is_active: Optional[bool] = True) -> List[SystemDictionary]:
        """根据分类获取字典项列表"""
        stmt = select(SystemDictionary).where(SystemDictionary.category == category)
        if is_active is not None:
            stmt = stmt.where(SystemDictionary.is_active == is_active)
        stmt = stmt.order_by(SystemDictionary.sort_order)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def get_dictionary_item(db:AsyncSession, category: str, key: str) -> Optional[SystemDictionary]:
        """根据分类和键获取单个字典项"""
        stmt = select(SystemDictionary).where(
            SystemDictionary.category == category,
            SystemDictionary.key == key
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_dictionary_map(db: AsyncSession, category: str, is_active: Optional[bool] = True) -> Dict[str, str]:
        """获取字典项的键值映射"""
        # 首先尝试从缓存获取
        cache_key = f"{DictionaryService.CACHE_PREFIX}{category}"
        cached = cache_manager.get(cache_key)
        if cached:
            return json.loads(cached)
        
        # 缓存未命中，从数据库获取
        items = await DictionaryService.get_dictionary_items(db, category, is_active)
        result_map = {str(getattr(item, 'key')): str(getattr(item, 'value')) for item in items}
        
        # 存入缓存
        cache_manager.set(cache_key, json.dumps(result_map), timeout=DictionaryService.CACHE_EXPIRE)
        
        return result_map
    
    @staticmethod
    async def create_dictionary_item(db: AsyncSession, category: str, key: str, value: str, 
                                   description: str = "", sort_order: int = 0, 
                                   is_active: bool = True, extra_data: Optional[Dict[Any, Any]] = None) -> SystemDictionary:
        """创建字典项"""
        # 检查是否已存在相同分类和键的项
        existing = await DictionaryService.get_dictionary_item(db, category, key)
        if existing:
            raise ValueError(f"字典项 {category}:{key} 已存在")
        
        db_item = SystemDictionary(
            category=category,
            key=key,
            value=value,
            description=description,
            sort_order=sort_order,
            is_active=is_active,
            extra_data=extra_data
        )
        db.add(db_item)
        await db.commit()
        await db.refresh(db_item)
        
        # 清除相关缓存
        cache_key = f"{DictionaryService.CACHE_PREFIX}{category}"
        cache_manager.delete(cache_key)
        
        return db_item
    
    @staticmethod
    async def update_dictionary_item(db: AsyncSession, item_id: int, **kwargs) -> Optional[SystemDictionary]:
        """更新字典项"""
        stmt = select(SystemDictionary).where(SystemDictionary.id == item_id)
        result = await db.execute(stmt)
        db_item = result.scalar_one_or_none()
        
        if db_item is None:
            return None
            
        old_category = db_item.category
        
        for field, value in kwargs.items():
            if hasattr(db_item, field) and field != 'id':
                setattr(db_item, field, value)
        
        setattr(db_item, 'updated_at', datetime.utcnow())
        await db.commit()
        await db.refresh(db_item)
        
        # 清除相关缓存（可能涉及旧分类和新分类）
        old_cache_key = f"{DictionaryService.CACHE_PREFIX}{old_category}"
        cache_manager.delete(old_cache_key)
        
        if 'category' in kwargs and kwargs['category'] != old_category:
            new_cache_key = f"{DictionaryService.CACHE_PREFIX}{kwargs['category']}"
            cache_manager.delete(new_cache_key)
        
        return db_item
    
    @staticmethod
    async def delete_dictionary_item(db: AsyncSession, item_id: int) -> bool:
        """删除字典项"""
        stmt = select(SystemDictionary).where(SystemDictionary.id == item_id)
        result = await db.execute(stmt)
        db_item = result.scalar_one_or_none()
        
        if db_item is None:
            return False
        
        category = db_item.category
        await db.delete(db_item)
        await db.commit()
        
        # 清除相关缓存
        cache_key = f"{DictionaryService.CACHE_PREFIX}{category}"
        cache_manager.delete(cache_key)
        
        return True