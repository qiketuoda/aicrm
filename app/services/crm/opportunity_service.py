"""商机服务类"""
# 商机服务类
from fastapi import  HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Opportunity, Customer, User, Contact, Contract
from app.schemas import OpportunityCreate, OpportunityUpdate, ContactIdsRequest
from typing import List, Optional, Dict, Any
from sqlalchemy.future import select
from sqlalchemy import update, delete, and_, or_, func
from sqlalchemy.orm import selectinload  # 添加这一行
from datetime import datetime
from app.utils.logger import get_logger


logger = get_logger(__name__)



class OpportunityService:
    """商机服务类"""
    
    @staticmethod
    async def get_opportunity(db: AsyncSession, opportunity_id: int) -> Optional[Opportunity]:
        """获取单个商机"""
        stmt = select(Opportunity).options(
            selectinload(Opportunity.customer),
            selectinload(Opportunity.contact), 
            selectinload(Opportunity.owner)
        ).where(Opportunity.id == opportunity_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_opportunities(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[Opportunity]:
        """获取商机列表"""
        stmt = select(Opportunity).options(
            selectinload(Opportunity.customer),
            selectinload(Opportunity.contact), 
            selectinload(Opportunity.owner)
        ).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    
    @staticmethod
    async def search_opportunities(
        db: AsyncSession, 
        skip: int = 0, 
        limit: int = 100,
        search: Optional[str] = None,
        stage: Optional[str] = None,
        customer_id: Optional[int] = None
    ) -> List[Opportunity]:
        """搜索商机"""
        stmt = select(Opportunity).options(
            selectinload(Opportunity.customer),
            selectinload(Opportunity.contact), 
            selectinload(Opportunity.owner)
        )
        
        # 添加搜索条件
        conditions = []
        if search:
            # 搜索商机名称或描述
            conditions.append(
                or_(
                    Opportunity.name.contains(search),
                    Opportunity.description.contains(search)
                )
            )
        
        if stage:
            conditions.append(Opportunity.opportunity_stage == stage)
            
        if customer_id:
            conditions.append(Opportunity.customer_id == customer_id)
            
        if conditions:
            stmt = stmt.where(and_(*conditions))
            
        stmt = stmt.offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def get_opportunities_by_stage(db: AsyncSession, stage: str) -> List[Opportunity]:
        """根据阶段获取商机"""
        stmt = select(Opportunity).options(
            selectinload(Opportunity.customer),
            selectinload(Opportunity.contact), 
            selectinload(Opportunity.owner)
        ).where(Opportunity.opportunity_stage == stage)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def get_opportunities_by_customer(db: AsyncSession, customer_id: int) -> List[Opportunity]:
        """根据客户获取商机"""
        stmt = select(Opportunity).options(
            selectinload(Opportunity.customer),
            selectinload(Opportunity.contact), 
            selectinload(Opportunity.owner)
        ).where(Opportunity.customer_id == customer_id)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    


    @staticmethod
    async def create_opportunity(db: AsyncSession, opportunity_data: OpportunityCreate, owner_id: int) -> Opportunity:
        """创建商机"""
        try:
            # 1. 查询用户对象
            user_stmt = select(User).where(User.id == owner_id)
            user_result = await db.execute(user_stmt)
            current_user = user_result.scalar_one_or_none()

            if not current_user:
                raise HTTPException(status_code=404, detail="用户未找到")

            # 2. 创建商机
            opportunity_dict = opportunity_data.dict()
            new_opportunity = Opportunity(**opportunity_dict)
            new_opportunity.assigned_to = current_user.id  # 此处使用用户对象的 id
            setattr(new_opportunity, 'created_at', datetime.utcnow())
            setattr(new_opportunity, 'updated_at', datetime.utcnow())

            db.add(new_opportunity)
            await db.commit()
            await db.refresh(new_opportunity)

            # 返回时不包含关联对象，避免异步加载问题
            # 手动构建响应对象
            response_data = {
                'id': new_opportunity.id,
                'name': new_opportunity.name,
                'description': new_opportunity.description,
                'opportunity_stage': new_opportunity.opportunity_stage,
                'expected_close_date': new_opportunity.expected_close_date,
                'probability': new_opportunity.probability,
                'amount': new_opportunity.amount,
                'currency': new_opportunity.currency,
                'customer_id': new_opportunity.customer_id,
                'contact_id': new_opportunity.contact_id,
                'assigned_to': new_opportunity.assigned_to,
                'created_at': new_opportunity.created_at,
                'updated_at': new_opportunity.updated_at,
                'extra_data': new_opportunity.extra_data,
                'project_category': new_opportunity.project_category
            }

            # 创建一个新的Opportunity实例，但不包含关联对象
            from app.models.opportunities import Opportunity as OpportunityModel
            response_opportunity = OpportunityModel(**response_data)
            
            return response_opportunity

        except Exception as e:
            logger.error(f"创建商机失败: {str(e)}")
            raise e
    
    
    @staticmethod
    async def update_opportunity(db: AsyncSession, opportunity_id: int, opportunity_update: OpportunityUpdate) -> Optional[Opportunity]:
        """更新商机"""
        stmt = select(Opportunity).where(Opportunity.id == opportunity_id)
        result = await db.execute(stmt)
        db_opportunity = result.scalar_one_or_none()
        
        if db_opportunity is None:
            return None
            
        for field, value in opportunity_update.dict(exclude_unset=True).items():
            setattr(db_opportunity, field, value)
            
        await db.commit()
        await db.refresh(db_opportunity)
        return db_opportunity
    
    @staticmethod
    async def delete_opportunity(db: AsyncSession, opportunity_id: int) -> bool:
        """删除商机"""
        try:
            # 验证商机是否存在
            opportunity = await OpportunityService.get_opportunity(db, opportunity_id)
            if not opportunity:
                return False
                
            # 首先删除商机关联的联系人记录
            from app.models.opportunities import opportunity_contacts
            from sqlalchemy import delete
            
            # 删除所有与该商机相关的联系人关联记录
            await db.execute(
                delete(opportunity_contacts).where(
                    opportunity_contacts.c.opportunity_id == opportunity_id
                )
            )
            
            # 然后删除商机本身
            stmt = delete(Opportunity).where(Opportunity.id == opportunity_id)
            result = await db.execute(stmt)
            await db.commit()
            
            return getattr(result, 'rowcount', 0) > 0
            
        except Exception as e:
            logger.error(f"删除商机失败: {str(e)}")
            raise e
    

    @staticmethod
    async def apply_search_filter(query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在商机名称、描述等字段中搜索
            search_filter = or_(
                Opportunity.name.contains(search_term),
                Opportunity.description.contains(search_term)
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(Opportunity.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Opportunity.created_at <= end_datetime)
        return query
    
    @staticmethod
    async def apply_stage_filter(query, stage: str):
        """应用阶段过滤器"""
        if stage:
            query = query.where(Opportunity.opportunity_stage == stage)
        return query
    
    @staticmethod
    async def apply_amount_range_filter(query, min_amount: Optional[float] = None, max_amount: Optional[float] = None):
        """应用金额范围过滤器"""
        if min_amount is not None:
            query = query.where(Opportunity.amount >= min_amount)
        if max_amount is not None:
            query = query.where(Opportunity.amount <= max_amount)
        return query
    
    @staticmethod
    async def apply_project_category_filter(query, project_category: str):
        """应用项目类别过滤器"""
        if project_category:
            query = query.where(Opportunity.project_category == project_category)
        return query

    
    # 新增：商机关联联系人相关服务方法
    @staticmethod
    async def associate_contacts_with_opportunity(
        db: AsyncSession,
        opportunity_id: int,
        contact_ids: List[int]
    ) -> Dict[str, Any]:
        """批量关联联系人到商机（全量替换）"""
        # 验证商机是否存在
        opportunity = await OpportunityService.get_opportunity(db, opportunity_id)
        if not opportunity:
            raise HTTPException(status_code=404, detail=f"Opportunity with id {opportunity_id} not found")
        
        # 先删除所有旧的关联
        from app.models.opportunities import opportunity_contacts
        from sqlalchemy import delete
        await db.execute(
            delete(opportunity_contacts).where(
                opportunity_contacts.c.opportunity_id == opportunity_id
            )
        )
        
        # 如果没有新的关联，直接返回
        if not contact_ids or len(contact_ids) == 0:
            await db.commit()
            return {
                "opportunity_id": opportunity_id,
                "contact_ids": [],
                "associated_count": 0
            }
        
        # 验证联系人是否存在
        from sqlalchemy import select
        contacts_result = await db.execute(
            select(Contact).where(Contact.id.in_(contact_ids))
        )
        found_contacts = contacts_result.scalars().all()
        found_contact_ids = [contact.id for contact in found_contacts]
        
        # 检查哪些联系人ID不存在
        invalid_contact_ids = set(contact_ids) - set(found_contact_ids)
        if invalid_contact_ids:
            raise HTTPException(status_code=404, detail=f"Contacts with ids {list(invalid_contact_ids)} not found")
        
        # 检查是否这些联系人属于商机的客户
        customer_contacts_result = await db.execute(
            select(Contact.id).where(
                Contact.id.in_(contact_ids),
                Contact.customer_id == opportunity.customer_id
            )
        )
        valid_contact_ids = [row[0] for row in customer_contacts_result.fetchall()]
        
        invalid_customer_contact_ids = set(contact_ids) - set(valid_contact_ids)
        if invalid_customer_contact_ids:
            raise HTTPException(status_code=400, detail=f"Contacts with ids {list(invalid_customer_contact_ids)} do not belong to the same customer as the opportunity")
        
        # 批量插入新的关联记录
        for contact_id in contact_ids:
            await db.execute(
                opportunity_contacts.insert().values(
                    opportunity_id=opportunity_id,
                    contact_id=contact_id,
                    is_primary=False  # 默认不是主要联系人
                )
            )
        
        await db.commit()
        
        return {
            "opportunity_id": opportunity_id,
            "contact_ids": contact_ids,
            "associated_count": len(contact_ids)
        }

    @staticmethod
    async def remove_contacts_from_opportunity(
        db: AsyncSession,
        opportunity_id: int,
        contact_ids: List[int]
    ) -> Dict[str, Any]:
        """批量解除商机与联系人的关联"""
        from app.models.opportunities import opportunity_contacts
        from sqlalchemy import delete
        
        # 删除指定的关联记录
        await db.execute(
            delete(opportunity_contacts).where(
                opportunity_contacts.c.opportunity_id == opportunity_id,
                opportunity_contacts.c.contact_id.in_(contact_ids)
            )
        )
        
        await db.commit()
        
        return {
            "opportunity_id": opportunity_id,
            "contact_ids": contact_ids,
            "removed_count": len(contact_ids)
        }

    @staticmethod
    async def get_opportunity_contacts(
        db: AsyncSession,
        opportunity_id: int
    ) -> List[Contact]:
        """获取商机关联的联系人列表"""
        from app.models.opportunities import opportunity_contacts
        from sqlalchemy import select
        
        stmt = select(Contact).join(
            opportunity_contacts,
            Contact.id == opportunity_contacts.c.contact_id
        ).where(
            opportunity_contacts.c.opportunity_id == opportunity_id
        )
        
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def associate_contracts_with_opportunity(
        db: AsyncSession,
        opportunity_id: int,
        contract_ids: List[int]
    ) -> Dict[str, Any]:
        """批量关联合同到商机（全量替换）"""
        # 验证商机是否存在
        opportunity = await OpportunityService.get_opportunity(db, opportunity_id)
        if not opportunity:
            raise HTTPException(status_code=404, detail=f"Opportunity with id {opportunity_id} not found")
        
        # 先将所有之前关联该商机的合同的opportunity_id设为None
        from app.models import Contract
        from sqlalchemy import update
        await db.execute(
            update(Contract).where(
                Contract.opportunity_id == opportunity_id
            ).values(
                opportunity_id=None
            )
        )
        
        # 如果没有新的关联，直接返回
        if not contract_ids or len(contract_ids) == 0:
            await db.commit()
            return {
                "opportunity_id": opportunity_id,
                "contract_ids": [],
                "associated_count": 0
            }
        
        # 验证合同是否存在
        from sqlalchemy import select
        contracts_result = await db.execute(
            select(Contract).where(Contract.id.in_(contract_ids))
        )
        found_contracts = contracts_result.scalars().all()
        found_contract_ids = [contract.id for contract in found_contracts]
        
        # 检查哪些合同ID不存在
        invalid_contract_ids = set(contract_ids) - set(found_contract_ids)
        if invalid_contract_ids:
            raise HTTPException(status_code=404, detail=f"Contracts with ids {list(invalid_contract_ids)} not found")
        
        # 检查是否这些合同属于商机的客户
        customer_contracts_result = await db.execute(
            select(Contract.id).where(
                Contract.id.in_(contract_ids),
                Contract.customer_id == opportunity.customer_id
            )
        )
        valid_contract_ids = [row[0] for row in customer_contracts_result.fetchall()]
        
        invalid_customer_contract_ids = set(contract_ids) - set(valid_contract_ids)
        if invalid_customer_contract_ids:
            raise HTTPException(status_code=400, detail=f"Contracts with ids {list(invalid_customer_contract_ids)} do not belong to the same customer as the opportunity")
        
        # 更新新的合同的opportunity_id字段
        for contract_id in contract_ids:
            await db.execute(
                update(Contract).where(Contract.id == contract_id).values(
                    opportunity_id=opportunity_id
                )
            )
        
        await db.commit()
        
        return {
            "opportunity_id": opportunity_id,
            "contract_ids": contract_ids,
            "associated_count": len(contract_ids)
        }

    @staticmethod
    async def remove_contracts_from_opportunity(
        db: AsyncSession,
        opportunity_id: int,
        contract_ids: List[int]
    ) -> Dict[str, Any]:
        """批量解除商机与合同的关联"""
        from app.models import Contract
        from sqlalchemy import update
        
        # 更新合同的opportunity_id字段为None
        await db.execute(
            update(Contract).where(
                Contract.id.in_(contract_ids),
                Contract.opportunity_id == opportunity_id
            ).values(
                opportunity_id=None
            )
        )
        
        await db.commit()
        
        return {
            "opportunity_id": opportunity_id,
            "contract_ids": contract_ids,
            "removed_count": len(contract_ids)
        }

    @staticmethod
    async def get_opportunity_contracts(
        db: AsyncSession,
        opportunity_id: int
    ) -> List[Contract]:
        """获取商机关联的合同列表"""
        from sqlalchemy import select
        
        stmt = select(Contract).where(
            Contract.opportunity_id == opportunity_id
        )
        
        result = await db.execute(stmt)
        return list(result.scalars().all())
















# """商机服务类"""
# # 商机服务类

# from sqlalchemy.ext.asyncio import AsyncSession
# from sqlalchemy.orm import selectinload 
# from app.models import Opportunity
# from app.schemas import OpportunityCreate, OpportunityUpdate
# from typing import List, Optional
# from sqlalchemy.future import select
# from sqlalchemy import update, delete, and_, or_, func
# from datetime import datetime

# class OpportunityService:
#     """商机服务类"""
    
#     @staticmethod
#     async def get_opportunity(db: AsyncSession, opportunity_id: int) -> Optional[Opportunity]:
#         """获取单个商机"""
#         stmt = select(Opportunity).options(
#             selectinload(Opportunity.customer),
#             selectinload(Opportunity.contact), 
#             selectinload(Opportunity.owner)
#         ).where(Opportunity.id == opportunity_id)
#         result = await db.execute(stmt)
#         return result.scalar_one_or_none()
    

#     @staticmethod
#     async def get_opportunities(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[Opportunity]:
#         """获取商机列表"""
#         stmt = select(Opportunity).options(
#             selectinload(Opportunity.customer),
#             selectinload(Opportunity.contact), 
#             selectinload(Opportunity.owner)
#         ).offset(skip).limit(limit)
#         result = await db.execute(stmt)
#         return result.scalars().all()
    

#     @staticmethod
#     async def search_opportunities(
#         db: AsyncSession, 
#         skip: int = 0, 
#         limit: int = 100,
#         search: Optional[str] = None,
#         stage: Optional[str] = None,
#         customer_id: Optional[int] = None
#     ) -> List[Opportunity]:
#         """搜索商机"""
#         stmt = select(Opportunity).options(
#             selectinload(Opportunity.customer),
#             selectinload(Opportunity.contact), 
#             selectinload(Opportunity.owner)
#         )
        
#         # 添加搜索条件
#         conditions = []
#         if search:
#             # 搜索商机名称或描述
#             conditions.append(
#                 or_(
#                     Opportunity.name.contains(search),
#                     Opportunity.description.contains(search)
#                 )
#             )
        
#         if stage:
#             conditions.append(Opportunity.opportunity_stage == stage)
            
#         if customer_id:
#             conditions.append(Opportunity.customer_id == customer_id)
            
#         if conditions:
#             stmt = stmt.where(and_(*conditions))
            
#         stmt = stmt.offset(skip).limit(limit)
#         result = await db.execute(stmt)
#         return result.scalars().all()


    
#     @staticmethod
#     async def get_opportunities_by_stage(db: AsyncSession, stage: str) -> List[Opportunity]:
#         """根据阶段获取商机"""
#         stmt = select(Opportunity).options(
#             selectinload(Opportunity.customer),
#             selectinload(Opportunity.contact), 
#             selectinload(Opportunity.owner)
#         ).where(Opportunity.opportunity_stage == stage)
#         result = await db.execute(stmt)
#         return result.scalars().all()
    
#     @staticmethod
#     async def get_opportunities_by_customer(db: AsyncSession, customer_id: int) -> List[Opportunity]:
#         """根据客户获取商机"""
#         stmt = select(Opportunity).options(
#             selectinload(Opportunity.customer),
#             selectinload(Opportunity.contact), 
#             selectinload(Opportunity.owner)
#         ).where(Opportunity.customer_id == customer_id)
#         result = await db.execute(stmt)
#         return result.scalars().all()
    

#     @staticmethod
#     async def create_opportunity(db: AsyncSession, opportunity: OpportunityCreate, owner_id: int) -> Opportunity:
#         """创建商机"""
#         db_opportunity = Opportunity(**opportunity.dict(), assigned_to=owner_id)
#         db.add(db_opportunity)
#         await db.commit()
#         await db.refresh(db_opportunity)
#         return db_opportunity
    
    
#     @staticmethod
#     async def update_opportunity(db: AsyncSession, opportunity_id: int, opportunity_update: OpportunityUpdate) -> Optional[Opportunity]:
#         """更新商机"""
#         stmt = select(Opportunity).where(Opportunity.id == opportunity_id)
#         result = await db.execute(stmt)
#         db_opportunity = result.scalar_one_or_none()
        
#         if db_opportunity is None:
#             return None
            
#         for field, value in opportunity_update.dict(exclude_unset=True).items():
#             setattr(db_opportunity, field, value)
            
#         await db.commit()
#         await db.refresh(db_opportunity)
#         return db_opportunity
    
#     @staticmethod
#     async def delete_opportunity(db: AsyncSession, opportunity_id: int) -> bool:
#         """删除商机"""
#         stmt = delete(Opportunity).where(Opportunity.id == opportunity_id)
#         result = await db.execute(stmt)
#         await db.commit()
#         return result.rowcount > 0
    
    
#     @staticmethod
#     async def apply_search_filter(query, search_term: str):
#         """应用搜索过滤器"""
#         if search_term:
#             # 在商机名称、描述等字段中搜索
#             search_filter = or_(
#                 Opportunity.name.contains(search_term),
#                 Opportunity.description.contains(search_term)
#             )
#             query = query.where(search_filter)
#         return query
    
#     @staticmethod
#     async def apply_date_range_filter(query, start_date: str = None, end_date: str = None):
#         """应用日期范围过滤器"""
#         if start_date:
#             query = query.where(Opportunity.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
#         if end_date:
#             # 将结束日期设为当天的结束时间
#             end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
#             query = query.where(Opportunity.created_at <= end_datetime)
#         return query
    
#     @staticmethod
#     async def apply_stage_filter(query, stage: str):
#         """应用阶段过滤器"""
#         if stage:
#             query = query.where(Opportunity.opportunity_stage == stage)
#         return query
    
#     @staticmethod
#     async def apply_amount_range_filter(query, min_amount: float = None, max_amount: float = None):
#         """应用金额范围过滤器"""
#         if min_amount is not None:
#             query = query.where(Opportunity.amount >= min_amount)
#         if max_amount is not None:
#             query = query.where(Opportunity.amount <= max_amount)
#         return query