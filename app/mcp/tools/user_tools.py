"""
用户管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.user_service import UserService
from app.schemas.users import UserCreate, UserUpdate
from app.mcp.registry import mcp_tool


class UserTools:
    """用户管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_users",
        description="查询CRM用户列表，支持分页",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
            },
        },
    )
    async def list_users(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        users = await UserService.get_users(db, skip=skip, limit=limit)
        return {
            "total": len(users),
            "items": [
                {
                    "id": u.id,
                    "username": u.username,
                    "full_name": u.full_name,
                    "email": u.email,
                    "phone": u.phone,
                    "user_type": u.user_type,
                    "is_active": u.is_active,
                    "department_name": u.department_name,
                    "position": u.position,
                    "created_at": str(getattr(u, 'created_at')) if getattr(u, 'created_at') else None,
                }
                for u in users
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_current_user",
        description="获取当前MCP登录用户的个人信息",
        input_schema={
            "type": "object",
            "properties": {},
        },
    )
    async def get_current_user(args: Dict[str, Any], db: AsyncSession, user: User):
        return {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
            "user_type": user.user_type,
            "is_active": user.is_active,
            "is_superuser": user.is_superuser,
            "department_name": user.department_name,
            "position": user.position,
            "wechat_work_id": user.wechat_work_id,
            "dingtalk_id": user.dingtalk_id,
            "created_at": str(getattr(user, 'created_at')) if getattr(user, 'created_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_user",
        description="根据用户ID获取用户详情",
        input_schema={
            "type": "object",
            "properties": {
                "user_id": {"type": "integer", "description": "用户ID"},
            },
            "required": ["user_id"],
        },
    )
    async def get_user(args: Dict[str, Any], db: AsyncSession, user: User):
        db_user = await UserService.get_user(db, args["user_id"])
        if not db_user:
            return {"error": f"用户 {args['user_id']} 不存在"}
        return {
            "id": db_user.id,
            "username": db_user.username,
            "full_name": db_user.full_name,
            "email": db_user.email,
            "phone": db_user.phone,
            "user_type": db_user.user_type,
            "is_active": db_user.is_active,
            "department_name": db_user.department_name,
            "position": db_user.position,
            "created_at": str(getattr(db_user, 'created_at')) if getattr(db_user, 'created_at') else None,
        }

if TYPE_CHECKING:
    from app.models.users import User
