# 跟进记录相关API

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from sqlalchemy import select
from typing import List, Optional

from app.database import get_db
from app.services.crm import FollowUpService
from app.models import FollowUp as FollowUpModel
from app.schemas import (
    FollowUp, FollowUpCreate, FollowUpUpdate, Contact, ContactIdsRequest
)
from app.api.auth import get_current_active_user
from app.models import User
from app.services.admin.permission_service import FineGrainedPermissionService
from app.services.crm import BusinessConstantsService
from app.core.config import settings



router = APIRouter(prefix="/crm", tags=["CRM跟进记录管理api"])



@router.post("/follow-ups", response_model=FollowUp)
async def create_followup(
    followup: FollowUpCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """创建跟进记录"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 权限检查：只有管理员可以为其他人分配任务
    # 正确处理assigned_to的逻辑
    followup_dict = followup.dict()
    if 'assigned_to' in followup_dict and followup_dict['assigned_to'] is not None:
        assigned_to = followup_dict['assigned_to']
    else:
        assigned_to = getattr(current_user, 'id')
    
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建跟进记录")
    
    # 确保跟进记录分配给指定的用户，但移除assigned_to避免重复传参
    followup_dict_clean = {k: v for k, v in followup_dict.items() if k != 'assigned_to'}
    
    try:
        db_followup = await FollowUpService.create_follow_up(db, FollowUpCreate(**followup_dict_clean), assigned_to)
        
        # 查询完整的跟进记录数据（包含关联数据）
        query = select(FollowUpModel).options(
            selectinload(FollowUpModel.customer),
            selectinload(FollowUpModel.contact),
            selectinload(FollowUpModel.opportunity),
            selectinload(FollowUpModel.lead),
            selectinload(FollowUpModel.owner)
        ).where(FollowUpModel.id == db_followup.id)
        
        result = await db.execute(query)
        followup_with_relations = result.scalar_one_or_none()
        
        if followup_with_relations is None:
            raise HTTPException(status_code=404, detail="FollowUp not found after creation")
        
        # 手动构建响应数据，避免访问关系字段导致的序列化问题
        followup_response_dict = {
            'id': followup_with_relations.id,
            'subject': followup_with_relations.subject,
            'content': getattr(followup_with_relations, 'content', ''),
            'follow_up_type': followup_with_relations.follow_up_type,
            'follow_up_status': followup_with_relations.follow_up_status,
            'scheduled_time': getattr(followup_with_relations, 'scheduled_time', None),
            'completed_time': getattr(followup_with_relations, 'completed_time', None),
            'customer_id': followup_with_relations.customer_id,
            'contact_id': followup_with_relations.contact_id,
            'opportunity_id': followup_with_relations.opportunity_id,
            'lead_id': followup_with_relations.lead_id,
            'assigned_to': followup_with_relations.assigned_to,
            'created_at': followup_with_relations.created_at,
            'updated_at': followup_with_relations.updated_at,
            'extra_data': getattr(followup_with_relations, 'extra_data', None)
        }
        
        # 添加关联对象的平铺数据
        if hasattr(followup_with_relations, 'customer') and followup_with_relations.customer:
            followup_response_dict["customer_name"] = followup_with_relations.customer.customer_name
        else:
            followup_response_dict["customer_name"] = None
            
        if hasattr(followup_with_relations, 'contact') and followup_with_relations.contact:
            followup_response_dict["contact_name"] = followup_with_relations.contact.name
        else:
            followup_response_dict["contact_name"] = None
        
        if hasattr(followup_with_relations, 'opportunity') and followup_with_relations.opportunity:
            followup_response_dict["opportunity_name"] = followup_with_relations.opportunity.name
        else:
            followup_response_dict["opportunity_name"] = None
            
        if hasattr(followup_with_relations, 'lead') and followup_with_relations.lead:
            followup_response_dict["lead_name"] = followup_with_relations.lead.first_name + " " + followup_with_relations.lead.last_name if followup_with_relations.lead.first_name and followup_with_relations.lead.last_name else followup_with_relations.lead.first_name or followup_with_relations.lead.last_name or ""
        else:
            followup_response_dict["lead_name"] = None
            
        if hasattr(followup_with_relations, 'owner') and followup_with_relations.owner:
            followup_response_dict["owner_username"] = followup_with_relations.owner.username
        else:
            followup_response_dict["owner_username"] = None
        
        return FollowUp.model_validate(followup_response_dict)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# @router.post("/follow-ups", response_model=FollowUp)
# async def create_follow_up(
#     follow_up: FollowUpCreate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """创建跟进记录"""
#     """创建跟进记录"""
#     db_follow_up = await FollowUpService.create_follow_up(db, follow_up, getattr(current_user, 'id'))
    
#     # 手动构建响应数据，使用与Pydantic模型一致的字段名
#     follow_up_dict = {
#         'id': db_follow_up.id,
#         'subject': db_follow_up.subject,
#         'content': db_follow_up.content,
#         'follow_up_type': db_follow_up.follow_up_type,
#         'follow_up_status': db_follow_up.follow_up_status,
#         'scheduled_time': db_follow_up.scheduled_time,
#         'completed_time': db_follow_up.completed_time,
#         'lead_id': db_follow_up.lead_id,
#         'customer_id': db_follow_up.customer_id,
#         'contact_id': db_follow_up.contact_id,
#         'opportunity_id': db_follow_up.opportunity_id,
#         'assigned_to': db_follow_up.assigned_to,
#         'created_at': db_follow_up.created_at,
#         'updated_at': db_follow_up.updated_at,
#         'extra_data': db_follow_up.extra_data,
#     }
#     return follow_up_dict


@router.get("/follow-ups/{follow_up_id}", response_model=FollowUp)
async def read_follow_up(
    follow_up_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取跟进记录详情"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "follow_up", follow_up_id, FollowUpModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    db_follow_up = await FollowUpService.get_follow_up(db, follow_up_id)
    if db_follow_up is None:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    # 手动构建响应数据，使用与Pydantic模型一致的字段名
    follow_up_dict = {
        'id': db_follow_up.id,
        'subject': db_follow_up.subject,
        'content': db_follow_up.content,
        'follow_up_type': db_follow_up.follow_up_type,
        'follow_up_status': db_follow_up.follow_up_status,
        'scheduled_time': db_follow_up.scheduled_time,
        'completed_time': db_follow_up.completed_time,
        'lead_id': db_follow_up.lead_id,
        'customer_id': db_follow_up.customer_id,
        'contact_id': db_follow_up.contact_id,
        'opportunity_id': db_follow_up.opportunity_id,
        'assigned_to': db_follow_up.assigned_to,
        'created_at': db_follow_up.created_at,
        'updated_at': db_follow_up.updated_at,
        'extra_data': db_follow_up.extra_data,
    }
    return follow_up_dict


@router.get("/follow-ups", response_model=List[FollowUp])
async def read_follow_ups(
    skip: int = 0, 
    limit: int = settings.LIST_API_DEFAULT_LIMIT_FOLLOW_UP or 10000, 
    search: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    scheduled_start_date: Optional[str] = None,
    scheduled_end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    response: Response = Response()
):
    """获取跟进记录列表（自动应用数据范围过滤）"""
    # 构建基础查询
    from sqlalchemy import select, func
    query = select(FollowUpModel)
    
    # 应用搜索过滤
    if search:
        query = await FollowUpService.apply_search_filter(query, search)
        
    # 应用日期范围过滤
    if start_date or end_date:
        query = await FollowUpService.apply_date_range_filter(query, start_date, end_date)
        
    # 应用计划时间范围过滤
    if scheduled_start_date or scheduled_end_date:
        query = await FollowUpService.apply_scheduled_date_range_filter(query, scheduled_start_date, scheduled_end_date)
    
    # 应用数据范围过滤
    user_type = getattr(current_user, '_user_type', 'crm')
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "follow_up", FollowUpModel, user_type
    )
    
    # 计算总数
    count_query = select(func.count()).select_from(filtered_query.subquery())
    count_result = await db.execute(count_query)
    total = count_result.scalar()
    
    # 设置响应头，传递总数信息
    response.headers['X-Total-Count'] = str(total)
    response.headers['X-Page'] = str(skip // limit + 1)
    response.headers['X-Page-Size'] = str(limit)
    
    # 执行分页查询
    result = await db.execute(filtered_query.offset(skip).limit(limit))
    follow_ups = result.scalars().all()
    
    # 手动构建响应数据，使用与Pydantic模型一致的字段名
    follow_up_list = []
    for follow_up in follow_ups:
        follow_up_dict = {
            'id': follow_up.id,
            'subject': follow_up.subject,
            'content': follow_up.content,
            'follow_up_type': follow_up.follow_up_type,
            'follow_up_status': follow_up.follow_up_status,
            'scheduled_time': follow_up.scheduled_time,
            'completed_time': follow_up.completed_time,
            'lead_id': follow_up.lead_id,
            'customer_id': follow_up.customer_id,
            'contact_id': follow_up.contact_id,
            'opportunity_id': follow_up.opportunity_id,
            'assigned_to': follow_up.assigned_to,
            'created_at': follow_up.created_at,
            'updated_at': follow_up.updated_at,
            'extra_data': follow_up.extra_data,
        }
        follow_up_list.append(follow_up_dict)
    
    return follow_up_list



@router.put("/follow-ups/{follow_up_id}", response_model=FollowUp)
async def update_followup(
    follow_up_id: int,
    follow_up_update: FollowUpUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """更新跟进记录"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "follow_up", follow_up_id, FollowUpModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 获取现有跟进记录用于权限检查
    existing_followup = await FollowUpService.get_follow_up(db, follow_up_id)
    if existing_followup is None:
        raise HTTPException(status_code=404, detail="FollowUp not found")
    
    # 检查是否尝试修改assigned_to字段
    assigned_to = follow_up_update.dict().get("assigned_to")
    if assigned_to is not None and user_type != "admin":
        # 如果assigned_to和原记录的assigned_to相同，则允许
        if assigned_to != getattr(existing_followup, 'assigned_to'):
            raise HTTPException(status_code=403, detail="普通用户不能修改负责人")
    
    # 如果是管理员修改assigned_to，则更新分配信息
    # 如果不是管理员且未指定assigned_to，保持原有分配不变
    if assigned_to is not None and user_type == "admin":
        # 管理员正在重新分配，允许更新assigned_to
        pass
    elif assigned_to is None:
        # 保持原有分配不变，获取当前的assigned_to值
        existing_followup = await FollowUpService.get_follow_up(db, follow_up_id)
        if existing_followup:
            follow_up_update_dict = follow_up_update.dict()
            follow_up_update_dict["assigned_to"] = existing_followup.assigned_to
            follow_up_update = FollowUpUpdate(**follow_up_update_dict)
    
    db_followup = await FollowUpService.update_follow_up(db, follow_up_id, follow_up_update)
    if db_followup is None:
        raise HTTPException(status_code=404, detail="FollowUp not found")
    
    # 查询完整的跟进记录数据（包含关联数据）
    query = select(FollowUpModel).options(
        selectinload(FollowUpModel.customer),
        selectinload(FollowUpModel.contact),
        selectinload(FollowUpModel.opportunity),
        selectinload(FollowUpModel.lead),
        selectinload(FollowUpModel.owner)
    ).where(FollowUpModel.id == db_followup.id)
    
    result = await db.execute(query)
    followup_with_relations = result.scalar_one_or_none()
    
    if followup_with_relations is None:
        raise HTTPException(status_code=404, detail="FollowUp not found after update")
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    followup_response_dict = {
        'id': followup_with_relations.id,
        'subject': followup_with_relations.subject,
        'content': getattr(followup_with_relations, 'content', ''),
        'follow_up_type': followup_with_relations.follow_up_type,
        'follow_up_status': followup_with_relations.follow_up_status,
        'scheduled_time': getattr(followup_with_relations, 'scheduled_time', None),
        'completed_time': getattr(followup_with_relations, 'completed_time', None),
        'customer_id': followup_with_relations.customer_id,
        'contact_id': followup_with_relations.contact_id,
        'opportunity_id': followup_with_relations.opportunity_id,
        'lead_id': followup_with_relations.lead_id,
        'assigned_to': followup_with_relations.assigned_to,
        'created_at': followup_with_relations.created_at,
        'updated_at': followup_with_relations.updated_at,
        'extra_data': getattr(followup_with_relations, 'extra_data', None)
    }
    
    # 添加关联对象的平铺数据
    if hasattr(followup_with_relations, 'customer') and followup_with_relations.customer:
        followup_response_dict["customer_name"] = followup_with_relations.customer.customer_name
    else:
        followup_response_dict["customer_name"] = None
        
    if hasattr(followup_with_relations, 'contact') and followup_with_relations.contact:
        followup_response_dict["contact_name"] = followup_with_relations.contact.name
    else:
        followup_response_dict["contact_name"] = None
    
    if hasattr(followup_with_relations, 'opportunity') and followup_with_relations.opportunity:
        followup_response_dict["opportunity_name"] = followup_with_relations.opportunity.name
    else:
        followup_response_dict["opportunity_name"] = None
        
    if hasattr(followup_with_relations, 'lead') and followup_with_relations.lead:
        followup_response_dict["lead_name"] = followup_with_relations.lead.first_name + " " + followup_with_relations.lead.last_name if followup_with_relations.lead.first_name and followup_with_relations.lead.last_name else followup_with_relations.lead.first_name or followup_with_relations.lead.last_name or ""
    else:
        followup_response_dict["lead_name"] = None
        
    if hasattr(followup_with_relations, 'owner') and followup_with_relations.owner:
        followup_response_dict["owner_username"] = followup_with_relations.owner.username
    else:
        followup_response_dict["owner_username"] = None
    
    return FollowUp.model_validate(followup_response_dict)


# @router.put("/follow-ups/{follow_up_id}", response_model=FollowUp)
# async def update_follow_up(
#     follow_up_id: int, 
#     follow_up: FollowUpUpdate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """更新跟进记录"""
#     # 使用服务层方法进行更新
#     db_follow_up = await FollowUpService.update_follow_up_with_relations(db, follow_up_id, follow_up)
#     if db_follow_up is None:
#         raise HTTPException(status_code=404, detail="Follow-up not found")
#     # 返回字典格式，使用与Pydantic模型一致的字段名
#     follow_up_dict = {
#         'id': db_follow_up.id,
#         'subject': db_follow_up.subject,
#         'content': db_follow_up.content,
#         'follow_up_type': db_follow_up.follow_up_type,
#         'follow_up_status': db_follow_up.follow_up_status,
#         'scheduled_time': db_follow_up.scheduled_time,
#         'completed_time': db_follow_up.completed_time,
#         'lead_id': db_follow_up.lead_id,
#         'customer_id': db_follow_up.customer_id,
#         'contact_id': db_follow_up.contact_id,
#         'opportunity_id': db_follow_up.opportunity_id,
#         'assigned_to': db_follow_up.assigned_to,
#         'created_at': db_follow_up.created_at,
#         'updated_at': db_follow_up.updated_at,
#         'extra_data': db_follow_up.extra_data,
#     }
#     return follow_up_dict




@router.delete("/follow-ups/{follow_up_id}")
async def delete_followup(
    follow_up_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """删除跟进记录"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "follow_up", follow_up_id, FollowUpModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    success = await FollowUpService.delete_follow_up(db, follow_up_id)
    if not success:
        raise HTTPException(status_code=404, detail="FollowUp not found")
    return {"message": "FollowUp deleted successfully"}

# @router.delete("/follow-ups/{follow_up_id}")
# async def delete_follow_up(
#     follow_up_id: int, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """删除跟进记录"""
#     result = await FollowUpService.delete_follow_up(db, follow_up_id)
#     if not result:
#         raise HTTPException(status_code=404, detail="Follow-up not found")
#     return {"message": "Follow-up deleted successfully"}



# 获取跟进记录相关常量字段
@router.get("/follow-ups/constants")
async def get_follow_up_constants(db: AsyncSession = Depends(get_db)):
    """获取跟进记录相关常量"""
    types = await BusinessConstantsService.get_follow_up_types(db)
    statuses = await BusinessConstantsService.get_follow_up_statuses(db)
    
    return {
        "types": types,
        "statuses": statuses
    }


# 新增：跟进记录关联联系人相关接口
@router.post("/follow-ups/{follow_up_id}/contacts")
async def associate_contacts_with_followup(
    follow_up_id: int,
    request: ContactIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """批量关联联系人到跟进记录"""
    result = await FollowUpService.associate_contacts_with_followup(db, follow_up_id, request.contact_ids)
    return {"message": "Contacts associated with follow-up successfully", "result": result}


@router.delete("/follow-ups/{follow_up_id}/contacts")
async def remove_contacts_from_followup(
    follow_up_id: int,
    request: ContactIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """批量解除跟进记录与联系人的关联"""
    result = await FollowUpService.remove_contacts_from_followup(db, follow_up_id, request.contact_ids)
    return {"message": "Contacts removed from follow-up successfully", "result": result}


@router.get("/follow-ups/{follow_up_id}/contacts", response_model=List[Contact])
async def get_followup_contacts(
    follow_up_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取跟进记录关联的联系人列表"""
    contacts = await FollowUpService.get_followup_contacts(db, follow_up_id)
    return contacts


# ========== 企微消息推送相关接口 ==========
from pydantic import BaseModel, Field
from typing import Optional, List

class WechatSyncToggleRequest(BaseModel):
    """切换同步开关请求"""
    sync_enabled: bool = Field(..., description="是否启用企微同步")
    push_strategy: Optional[str] = Field(default="self_and_leader", description="推送策略")
    push_user_ids: Optional[List[int]] = Field(default=None, description="自定义推送用户ID列表")


@router.post("/follow-ups/{follow_up_id}/wechat-push")
async def push_followup_to_wechat(
    follow_up_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """手动推送跟进记录到企微"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 导入模型和 select
    from app.models import FollowUp as FollowUpModel
    from sqlalchemy import select
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "follow_up", follow_up_id, FollowUpModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    try:
        # 获取跟进记录
        stmt = select(FollowUpModel).where(FollowUpModel.id == follow_up_id)
        result = await db.execute(stmt)
        followup = result.scalar_one_or_none()
        
        if not followup:
            raise ValueError(f"跟进记录不存在: {follow_up_id}")
        
        # 调用企微消息推送服务
        from app.services.crm.wechat_message_service import WeChatMessageService
        push_result = await WeChatMessageService.push_followup_message(db, followup)
        
        return {"success": True, "data": push_result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/follow-ups/{follow_up_id}/wechat-sync-toggle")
async def toggle_wechat_sync(
    follow_up_id: int,
    request: WechatSyncToggleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """切换跟进记录的企微同步开关"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 导入模型
    from app.models import FollowUp as FollowUpModel
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "follow_up", follow_up_id, FollowUpModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    try:
        followup = await FollowUpService.toggle_wechat_sync(
            db, follow_up_id, request.sync_enabled, current_user
        )
        
        # 如果启用了同步且设置了推送策略，更新策略
        if request.sync_enabled and request.push_strategy:
            from sqlalchemy import update
            stmt = update(FollowUpModel).where(FollowUpModel.id == follow_up_id).values(
                push_strategy=request.push_strategy,
                push_user_ids=request.push_user_ids
            )
            await db.execute(stmt)
            await db.commit()
            await db.refresh(followup)
        
        return {"success": True, "data": followup}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/follow-ups/{follow_up_id}/wechat-resync")
async def resync_followup_to_wechat(
    follow_up_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """重新同步跟进记录到企微"""
    return await push_followup_to_wechat(follow_up_id, db, current_user)