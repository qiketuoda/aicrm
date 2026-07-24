"""字典管理API"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Dict, Optional
from app.database import get_db
from app.services.admin import DictionaryService
from app.schemas.admin import DictionaryItem, DictionaryItemCreate, DictionaryItemUpdate
from app.core.deps import get_current_active_admin_user
from app.models import User

router = APIRouter(prefix="/admin",tags=["字典管理api"])

@router.get("/dictionaries/{category}", response_model=List[DictionaryItem])
async def get_dictionary_items(
    category: str,
    is_active: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """获取指定分类的字典项列表"""
    items = await DictionaryService.get_dictionary_items(db, category, is_active)
    return items

@router.get("/dictionaries/{category}/map", response_model=Dict[str, str])
async def get_dictionary_map(
    category: str,
    is_active: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """获取指定分类的字典项键值映射"""
    return await DictionaryService.get_dictionary_map(db, category, is_active)

@router.get("/dictionaries")
async def get_all_dictionaries(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """获取所有字典项"""
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 获取所有预定义的字典分类
    categories = [
        "company_size", "industry", "customer_type", "opportunity_stage", 
        "opportunity_status", "contract_status", "order_status", "contract_approval_status", 
        "follow_up_type", "follow_up_status", "lead_source", "lead_status", 
        "user_type", "common_status"
    ]
    
    all_dictionaries = {}
    for category in categories:
        items = await DictionaryService.get_dictionary_items(db, category)
        all_dictionaries[category] = items
    
    return all_dictionaries

@router.post("/dictionaries", response_model=DictionaryItem)
async def create_dictionary_item(
    item: DictionaryItemCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """创建字典项"""
    try:
        db_item = await DictionaryService.create_dictionary_item(
            db, 
            category=item.category,
            key=item.key,
            value=item.value,
            description=item.description or "",
            sort_order=item.sort_order or 0,
            is_active=item.is_active if item.is_active is not None else True,
            extra_data=item.extra_data
        )
        return db_item
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/dictionaries/{item_id}", response_model=DictionaryItem)
async def update_dictionary_item(
    item_id: int,
    item: DictionaryItemUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """更新字典项"""
    db_item = await DictionaryService.update_dictionary_item(db, item_id, **item.dict(exclude_unset=True))
    if db_item is None:
        raise HTTPException(status_code=404, detail="字典项不存在")
    return db_item

@router.delete("/dictionaries/{item_id}")
async def delete_dictionary_item(
    item_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_admin_user)
):
    """删除字典项"""
    success = await DictionaryService.delete_dictionary_item(db, item_id)
    if not success:
        raise HTTPException(status_code=404, detail="字典项不存在")
    return {"message": "删除成功"}