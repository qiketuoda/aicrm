"""联系人服务类"""
# 联系人服务类

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models import Contact
from app.schemas import ContactCreate, ContactUpdate
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy import update, delete
from app.models import Contact as ContactModel
from app.models import User
from sqlalchemy import or_
from datetime import datetime


class ContactService:
    """联系人服务类"""
    
    @staticmethod
    async def get_contact(db: AsyncSession, contact_id: int) -> Optional[Contact]:
        """获取单个联系人"""
        stmt = select(Contact).where(Contact.id == contact_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_contacts(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[Contact]:
        """获取联系人列表"""
        stmt = select(Contact).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def create_contact(db: AsyncSession, contact: ContactCreate, owner_id: int) -> Contact:
        """创建联系人"""
        # 将ContactCreate对象转换为字典，排除未设置的字段
        contact_data = contact.dict(exclude_unset=True)
        
        # 确保必需字段有默认值
        if 'is_primary' not in contact_data or contact_data['is_primary'] is None:
            contact_data['is_primary'] = False
        if 'assigned_to' not in contact_data or contact_data['assigned_to'] is None:
            contact_data['assigned_to'] = owner_id
        
        # 创建联系人对象
        db_contact = ContactModel(**contact_data)
        db.add(db_contact)
        
        try:
            await db.commit()
            await db.refresh(db_contact)
            return db_contact
        except Exception as e:
            await db.rollback()
            raise e
    
    @staticmethod
    async def update_contact(db: AsyncSession, contact_id: int, contact_update: ContactUpdate) -> Optional[Contact]:
        """更新联系人"""
        # 获取联系人，不预加载关系
        stmt = select(Contact).where(Contact.id == contact_id)
        result = await db.execute(stmt)
        db_contact = result.scalar_one_or_none()
        
        if db_contact is None:
            return None
            
        # 更新联系人字段
        update_data = contact_update.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_contact, field, value)
        
        try:
            await db.commit()
            await db.refresh(db_contact)
            return db_contact
        except Exception as e:
            await db.rollback()
            raise e
    
    @staticmethod
    async def delete_contact(db: AsyncSession, contact_id: int) -> bool:
        """删除联系人 - 解除与商机等关联后再删除"""
        # 首先解除与商机的关联
        from app.models.opportunities import Opportunity
        from sqlalchemy import update
        stmt = update(Opportunity).where(Opportunity.contact_id == contact_id).values(contact_id=None)
        await db.execute(stmt)
        
        # 解除与跟进记录的关联
        from app.models.follow_ups import FollowUp
        stmt = update(FollowUp).where(FollowUp.contact_id == contact_id).values(contact_id=None)
        await db.execute(stmt)
        
        # 解除与合同的关联
        from app.models.contracts import Contract
        stmt = update(Contract).where(Contract.contact_id == contact_id).values(contact_id=None)
        await db.execute(stmt)
        
        # 解除与订单的关联
        from app.models.orders import Order
        stmt = update(Order).where(Order.contact_id == contact_id).values(contact_id=None)
        await db.execute(stmt)
        
        # 最后删除联系人本身
        from sqlalchemy import delete
        stmt = delete(Contact).where(Contact.id == contact_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    
    @staticmethod
    async def get_contacts_by_customer(db: AsyncSession, customer_id: int, skip: int = 0, limit: int = 100) -> List[Contact]:
        """根据客户ID获取联系人列表"""
        stmt = select(Contact).where(Contact.customer_id == customer_id).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())


    @staticmethod
    async def check_contact_permission(db: AsyncSession, contact_id: int, user_id: int) -> bool:
        """
        检查用户对联系人是否有权限
        """
        # 构建查询语句，检查联系人是否属于当前用户
        stmt = select(Contact).join(
            User, 
            Contact.assigned_to == User.id
        ).where(
            Contact.id == contact_id,
            User.id == user_id
        )
            
        result = await db.execute(stmt)
        contact = result.scalar_one_or_none()
        return contact is not None
    
    
        
    # @staticmethod
    # async def get_contacts_by_customer(db: AsyncSession, customer_id: int, skip: int = 0, limit: int = 100) -> List[Contact]:
    #     """根据客户ID获取联系人列表"""
    #     stmt = select(Contact).where(Contact.customer_id == customer_id).offset(skip).limit(limit)
    #     result = await db.execute(stmt)
    #     return result.scalars().all()
    

    @staticmethod
    async def apply_search_filter(query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在联系人姓名、邮箱、电话等字段中搜索
            search_filter = or_(
                Contact.name.contains(search_term),
                Contact.email.contains(search_term),
                Contact.phone.contains(search_term),
                Contact.mobile.contains(search_term)
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(Contact.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Contact.created_at <= end_datetime)
        return query