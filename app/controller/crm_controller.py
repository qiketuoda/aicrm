"""CRM控制器层"""
from typing import Union, Optional, Any
from sqlalchemy.ext.asyncio import AsyncSession
from app.services import UserService
from app.services.crm import (
    ContactService, 
    OpportunityService, 
    FollowUpService, 
    CustomerService, 
    ContractService, 
    OrderService, 
    LeadService,
    InvoiceService
)
from app.schemas import (
    UserUpdate, User, ContactCreate, OpportunityCreate, 
    FollowUpCreate, ContractCreate, OrderCreate, LeadCreate, InvoiceCreate
)


async def create_contact_for_customer(
        db: AsyncSession,
        customer_id: int,
        contact_data: ContactCreate,
        owner_id: int
    ) -> Optional[dict[str, Any]]:
        """为客户创建联系人（包含关联验证）"""
        # 验证客户是否存在
        customer = await CustomerService.get_customer(db, customer_id)
        if not customer:
            raise ValueError(f"Customer with id {customer_id} not found")
        
        # 创建联系人并关联客户
        contact_data.customer_id = customer_id
        contact = await ContactService.create_contact(db, contact_data, owner_id)
        return contact
    
async def create_opportunity_for_customer_and_contact(
        db: AsyncSession,
        customer_id: int,
        contact_id: int,
        opportunity_data: OpportunityCreate,
        owner_id: int
    ) -> Optional[dict[str, Any]]:
        """为客户和联系人创建商机（包含关联验证）"""
        # 验证客户和联系人是否存在
        customer = await CustomerService.get_customer(db, customer_id)
        if not customer:
            raise ValueError(f"Customer with id {customer_id} not found")
        
        contact = await ContactService.get_contact(db, contact_id)
        if not contact:
            raise ValueError(f"Contact with id {contact_id} not found")
        
        # 验证联系人是否属于该客户
        if contact.customer_id != customer_id:
            raise ValueError(f"Contact {contact_id} does not belong to customer {customer_id}")
        
        # 创建商机并关联客户和联系人
        opportunity_data.customer_id = customer_id
        opportunity_data.contact_id = contact_id
        opportunity = await OpportunityService.create_opportunity(db, opportunity_data, owner_id)
        return opportunity
    
async def create_follow_up_for_multiple_entities(
        db: AsyncSession,
        follow_up_data: FollowUpCreate,
        customer_id: Optional[int] = None,
        contact_id: Optional[int] = None,
        opportunity_id: Optional[int] = None,
        lead_id: Optional[int] = None,
        owner_id: int = None
    ) -> Optional[dict[str, Any]]:
        """为多个实体创建跟进记录（包含关联验证）"""
        # 验证关联实体是否存在
        if customer_id:
            customer = await CustomerService.get_customer(db, customer_id)
            if not customer:
                raise ValueError(f"Customer with id {customer_id} not found")
        
        if contact_id:
            contact = await ContactService.get_contact(db, contact_id)
            if not contact:
                raise ValueError(f"Contact with id {contact_id} not found")
        
        if opportunity_id:
            opportunity = await OpportunityService.get_opportunity(db, opportunity_id)
            if not opportunity:
                raise ValueError(f"Opportunity with id {opportunity_id} not found")
        
        if lead_id:
            lead = await LeadService.get_lead(db, lead_id)
            if not lead:
                raise ValueError(f"Lead with id {lead_id} not found")
        
        # 设置关联ID
        follow_up_data.customer_id = customer_id
        follow_up_data.contact_id = contact_id
        follow_up_data.opportunity_id = opportunity_id
        follow_up_data.lead_id = lead_id
        
        follow_up = await FollowUpService.create_follow_up(db, follow_up_data, owner_id)
        return follow_up
    
async def create_contract_for_entities(
        db: AsyncSession,
        contract_data: ContractCreate,
        customer_id: int,
        contact_id: Optional[int] = None,
        opportunity_id: Optional[int] = None,
        owner_id: int = None
    ) -> Optional[dict[str, Any]]:
        """为多个实体创建合同（包含关联验证）"""
        # 验证客户是否存在
        customer = await CustomerService.get_customer(db, customer_id)
        if not customer:
            raise ValueError(f"Customer with id {customer_id} not found")
        
        # 验证联系人（如果提供）
        if contact_id:
            contact = await ContactService.get_contact(db, contact_id)
            if not contact:
                raise ValueError(f"Contact with id {contact_id} not found")
            
            # 验证联系人是否属于该客户
            if contact.customer_id != customer_id:
                raise ValueError(f"Contact {contact_id} does not belong to customer {customer_id}")
        
        # 验证商机（如果提供）
        if opportunity_id:
            opportunity = await OpportunityService.get_opportunity(db, opportunity_id)
            if not opportunity:
                raise ValueError(f"Opportunity with id {opportunity_id} not found")
            
            # 验证商机是否属于该客户
            if opportunity.customer_id != customer_id:
                raise ValueError(f"Opportunity {opportunity_id} does not belong to customer {customer_id}")
        
        # 设置关联ID
        contract_data.customer_id = customer_id
        contract_data.contact_id = contact_id
        contract_data.opportunity_id = opportunity_id
        
        contract = await ContractService.create_contract(db, contract_data, owner_id)
        return contract

async def create_order_for_entities(
        db: AsyncSession,
        order_data: OrderCreate,
        customer_id: int,
        contact_id: Optional[int] = None,
        contract_id: Optional[int] = None,
        owner_id: int = None
    ) -> Optional[dict[str, Any]]:
        """为多个实体创建订单（包含关联验证）"""
        # 验证客户是否存在
        customer = await CustomerService.get_customer(db, customer_id)
        if not customer:
            raise ValueError(f"Customer with id {customer_id} not found")
        
        # 验证联系人（如果提供）
        if contact_id:
            contact = await ContactService.get_contact(db, contact_id)
            if not contact:
                raise ValueError(f"Contact with id {contact_id} not found")
            
            # 验证联系人是否属于该客户
            if contact.customer_id != customer_id:
                raise ValueError(f"Contact {contact_id} does not belong to customer {customer_id}")
        
        # 验证合同（如果提供）
        if contract_id:
            contract = await ContractService.get_contract(db, contract_id)
            if not contract:
                raise ValueError(f"Contract with id {contract_id} not found")
            
            # 验证合同是否属于该客户
            if contract.customer_id != customer_id:
                raise ValueError(f"Contract {contract_id} does not belong to customer {customer_id}")
        
        # 设置关联ID
        order_data.customer_id = customer_id
        order_data.contact_id = contact_id
        order_data.contract_id = contract_id
        
        order = await OrderService.create_order(db, order_data, owner_id)
        return order

async def create_invoice_for_entities(
        db: AsyncSession,
        invoice_data: InvoiceCreate,
        customer_id: int,
        contract_id: Optional[int] = None,
        order_id: Optional[int] = None,
        owner_id: int = None
    ) -> Optional[dict[str, Any]]:
        """为多个实体创建发票（包含关联验证）"""
        # 验证客户是否存在
        customer = await CustomerService.get_customer(db, customer_id)
        if not customer:
            raise ValueError(f"Customer with id {customer_id} not found")
        
        # 验证合同（如果提供）
        if contract_id:
            contract = await ContractService.get_contract(db, contract_id)
            if not contract:
                raise ValueError(f"Contract with id {contract_id} not found")
            
            # 验证合同是否属于该客户
            if contract.customer_id != customer_id:
                raise ValueError(f"Contract {contract_id} does not belong to customer {customer_id}")
        
        # 验证订单（如果提供）
        if order_id:
            order = await OrderService.get_order(db, order_id)
            if not order:
                raise ValueError(f"Order with id {order_id} not found")
            
            # 验证订单是否属于该客户
            if order.customer_id != customer_id:
                raise ValueError(f"Order {order_id} does not belong to customer {customer_id}")
        
        # 设置关联ID
        invoice_data.customer_id = customer_id
        invoice_data.contract_id = contract_id
        invoice_data.order_id = order_id
        
        invoice = await InvoiceService.create_invoice(db, invoice_data, owner_id)
        return invoice

# 客户相关的关联操作
async def convert_lead_to_customer(
        db: AsyncSession,
        lead_id: int,
        customer_data: dict,
        owner_id: int
    ) -> Optional[dict[str, Any]]:
        """将线索转换为客户（包含关联验证）"""
        # 验证线索是否存在
        lead = await LeadService.get_lead(db, lead_id)
        if not lead:
            raise ValueError(f"Lead with id {lead_id} not found")
        
        # 检查线索是否已经转换过
        if lead.is_converted:
            raise ValueError(f"Lead {lead_id} has already been converted to customer")
        
        # 创建客户
        from app.schemas import CustomerCreate
        customer_create = CustomerCreate(**customer_data)
        customer = await CustomerService.create_customer(db, customer_create, owner_id)
        
        # 更新线索状态为已转换
        from sqlalchemy import update
        stmt = update(LeadService.model).where(LeadService.model.id == lead_id).values(
            is_converted=True,
            converted_customer_id=customer.id
        )
        await db.execute(stmt)
        await db.commit()
        
        return customer

async def create_customer_with_primary_contact(
        db: AsyncSession,
        customer_data: dict,
        contact_data: dict,
        owner_id: int
    ) -> Optional[dict[str, Any]]:
        """创建客户并同时创建主要联系人（包含关联验证）"""
        # 创建客户
        from app.schemas import CustomerCreate
        customer_create = CustomerCreate(**customer_data)
        customer = await CustomerService.create_customer(db, customer_create, owner_id)
        
        # 创建联系人并关联到客户
        contact_data["customer_id"] = customer.id
        contact_data["is_primary"] = True  # 设置为主要联系人
        contact_create = ContactCreate(**contact_data)
        contact = await ContactService.create_contact(db, contact_create, owner_id)
        
        return {
            "customer": customer,
            "primary_contact": contact
        }

async def get_customer_with_all_relations(
        db: AsyncSession,
        customer_id: int
    ) -> Optional[dict[str, Any]]:
        """获取客户及其所有关联数据（联系人、商机、合同、订单、发票、跟进记录）"""
        # 验证客户是否存在
        customer = await CustomerService.get_customer(db, customer_id)
        if not customer:
            raise ValueError(f"Customer with id {customer_id} not found")
        
        # 获取关联数据
        contacts = await ContactService.get_contacts_by_customer(db, customer_id, 0, 1000)
        opportunities = await OpportunityService.get_opportunities_by_customer(db, customer_id)
        contracts = await ContractService.get_contracts_by_customer(db, customer_id)
        orders = await OrderService.get_orders_by_customer(db, customer_id)
        invoices = await InvoiceService.get_invoices_by_customer(db, customer_id)
        
        # 获取与该客户相关的跟进记录
        from sqlalchemy import select
        from app.models import FollowUp
        stmt = select(FollowUp).where(FollowUp.customer_id == customer_id)
        result = await db.execute(stmt)
        follow_ups = result.scalars().all()
        
        return {
            "customer": customer,
            "contacts": contacts,
            "opportunities": opportunities,
            "contracts": contracts,
            "orders": orders,
            "invoices": invoices,
            "follow_ups": follow_ups
        }