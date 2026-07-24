"""线索服务类"""
# 线索服务类

from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Lead, Customer
from app.schemas import LeadCreate, LeadUpdate, CustomerCreate
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy import update, delete

class LeadService:
    """线索服务类"""
    
    @staticmethod
    async def get_lead(db: AsyncSession, lead_id: int) -> Optional[Lead]:
        """获取单个线索"""
        stmt = select(Lead).where(Lead.id == lead_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_leads(db:AsyncSession, skip: int = 0, limit: int = 100) -> List[Lead]:
        """获取线索列表"""
        stmt = select(Lead).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_lead(db: AsyncSession, lead: LeadCreate, owner_id: int) -> Lead:
        """创建线索"""
        db_lead = Lead(**lead.dict(), assigned_to=owner_id)
        db.add(db_lead)
        await db.commit()
        await db.refresh(db_lead)
        return db_lead
    
    @staticmethod
    async def update_lead(db: AsyncSession, lead_id: int, lead_update: LeadUpdate) -> Optional[Lead]:
        """更新线索"""
        stmt = select(Lead).where(Lead.id == lead_id)
        result = await db.execute(stmt)
        db_lead = result.scalar_one_or_none()
        
        if db_lead is None:
            return None
            
        for field, value in lead_update.dict(exclude_unset=True).items():
            setattr(db_lead, field, value)
            
        await db.commit()
        await db.refresh(db_lead)
        return db_lead
    
    @staticmethod
    async def delete_lead(db: AsyncSession, lead_id: int) -> bool:
        """删除线索"""
        stmt = delete(Lead).where(Lead.id == lead_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    
    @staticmethod
    async def convert_to_customer(db: AsyncSession, lead_id: int) -> Optional[Customer]:
        """将线索转换为客户"""
        stmt = select(Lead).where(Lead.id == lead_id)
        result = await db.execute(stmt)
        lead = result.scalar_one_or_none()
        
        if lead is None or getattr(lead, 'is_converted'):
            return None
        
        # 创建客户
        customer_data = {
            "company_name": lead.company or f"{lead.contact_name}'s Company",
            "assigned_to": lead.assigned_to
        }
        db_customer = Customer(**customer_data)
        db.add(db_customer)
        await db.flush()  # 获取customer ID但不提交事务
        
        # 更新线索状态
        setattr(lead, 'is_converted', True)
        lead.converted_customer_id = db_customer.id
        
        await db.commit()
        await db.refresh(db_customer)
        return db_customer