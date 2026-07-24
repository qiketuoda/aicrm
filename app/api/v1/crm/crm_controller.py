"""CRM复合业务API"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, Any

from app.database import get_db
from app.controller import (
    create_contact_for_customer, create_opportunity_for_customer_and_contact,
    create_follow_up_for_multiple_entities, create_contract_for_entities,
    create_order_for_entities, create_invoice_for_entities,
    convert_lead_to_customer, create_customer_with_primary_contact,
    get_customer_with_all_relations,
)
from app.schemas import (
    ContactCreate, OpportunityCreate, FollowUpCreate, 
    ContractCreate, OrderCreate, InvoiceCreate, CustomerCreate
)
from app.api.auth import get_current_active_user
from app.models import User
from app.services.admin.permission_service import FineGrainedPermissionService


router = APIRouter(prefix="/crm")

# 联系人相关复合API
@router.post("/contacts/for-customer")
async def create_contact_for_customer_api(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为客户创建联系人
    请求体格式: {
        "customer_id": 1,
        "contact_data": { ...contact fields... }
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    customer_id = request_data.get("customer_id")
    contact_data = request_data.get("contact_data")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户

    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建联系人")
    
    if not customer_id or not contact_data:
        raise HTTPException(status_code=400, detail="Missing customer_id or contact_data")

    # 更新联系人数据中的assigned_to字段
    contact_data["assigned_to"] = assigned_to
    
    try:
        contact = await create_contact_for_customer(
            db, customer_id, ContactCreate(**contact_data), getattr(current_user, 'id')
        )
        return contact
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

# 商机相关复合API
@router.post("/opportunities/for-customer-contact")
async def create_opportunity_api(
    opportunity_create: OpportunityCreate,  # 直接接收扁平结构
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为客户和联系人创建商机
    直接接收扁平结构，可指定负责人（仅管理员可用）
    """
    customer_id = opportunity_create.customer_id
    contact_id = opportunity_create.contact_id
    assigned_to = getattr(opportunity_create, 'assigned_to', getattr(current_user, 'id'))  # 获取指定负责人

    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建商机")
    
    if not customer_id or not contact_id:
        raise HTTPException(status_code=400, detail="Missing customer_id or contact_id")

    # 确保商机分配给指定用户
    opportunity_create.assigned_to = assigned_to

    try:
        opportunity = await create_opportunity_for_customer_and_contact(
            db, customer_id, contact_id, opportunity_create, getattr(current_user, 'id')
        )
        return opportunity
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

# 跟进记录相关复合API
@router.post("/followups/for-entities")
async def create_follow_up_for_entities_api(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为多个实体创建跟进记录
    请求体格式: {
        "follow_up_data": { ...follow_up fields... },
        "customer_id": 1,
        "contact_id": 1,
        "opportunity_id": 1,
        "lead_id": 1,
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    follow_up_data = request_data.get("follow_up_data")
    customer_id = request_data.get("customer_id")
    contact_id = request_data.get("contact_id")
    opportunity_id = request_data.get("opportunity_id")
    lead_id = request_data.get("lead_id")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户

    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建跟进记录")
    
    if not follow_up_data:
        raise HTTPException(status_code=400, detail="Missing follow_up_data")

    # 更新跟进记录数据中的assigned_to字段
    follow_up_data["assigned_to"] = assigned_to
    
    try:
        follow_up = await create_follow_up_for_multiple_entities(
            db, 
            FollowUpCreate(**follow_up_data),
            customer_id=customer_id,
            contact_id=contact_id,
            opportunity_id=opportunity_id,
            lead_id=lead_id,
            owner_id=getattr(current_user, 'id')
        )
        return follow_up
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

# 合同相关复合API
@router.post("/contracts/for-entities")
async def create_contract_for_entities_api(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为多个实体创建合同
    请求体格式: {
        "contract_data": { ...contract fields... },
        "customer_id": 1,
        "contact_id": 1,
        "opportunity_id": 1,
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    contract_data = request_data.get("contract_data")
    customer_id = request_data.get("customer_id")
    contact_id = request_data.get("contact_id")
    opportunity_id = request_data.get("opportunity_id")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户

    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建合同")
    
    if not contract_data or not customer_id:
        raise HTTPException(status_code=400, detail="Missing contract_data or customer_id")

    # 更新合同数据中的assigned_to字段
    contract_data["assigned_to"] = assigned_to

    try:
        contract = await create_contract_for_entities(
            db, 
            ContractCreate(**contract_data),
            customer_id=customer_id,
            contact_id=contact_id,
            opportunity_id=opportunity_id,
            owner_id=getattr(current_user, 'id')
        )
        return contract
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

# 订单相关复合API
@router.post("/orders/for-entities")
async def create_order_for_entities_api(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为多个实体创建订单
    请求体格式: {
        "order_data": { ...order fields... },
        "customer_id": 1,
        "contact_id": 1,
        "contract_id": 1,
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    order_data = request_data.get("order_data")
    customer_id = request_data.get("customer_id")
    contact_id = request_data.get("contact_id")
    contract_id = request_data.get("contract_id")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户

    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建订单")

    if not order_data or not customer_id:
        raise HTTPException(status_code=400, detail="Missing order_data or customer_id")

    # 更新订单数据中的assigned_to字段
    order_data["assigned_to"] = assigned_to

    try:
        order = await create_order_for_entities(
            db, 
            OrderCreate(**order_data),
            customer_id=customer_id,
            contact_id=contact_id,
            contract_id=contract_id,
            owner_id=getattr(current_user, 'id')
        )
        return order
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

# 发票相关复合API
@router.post("/invoices/for-entities")
async def create_invoice_for_entities_api(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为多个实体创建发票
    请求体格式: {
        "invoice_data": { ...invoice fields... },
        "customer_id": 1,
        "contract_id": 1,
        "order_id": 1,
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    invoice_data = request_data.get("invoice_data")
    customer_id = request_data.get("customer_id")
    contract_id = request_data.get("contract_id")
    order_id = request_data.get("order_id")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户

    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建发票")

    if not invoice_data or not customer_id:
        raise HTTPException(status_code=400, detail="Missing invoice_data or customer_id")

    # 更新发票数据中的assigned_to字段
    invoice_data["assigned_to"] = assigned_to

    try:
        invoice = await create_invoice_for_entities(
            db, 
            InvoiceCreate(**invoice_data),
            customer_id=customer_id,
            contract_id=contract_id,
            order_id=order_id,
            owner_id=getattr(current_user, 'id')
        )
        return invoice
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

# 客户相关复合API
@router.post("/customers/from-lead")
async def convert_lead_to_customer_api(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    将线索转换为客户
    请求体格式: {
        "lead_id": 1,
        "customer_data": { ...customer fields... },
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    lead_id = request_data.get("lead_id")
    customer_data = request_data.get("customer_data")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户

    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己转换客户")

    if not lead_id or not customer_data:
        raise HTTPException(status_code=400, detail="Missing lead_id or customer_data")

    # 更新客户数据中的assigned_to字段
    customer_data["assigned_to"] = assigned_to
    customer_data["assigned_to_type"] = "crm" if user_type != "admin" else "admin"

    try:
        customer = await convert_lead_to_customer(
            db, lead_id, customer_data, getattr(current_user, 'id')
        )
        return customer
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.post("/customers/with-primary-contact")
async def create_customer_with_primary_contact_api(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    创建客户并同时创建主要联系人
    请求体格式: {
        "customer_data": { ...customer fields... },
        "contact_data": { ...contact fields... },
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    customer_data = request_data.get("customer_data")
    contact_data = request_data.get("contact_data")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建客户和联系人")

    if not customer_data or not contact_data:
        raise HTTPException(status_code=400, detail="Missing customer_data or contact_data")

    # 更新客户和联系人数据中的assigned_to字段
    customer_data["assigned_to"] = assigned_to
    customer_data["assigned_to_type"] = "crm" if user_type != "admin" else "admin"
    contact_data["assigned_to"] = assigned_to

    try:
        result = await create_customer_with_primary_contact(
            db, customer_data, contact_data, getattr(current_user, 'id')
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/customers/{customer_id}/with-all-relations")
async def get_customer_with_all_relations_api(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    获取客户及其所有关联数据（联系人、商机、合同、订单、发票、跟进记录）
    """
    try:
        result = await get_customer_with_all_relations(
            db, customer_id
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))




# 新增：为指定用户创建客户
@router.post("/customers")
async def create_customer_for_user(
    request_data: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为指定用户创建客户
    请求体格式: {
        "customer_data": { ...customer fields... },
        "assigned_to": 2  # 指定负责人（仅管理员可以设置）
    }
    """
    from app.services.crm.customer_service import CustomerService
    
    customer_data = request_data.get("customer_data")
    assigned_to = request_data.get("assigned_to", current_user.id)  # 默认为当前用户
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建客户")
    
    if not customer_data:
        raise HTTPException(status_code=400, detail="Missing customer_data")
    
    # 设置客户分配信息
    customer_data["assigned_to"] = assigned_to
    customer_data["assigned_to_type"] = "crm" if user_type != "admin" else "admin"
    
    try:
        customer = await CustomerService.create_customer(
            db, CustomerCreate(**customer_data), assigned_to
        )
        return customer
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# 新增：为指定用户创建联系人
@router.post("/contacts")
async def create_contact_for_user(
    contact_create: ContactCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为指定用户创建联系人
    接收ContactCreate对象，可指定assigned_to字段（仅管理员可用）
    """
    assigned_to = getattr(contact_create, 'assigned_to', getattr(current_user, 'id'))
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建联系人")
    
    try:
        contact = await create_contact_for_customer(
            db, int(contact_create.customer_id or 0), contact_create, assigned_to
        )
        return contact
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# 新增：为指定用户创建跟进记录
@router.post("/followups")
async def create_follow_up_for_user(
    follow_up_create: FollowUpCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为指定用户创建跟进记录
    接收FollowUpCreate对象，可指定assigned_to字段（仅管理员可用）
    """
    assigned_to = getattr(follow_up_create, 'assigned_to', getattr(current_user, 'id'))
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建跟进记录")
    
    try:
        follow_up = await create_follow_up_for_multiple_entities(
            db,
            follow_up_create,
            customer_id=follow_up_create.customer_id,
            contact_id=follow_up_create.contact_id,
            opportunity_id=follow_up_create.opportunity_id,
            lead_id=follow_up_create.lead_id,
            owner_id=assigned_to
        )
        return follow_up
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# 新增：为指定用户创建商机
@router.post("/opportunities")
async def create_opportunity_for_user(
    opportunity_create: OpportunityCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为指定用户创建商机
    接收OpportunityCreate对象，可指定assigned_to字段（仅管理员可用）
    """
    assigned_to = getattr(opportunity_create, 'assigned_to', getattr(current_user, 'id'))
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建商机")
    
    if not opportunity_create.customer_id or not opportunity_create.contact_id:
        raise HTTPException(status_code=400, detail="Missing customer_id or contact_id")
    
    try:
        opportunity = await create_opportunity_for_customer_and_contact(
            db, 
            opportunity_create.customer_id, 
            opportunity_create.contact_id, 
            opportunity_create, 
            assigned_to
        )
        return opportunity
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# 新增：为指定用户创建合同
@router.post("/contracts")
async def create_contract_for_user(
    contract_create: ContractCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为指定用户创建合同
    接收ContractCreate对象，可指定assigned_to字段（仅管理员可用）
    """
    assigned_to = getattr(contract_create, 'assigned_to', getattr(current_user, 'id'))
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建合同")
    
    if not contract_create.customer_id:
        raise HTTPException(status_code=400, detail="Missing customer_id")
    
    try:
        contract = await create_contract_for_entities(
            db,
            contract_create,
            customer_id=contract_create.customer_id,
            contact_id=contract_create.contact_id,
            opportunity_id=contract_create.opportunity_id,
            owner_id=assigned_to
        )
        return contract
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# 新增：为指定用户创建订单
@router.post("/orders")
async def create_order_for_user(
    order_create: OrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为指定用户创建订单
    接收OrderCreate对象，可指定assigned_to字段（仅管理员可用）
    """
    assigned_to = getattr(order_create, 'assigned_to', getattr(current_user, 'id'))
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建订单")
    
    if not order_create.customer_id:
        raise HTTPException(status_code=400, detail="Missing customer_id")
    
    try:
        order = await create_order_for_entities(
            db,
            order_create,
            customer_id=order_create.customer_id,
            contact_id=order_create.contact_id,
            contract_id=order_create.contract_id,
            owner_id=assigned_to
        )
        return order
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# 新增：为指定用户创建发票
@router.post("/invoices")
async def create_invoice_for_user(
    invoice_create: InvoiceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    为指定用户创建发票
    接收InvoiceCreate对象，可指定assigned_to字段（仅管理员可用）
    """
    assigned_to = getattr(invoice_create, 'assigned_to', getattr(current_user, 'id'))
    
    # 权限检查：只有管理员可以为其他人分配任务
    user_type = getattr(current_user, '_user_type', 'crm')
    if user_type != "admin" and assigned_to != getattr(current_user, 'id'):
        raise HTTPException(status_code=403, detail="普通用户只能为自己创建发票")
    
    if not invoice_create.customer_id:
        raise HTTPException(status_code=400, detail="Missing customer_id")
    
    try:
        invoice = await create_invoice_for_entities(
            db,
            invoice_create,
            customer_id=invoice_create.customer_id,
            contract_id=invoice_create.contract_id,
            order_id=invoice_create.order_id,
            owner_id=assigned_to
        )
        return invoice
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))