# 客户相关API

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import List,Optional, Any
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.services.crm import CustomerService
from app.services import UserService
from app.schemas import (
    Customer, CustomerCreate, CustomerUpdate
)
from app.models.customers import Customer as CustomerModel
from app.api.auth import get_current_active_user
from app.core.deps import PermissionChecker
from app.services.admin.permission_service import FineGrainedPermissionService
from app.core.config import settings
from app.models import User
from app.services.crm import BusinessConstantsService
from app.schemas import Contact,ContactCreate
from app.services.crm import ContactService
from app.models.contacts import Contact as ContactModel  # 添加ContactModel导入




router = APIRouter(prefix="/crm", tags=["CRM客户管理api"])


# 客户直接创建API - 修复版本
@router.post("/customers")
async def create_customer_directly(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    直接创建客户，支持管理员为其他用户创建
    请求体格式: {
        "customer_data": { ...customer fields... },
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    或者直接发送客户数据，如前端当前的格式：
    {
        "customer_name": "...",
        "customer_type": "...",
        "...
        "assigned_to": 2
    }
    """
    from app.services.crm.customer_service import CustomerService
    
    # 检查是否使用了嵌套格式（旧版API格式）
    if "customer_data" in request_data:
        # 使用嵌套格式
        customer_data = request_data.get("customer_data")
        assigned_to = request_data.get("assigned_to", getattr(current_user, 'id'))  # 默认为当前用户
    else:
        # 使用扁平格式（前端当前发送的格式）
        customer_data = {k: v for k, v in request_data.items() if k != 'assigned_to'}
        assigned_to = request_data.get("assigned_to", getattr(current_user, 'id'))  # 默认为当前用户
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建客户")
    
    if not customer_data:
        raise HTTPException(status_code=400, detail="Missing customer_data")
    
    # 设置客户分配信息（不向CustomerCreate传递，由CustomerService统一处理）
    assigned_to_type = "crm" if user_type != "admin" else "admin"
    
    try:
        # 确保从customer_data中移除assigned_to和assigned_to_type，避免重复传参
        customer_data_clean = {k: v for k, v in customer_data.items() 
                           if k not in ['assigned_to', 'assigned_to_type']}
        
        customer = await CustomerService.create_customer(
            db, CustomerCreate(**customer_data_clean), assigned_to, assigned_to_type
        )
        return customer
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/customers/check-name")
async def check_customer_name(
    name: str,
    customer_type: str = "company",
    exclude_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    检查客户名称是否已存在
    仅对企业客户进行查重
    """
    if customer_type != "company":
        return {"exists": False, "message": "个人客户名称不查重"}
    
    # 清理客户名称
    cleaned_name = name.strip()
    
    # 构建查询
    query = select(CustomerModel).where(
        CustomerModel.customer_type == "company",
        func.trim(CustomerModel.customer_name) == cleaned_name
    )
    
    # 如果指定了排除ID，则排除该客户
    if exclude_id:
        query = query.where(CustomerModel.id != exclude_id)
    
    # 执行查询
    result = await db.execute(query)
    existing_customer = result.scalar_one_or_none()
    
    return {
        "exists": existing_customer is not None,
        "message": f"企业客户名称 '{cleaned_name}' 已存在" if existing_customer else f"企业客户名称 '{cleaned_name}' 可用"
    }



# @router.post("/customers", response_model=Customer)
# async def create_customer(
#     customer: CustomerCreate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """创建客户"""
#     """创建客户"""
#     user_type = getattr(current_user, '_user_type', 'crm')
    
#     # 权限检查：只有管理员可以创建不属于自己的客户
#     if user_type == "crm" and hasattr(customer, 'assigned_to') and customer.assigned_to != getattr(current_user, 'id'):
#         raise HTTPException(status_code=403, detail="CRM用户只能创建属于自己的客户")
    
#     owner_type = 'admin' if user_type == 'admin' else 'crm'
#     return await CustomerService.create_customer(db, customer, getattr(current_user, 'id'), owner_type)


from fastapi import Response

@router.get("/customers", response_model=List[Customer])
async def read_customers(
    skip: int = 0, 
    limit: int = settings.LIST_API_DEFAULT_LIMIT_CUSTOMER or 1000, 
    search: Optional[str] = None,
    customer_type: Optional[str] = None,
    relationship_status: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    response: Response = Response()
):
    """获取客户列表（自动应用数据范围过滤）"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 构建基础查询
    query = select(CustomerModel).options(
        selectinload(CustomerModel.owner)  # 只使用存在的关系属性
    )
    
    # 应用搜索过滤
    if search:
        query = await CustomerService.apply_search_filter(query, search)
    
    # 应用客户类型过滤
    if customer_type:
        query = query.where(CustomerModel.customer_type == customer_type)
    
    # 应用客户状态过滤
    if relationship_status:
        query = query.where(CustomerModel.relationship_status == relationship_status)
    
    # 应用日期范围过滤
    if start_date or end_date:
        query = await CustomerService.apply_date_range_filter(query, start_date, end_date)
    
    # 应用数据范围过滤
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "customer", CustomerModel, user_type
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
    customers = result.scalars().all()
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    customer_list = []
    for customer in customers:
        customer_dict = {
            'id': getattr(customer, 'id'),
            'customer_name': getattr(customer, 'customer_name'),
            'customer_type': getattr(customer, 'customer_type'),
            'industry': getattr(customer, 'industry'),
            'company_size': getattr(customer, 'company_size'),
            'total_size': getattr(customer, 'total_size'),
            'senior_three_size': getattr(customer, 'senior_three_size'),
            'annual_revenue': float(getattr(customer, 'annual_revenue')) if getattr(customer, 'annual_revenue') else None,
            'website': getattr(customer, 'website'),
            'address': getattr(customer, 'address'),
            'city': getattr(customer, 'city'),
            'state': getattr(customer, 'state'),
            'country': getattr(customer, 'country'),
            'zipcode': getattr(customer, 'zipcode'),
            'phone': getattr(customer, 'phone'),
            'fax': getattr(customer, 'fax'),
            'description': getattr(customer, 'description'),
            'notes': getattr(customer, 'notes'),
            'assigned_to': getattr(customer, 'assigned_to'),
            'assigned_to_type': getattr(customer, 'assigned_to_type') or 'crm',
            'is_active': getattr(customer, 'is_active') if getattr(customer, 'is_active') is not None else True,
            'is_public': getattr(customer, 'is_public') if getattr(customer, 'is_public') is not None else False,
            'entered_public_at': getattr(customer, 'entered_public_at'),
            'created_at': getattr(customer, 'created_at'),
            'updated_at': getattr(customer, 'updated_at'),
            'extra_data': getattr(customer, 'extra_data'),
            'customer_subtype': getattr(customer, 'customer_subtype'),
            'relationship_status': getattr(customer, 'relationship_status')
        }
        customer_list.append(Customer.model_validate(customer_dict))
    
    return customer_list



# @router.get("/customers", response_model=List[Customer])
# async def read_customers(
#     skip: int = 0, 
#     limit: int = 100, 
#     search: Optional[str] = None,
#     start_date: Optional[str] = None,
#     end_date: Optional[str] = None,
#     customer_type: Optional[str] = None,
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """获取客户列表（自动应用数据范围过滤）"""
#     # 获取基础查询
#     query = select(CustomerModel)

#     # 应用搜索过滤
#     if search:
#         query = await CustomerService.apply_search_filter(query, search)
        
#     # 应用日期范围过滤
#     if start_date or end_date:
#         query = await CustomerService.apply_date_range_filter(query, start_date, end_date)
        
#     # 应用客户类型过滤
#     if customer_type:
#         query = await CustomerService.apply_customer_type_filter(query, customer_type)
    
#     # 应用数据范围过滤
#     user_type = getattr(current_user, '_user_type', 'crm')
#     filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
#         query, getattr(current_user, 'id'), "customer", CustomerModel, user_type
#     )
    
#     # 执行查询
#     result = await db.execute(filtered_query.offset(skip).limit(limit))
#     customers = result.scalars().all()
#     return customers




@router.get("/customers/{customer_id}", response_model=Customer)
async def read_customer(
    customer_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取客户详情"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "customer", customer_id, CustomerModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 查询时预加载关系数据
    query = select(CustomerModel).options(
        selectinload(CustomerModel.owner)
    ).where(CustomerModel.id == customer_id)
    
    result = await db.execute(query)
    customer = result.scalar_one_or_none()
    
    if customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    customer_dict = {
        'id': getattr(customer, 'id'),
        'customer_name': getattr(customer, 'customer_name'),
        'customer_type': getattr(customer, 'customer_type'),
        'industry': getattr(customer, 'industry'),
        'company_size': getattr(customer, 'company_size'),
        'total_size': getattr(customer, 'total_size'),
        'senior_three_size': getattr(customer, 'senior_three_size'),
        'annual_revenue': float(getattr(customer, 'annual_revenue')) if getattr(customer, 'annual_revenue') else None,
        'website': getattr(customer, 'website'),
        'address': getattr(customer, 'address'),
        'city': getattr(customer, 'city'),
        'state': getattr(customer, 'state'),
        'country': getattr(customer, 'country'),
        'zipcode': getattr(customer, 'zipcode'),
        'phone': getattr(customer, 'phone'),
        'fax': getattr(customer, 'fax'),
        'description': getattr(customer, 'description'),
        'notes': getattr(customer, 'notes'),
        'assigned_to': getattr(customer, 'assigned_to'),
        'assigned_to_type': getattr(customer, 'assigned_to_type') or 'crm',
        'is_active': getattr(customer, 'is_active') if getattr(customer, 'is_active') is not None else True,
        'is_public': getattr(customer, 'is_public') if getattr(customer, 'is_public') is not None else False,
        'entered_public_at': getattr(customer, 'entered_public_at'),
        'created_at': getattr(customer, 'created_at'),
        'updated_at': getattr(customer, 'updated_at'),
        'extra_data': getattr(customer, 'extra_data'),
        'customer_subtype': getattr(customer, 'customer_subtype'),
        'relationship_status': getattr(customer, 'relationship_status')
    }
    
    return Customer.model_validate(customer_dict)



# @router.get("/customers/{customer_id}", response_model=Customer)
# async def read_customer(
#     customer_id: int, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """获取客户详情"""
#     """获取客户详情"""
#     user_type = getattr(current_user, '_user_type', 'crm')
    
#     # 检查数据权限
#     has_permission = await FineGrainedPermissionService.check_data_permission(
#         getattr(current_user, 'id'), "customer", customer_id, CustomerModel, db, user_type
#     )
#     if not has_permission:
#         raise HTTPException(status_code=403, detail="权限不足")
    
#     db_customer = await CustomerService.get_customer(db, customer_id)
#     if db_customer is None:
#         raise HTTPException(status_code=404, detail="Customer not found")
#     return db_customer


@router.put("/customers/{customer_id}", response_model=Customer)
async def update_customer(
    customer_id: int, 
    customer_update: CustomerUpdate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """更新客户"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "customer", customer_id, CustomerModel, db, user_type
    )
    if not has_permission and user_type != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    
    # 获取更新数据，使用exclude_unset=True只获取实际传递的字段
    update_data = customer_update.dict(exclude_unset=True)
    
    # 检查是否尝试修改assigned_to字段
    assigned_to = update_data.get("assigned_to")
    
    if assigned_to is not None and user_type != "admin":
        raise HTTPException(status_code=403, detail="普通用户不能修改负责人")
    
    # 如果是管理员修改assigned_to，则更新分配信息
    if assigned_to is not None and user_type == "admin":
        # 管理员正在重新分配，更新assigned_to_type
        update_data["assigned_to_type"] = "crm" if assigned_to != getattr(current_user, 'id') else "admin"
    else:
        # 如果未指定assigned_to或不是管理员，从数据库获取当前值并保持不变
        existing_customer = await CustomerService.get_customer(db, customer_id)
        if existing_customer:
            if assigned_to is None:  # 只有当未提供assigned_to时才保持原值
                update_data["assigned_to"] = existing_customer.assigned_to
            # 无论是否提供了assigned_to，都要确保assigned_to_type与assigned_to一致
            update_data["assigned_to_type"] = existing_customer.assigned_to_type
    
    # 使用CustomerService更新客户
    db_customer = await CustomerService.update_customer(db, customer_id, CustomerUpdate(**update_data))
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # 查询完整的客户数据（包含关联数据）
    query = select(CustomerModel).options(
        selectinload(CustomerModel.owner)  # 只使用存在的关系属性
    ).where(CustomerModel.id == db_customer.id)
    
    result = await db.execute(query)
    customer_with_relations = result.scalar_one_or_none()
    
    if customer_with_relations is None:
        raise HTTPException(status_code=404, detail="Customer not found after update")
    
    # 手动构建响应数据，避免访问关系字段导致的序列化问题
    customer_response_dict = {
        'id': getattr(customer_with_relations, 'id'),
        'customer_name': getattr(customer_with_relations, 'customer_name'),
        'customer_type': getattr(customer_with_relations, 'customer_type'),
        'industry': getattr(customer_with_relations, 'industry'),
        'company_size': getattr(customer_with_relations, 'company_size'),
        'total_size': getattr(customer_with_relations, 'total_size'),
        'senior_three_size': getattr(customer_with_relations, 'senior_three_size'),
        'annual_revenue': float(getattr(customer_with_relations, 'annual_revenue')) if getattr(customer_with_relations, 'annual_revenue') else None,
        'website': getattr(customer_with_relations, 'website'),
        'address': getattr(customer_with_relations, 'address'),
        'city': getattr(customer_with_relations, 'city'),
        'state': getattr(customer_with_relations, 'state'),
        'country': getattr(customer_with_relations, 'country'),
        'zipcode': getattr(customer_with_relations, 'zipcode'),
        'phone': getattr(customer_with_relations, 'phone'),
        'fax': getattr(customer_with_relations, 'fax'),
        'description': getattr(customer_with_relations, 'description'),
        'notes': getattr(customer_with_relations, 'notes'),
        'assigned_to': getattr(customer_with_relations, 'assigned_to'),
        'assigned_to_type': getattr(customer_with_relations, 'assigned_to_type') or 'crm',
        'is_active': getattr(customer_with_relations, 'is_active') if getattr(customer_with_relations, 'is_active') is not None else True,
        'is_public': getattr(customer_with_relations, 'is_public') if getattr(customer_with_relations, 'is_public') is not None else False,
        'entered_public_at': getattr(customer_with_relations, 'entered_public_at'),
        'created_at': getattr(customer_with_relations, 'created_at'),
        'updated_at': getattr(customer_with_relations, 'updated_at'),
        'extra_data': getattr(customer_with_relations, 'extra_data'),
        'customer_subtype': getattr(customer_with_relations, 'customer_subtype'),
        'relationship_status': getattr(customer_with_relations, 'relationship_status')
    }
    
    return Customer.model_validate(customer_response_dict)

# @router.put("/customers/{customer_id}", response_model=Customer)
# async def update_customer(
#     customer_id: int, 
#     customer: CustomerUpdate, 
#     db: AsyncSession = Depends(get_db),
#     current_user = Depends(get_current_active_user)
# ):
#     """更新客户"""
#     user_type = getattr(current_user, '_user_type', 'crm')
    
#     # 检查数据权限
#     has_permission = await FineGrainedPermissionService.check_data_permission(
#         getattr(current_user, 'id'), "customer", customer_id, CustomerModel, db, user_type
#     )
#     if not has_permission:
#         raise HTTPException(status_code=403, detail="权限不足")
    
#     db_customer = await CustomerService.update_customer(db, customer_id, customer)
#     if db_customer is None:
#         raise HTTPException(status_code=404, detail="Customer not found")
#     return db_customer



@router.delete("/customers/{customer_id}")
async def delete_customer(
    customer_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_user)
):
    """删除客户"""
    user_type = getattr(current_user, '_user_type', 'crm')
    
    # 检查数据权限
    has_permission = await FineGrainedPermissionService.check_data_permission(
        getattr(current_user, 'id'), "customer", customer_id, CustomerModel, db, user_type
    )
    if not has_permission:
        raise HTTPException(status_code=403, detail="权限不足")
    
    result = await CustomerService.delete_customer(db, customer_id)
    if not result:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer deleted successfully"}


# 公海相关接口
@router.get("/public-customers", response_model=List[Customer])
async def read_public_customers(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    industry: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取公海客户列表"""
    # 获取基础查询
    query = select(CustomerModel).where(
        CustomerModel.is_public == True,
        CustomerModel.is_active == True
    )
    
    # 应用搜索过滤
    if search:
        query = await CustomerService.apply_public_customer_search_filter(query, search)
        
    # 应用日期范围过滤
    if start_date or end_date:
        query = await CustomerService.apply_date_range_filter(query, start_date, end_date)
        
    # 应用行业过滤
    if industry:
        query = await CustomerService.apply_industry_filter(query, industry)
    
    # 公海客户对所有用户可见，但需要应用数据范围过滤
    user_type = getattr(current_user, '_user_type', 'crm')
    filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
        query, getattr(current_user, 'id'), "customer", CustomerModel, user_type
    )
    
    # 执行查询
    result = await db.execute(filtered_query.offset(skip).limit(limit))
    customers = result.scalars().all()
    return customers


@router.post("/customers/{customer_id}/assign")
async def assign_customer(
    customer_id: int,
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """将客户分配给指定用户"""
    # 需要检查权限，只有管理员才能执行此操作
    if not getattr(current_user, 'is_superuser') and getattr(current_user, 'user_type') != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    db_customer = await CustomerService.assign_customer_to_user(db, customer_id, user_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer assigned successfully", "customer": db_customer}


@router.post("/customers/{customer_id}/move-to-public")
async def move_customer_to_public_pool(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """将客户移入公海"""
    # 需要检查权限，只有管理员或客户所有者才能执行此操作
    db_customer = await CustomerService.get_customer(db, customer_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    if not getattr(current_user, 'is_superuser') and getattr(db_customer, 'assigned_to') != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    updated_customer = await CustomerService.move_customer_to_public_pool(db, customer_id)
    if updated_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer moved to public pool successfully", "customer": updated_customer}


@router.post("/customers/{customer_id}/claim")
async def claim_customer_from_public_pool(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """从公海领取客户"""
    db_customer = await CustomerService.claim_customer_from_public_pool(db, customer_id, getattr(current_user, 'id'))
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found or not in public pool")
    return {"message": "Customer claimed successfully", "customer": db_customer}

# 常量字段获取接口
@router.get("/customers/constants")
async def get_customer_constants(db: AsyncSession = Depends(get_db)):
    """获取客户相关常量"""
    industries = await BusinessConstantsService.get_customer_industries(db)
    sizes = await BusinessConstantsService.get_company_sizes(db)
    customer_subtypes = await BusinessConstantsService.get_customer_subtypes(db)
    relationship_statuses = await BusinessConstantsService.get_relationship_statuses(db)
    
    return {
        "industries": industries,
        "company_sizes": sizes,
        "customer_subtypes": customer_subtypes,
        "relationship_statuses": relationship_statuses
    }


@router.post("/customers/{customer_id}/contacts", response_model=Contact)
async def create_customer_contact(
    customer_id: int,
    contact: ContactCreate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """为客户创建联系人"""
    # 首先检查客户是否存在
    db_customer = await CustomerService.get_customer(db, customer_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # 获取当前用户信息
    user_id = getattr(current_user, 'id')
    
    # 验证用户是否存在
    user = await UserService.get_user(db, user_id)
    if user is None:
        raise HTTPException(status_code=403, detail="User not found")
    
    # 设置联系人的客户ID
    contact_dict = contact.dict()
    contact_dict.pop('customer_id', None)  # 移除可能存在的customer_id，避免重复参数
    contact_with_customer = ContactCreate(
        **contact_dict,
        customer_id=customer_id
    )
    
    # 创建联系人
    return await ContactService.create_contact(db, contact_with_customer, user_id)


@router.get("/customers/{customer_id}/contacts", response_model=List[Contact])
async def read_customer_contacts(
    customer_id: int,
    skip: int = 0, 
    limit: int = 100, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取客户的联系人列表"""
    # 首先检查客户是否存在
    db_customer = await CustomerService.get_customer(db, customer_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # 使用预加载获取该客户的所有联系人
    stmt = select(ContactModel).options(
        selectinload(ContactModel.customer),
        selectinload(ContactModel.owner)
    ).where(ContactModel.customer_id == customer_id).offset(skip).limit(limit)
    result = await db.execute(stmt)
    contacts = result.scalars().all()
    return contacts