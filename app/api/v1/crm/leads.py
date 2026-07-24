# 线索相关API

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List

from app.database import get_db
from app.services.crm import LeadService
from app.schemas import (
    Lead, LeadCreate, LeadUpdate,
    Customer
)
from app.api.auth import get_current_active_user
from app.models import User
from app.services.crm import BusinessConstantsService


router = APIRouter(prefix="/crm", tags=["CRM线索管理api"])


@router.post("/leads", response_model=Lead)
async def create_lead(
    lead: LeadCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """创建线索"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 权限检查：只有管理员可以为其他人分配任务
    assigned_to = getattr(lead, 'assigned_to', getattr(current_user, 'id'))
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建线索")
    
    # 确保线索分配给指定的用户
    lead_dict = lead.dict()
    lead_dict['assigned_to'] = assigned_to
    lead_dict['assigned_to_type'] = "crm" if user_type != "admin" else "admin"
    
    try:
        db_lead = await LeadService.create_lead(db, LeadCreate(**lead_dict), assigned_to)
        return db_lead
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# @router.post("/leads", response_model=Lead)
# async def create_lead(
#     lead: LeadCreate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """创建线索"""
#     return await LeadService.create_lead(db, lead, getattr(current_user, 'id'))


@router.get("/leads/{lead_id}", response_model=Lead)
async def read_lead(
    lead_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取线索详情"""
    db_lead = await LeadService.get_lead(db, lead_id)
    if db_lead is None:
        raise HTTPException(status_code=404, detail="Lead not found")
    return db_lead


@router.get("/leads", response_model=List[Lead])
async def read_leads(
    skip: int = 0, 
    limit: int = 100, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取线索列表"""
    leads = await LeadService.get_leads(db, skip=skip, limit=limit)
    return leads


@router.put("/leads/{lead_id}", response_model=Lead)
async def update_lead(
    lead_id: int,
    lead_update: LeadUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """更新线索"""
    user_type = getattr(current_user, '_user_type', 'crm')
    from app.services.admin.permission_service import FineGrainedPermissionService
    from app.models import Lead
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "lead", lead_id, Lead, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 检查是否尝试修改assigned_to字段
    assigned_to = lead_update.dict().get("assigned_to")
    if assigned_to is not None and user_type != "admin":
        raise HTTPException(status_code=403, detail="普通用户不能修改负责人")
    
    # 如果是管理员修改assigned_to，则更新分配信息
    # 如果不是管理员且未指定assigned_to，保持原有分配不变
    if assigned_to is not None and user_type == "admin":
        # 管理员正在重新分配
        lead_update_dict = lead_update.dict()
        lead_update_dict["assigned_to_type"] = "crm" if assigned_to != getattr(current_user, 'id') else "admin"
        lead_update = LeadUpdate(**lead_update_dict)
    elif assigned_to is None:
        # 保持原有分配不变，获取当前的assigned_to值
        existing_lead = await LeadService.get_lead(db, lead_id)
        if existing_lead:
            lead_update_dict = lead_update.dict()
            lead_update_dict["assigned_to"] = getattr(existing_lead, 'assigned_to')
            lead_update_dict["assigned_to_type"] = getattr(existing_lead, 'assigned_to_type')
            lead_update = LeadUpdate(**lead_update_dict)
    
    db_lead = await LeadService.update_lead(db, lead_id, lead_update)
    if db_lead is None:
        raise HTTPException(status_code=404, detail="Lead not found")
    return db_lead


@router.delete("/leads/{lead_id}")
async def delete_lead(
    lead_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """删除线索"""
    user_type = getattr(current_user, '_user_type', 'crm')
    from app.services.admin.permission_service import FineGrainedPermissionService
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "lead", lead_id, Lead, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    success = await LeadService.delete_lead(db, lead_id)
    if not success:
        raise HTTPException(status_code=404, detail="Lead not found")
    return {"message": "Lead deleted successfully"}


# 转换线索为客户
@router.post("/leads/{lead_id}/convert-to-customer")
async def convert_lead_to_customer(
    lead_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """将线索转换为客户"""
    user_type = getattr(current_user, '_user_type', 'crm')
    from app.models import Lead
    from app.services.admin.permission_service import FineGrainedPermissionService
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "lead", lead_id, Lead, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    converted_customer = await LeadService.convert_to_customer(db, lead_id)
    if not converted_customer:
        raise HTTPException(status_code=404, detail="Lead not found or already converted")
    return converted_customer



# 获取线索相关常量字段
@router.get("/leads/constants")
async def get_lead_constants(db: AsyncSession = Depends(get_db)):
    """获取线索相关常量"""
    sources = await BusinessConstantsService.get_lead_sources(db)
    statuses = await BusinessConstantsService.get_lead_statuses(db)
    
    return {
        "sources": sources,
        "statuses": statuses
    }