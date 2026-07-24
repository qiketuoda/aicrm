# 项目分析相关API

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Dict, Any, Optional
from datetime import datetime

from app.database import get_db
from app.services.crm import OpportunityService
from app.models.opportunities import Opportunity as OpportunityModel,opportunity_contacts
from app.models.customers import Customer
from app.models.contacts import Contact
from app.api.auth import get_current_active_user
from app.models import User
from app.services.crm import BusinessConstantsService
from sqlalchemy.orm import selectinload
from app.services.admin.permission_service import FineGrainedPermissionService

router = APIRouter(prefix="/crm", tags=["CRM项目分析api"])

@router.get("/project-analysis")
async def get_project_analysis(
    project_category: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    获取项目分析数据
    通过商机作为枢纽来汇总相同类别项目的客户和联系人
    """
    # 构建查询，包含商机与联系人的关联
    query = select(OpportunityModel).join(Customer, OpportunityModel.customer_id == Customer.id)
    
    # 如果指定了项目类别，则过滤
    if project_category:
        query = query.where(OpportunityModel.project_category == project_category)
    
    # 如果指定了日期范围，则过滤
    if start_date:
        start_dt = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        query = query.where(OpportunityModel.created_at >= start_dt)
    
    if end_date:
        end_dt = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
        query = query.where(OpportunityModel.created_at <= end_dt)
    
    # 应用数据范围过滤
    user_type = getattr(current_user, '_user_type', 'crm')
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "opportunity", OpportunityModel, user_type
    )
    
    # 执行查询
    result = await db.execute(filtered_query)
    opportunities = result.scalars().all()
    
    # 按项目类别分组统计数据
    analysis_data = {}
    
    # 为所有商机一次性获取关联的联系人信息
    for opportunity in opportunities:
        category = getattr(opportunity, 'project_category', '未知类别')
        
        if category not in analysis_data:
            analysis_data[category] = {
                "project_category": category,
                "customer_group": set(),  # 使用集合避免重复
                "contact_group": set(),   # 使用集合避免重复
                "project_created_time": set(),
                "opportunity_count": 0,
                "customer_count": 0,
                "contact_count": 0
            }
        
        # 添加客户ID到集合
        if opportunity.customer_id:
            analysis_data[category]["customer_group"].add(opportunity.customer_id)
        
        # 为当前商机获取关联的联系人
        contact_query = select(Contact).join(
            opportunity_contacts,
            Contact.id == opportunity_contacts.c.contact_id
        ).where(
            opportunity_contacts.c.opportunity_id == opportunity.id
        )
        contact_result = await db.execute(contact_query)
        contacts = contact_result.scalars().all()
        
        for contact in contacts:
            analysis_data[category]["contact_group"].add(contact.id)
        
        # 添加创建时间到集合
        analysis_data[category]["project_created_time"].add(opportunity.created_at.strftime("%Y-%m-%d"))
        
        # 增加计数
        analysis_data[category]["opportunity_count"] += 1
    
    # 处理集合为列表并计算数量
    result_data = []
    for category, data in analysis_data.items():
        data["customer_group"] = list(data["customer_group"])
        data["contact_group"] = list(data["contact_group"]) 
        data["project_created_time"] = list(data["project_created_time"])
        data["customer_count"] = len(data["customer_group"])
        data["contact_count"] = len(data["contact_group"])
        result_data.append(data)
    
    return result_data


@router.get("/project-analysis/constants")
async def get_project_analysis_constants(db: AsyncSession = Depends(get_db)):
    """获取项目分析相关常量"""
    categories = await BusinessConstantsService.get_project_categories(db)
    
    return {
        "categories": categories
    }