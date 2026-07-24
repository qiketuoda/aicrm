"""客户服务类"""
# 客户服务类

from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Customer
from app.models import User
from app.schemas import CustomerCreate, CustomerUpdate
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy import update, delete, and_, or_, func
from datetime import datetime
from sqlalchemy.exc import NoResultFound

class CustomerService:
    """客户服务类"""
    
    @staticmethod
    async def get_customer(db: AsyncSession, customer_id: int) -> Optional[Customer]:
        """获取单个客户"""
        stmt = select(Customer).where(Customer.id == customer_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_customers(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[Customer]:
        """获取客户列表"""
        stmt = select(Customer).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def get_public_customers(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[Customer]:
        """获取公海客户列表"""
        stmt = select(Customer).where(
            Customer.is_public == True,
            Customer.is_active == True
        ).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_customer(db: AsyncSession, customer: CustomerCreate, owner_id: int, owner_type: str = 'crm') -> Customer:
        """创建客户"""
        # 企业客户查重
        if customer.customer_type == 'company':
            # 清理客户名称（去除首尾空格）
            cleaned_name = customer.customer_name.strip() if customer.customer_name else ''
            # 检查是否已存在相同名称的企业客户
            existing_customer = await db.execute(
                select(Customer).where(
                    Customer.customer_type == 'company',
                    func.trim(Customer.customer_name) == cleaned_name
                )
            )
            if existing_customer.scalar_one_or_none():
                raise ValueError(f"企业客户名称 '{cleaned_name}' 已存在")
        
        # 排除assigned_to和assigned_to_type字段，避免重复传参
        customer_dict = customer.dict(exclude={'assigned_to', 'assigned_to_type'})
        db_customer = Customer(
            **customer_dict, 
            assigned_to=owner_id,
            assigned_to_type=owner_type
        )
        db.add(db_customer)
        await db.commit()
        await db.refresh(db_customer)
        return db_customer
    
    @staticmethod
    async def update_customer(db: AsyncSession, customer_id: int, customer_update: CustomerUpdate) -> Optional[Customer]:
        """更新客户"""
        stmt = select(Customer).where(Customer.id == customer_id)
        result = await db.execute(stmt)
        db_customer = result.scalar_one_or_none()
        
        if db_customer is None:
            return None
        
        # 企业客户查重（如果更新了客户名称）
        if customer_update.customer_name is not None:
            # 清理客户名称（去除首尾空格）
            cleaned_name = customer_update.customer_name.strip()
            # 检查是否已存在相同名称的其他企业客户
            existing_customer = await db.execute(
                select(Customer).where(
                    Customer.customer_type == 'company',
                    func.trim(Customer.customer_name) == cleaned_name,
                    Customer.id != customer_id
                )
            )
            if existing_customer.scalar_one_or_none():
                raise ValueError(f"企业客户名称 '{cleaned_name}' 已存在")
            
        for field, value in customer_update.dict(exclude_unset=True).items():
            setattr(db_customer, field, value)
            
        await db.commit()
        await db.refresh(db_customer)
        return db_customer
    
    @staticmethod
    async def delete_customer(db: AsyncSession, customer_id: int) -> bool:
        """删除客户"""
        stmt = select(Customer).where(Customer.id == customer_id)
        result = await db.execute(stmt)
        db_customer = result.scalar_one_or_none()
        
        if db_customer is None:
            return False
            
        await db.delete(db_customer)
        await db.commit()
        return True
    
    @staticmethod
    async def assign_customer_to_user(db: AsyncSession, customer_id: int, user_id: int, user_type: str = 'crm') -> Optional[Customer]:
        """将客户分配给指定用户"""
        stmt = select(Customer).where(Customer.id == customer_id)
        result = await db.execute(stmt)
        db_customer = result.scalar_one_or_none()
        
        if db_customer is None:
            return None
        
        # 更新客户的所有者和状态
        setattr(db_customer, 'assigned_to', user_id)
        setattr(db_customer, 'assigned_to_type', user_type)
        setattr(db_customer, 'is_public', False)
        setattr(db_customer, 'entered_public_at', None)
        
        await db.commit()
        await db.refresh(db_customer)
        return db_customer
    
    @staticmethod
    async def move_customer_to_public_pool(db: AsyncSession, customer_id: int) -> Optional[Customer]:
        """将客户移入公海"""
        stmt = select(Customer).where(Customer.id == customer_id)
        result = await db.execute(stmt)
        db_customer = result.scalar_one_or_none()
        
        if db_customer is None:
            return None
        
        # 更新客户的公海状态
        setattr(db_customer, 'is_public', True)
        setattr(db_customer, 'entered_public_at', datetime.utcnow())
        # 注意：这里不清除assigned_to，因为可能需要保留原所有者信息
        
        await db.commit()
        await db.refresh(db_customer)
        return db_customer
    
    @staticmethod
    @staticmethod
    async def claim_customer_from_public_pool(db: AsyncSession, customer_id: int, user_id: int) -> Optional[Customer]:
        """从公海领取客户"""
        stmt = select(Customer).where(
            Customer.id == customer_id,
            Customer.is_public == True
        )
        result = await db.execute(stmt)
        db_customer = result.scalar_one_or_none()
        
        if db_customer is None:
            return None
        
        # 更新客户的所有者和状态
        setattr(db_customer, 'assigned_to', user_id)
        setattr(db_customer, 'assigned_to_type', 'crm')  # 领取客户的人通常是普通用户
        setattr(db_customer, 'is_public', False)
        setattr(db_customer, 'entered_public_at', None)
        
        await db.commit()
        await db.refresh(db_customer)
        return db_customer
    
    
    @staticmethod
    async def apply_search_filter(query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在客户名称、联系人姓名等字段中搜索
            search_filter = or_(
                Customer.customer_name.contains(search_term),
                Customer.phone.contains(search_term)
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(Customer.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Customer.created_at <= end_datetime)
        return query
    
    @staticmethod
    async def apply_customer_type_filter(query, customer_type: str):
        """应用客户类型过滤器"""
        if customer_type:
            query = query.where(Customer.customer_type == customer_type)
        return query
    

    @staticmethod
    async def apply_industry_filter(query, industry: str):
        """应用行业过滤器"""
        if industry:
            query = query.where(Customer.industry == industry)
        return query
    
    @staticmethod
    async def apply_public_customer_search_filter(query, search_term: str):
        """应用公海客户搜索过滤器"""
        if search_term:
            # 在公海客户名称、行业、电话等字段中搜索
            search_filter = or_(
                Customer.customer_name.contains(search_term),
                Customer.industry.contains(search_term),
                Customer.phone.contains(search_term)
            )
            query = query.where(search_filter)
        return query












    # @staticmethod
    # async def get_customer_owner(db: AsyncSession, customer: Customer):
    #     """获取客户的所有者"""
    #     # 现在所有用户都在同一张表中，直接查询即可
    #     stmt = select(User).where(User.id == customer.assigned_to)
    #     result = await db.execute(stmt)
    #     return result.scalar_one_or_none()
    
    # @staticmethod
    # async def get_customers_by_user_permission(db: AsyncSession, user: User, skip: int = 0, limit: int = 100) -> List[Customer]:
    #     """根据用户权限获取客户列表
    #     管理员可以获取全部客户，普通用户只能获取自己创建或被分配的客户
    #     """
    #     if user.user_type == "admin":
    #         # 管理员可以获取全部客户
    #         stmt = select(Customer).offset(skip).limit(limit)
    #     else:
    #         # 普通用户只能获取自己创建或被分配的客户
    #         stmt = select(Customer).where(
    #             Customer.assigned_to == user.id,
    #             Customer.assigned_to_type == "crm"
    #         ).offset(skip).limit(limit)
        
    #     result = await db.execute(stmt)
    #     return result.scalars().all()
    
    # @staticmethod
    # async def get_public_customers_by_user_permission(db: AsyncSession, user: User, skip: int = 0, limit: int = 100) -> List[Customer]:
    #     """根据用户权限获取公海客户列表
    #     管理员可以获取全部公海客户，普通用户只能获取公海客户（这是通用规则）
    #     """
    #     if user.user_type == "admin":
    #         # 管理员可以获取全部公海客户
    #         stmt = select(Customer).where(
    #             Customer.is_public == True,
    #             Customer.is_active == True
    #         ).offset(skip).limit(limit)
    #     else:
    #         # 普通用户也可以获取全部公海客户（便于领取）
    #         stmt = select(Customer).where(
    #             Customer.is_public == True,
    #             Customer.is_active == True
    #         ).offset(skip).limit(limit)
        
    #     result = await db.execute(stmt)
    #     return result.scalars().all()