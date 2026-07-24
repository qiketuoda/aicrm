# d:\官网\CRM系统\app\services\crm\wechat_message_service.py
"""企微消息推送服务"""

import requests
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from enum import Enum

from app.core.config import settings
from app.models import FollowUp, User, Department
from app.utils.logger import get_logger
from app.core.security import create_access_token
from app.services.crm.wechat_service import WeChatWorkService

logger = get_logger(__name__)


class WeChatPushStrategy(str, Enum):
    """推送策略枚举"""
    SELF_ONLY = "self_only"
    SELF_AND_LEADER = "self_and_leader"
    SELF_LEADER_TEAM = "self_leader_team"
    CUSTOM = "custom"


class WeChatMessageService:
    """企微消息推送服务类"""
    
    @staticmethod
    async def push_followup_message(
        db: AsyncSession,
        followup: FollowUp
    ) -> Dict[str, Any]:
        """
        推送跟进记录到企微
        
        Args:
            db: 数据库会话
            followup: 跟进记录
            
        Returns:
            推送结果
        """
        try:
            if not settings.ENABLE_WECHAT_WORK_MESSAGE:
                return {
                    "success": False,
                    "message": "企微消息推送未启用"
                }
            
            # 更新同步状态为同步中
            setattr(followup, 'sync_status', "syncing")
            await db.commit()
            
            # 1. 解析推送对象
            push_users = await WeChatMessageService._resolve_push_users(db, followup)
            
            if not push_users:
                setattr(followup, 'sync_status', "failed")
                setattr(followup, 'sync_error_message', "没有找到可推送的用户")
                await db.commit()
                return {
                    "success": False,
                    "message": "没有找到可推送的用户"
                }
            
            # 2. 获取企微access_token
            wechat_service = WeChatWorkService()
            access_token = await wechat_service.get_access_token()
            
            # 3. 构建消息
            message = await WeChatMessageService._build_followup_message(
                db, followup, push_users
            )
            
            # 4. 发送消息
            wechat_user_ids = "|".join([str(getattr(u, 'wechat_work_id')) for u in push_users if getattr(u, 'wechat_work_id')])
            message["touser"] = wechat_user_ids
            
            result = await WeChatMessageService._send_wechat_message(
                access_token, message
            )
            
            # 5. 处理推送结果
            if result.get("errcode") == 0:
                # 推送成功
                setattr(followup, 'sync_status', "success")
                setattr(followup, 'last_synced_at', datetime.utcnow())
                setattr(followup, 'sync_error_message', None)
                setattr(followup, 'wechat_message_ids', [result.get("msgid")] if result.get("msgid") else None)
                setattr(followup, 'pushed_user_ids', [getattr(u, 'id') for u in push_users])
                
                logger.info(f"跟进记录 {followup.id} 推送企微成功，推送给 {len(push_users)} 个用户")
                return {
                    "success": True,
                    "message": "推送成功",
                    "pushed_user_count": len(push_users),
                    "message_id": result.get("msgid")
                }
            else:
                # 推送失败
                error_msg = result.get("errmsg", "未知错误")
                setattr(followup, 'sync_status', "failed")
                setattr(followup, 'sync_error_message', error_msg)
                
                logger.error(f"跟进记录 {followup.id} 推送企微失败: {error_msg}")
                return {
                    "success": False,
                    "message": error_msg
                }
                
        except Exception as e:
            error_msg = str(e)
            setattr(followup, 'sync_status', "failed")
            setattr(followup, 'sync_error_message', error_msg)
            await db.commit()
            
            logger.error(f"推送跟进记录到企微时发生异常: {error_msg}")
            return {
                "success": False,
                "message": error_msg
            }
    
    @staticmethod
    async def _resolve_push_users(
        db: AsyncSession,
        followup: FollowUp
    ) -> List[User]:
        """
        根据推送策略解析推送对象
        """
        strategy = getattr(followup, 'push_strategy') or WeChatPushStrategy.SELF_AND_LEADER
        
        if strategy == WeChatPushStrategy.SELF_ONLY:
            return await WeChatMessageService._resolve_self_only(db, followup)
        elif strategy == WeChatPushStrategy.SELF_AND_LEADER:
            return await WeChatMessageService._resolve_self_and_leader(db, followup)
        elif strategy == WeChatPushStrategy.SELF_LEADER_TEAM:
            return await WeChatMessageService._resolve_self_leader_team(db, followup)
        elif strategy == WeChatPushStrategy.CUSTOM:
            return await WeChatMessageService._resolve_custom(db, followup)
        else:
            # 默认策略
            return await WeChatMessageService._resolve_self_and_leader(db, followup)
    
    @staticmethod
    async def _resolve_self_only(
        db: AsyncSession,
        followup: FollowUp
    ) -> List[User]:
        """策略1：仅推送给本人"""
        stmt = select(User).where(User.id == followup.assigned_to)
        result = await db.execute(stmt)
        owner = result.scalar_one_or_none()
        
        if owner and getattr(owner, 'wechat_work_id'):
            return [owner]
        return []
    
    @staticmethod
    async def _resolve_self_and_leader(
        db: AsyncSession,
        followup: FollowUp
    ) -> List[User]:
        """策略2：推送给本人 + 直属领导（默认策略）"""
        users = []
        user_ids = set()
        
        # 1. 获取本人
        stmt = select(User).where(User.id == followup.assigned_to)
        result = await db.execute(stmt)
        owner = result.scalar_one_or_none()
        
        if not owner:
            return []
        
        # 2. 添加本人
        if getattr(owner, 'wechat_work_id'):
            users.append(owner)
            user_ids.add(owner.id)
        
        # 3. 添加直属领导
        if getattr(owner, 'leader_id') and owner.leader_id not in user_ids:
            stmt_leader = select(User).where(User.id == owner.leader_id)
            result_leader = await db.execute(stmt_leader)
            leader = result_leader.scalar_one_or_none()
            if leader and getattr(leader, 'wechat_work_id'):
                users.append(leader)
                user_ids.add(leader.id)
        
        # 4. 如果没有直属领导，尝试添加部门负责人
        if len(users) == 1 and getattr(owner, 'department_id'):
            stmt_dept = select(Department).where(Department.id == owner.department_id)
            result_dept = await db.execute(stmt_dept)
            dept = result_dept.scalar_one_or_none()
            
            if dept and dept.leader_id and dept.leader_id not in user_ids:
                stmt_dept_leader = select(User).where(User.id == dept.leader_id)
                result_dept_leader = await db.execute(stmt_dept_leader)
                dept_leader = result_dept_leader.scalar_one_or_none()
                if dept_leader and getattr(dept_leader, 'wechat_work_id'):
                    users.append(dept_leader)
                    user_ids.add(dept_leader.id)
        
        return users
    
    @staticmethod
    async def _resolve_self_leader_team(
        db: AsyncSession,
        followup: FollowUp
    ) -> List[User]:
        """策略3：推送给本人 + 领导 + 整个团队"""
        users = []
        user_ids = set()
        
        # 1. 获取本人
        stmt = select(User).where(User.id == followup.assigned_to)
        result = await db.execute(stmt)
        owner = result.scalar_one_or_none()
        
        if not owner:
            return []
        
        # 2. 添加本人
        if getattr(owner, 'wechat_work_id'):
            users.append(owner)
            user_ids.add(owner.id)
        
        # 3. 获取部门所有成员
        if getattr(owner, 'department_id'):
            stmt_dept_users = select(User).where(User.department_id == owner.department_id)
            result_dept_users = await db.execute(stmt_dept_users)
            dept_users = result_dept_users.scalars().all()
            
            for dept_user in dept_users:
                if getattr(dept_user, 'wechat_work_id') and dept_user.id not in user_ids:
                    users.append(dept_user)
                    user_ids.add(dept_user.id)
        
        return users
    
    @staticmethod
    async def _resolve_custom(
        db: AsyncSession,
        followup: FollowUp
    ) -> List[User]:
        """策略4：自定义推送对象"""
        users = []
        user_ids = set()
        
        # 1. 总是添加本人
        stmt = select(User).where(User.id == followup.assigned_to)
        result = await db.execute(stmt)
        owner = result.scalar_one_or_none()
        
        if owner and getattr(owner, 'wechat_work_id'):
            users.append(owner)
            user_ids.add(owner.id)
        
        # 2. 添加自定义选择的用户
        if getattr(followup, 'push_user_ids'):
            for custom_user_id in followup.push_user_ids:
                if custom_user_id not in user_ids:
                    stmt_custom = select(User).where(User.id == custom_user_id)
                    result_custom = await db.execute(stmt_custom)
                    custom_user = result_custom.scalar_one_or_none()
                    if custom_user and getattr(custom_user, 'wechat_work_id'):
                        users.append(custom_user)
                        user_ids.add(custom_user.id)
        
        return users
    
    @staticmethod
    async def _build_followup_message(
        db: AsyncSession,
        followup: FollowUp,
        push_users: List[User]
    ) -> Dict[str, Any]:
        """构建企微消息"""
        # 获取关联信息
        customer_name = ""
        contact_name = ""
        
        if getattr(followup, 'customer_id'):
            from app.models import Customer
            stmt_customer = select(Customer).where(Customer.id == followup.customer_id)
            result_customer = await db.execute(stmt_customer)
            customer = result_customer.scalar_one_or_none()
            if customer:
                customer_name = getattr(customer, 'customer_name') or ""
        
        if getattr(followup, 'contact_id'):
            from app.models import Contact
            stmt_contact = select(Contact).where(Contact.id == followup.contact_id)
            result_contact = await db.execute(stmt_contact)
            contact = result_contact.scalar_one_or_none()
            if contact:
                contact_name = getattr(contact, 'name') or ""
        
        # 构建推送用户名称列表
        push_user_names = "、".join([getattr(u, 'full_name') or getattr(u, 'username') for u in push_users])
        
        # 构建描述
        description_lines = []
        description_lines.append(f"【主题】{getattr(followup, 'subject') or ''}")
        if getattr(followup, 'follow_up_type'):
            description_lines.append(f"【类型】{getattr(followup, 'follow_up_type')}")
        if getattr(followup, 'follow_up_status'):
            description_lines.append(f"【状态】{getattr(followup, 'follow_up_status')}")
        if customer_name:
            description_lines.append(f"【客户】{customer_name}")
        if contact_name:
            description_lines.append(f"【联系人】{contact_name}")
        if getattr(followup, 'scheduled_time'):
            description_lines.append(f"【时间】{getattr(followup, 'scheduled_time').strftime('%Y-%m-%d %H:%M')}")
        if getattr(followup, 'content'):
            description_lines.append("【内容】")
            content = getattr(followup, 'content')
            description_lines.append(content[:200] + "..." if len(content) > 200 else content)
        
        description_lines.append(f"【推送对象】{push_user_names}")
        
        description = "\n".join(description_lines)
        
        # 获取跟进记录创建者
        owner = None
        for u in push_users:
            if u.id == getattr(followup, 'assigned_to'):
                owner = u
                break
        
        if not owner:
            stmt_owner = select(User).where(User.id == followup.assigned_to)
            result_owner = await db.execute(stmt_owner)
            owner = result_owner.scalar_one_or_none()
        
        # 生成临时访问 Token
        temp_token = None
        if owner:
            token_expire_minutes = getattr(settings, "WECHAT_WORK_MESSAGE_TOKEN_EXPIRE_MINUTES", 30)
            temp_token = create_access_token(
                data={
                    "sub": str(owner.id), 
                    "followup_id": followup.id, 
                    "type": "wechat_message",
                    "username": owner.username,
                    "user_type": owner.user_type
                },
                expires_delta=timedelta(minutes=token_expire_minutes)
            )
        
        # 构建跳转 URL
        frontend_url = getattr(settings, "WECHAT_WORK_MESSAGE_FRONTEND_URL", settings.FRONTEND_URL)
        if temp_token:
            view_url = f"{frontend_url}/crm/followups/{followup.id}?token={temp_token}"
        else:
            view_url = f"{frontend_url}/crm/followups/{followup.id}"
        
        return {
            "msgtype": "textcard",
            "agentid": int(getattr(settings, "WECHAT_WORK_MESSAGE_AGENT_ID", settings.WECHAT_WORK_AGENT_ID)),
            "textcard": {
                "title": "📋 新的跟进记录提醒",
                "description": description,
                "url": view_url,
                "btntxt": "查看详情"
            }
        }
    
    @staticmethod
    async def _send_wechat_message(
        access_token: str,
        message: Dict[str, Any]
    ) -> Dict[str, Any]:
        """发送企微消息"""
        url = f"https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token={access_token}"
        
        try:
            response = requests.post(url, json=message, timeout=10)
            return response.json()
        except Exception as e:
            logger.error(f"发送企微消息失败: {str(e)}")
            return {"errcode": -1, "errmsg": str(e)}




# """企微消息推送服务"""

# import requests
# from sqlalchemy.ext.asyncio import AsyncSession
# from sqlalchemy.future import select
# from datetime import datetime
# from typing import List, Optional, Dict, Any
# from enum import Enum

# from app.core.config import settings
# from app.models import FollowUp, User, Department
# from app.core.security import create_access_token
# from app.utils.logger import get_logger

# logger = get_logger(__name__)


# class WeChatPushStrategy(str, Enum):
#     """推送策略枚举"""
#     SELF_ONLY = "self_only"
#     SELF_AND_LEADER = "self_and_leader"
#     SELF_LEADER_TEAM = "self_leader_team"
#     CUSTOM = "custom"


# class WeChatMessageService:
#     """企微消息推送服务类"""
    
#     @staticmethod
#     async def push_followup_message(
#         db: AsyncSession,
#         followup: FollowUp
#     ) -> Dict[str, Any]:
#         """
#         推送跟进记录到企微
        
#         Args:
#             db: 数据库会话
#             followup: 跟进记录
            
#         Returns:
#             推送结果
#         """
#         try:
#             if not settings.ENABLE_WECHAT_WORK_MESSAGE:
#                 return {
#                     "success": False,
#                     "message": "企微消息推送未启用"
#                 }
            
#             # 更新同步状态为同步中
#             followup.sync_status = "syncing"
#             await db.commit()
            
#             # 1. 解析推送对象
#             push_users = await WeChatMessageService._resolve_push_users(db, followup)
            
#             if not push_users:
#                 followup.sync_status = "failed"
#                 followup.sync_error_message = "没有找到可推送的用户"
#                 await db.commit()
#                 return {
#                     "success": False,
#                     "message": "没有找到可推送的用户"
#                 }
            
#             # 2. 获取企微access_token
#             from app.services.crm.wechat_service import WeChatWorkService
#             wechat_service = WeChatWorkService()
#             access_token = await wechat_service.get_access_token()
            
#             # 3. 构建消息
#             message = await WeChatMessageService._build_followup_message(
#                 db, followup, push_users
#             )
            
#             # 4. 发送消息
#             wechat_user_ids = "|".join([u.wechat_work_id for u in push_users if u.wechat_work_id])
#             message["touser"] = wechat_user_ids
            
#             result = await WeChatMessageService._send_wechat_message(
#                 access_token, message
#             )
            
#             # 5. 处理推送结果
#             if result.get("errcode") == 0:
#                 # 推送成功
#                 followup.sync_status = "success"
#                 followup.last_synced_at = datetime.utcnow()
#                 followup.sync_error_message = None
#                 followup.wechat_message_ids = [result.get("msgid")] if result.get("msgid") else None
#                 followup.pushed_user_ids = [u.id for u in push_users]
                
#                 logger.info(f"跟进记录 {followup.id} 推送企微成功，推送给 {len(push_users)} 个用户")
#                 return {
#                     "success": True,
#                     "message": "推送成功",
#                     "pushed_user_count": len(push_users),
#                     "message_id": result.get("msgid")
#                 }
#             else:
#                 # 推送失败
#                 error_msg = result.get("errmsg", "未知错误")
#                 followup.sync_status = "failed"
#                 followup.sync_error_message = error_msg
                
#                 logger.error(f"跟进记录 {followup.id} 推送企微失败: {error_msg}")
#                 return {
#                     "success": False,
#                     "message": error_msg
#                 }
                
#         except Exception as e:
#             error_msg = str(e)
#             followup.sync_status = "failed"
#             followup.sync_error_message = error_msg
#             await db.commit()
            
#             logger.error(f"推送跟进记录到企微时发生异常: {error_msg}")
#             return {
#                 "success": False,
#                 "message": error_msg
#             }
    
#     @staticmethod
#     async def _resolve_push_users(
#         db: AsyncSession,
#         followup: FollowUp
#     ) -> List[User]:
#         """
#         根据推送策略解析推送对象
#         """
#         strategy = followup.push_strategy or WeChatPushStrategy.SELF_AND_LEADER
        
#         if strategy == WeChatPushStrategy.SELF_ONLY:
#             return await WeChatMessageService._resolve_self_only(db, followup)
#         elif strategy == WeChatPushStrategy.SELF_AND_LEADER:
#             return await WeChatMessageService._resolve_self_and_leader(db, followup)
#         elif strategy == WeChatPushStrategy.SELF_LEADER_TEAM:
#             return await WeChatMessageService._resolve_self_leader_team(db, followup)
#         elif strategy == WeChatPushStrategy.CUSTOM:
#             return await WeChatMessageService._resolve_custom(db, followup)
#         else:
#             # 默认策略
#             return await WeChatMessageService._resolve_self_and_leader(db, followup)
    
#     @staticmethod
#     async def _resolve_self_only(
#         db: AsyncSession,
#         followup: FollowUp
#     ) -> List[User]:
#         """策略1：仅推送给本人"""
#         stmt = select(User).where(User.id == followup.assigned_to)
#         result = await db.execute(stmt)
#         owner = result.scalar_one_or_none()
        
#         if owner and owner.wechat_work_id:
#             return [owner]
#         return []
    
#     @staticmethod
#     async def _resolve_self_and_leader(
#         db: AsyncSession,
#         followup: FollowUp
#     ) -> List[User]:
#         """策略2：推送给本人 + 直属领导（默认策略）"""
#         users = []
#         user_ids = set()
        
#         # 1. 获取本人
#         stmt = select(User).where(User.id == followup.assigned_to)
#         result = await db.execute(stmt)
#         owner = result.scalar_one_or_none()
        
#         if not owner:
#             return []
        
#         # 2. 添加本人
#         if owner.wechat_work_id:
#             users.append(owner)
#             user_ids.add(owner.id)
        
#         # 3. 添加直属领导
#         if owner.leader_id and owner.leader_id not in user_ids:
#             stmt_leader = select(User).where(User.id == owner.leader_id)
#             result_leader = await db.execute(stmt_leader)
#             leader = result_leader.scalar_one_or_none()
#             if leader and leader.wechat_work_id:
#                 users.append(leader)
#                 user_ids.add(leader.id)
        
#         # 4. 如果没有直属领导，尝试添加部门负责人
#         if len(users) == 1 and owner.department_id:
#             stmt_dept = select(Department).where(Department.id == owner.department_id)
#             result_dept = await db.execute(stmt_dept)
#             dept = result_dept.scalar_one_or_none()
            
#             if dept and dept.leader_id and dept.leader_id not in user_ids:
#                 stmt_dept_leader = select(User).where(User.id == dept.leader_id)
#                 result_dept_leader = await db.execute(stmt_dept_leader)
#                 dept_leader = result_dept_leader.scalar_one_or_none()
#                 if dept_leader and dept_leader.wechat_work_id:
#                     users.append(dept_leader)
#                     user_ids.add(dept_leader.id)
        
#         return users
    
#     @staticmethod
#     async def _resolve_self_leader_team(
#         db: AsyncSession,
#         followup: FollowUp
#     ) -> List[User]:
#         """策略3：推送给本人 + 领导 + 整个团队"""
#         users = []
#         user_ids = set()
        
#         # 1. 获取本人
#         stmt = select(User).where(User.id == followup.assigned_to)
#         result = await db.execute(stmt)
#         owner = result.scalar_one_or_none()
        
#         if not owner:
#             return []
        
#         # 2. 添加本人
#         if owner.wechat_work_id:
#             users.append(owner)
#             user_ids.add(owner.id)
        
#         # 3. 获取部门所有成员
#         if owner.department_id:
#             stmt_dept_users = select(User).where(User.department_id == owner.department_id)
#             result_dept_users = await db.execute(stmt_dept_users)
#             dept_users = result_dept_users.scalars().all()
            
#             for dept_user in dept_users:
#                 if dept_user.wechat_work_id and dept_user.id not in user_ids:
#                     users.append(dept_user)
#                     user_ids.add(dept_user.id)
        
#         return users
    
#     @staticmethod
#     async def _resolve_custom(
#         db: AsyncSession,
#         followup: FollowUp
#     ) -> List[User]:
#         """策略4：自定义推送对象"""
#         users = []
#         user_ids = set()
        
#         # 1. 总是添加本人
#         stmt = select(User).where(User.id == followup.assigned_to)
#         result = await db.execute(stmt)
#         owner = result.scalar_one_or_none()
        
#         if owner and owner.wechat_work_id:
#             users.append(owner)
#             user_ids.add(owner.id)
        
#         # 2. 添加自定义选择的用户
#         if followup.push_user_ids:
#             for custom_user_id in followup.push_user_ids:
#                 if custom_user_id not in user_ids:
#                     stmt_custom = select(User).where(User.id == custom_user_id)
#                     result_custom = await db.execute(stmt_custom)
#                     custom_user = result_custom.scalar_one_or_none()
#                     if custom_user and custom_user.wechat_work_id:
#                         users.append(custom_user)
#                         user_ids.add(custom_user.id)
        
#         return users
    
#     @staticmethod
#     async def _build_followup_message(
#         db: AsyncSession,
#         followup: FollowUp,
#         push_users: List[User]
#     ) -> Dict[str, Any]:
#         """构建企微消息"""
#         # 获取关联信息
#         customer_name = ""
#         contact_name = ""
        
#         if followup.customer_id:
#             from app.models import Customer
#             stmt_customer = select(Customer).where(Customer.id == followup.customer_id)
#             result_customer = await db.execute(stmt_customer)
#             customer = result_customer.scalar_one_or_none()
#             if customer:
#                 customer_name = customer.customer_name or ""
        
#         if followup.contact_id:
#             from app.models import Contact
#             stmt_contact = select(Contact).where(Contact.id == followup.contact_id)
#             result_contact = await db.execute(stmt_contact)
#             contact = result_contact.scalar_one_or_none()
#             if contact:
#                 contact_name = contact.name or ""
        
#         # 构建推送用户名称列表
#         push_user_names = "、".join([u.full_name or u.username for u in push_users])
        
#         # 构建描述
#         description_lines = []
#         description_lines.append(f"【主题】{followup.subject or ''}")
#         if followup.follow_up_type:
#             description_lines.append(f"【类型】{followup.follow_up_type}")
#         if followup.follow_up_status:
#             description_lines.append(f"【状态】{followup.follow_up_status}")
#         if customer_name:
#             description_lines.append(f"【客户】{customer_name}")
#         if contact_name:
#             description_lines.append(f"【联系人】{contact_name}")
#         if followup.scheduled_time:
#             description_lines.append(f"【时间】{followup.scheduled_time.strftime('%Y-%m-%d %H:%M')}")
#         if followup.content:
#             description_lines.append("【内容】")
#             description_lines.append(followup.content[:200] + "..." if len(followup.content) > 200 else followup.content)
        
#         description_lines.append(f"【推送对象】{push_user_names}")
        
#         description = "\n".join(description_lines)
        
#         # 构建跳转链接
#         view_url = f"{settings.WECHAT_WORK_MESSAGE_FRONTEND_URL or settings.FRONTEND_URL}/follow-ups/{followup.id}"
        
#         return {
#             "msgtype": "textcard",
#             "agentid": int(settings.WECHAT_WORK_MESSAGE_AGENT_ID or settings.WECHAT_WORK_AGENT_ID),
#             "textcard": {
#                 "title": "📋 新的跟进记录提醒",
#                 "description": description,
#                 "url": view_url,
#                 "btntxt": "查看详情"
#             }
#         }
    
#     @staticmethod
#     async def _send_wechat_message(
#         access_token: str,
#         message: Dict[str, Any]
#     ) -> Dict[str, Any]:
#         """发送企微消息"""
#         url = f"https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token={access_token}"
        
#         try:
#             response = requests.post(url, json=message, timeout=10)
#             return response.json()
#         except Exception as e:
#             logger.error(f"发送企微消息失败: {str(e)}")
#             return {"errcode": -1, "errmsg": str(e)}