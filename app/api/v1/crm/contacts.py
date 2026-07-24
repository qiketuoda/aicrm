# 联系人相关API

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import List, Optional
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.services.crm import ContactService
from app.models import Contact as ContactModel
from app.schemas import (
    Contact, ContactCreate, ContactUpdate
)
from app.api.auth import get_current_active_user
from app.models import User
from app.services.admin.permission_service import FineGrainedPermissionService
from app.core.config import settings

router = APIRouter(prefix="/crm", tags=["CRM联系人管理api"])



@router.post("/contacts", response_model=Contact)
async def create_contact(
    contact: ContactCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """创建联系人"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 权限检查：只有管理员可以为其他人分配任务
    # 正确处理assigned_to的逻辑
    contact_dict = contact.dict()
    if 'assigned_to' in contact_dict and contact_dict['assigned_to'] is not None:
        assigned_to = contact_dict['assigned_to']
    else:
        assigned_to = getattr(current_user, 'id')
    
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建联系人")
    
    # 确保联系人分配给指定的用户，但移除assigned_to避免重复传参
    contact_dict_clean = {k: v for k, v in contact_dict.items() if k != 'assigned_to'}
    
    try:
        db_contact = await ContactService.create_contact(db, ContactCreate(**contact_dict_clean), assigned_to)
        
        # 查询完整的联系人数据（包含关联数据）
        query = select(ContactModel).options(
            selectinload(ContactModel.customer),
            selectinload(ContactModel.owner)
        ).where(ContactModel.id == db_contact.id)
        
        result = await db.execute(query)
        contact_with_relations = result.scalar_one_or_none()
        
        if contact_with_relations is None:
            raise HTTPException(status_code=404, detail="Contact not found after creation")
        
        # 手动构建响应数据，避免访问关系字段导致的序列化问题
        contact_response_dict = {
            'id': getattr(contact_with_relations, 'id'),
            'name': getattr(contact_with_relations, 'name'),
            'email': getattr(contact_with_relations, 'email'),
            'phone': getattr(contact_with_relations, 'phone'),
            'job_title': getattr(contact_with_relations, 'job_title'),
            'department': getattr(contact_with_relations, 'department'),
            'customer_id': getattr(contact_with_relations, 'customer_id'),
            'assigned_to': getattr(contact_with_relations, 'assigned_to'),
            'created_at': getattr(contact_with_relations, 'created_at'),
            'updated_at': getattr(contact_with_relations, 'updated_at'),
            'extra_data': getattr(contact_with_relations, 'extra_data'),
            'mobile': getattr(contact_with_relations, 'mobile'),
            'notes': getattr(contact_with_relations, 'notes'),
            'is_primary': getattr(contact_with_relations, 'is_primary'),
            'birthday': getattr(contact_with_relations, 'birthday'),
        }
        
        # 添加关联对象的平铺数据
        if contact_with_relations.customer:
            contact_response_dict["customer_name"] = contact_with_relations.customer.customer_name
        else:
            contact_response_dict["customer_name"] = None
            
        if contact_with_relations.owner:
            contact_response_dict["owner_username"] = contact_with_relations.owner.username
        else:
            contact_response_dict["owner_username"] = None
        
        return Contact(**contact_response_dict)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# @router.post("/contacts", response_model=Contact)
# async def create_contact(
#     contact: ContactCreate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """创建联系人"""
#     return await ContactService.create_contact(db, contact, current_user.id)


@router.get("/contacts/{contact_id}", response_model=Contact)
async def read_contact(
    contact_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取联系人详情"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "contact", contact_id, ContactModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    # 使用预加载查询联系人
    stmt = select(ContactModel).options(
        selectinload(ContactModel.customer),
        selectinload(ContactModel.owner)
    ).where(ContactModel.id == contact_id)
    result = await db.execute(stmt)
    db_contact = result.scalar_one_or_none()

    if db_contact is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    return db_contact


@router.get("/contacts", response_model=List[Contact])
async def read_contacts(
    skip: int = 0, 
    limit: int = settings.LIST_API_DEFAULT_LIMIT_CONTACT or 1000, 
    search: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    customer_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    response: Response = Response()
):
    """获取联系人列表（自动应用数据范围过滤）"""
    # 获取基础查询
    # 使用预加载获取联系人
    query = select(ContactModel).options(
        selectinload(ContactModel.customer),
        selectinload(ContactModel.owner)
    )

    # 应用搜索过滤
    if search:
        query = await ContactService.apply_search_filter(query, search)
        
    # 应用日期范围过滤
    if start_date or end_date:
        query = await ContactService.apply_date_range_filter(query, start_date, end_date)
        
    # 应用客户ID过滤
    if customer_id:
        query = query.where(ContactModel.customer_id == customer_id)
    
    # 应用数据范围过滤
    user_type = getattr(current_user, '_user_type', 'crm')
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "contact", ContactModel, user_type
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
    contacts = result.scalars().all()
    
    return contacts




@router.put("/contacts/{contact_id}", response_model=Contact)
async def update_contact(
    contact_id: int,
    contact_update: ContactUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """更新联系人"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "contact", contact_id, ContactModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 检查是否尝试修改assigned_to字段
    assigned_to = contact_update.dict().get("assigned_to")
    if assigned_to is not None and user_type != "admin":
        raise HTTPException(status_code=403, detail="普通用户不能修改负责人")
    
    # 如果是管理员修改assigned_to，则更新分配信息
    # 如果不是管理员且未指定assigned_to，保持原有分配不变
    if assigned_to is not None and user_type == "admin":
        # 管理员正在重新分配
        pass
    elif assigned_to is None:
        # 保持原有分配不变，获取当前的assigned_to值
        existing_contact = await ContactService.get_contact(db, contact_id)
        if existing_contact:
            contact_update_dict = contact_update.dict()
            contact_update_dict["assigned_to"] = existing_contact.assigned_to
            contact_update = ContactUpdate(**contact_update_dict)
    
    db_contact = await ContactService.update_contact(db, contact_id, contact_update)
    if db_contact is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # 查询完整的联系人数据（包含关联数据）
    query = select(ContactModel).options(
        selectinload(ContactModel.customer),
        selectinload(ContactModel.owner)
    ).where(ContactModel.id == db_contact.id)
    
    result = await db.execute(query)
    contact_with_relations = result.scalar_one_or_none()
    
    if contact_with_relations is None:
        raise HTTPException(status_code=404, detail="Contact not found after update")
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    contact_response_dict = {
        'id': getattr(contact_with_relations, 'id'),
        'name': getattr(contact_with_relations, 'name'),
        'email': getattr(contact_with_relations, 'email'),
        'phone': getattr(contact_with_relations, 'phone'),
        'job_title': getattr(contact_with_relations, 'job_title'),
        'department': getattr(contact_with_relations, 'department'),
        'customer_id': getattr(contact_with_relations, 'customer_id'),
        'assigned_to': getattr(contact_with_relations, 'assigned_to'),
        'created_at': getattr(contact_with_relations, 'created_at'),
        'updated_at': getattr(contact_with_relations, 'updated_at'),
        'extra_data': getattr(contact_with_relations, 'extra_data'),
        'mobile': getattr(contact_with_relations, 'mobile'),
        'notes': getattr(contact_with_relations, 'notes'),
        'is_primary': getattr(contact_with_relations, 'is_primary'),
        'birthday': getattr(contact_with_relations, 'birthday'),
    }
    
    # 添加关联对象的平铺数据
    if contact_with_relations.customer:
        contact_response_dict["customer_name"] = contact_with_relations.customer.customer_name
    else:
        contact_response_dict["customer_name"] = None
        
    if contact_with_relations.owner:
        contact_response_dict["owner_username"] = contact_with_relations.owner.username
    else:
        contact_response_dict["owner_username"] = None
    
    return Contact(**contact_response_dict)


# @router.put("/contacts/{contact_id}", response_model=Contact)
# async def update_contact(
#     contact_id: int, 
#     contact: ContactUpdate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """更新联系人"""
#     db_contact = await ContactService.update_contact(db, contact_id, contact)
#     if db_contact is None:
#         raise HTTPException(status_code=404, detail="Contact not found")
#     return db_contact



@router.delete("/contacts/{contact_id}")
async def delete_contact(
    contact_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """删除联系人"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "contact", contact_id, ContactModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    success = await ContactService.delete_contact(db, contact_id)
    if not success:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"message": "Contact deleted successfully"}



# @router.delete("/contacts/{contact_id}")
# async def delete_contact(
#     contact_id: int, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """删除联系人"""
#     result = await ContactService.delete_contact(db, contact_id)
#     if not result:
#         raise HTTPException(status_code=404, detail="Contact not found")
#     return {"message": "Contact deleted successfully"}





# 根据客户ID获取联系人
@router.get("/customers/{customer_id}/contacts", response_model=List[Contact])
async def read_contacts_by_customer(
    customer_id: int,
    skip: int = 0, 
    limit: int = 100, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """根据客户ID获取联系人列表"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 构建基础查询
    query = select(ContactModel).options(
        selectinload(ContactModel.customer),
        selectinload(ContactModel.owner)
    ).where(ContactModel.customer_id == customer_id)
    
    # 应用数据范围过滤
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "contact", ContactModel, user_type
    )
    
    # 执行查询
    result = await db.execute(filtered_query.offset(skip).limit(limit))
    contacts = result.scalars().all()
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    contact_list = []
    for contact in contacts:
        contact_dict = {
            'id': getattr(contact, 'id'),
            'name': getattr(contact, 'name'),
            'email': getattr(contact, 'email'),
            'phone': getattr(contact, 'phone'),
            'job_title': getattr(contact, 'job_title'),
            'department': getattr(contact, 'department'),
            'customer_id': getattr(contact, 'customer_id'),
            'assigned_to': getattr(contact, 'assigned_to'),
            'created_at': getattr(contact, 'created_at'),
            'updated_at': getattr(contact, 'updated_at'),
            'extra_data': getattr(contact, 'extra_data'),
        }
        
        # 添加关联对象的平铺数据
        if contact.customer:
            contact_dict["customer_name"] = contact.customer.customer_name
        else:
            contact_dict["customer_name"] = None
            
        if contact.owner:
            contact_dict["owner_username"] = contact.owner.username
        else:
            contact_dict["owner_username"] = None
        
        contact_list.append(Contact(**contact_dict))
    
    return contact_list

# 添加带连字符的路径以匹配前端请求
@router.get("/contact-list", response_model=List[Contact])
async def read_contacts_with_dash(
    skip: int = 0, 
    limit: int = 100, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取联系人列表（带连字符的路径）"""
    return await read_contacts(skip, limit, search="", db=db, current_user=current_user)

@router.get("/contact-detail/{contact_id}", response_model=Contact)
async def read_contact_with_dash(
    contact_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取联系人详情（带连字符的路径）"""
    return await read_contact(contact_id, db, current_user)

@router.post("/contact-create", response_model=Contact)
async def create_contact_with_dash(
    contact: ContactCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """创建联系人（带连字符的路径）"""
    return await create_contact(contact, db, current_user)

@router.put("/contact-update/{contact_id}", response_model=Contact)
async def update_contact_with_dash(
    contact_id: int,
    contact_update: ContactUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """更新联系人（带连字符的路径）"""
    return await update_contact(contact_id, contact_update, db, current_user)

@router.delete("/contact-delete/{contact_id}")
async def delete_contact_with_dash(
    contact_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """删除联系人（带连字符的路径）"""
    return await delete_contact(contact_id, db, current_user)