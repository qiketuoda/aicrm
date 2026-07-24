from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional
import json

from app.database import get_db
from app.models.admin.bulk_import_template import BulkImportTemplate
from app.schemas.admin.bulk_import_template import (
    BulkImportTemplateCreate, 
    BulkImportTemplateUpdate, 
    BulkImportTemplateResponse,
    FieldDefinition
)
from app.models import User
from app.api.auth import get_current_active_user

router = APIRouter(prefix="/admin/bulk-import-templates", tags=["批量导入模板管理api"])

@router.get("/", response_model=List[BulkImportTemplateResponse])
async def get_bulk_import_templates(
    db: AsyncSession = Depends(get_db),
    entity_type: Optional[str] = Query(None, description="实体类型筛选"),
    is_active: Optional[bool] = Query(None, description="是否启用"),
    current_user: User = Depends(get_current_active_user)
):
    """
    获取批量导入模板列表
    """
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    # 构建查询
    stmt = select(BulkImportTemplate)
    if entity_type is not None:
        stmt = stmt.where(BulkImportTemplate.entity_type == entity_type)
    if is_active is not None:
        stmt = stmt.where(BulkImportTemplate.is_active == is_active)
    
    result = await db.execute(stmt)
    templates = result.scalars().all()
    
    return templates

@router.post("/", response_model=BulkImportTemplateResponse)
async def create_bulk_import_template(
    template: BulkImportTemplateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    创建新的批量导入模板
    """
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    # 检查模板编码是否已存在
    stmt = select(BulkImportTemplate).where(BulkImportTemplate.code == template.code)
    result = await db.execute(stmt)
    existing_template = result.scalar_one_or_none()
    
    if existing_template:
        raise HTTPException(status_code=400, detail="模板编码已存在")
    
    db_template = BulkImportTemplate(
        name=template.name,
        code=template.code,
        entity_type=template.entity_type,
        description=template.description,
        field_config=[json.loads(fc.json()) for fc in (template.field_config or [])],
        is_active=template.is_active
    )
    
    db.add(db_template)
    await db.commit()
    await db.refresh(db_template)
    
    return db_template

@router.get("/{template_id}", response_model=BulkImportTemplateResponse)
async def get_bulk_import_template(
    template_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    获取指定的批量导入模板详情
    """
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    stmt = select(BulkImportTemplate).where(BulkImportTemplate.id == template_id)
    result = await db.execute(stmt)
    template = result.scalar_one_or_none()
    
    if not template:
        raise HTTPException(status_code=404, detail="模板不存在")
    
    return template

@router.put("/{template_id}", response_model=BulkImportTemplateResponse)
async def update_bulk_import_template(
    template_id: int,
    template_update: BulkImportTemplateUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    更新批量导入模板
    """
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    stmt = select(BulkImportTemplate).where(BulkImportTemplate.id == template_id)
    result = await db.execute(stmt)
    db_template = result.scalar_one_or_none()
    
    if not db_template:
        raise HTTPException(status_code=404, detail="模板不存在")
    
    # 更新字段
    update_data = template_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_template, field, value)
    
    await db.commit()
    await db.refresh(db_template)
    
    return db_template

@router.delete("/{template_id}")
async def delete_bulk_import_template(
    template_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    删除批量导入模板
    """
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    stmt = select(BulkImportTemplate).where(BulkImportTemplate.id == template_id)
    result = await db.execute(stmt)
    template = result.scalar_one_or_none()
    
    if not template:
        raise HTTPException(status_code=404, detail="模板不存在")
    
    await db.delete(template)
    await db.commit()
    
    return {"message": "模板删除成功"}




@router.get("/meta/info", summary="获取所有模板的元信息")
async def get_template_meta_info(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    获取所有启用模板的元信息，用于前端菜单和路由注册
    """
    if not getattr(current_user, 'is_superuser'):
        raise HTTPException(status_code=403, detail="只有管理员可以访问此接口")
    
    stmt = select(BulkImportTemplate).where(BulkImportTemplate.is_active == True)
    result = await db.execute(stmt)
    templates = result.scalars().all()
    
    meta_info = {}
    for template in templates:
        # 构建元信息
        meta_info[template.code] = {
            "name": template.name,
            "code": template.code,
            "entity_type": template.entity_type,
            "page_path": getattr(template, "page_path", f"/crm/{template.entity_type}"),
            "menu_label": getattr(template, "menu_label", template.name),
            "menu_icon": getattr(template, "menu_icon", ""),
            "component": getattr(template, "component", f"{template.entity_type.capitalize()}ListPage")
        }
    
    return meta_info