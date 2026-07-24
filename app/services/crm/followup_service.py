"""跟进记录服务类"""
# 跟进记录服务类

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models import FollowUp, Contact
from app.schemas import FollowUpCreate, FollowUpUpdate
from typing import List, Optional, Dict, Any
from sqlalchemy.future import select
from sqlalchemy import update, delete, or_
from datetime import datetime


class FollowUpService:
    """跟进记录服务类"""
    
    @staticmethod
    async def get_follow_up(db: AsyncSession, follow_up_id: int) -> Optional[FollowUp]:
        """获取单个跟进记录"""
        stmt = select(FollowUp).where(FollowUp.id == follow_up_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_follow_ups(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[FollowUp]:
        """获取跟进记录列表"""
        stmt = select(FollowUp).options(
            selectinload(FollowUp.lead),
            selectinload(FollowUp.customer),
            selectinload(FollowUp.contact),
            selectinload(FollowUp.opportunity),
            selectinload(FollowUp.owner)
        ).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())   

    
    @staticmethod
    async def create_follow_up(db: AsyncSession, follow_up: FollowUpCreate, owner_id: int) -> FollowUp:
        """创建跟进记录"""
        # 处理时区信息，排除assigned_to字段避免重复传参
        follow_up_data = follow_up.dict(exclude={'assigned_to'})
    
        # 处理datetime字段，确保时区信息一致
        for field in ['scheduled_time', 'completed_time']:
            value = follow_up_data.get(field)
            if isinstance(value, datetime) and value.tzinfo is not None:
                # 移除时区信息
                follow_up_data[field] = value.replace(tzinfo=None)
        db_follow_up = FollowUp(**follow_up_data, assigned_to=owner_id)
        db.add(db_follow_up)
        await db.commit()
        await db.refresh(db_follow_up)
        
        # 如果启用了企微同步，异步推送消息
        if getattr(db_follow_up, 'sync_to_wechat_work'):
            from app.services.crm.wechat_message_service import WeChatMessageService
            await WeChatMessageService.push_followup_message(db, db_follow_up)
        
        return db_follow_up
    
    @staticmethod
    async def update_follow_up(db: AsyncSession, follow_up_id: int, follow_up_update: FollowUpUpdate) -> Optional[FollowUp]:
        """更新跟进记录"""
        # 使用selectinload预加载关系
        stmt = select(FollowUp).options(
            selectinload(FollowUp.lead),
            selectinload(FollowUp.customer),
            selectinload(FollowUp.contact),
            selectinload(FollowUp.opportunity),
            selectinload(FollowUp.owner)
        ).where(FollowUp.id == follow_up_id)
        result = await db.execute(stmt)
        db_follow_up = result.scalar_one_or_none()
        
        if db_follow_up is None:
            return None
            
        for field, value in follow_up_update.dict(exclude_unset=True).items():
            # 处理datetime字段，确保时区信息一致
            if isinstance(value, datetime) and field in ['scheduled_time', 'completed_time']:
            # 如果datetime对象包含时区信息，转换为naive datetime
                if value.tzinfo is not None:
                # 移除时区信息
                    value = value.replace(tzinfo=None)
            setattr(db_follow_up, field, value)
            
        await db.commit()
        await db.refresh(db_follow_up)
        return db_follow_up
    
    @staticmethod
    async def delete_follow_up(db: AsyncSession, follow_up_id: int) -> bool:
        """删除跟进记录"""
        stmt = delete(FollowUp).where(FollowUp.id == follow_up_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0
    

    @staticmethod
    async def apply_search_filter(query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在跟进记录主题、内容等字段中搜索
            search_filter = or_(
                FollowUp.subject.contains(search_term),
                FollowUp.content.contains(search_term)
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(FollowUp.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(FollowUp.created_at <= end_datetime)
        return query
    
    @staticmethod
    async def apply_scheduled_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用计划时间范围过滤器"""
        if start_date:
            query = query.where(FollowUp.scheduled_time >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(FollowUp.scheduled_time <= end_datetime)
        return query


    @staticmethod
    async def get_follow_ups_with_filters(
        db: AsyncSession, 
        skip: int = 0, 
        limit: int = 100,
        search: Optional[str] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        scheduled_start_date: Optional[str] = None,
        scheduled_end_date: Optional[str] = None,
        current_user = None
    ) -> List[FollowUp]:
        """获取跟进记录列表（带过滤）"""
        # from sqlalchemy.orm import selectinload
        # from sqlalchemy import select
        from app.models import FollowUp as FollowUpModel
        
        # 获取基础查询
        query = select(FollowUpModel).options(
            selectinload(FollowUpModel.lead),
            selectinload(FollowUpModel.customer),
            selectinload(FollowUpModel.contact),
            selectinload(FollowUpModel.opportunity),
            selectinload(FollowUpModel.owner)
        )

        # 应用搜索过滤
        if search:
            query = await FollowUpService.apply_search_filter(query, search)
            
        # 应用创建日期范围过滤
        if start_date or end_date:
            query = await FollowUpService.apply_date_range_filter(query, start_date, end_date)
            
        # 应用计划时间范围过滤
        if scheduled_start_date or scheduled_end_date:
            query = await FollowUpService.apply_scheduled_date_range_filter(query, scheduled_start_date, scheduled_end_date)

        # 应用数据范围过滤
        user_type = getattr(current_user, '_user_type', 'crm')
        from app.services.admin.permission_service import FineGrainedPermissionService
        user_id = getattr(current_user, 'id', 0)
        filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
            query, user_id, "follow_up", FollowUpModel, user_type
        )
        
        # 执行查询
        result = await db.execute(filtered_query.offset(skip).limit(limit))
        follow_ups = result.scalars().all()
        return list(follow_ups)


    @staticmethod
    async def update_follow_up_with_relations(db: AsyncSession, follow_up_id: int, follow_up_update: FollowUpUpdate) -> Optional[FollowUp]:
        """更新跟进记录并预加载关联关系"""

        from app.models import FollowUp as FollowUpModel
        
        # 预加载关联关系
        stmt = select(FollowUpModel).options(
            selectinload(FollowUpModel.lead),
            selectinload(FollowUpModel.customer),
            selectinload(FollowUpModel.contact),
            selectinload(FollowUpModel.opportunity),
            selectinload(FollowUpModel.owner)
        ).where(FollowUpModel.id == follow_up_id)
        
        result = await db.execute(stmt)
        db_follow_up = result.scalar_one_or_none()
        
        if db_follow_up is None:
            return None
            
        # 更新所有字段，包括关联ID
        # 添加调试日志
        update_data = follow_up_update.model_dump(exclude_unset=True)
        print(f"Debug: 更新数据 = {update_data}")
        
        for field, value in update_data.items():
            # 处理datetime字段，确保时区信息一致
            if isinstance(value, datetime) and field in ['scheduled_time', 'completed_time']:
                # 如果datetime对象包含时区信息，转换为naive datetime
                if value.tzinfo is not None:
                    # 移除时区信息，转换为本地时间
                    value = value.replace(tzinfo=None)
            
            print(f"Debug: 设置字段 {field} = {value}")
            setattr(db_follow_up, field, value)
            
        await db.commit()
        await db.refresh(db_follow_up)
        return db_follow_up

    @staticmethod
    async def associate_contacts_with_followup(
        db: AsyncSession,
        followup_id: int,
        contact_ids: List[int]
    ) -> Dict[str, Any]:
        """批量关联联系人到跟进记录"""
        from app.models.follow_ups import followup_contacts
        from sqlalchemy import select
        
        # 验证跟进记录是否存在
        followup = await FollowUpService.get_follow_up(db, followup_id)
        if not followup:
            raise ValueError(f"Follow-up with id {followup_id} not found")
        
        # 批量关联联系人
        for contact_id in contact_ids:
            # 检查是否已存在关联，避免重复
            existing_assoc = await db.execute(
                select(followup_contacts).where(
                    followup_contacts.c.followup_id == followup_id,
                    followup_contacts.c.contact_id == contact_id
                )
            )
            if not existing_assoc.first():
                # 插入关联记录
                await db.execute(
                    followup_contacts.insert().values(
                        followup_id=followup_id,
                        contact_id=contact_id,
                        is_primary=False  # 默认不是主要联系人
                    )
                )
        
        await db.commit()
        
        return {
            "followup_id": followup_id,
            "contact_ids": contact_ids,
            "associated_count": len(contact_ids)
        }

    @staticmethod
    async def remove_contacts_from_followup(
        db: AsyncSession,
        followup_id: int,
        contact_ids: List[int]
    ) -> Dict[str, Any]:
        """批量解除跟进记录与联系人的关联"""
        from app.models.follow_ups import followup_contacts
        from sqlalchemy import delete
        
        # 删除指定的关联记录
        await db.execute(
            delete(followup_contacts).where(
                followup_contacts.c.followup_id == followup_id,
                followup_contacts.c.contact_id.in_(contact_ids)
            )
        )
        
        await db.commit()
        
        return {
            "followup_id": followup_id,
            "contact_ids": contact_ids,
            "removed_count": len(contact_ids)
        }

    @staticmethod
    async def get_followup_contacts(
        db: AsyncSession,
        followup_id: int
    ) -> List[Contact]:
        """获取跟进记录关联的联系人列表"""
        from app.models.follow_ups import followup_contacts
        from sqlalchemy import select
        from app.models import Contact
        
        stmt = select(Contact).join(
            followup_contacts,
            Contact.id == followup_contacts.c.contact_id
        ).where(
            followup_contacts.c.followup_id == followup_id
        )
        
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def toggle_wechat_sync(
        db: AsyncSession,
        follow_up_id: int,
        sync_enabled: bool,
        current_user
    ) -> Optional[FollowUp]:
        """
        切换跟进记录的企微同步开关
        
        :param db: 数据库会话
        :param follow_up_id: 跟进记录ID
        :param sync_enabled: 是否启用同步
        :param current_user: 当前用户
        :return: 更新后的跟进记录
        """
        try:
            # 查找跟进记录
            stmt = select(FollowUp).where(FollowUp.id == follow_up_id)
            result = await db.execute(stmt)
            followup = result.scalar_one_or_none()
            
            if not followup:
                raise ValueError(f"跟进记录不存在: {follow_up_id}")
            
            # 更新同步状态
            setattr(followup, 'sync_to_wechat_work', sync_enabled)
            setattr(followup, 'updated_at', datetime.utcnow())
            
            await db.commit()
            await db.refresh(followup)
            
            return followup
        except Exception as e:
            await db.rollback()
            raise e
    


        