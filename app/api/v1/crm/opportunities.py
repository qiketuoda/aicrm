# 商机相关API

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from sqlalchemy import select, func
from typing import List, Optional
from sqlalchemy import or_

from app.database import get_db
from app.services.crm import OpportunityService
from app.models import Opportunity as OpportunityModel
from app.schemas import (
    Opportunity, OpportunityCreate, 
    OpportunityUpdate,Contact,
    ContactIdsRequest,Contract,ContractIdsRequest
)
from app.api.auth import get_current_active_user
from app.models import User
from app.services.crm import BusinessConstantsService
from app.services.admin.permission_service import FineGrainedPermissionService
from app.core.config import settings


router = APIRouter(prefix="/crm", tags=["CRM商机管理api"])




@router.post("/opportunities", response_model=Opportunity)
async def create_opportunity(
    opportunity: OpportunityCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """创建商机"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 权限检查：只有管理员可以为其他人分配任务
    # 正确处理assigned_to的逻辑
    opportunity_dict = opportunity.dict()
    if 'assigned_to' in opportunity_dict and opportunity_dict['assigned_to'] is not None:
        assigned_to = opportunity_dict['assigned_to']
    else:
        assigned_to = getattr(current_user, 'id')
    
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建商机")
    
    # 确保商机分配给指定的用户，但移除assigned_to避免重复传参
    opportunity_dict_clean = {k: v for k, v in opportunity_dict.items() if k != 'assigned_to'}
    
    try:
        db_opportunity = await OpportunityService.create_opportunity(db, OpportunityCreate(**opportunity_dict_clean), assigned_to)
        
        # 查询完整的商机数据（包含关联数据）
        query = select(OpportunityModel).options(
            selectinload(OpportunityModel.customer),
            selectinload(OpportunityModel.contact),
            selectinload(OpportunityModel.owner)
        ).where(OpportunityModel.id == db_opportunity.id)
        
        result = await db.execute(query)
        opportunity_with_relations = result.scalar_one_or_none()
        
        if opportunity_with_relations is None:
            raise HTTPException(status_code=404, detail="Opportunity not found after creation")
        
        # 手动构建响应数据，避免访问关系字段导致的序列化问题
        opp_response_dict = {
            'id': opportunity_with_relations.id,
            'name': opportunity_with_relations.name,
            'description': opportunity_with_relations.description,
            'opportunity_stage': opportunity_with_relations.opportunity_stage,
            'expected_close_date': opportunity_with_relations.expected_close_date,
            'probability': opportunity_with_relations.probability,
            'amount': float(getattr(opportunity_with_relations, 'amount')) if getattr(opportunity_with_relations, 'amount') else None,
            'currency': opportunity_with_relations.currency,
            'customer_id': opportunity_with_relations.customer_id,
            'contact_id': opportunity_with_relations.contact_id,
            'assigned_to': opportunity_with_relations.assigned_to,
            'created_at': opportunity_with_relations.created_at,
            'updated_at': opportunity_with_relations.updated_at,
            'extra_data': opportunity_with_relations.extra_data,
            'project_category': opportunity_with_relations.project_category
        }
        
        # 添加关联对象的平铺数据
        if opportunity_with_relations.customer:
            opp_response_dict["customer_name"] = opportunity_with_relations.customer.customer_name
            opp_response_dict["customer_type"] = opportunity_with_relations.customer.customer_type
            opp_response_dict["customer_industry"] = opportunity_with_relations.customer.industry
        else:
            opp_response_dict["customer_name"] = None
            opp_response_dict["customer_type"] = None
            opp_response_dict["customer_industry"] = None
            
        if opportunity_with_relations.contact:
            opp_response_dict["contact_name"] = opportunity_with_relations.contact.name
            opp_response_dict["contact_email"] = opportunity_with_relations.contact.email
        else:
            opp_response_dict["contact_name"] = None
            opp_response_dict["contact_email"] = None
        
        if opportunity_with_relations.owner:
            opp_response_dict["owner_username"] = opportunity_with_relations.owner.username
        else:
            opp_response_dict["owner_username"] = None
        
        return Opportunity.model_validate(opp_response_dict)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))



# @router.post("/opportunities", response_model=Opportunity)
# async def create_opportunity(
#     opportunity: OpportunityCreate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """创建商机"""
#     return await OpportunityService.create_opportunity(db, opportunity, getattr(current_user, 'id'))


@router.get("/opportunities/{opportunity_id}", response_model=Opportunity)
async def read_opportunity(
    opportunity_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取商机详情"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "opportunity", opportunity_id, OpportunityModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    db_opportunity = await OpportunityService.get_opportunity(db, opportunity_id)
    if db_opportunity is None:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    opp_dict = {
        'id': db_opportunity.id,
        'name': db_opportunity.name,
        'description': db_opportunity.description,
        'opportunity_stage': db_opportunity.opportunity_stage,
        'expected_close_date': db_opportunity.expected_close_date,
        'probability': db_opportunity.probability,
        'amount': float(getattr(db_opportunity, 'amount')) if getattr(db_opportunity, 'amount') else None,
        'currency': db_opportunity.currency,
        'customer_id': db_opportunity.customer_id,
        'contact_id': db_opportunity.contact_id,
        'assigned_to': db_opportunity.assigned_to,
        'created_at': db_opportunity.created_at,
        'updated_at': db_opportunity.updated_at,
        'extra_data': db_opportunity.extra_data,
        'project_category': db_opportunity.project_category,  # 添加项目类别字段
    }
    return opp_dict


@router.get("/opportunities", response_model=List[Opportunity])
async def read_opportunities(
    skip: int = 0, 
    limit: int = settings.LIST_API_DEFAULT_LIMIT_OPPORTUNITY or 1000,
    search: Optional[str] = None,
    stage: Optional[str] = None,
    customer_id: Optional[int] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    response: Response = Response()
):
    """获取商机列表（自动应用数据范围过滤）"""
    # 获取基础查询
    query = select(OpportunityModel)

    # 应用搜索过滤
    if search:
        query = await OpportunityService.apply_search_filter(query, search)
    
    # 应用阶段过滤
    if stage:
        query = await OpportunityService.apply_stage_filter(query, stage)
        
    # 应用客户ID过滤
    if customer_id:
        query = query.where(OpportunityModel.customer_id == customer_id)
        
    # 应用日期范围过滤
    if start_date or end_date:
        query = await OpportunityService.apply_date_range_filter(query, start_date, end_date)
        
    # 应用金额范围过滤
    if min_amount is not None or max_amount is not None:
        query = await OpportunityService.apply_amount_range_filter(query, min_amount, max_amount)
    
    
    # 应用数据范围过滤
    user_type = getattr(current_user, '_user_type', 'crm')
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "opportunity", OpportunityModel, user_type
    )
    
    # 计算总数
    count_query = select(func.count()).select_from(filtered_query.subquery())
    count_result = await db.execute(count_query)
    total = count_result.scalar()
    
    # 设置响应头，传递总数信息
    response.headers['X-Total-Count'] = str(total)
    response.headers['X-Page'] = str(skip // limit + 1)
    response.headers['X-Page-Size'] = str(limit)
    
    # 执行查询
    result = await db.execute(filtered_query.offset(skip).limit(limit))
    opportunities = result.scalars().all()
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    opportunity_list = []
    for opp in opportunities:
        opp_dict = {
            'id': opp.id,
            'name': opp.name,
            'description': opp.description,
            'opportunity_stage': opp.opportunity_stage,
            'expected_close_date': opp.expected_close_date,
            'probability': opp.probability,
        'amount': float(getattr(opp, 'amount')) if getattr(opp, 'amount') else None,
        'currency': opp.currency,
            'customer_id': opp.customer_id,
            'contact_id': opp.contact_id,
            'assigned_to': opp.assigned_to,
            'created_at': opp.created_at,
            'updated_at': opp.updated_at,
            'extra_data': opp.extra_data,
            'project_category': opp.project_category,  # 添加项目类别字段
        }
        opportunity_list.append(opp_dict)
    
    return opportunity_list


@router.get("/opportunities/stages", response_model=List[str])
async def get_opportunity_stages():
    """获取所有商机阶段"""
    return [
        "初步接触",
        "需求确认", 
        "方案报价",
        "谈判",
        "成交",
        "失败"
    ]



@router.put("/opportunities/{opportunity_id}", response_model=Opportunity)
async def update_opportunity(
    opportunity_id: int,
    opportunity_update: OpportunityUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """更新商机"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "opportunity", opportunity_id, OpportunityModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 检查是否尝试修改assigned_to字段
    assigned_to = opportunity_update.dict().get("assigned_to")
    if assigned_to is not None and user_type != "admin":
        raise HTTPException(status_code=403, detail="普通用户不能修改负责人")
    
    # 如果是管理员修改assigned_to，则更新分配信息
    # 如果不是管理员且未指定assigned_to，保持原有分配不变
    if assigned_to is not None and user_type == "admin":
        # 管理员正在重新分配
        pass
    elif assigned_to is None:
        # 保持原有分配不变，获取当前的assigned_to值
        existing_opportunity = await OpportunityService.get_opportunity(db, opportunity_id)
        if existing_opportunity:
            opportunity_update_dict = opportunity_update.dict()
            opportunity_update_dict["assigned_to"] = existing_opportunity.assigned_to
            opportunity_update = OpportunityUpdate(**opportunity_update_dict)
    
    db_opportunity = await OpportunityService.update_opportunity(db, opportunity_id, opportunity_update)
    if db_opportunity is None:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    
    # 查询完整的商机数据（包含关联数据）
    query = select(OpportunityModel).options(
        selectinload(OpportunityModel.customer),
        selectinload(OpportunityModel.contact),
        selectinload(OpportunityModel.owner)
    ).where(OpportunityModel.id == db_opportunity.id)
    
    result = await db.execute(query)
    opportunity_with_relations = result.scalar_one_or_none()
    
    if opportunity_with_relations is None:
        raise HTTPException(status_code=404, detail="Opportunity not found after update")
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    opp_response_dict = {
        'id': opportunity_with_relations.id,
        'name': opportunity_with_relations.name,
        'description': opportunity_with_relations.description,
        'opportunity_stage': opportunity_with_relations.opportunity_stage,
        'expected_close_date': opportunity_with_relations.expected_close_date,
        'probability': opportunity_with_relations.probability,
        'amount': float(getattr(opportunity_with_relations, 'amount')) if getattr(opportunity_with_relations, 'amount') else None,
        'currency': opportunity_with_relations.currency,
        'customer_id': opportunity_with_relations.customer_id,
        'contact_id': opportunity_with_relations.contact_id,
        'assigned_to': opportunity_with_relations.assigned_to,
        'created_at': opportunity_with_relations.created_at,
        'updated_at': opportunity_with_relations.updated_at,
        'extra_data': opportunity_with_relations.extra_data,
        'project_category': opportunity_with_relations.project_category
    }
    
    # 添加关联对象的平铺数据
    if opportunity_with_relations.customer:
        opp_response_dict["customer_name"] = opportunity_with_relations.customer.customer_name
        opp_response_dict["customer_type"] = opportunity_with_relations.customer.customer_type
        opp_response_dict["customer_industry"] = opportunity_with_relations.customer.industry
    else:
        opp_response_dict["customer_name"] = None
        opp_response_dict["customer_type"] = None
        opp_response_dict["customer_industry"] = None
        
    if opportunity_with_relations.contact:
        opp_response_dict["contact_name"] = opportunity_with_relations.contact.name
        opp_response_dict["contact_email"] = opportunity_with_relations.contact.email
    else:
        opp_response_dict["contact_name"] = None
        opp_response_dict["contact_email"] = None
    
    if opportunity_with_relations.owner:
        opp_response_dict["owner_username"] = opportunity_with_relations.owner.username
    else:
        opp_response_dict["owner_username"] = None
    
    return Opportunity.model_validate(opp_response_dict)



# @router.put("/opportunities/{opportunity_id}", response_model=Opportunity)
# async def update_opportunity(
#     opportunity_id: int, 
#     opportunity: OpportunityUpdate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """更新商机"""
#     db_opportunity = await OpportunityService.update_opportunity(db, opportunity_id, opportunity)
#     if db_opportunity is None:
#         raise HTTPException(status_code=404, detail="Opportunity not found")
#     # 返回字典格式避免关系字段问题
#     opp_dict = {
#         'id': db_opportunity.id,
#         'name': db_opportunity.name,
#         'description': db_opportunity.description,
#         'opportunity_stage': db_opportunity.opportunity_stage,
#         'expected_close_date': db_opportunity.expected_close_date,
#         'probability': db_opportunity.probability,
#         'amount': float(db_opportunity.amount) if db_opportunity.amount else None,
#         'currency': db_opportunity.currency,
#         'customer_id': db_opportunity.customer_id,
#         'contact_id': db_opportunity.contact_id,
#         'assigned_to': db_opportunity.assigned_to,
#         'created_at': db_opportunity.created_at,
#         'updated_at': db_opportunity.updated_at,
#         'extra_data': db_opportunity.extra_data,
#         'project_category': db_opportunity.project_category,  # 添加项目类别字段.
#     }
#     return opp_dict



@router.delete("/opportunities/{opportunity_id}")
async def delete_opportunity(
    opportunity_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """删除商机"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "opportunity", opportunity_id, OpportunityModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    success = await OpportunityService.delete_opportunity(db, opportunity_id)
    if not success:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    return {"message": "Opportunity deleted successfully"}


# @router.delete("/opportunities/{opportunity_id}")
# async def delete_opportunity(
#     opportunity_id: int, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """删除商机"""
#     result = await OpportunityService.delete_opportunity(db, opportunity_id)
#     if not result:
#         raise HTTPException(status_code=404, detail="Opportunity not found")
#     return {"message": "Opportunity deleted successfully"}


#获取商机相关常量字段
@router.get("/opportunities/constants")
async def get_opportunity_constants(db: AsyncSession = Depends(get_db)):
    """获取商机相关常量"""
    stages = await BusinessConstantsService.get_opportunity_stages(db)
    
    return {
        "stages": stages
    }


# 获取项目类别常量
@router.get("/project-categories/constants")
async def get_project_category_constants(db: AsyncSession = Depends(get_db)):
    """获取项目类别常量"""
    categories = await BusinessConstantsService.get_project_categories(db)
    
    return {
        "categories": categories
    }


# 新增：商机关联联系人相关接口
@router.post("/opportunities/{opportunity_id}/contacts")
async def associate_contacts_with_opportunity(
    opportunity_id: int,
    request: ContactIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """批量关联联系人到商机"""
    # print(f"Received opportunity_id: {opportunity_id}")
    # print(f"Received contact_ids: {request.contact_ids}")
    # print(f"Type of contact_ids: {type(request.contact_ids)}")
    result = await OpportunityService.associate_contacts_with_opportunity(db, opportunity_id, request.contact_ids)
    return {"message": "Contacts associated with opportunity successfully", "result": result}


@router.delete("/opportunities/{opportunity_id}/contacts")
async def remove_contacts_from_opportunity(
    opportunity_id: int,
    request: ContactIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """批量解除商机与联系人的关联"""
    result = await OpportunityService.remove_contacts_from_opportunity(db, opportunity_id, request.contact_ids)
    return {"message": "Contacts removed from opportunity successfully", "result": result}


@router.get("/opportunities/{opportunity_id}/contacts", response_model=List[Contact])
async def get_opportunity_contacts(
    opportunity_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取商机关联的联系人列表"""
    contacts = await OpportunityService.get_opportunity_contacts(db, opportunity_id)
    return contacts



@router.get("/contacts/{contact_id}/opportunities", response_model=List[Opportunity])
async def get_opportunities_by_contact(
    contact_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取与联系人关联的商机列表"""
    # 查询商机关联表，获取与该联系人关联的所有商机
    from app.models.opportunities import opportunity_contacts
    stmt = select(OpportunityModel).join(
        opportunity_contacts,
        OpportunityModel.id == opportunity_contacts.c.opportunity_id
    ).where(
        opportunity_contacts.c.contact_id == contact_id
    )
    
    result = await db.execute(stmt)
    opportunities = result.scalars().all()
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    opportunity_list = []
    for opp in opportunities:
        opp_dict = {
            'id': opp.id,
            'name': opp.name,
            'description': opp.description,
            'opportunity_stage': opp.opportunity_stage,
            'expected_close_date': opp.expected_close_date,
            'probability': opp.probability,
        'amount': float(getattr(opp, 'amount')) if getattr(opp, 'amount') else None,
        'currency': opp.currency,
            'customer_id': opp.customer_id,
            'contact_id': opp.contact_id,
            'assigned_to': opp.assigned_to,
            'created_at': opp.created_at,
            'updated_at': opp.updated_at,
            'extra_data': opp.extra_data,
            'project_category': opp.project_category,  # 添加项目类别字段
        }
        opportunity_list.append(opp_dict)
    
    return opportunity_list

# 新增：商机关联合同相关接口
@router.post("/opportunities/{opportunity_id}/contracts")
async def associate_contracts_with_opportunity(
    opportunity_id: int,
    request: ContractIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """批量关联合同到商机"""
    result = await OpportunityService.associate_contracts_with_opportunity(db, opportunity_id, request.contract_ids)
    return {"message": "Contracts associated with opportunity successfully", "result": result}


@router.delete("/opportunities/{opportunity_id}/contracts")
async def remove_contracts_from_opportunity(
    opportunity_id: int,
    request: ContractIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """批量解除商机与合同的关联"""
    result = await OpportunityService.remove_contracts_from_opportunity(db, opportunity_id, request.contract_ids)
    return {"message": "Contracts removed from opportunity successfully", "result": result}


@router.get("/opportunities/{opportunity_id}/contracts", response_model=List[Contract])
async def get_opportunity_contracts(
    opportunity_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取商机关联的合同列表"""
    contracts = await OpportunityService.get_opportunity_contracts(db, opportunity_id)
    return contracts