"""
联系人管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.contact_service import ContactService
from app.schemas.contacts import ContactCreate, ContactUpdate
from app.mcp.registry import mcp_tool


class ContactTools:
    """联系人管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_contacts",
        description="查询联系人列表，支持按客户ID筛选和分页",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
                "customer_id": {"type": "integer", "description": "按客户ID筛选"},
                "search": {"type": "string", "description": "搜索关键词（按姓名/邮箱/电话模糊匹配）"},
            },
        },
    )
    async def list_contacts(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        customer_id = args.get("customer_id")

        if customer_id:
            contacts = await ContactService.get_contacts_by_customer(db, customer_id, skip, limit)
        else:
            contacts = await ContactService.get_contacts(db, skip, limit)

        return {
            "total": len(contacts),
            "items": [
                {
                    "id": c.id,
                    "name": c.name,
                    "email": c.email,
                    "phone": c.phone,
                    "mobile": c.mobile,
                    "job_title": c.job_title,
                    "department": c.department,
                    "is_primary": c.is_primary,
                    "customer_id": c.customer_id,
                    "created_at": str(getattr(c, 'created_at')) if getattr(c, 'created_at') else None,
                }
                for c in contacts
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_contact",
        description="根据联系人ID获取联系人详情",
        input_schema={
            "type": "object",
            "properties": {
                "contact_id": {"type": "integer", "description": "联系人ID"},
            },
            "required": ["contact_id"],
        },
    )
    async def get_contact(args: Dict[str, Any], db: AsyncSession, user: User):
        contact = await ContactService.get_contact(db, args["contact_id"])
        if not contact:
            return {"error": f"联系人 {args['contact_id']} 不存在"}
        return {
            "id": contact.id,
            "name": contact.name,
            "email": contact.email,
            "phone": contact.phone,
            "mobile": contact.mobile,
            "job_title": contact.job_title,
            "department": contact.department,
            "birthday": str(getattr(contact, 'birthday')) if getattr(contact, 'birthday') else None,
            "notes": contact.notes,
            "is_primary": contact.is_primary,
            "customer_id": contact.customer_id,
            "assigned_to": contact.assigned_to,
            "created_at": str(getattr(contact, 'created_at')) if getattr(contact, 'created_at') else None,
            "updated_at": str(getattr(contact, 'updated_at')) if getattr(contact, 'updated_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_contact",
        description="创建新联系人",
        input_schema={
            "type": "object",
            "properties": {
                "name": {"type": "string", "description": "联系人姓名（必填）"},
                "email": {"type": "string", "description": "邮箱"},
                "phone": {"type": "string", "description": "电话"},
                "mobile": {"type": "string", "description": "手机"},
                "job_title": {"type": "string", "description": "职位"},
                "department": {"type": "string", "description": "部门"},
                "customer_id": {"type": "integer", "description": "关联客户ID（必填）"},
                "is_primary": {"type": "boolean", "description": "是否为主要联系人", "default": False},
            },
            "required": ["name", "customer_id"],
        },
    )
    async def create_contact(args: Dict[str, Any], db: AsyncSession, user: User):
        contact_data = ContactCreate(
            name=args["name"],
            email=args.get("email"),
            phone=args.get("phone"),
            mobile=args.get("mobile"),
            job_title=args.get("job_title"),
            department=args.get("department"),
            customer_id=args["customer_id"],
            is_primary=args.get("is_primary", False),
        )
        contact = await ContactService.create_contact(db, contact_data, getattr(user, 'id'))
        return {
            "success": True,
            "id": contact.id,
            "name": contact.name,
            "message": "联系人创建成功",
        }

    @staticmethod
    @mcp_tool(
        name="crm_update_contact",
        description="更新联系人信息",
        input_schema={
            "type": "object",
            "properties": {
                "contact_id": {"type": "integer", "description": "联系人ID（必填）"},
                "name": {"type": "string", "description": "姓名"},
                "email": {"type": "string", "description": "邮箱"},
                "phone": {"type": "string", "description": "电话"},
                "mobile": {"type": "string", "description": "手机"},
                "job_title": {"type": "string", "description": "职位"},
            },
            "required": ["contact_id"],
        },
    )
    async def update_contact(args: Dict[str, Any], db: AsyncSession, user: User):
        contact = await ContactService.get_contact(db, args["contact_id"])
        if not contact:
            return {"error": f"联系人 {args['contact_id']} 不存在"}
        update_data = ContactUpdate(
            name=str(args.get("name") or ""),
            email=args.get("email"),
            phone=args.get("phone"),
            mobile=args.get("mobile"),
            job_title=args.get("job_title"),
        )
        updated = await ContactService.update_contact(db, args["contact_id"], update_data)
        if not updated:
            return {"error": f"联系人 {args['contact_id']} 更新失败"}
        return {"success": True, "id": getattr(updated, 'id'), "message": "联系人更新成功"}

    @staticmethod
    @mcp_tool(
        name="crm_delete_contact",
        description="删除联系人",
        input_schema={
            "type": "object",
            "properties": {
                "contact_id": {"type": "integer", "description": "联系人ID（必填）"},
            },
            "required": ["contact_id"],
        },
    )
    async def delete_contact(args: Dict[str, Any], db: AsyncSession, user: User):
        contact = await ContactService.get_contact(db, args["contact_id"])
        if not contact:
            return {"error": f"联系人 {args['contact_id']} 不存在"}
        await ContactService.delete_contact(db, args["contact_id"])
        return {"success": True, "message": f"联系人 {args['contact_id']} 已删除"}

if TYPE_CHECKING:
    from app.models.users import User
