from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Dict, List

from app.database import get_db
from app.core.config import settings

from app.models import User
from app.api.auth import get_current_active_user

router = APIRouter(prefix="/admin/bulk-import-config", tags=["批量导入模板字段管理api"])

@router.get("/template-fields", summary="获取批量导入模板字段配置")
async def get_template_fields_config(
    current_user: User = Depends(get_current_active_user)
):
    """
    获取批量导入模板字段配置
    """
    # 检查用户是否有管理员权限
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    return getattr(settings, 'BULK_IMPORT_TEMPLATE_FIELDS', {})

@router.put("/template-fields", summary="更新批量导入模板字段配置")
async def update_template_fields_config(
    config: Dict[str, List[str]],
    current_user: User = Depends(get_current_active_user)
):
    """
    更新批量导入模板字段配置
    """
    # 检查用户是否有管理员权限
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    # 更新配置
    setattr(settings, 'BULK_IMPORT_TEMPLATE_FIELDS', config)
    
    return {"message": "配置更新成功", "data": config}