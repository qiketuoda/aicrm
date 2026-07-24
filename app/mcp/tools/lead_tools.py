"""
线索管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.lead_service import LeadService
from app.schemas.leads import LeadCreate, LeadUpdate
from app.mcp.registry import mcp_tool


class LeadTools:
    """线索管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_leads",
        description="查询线索列表，支持分页和状态筛选",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
                "status": {"type": "string", "description": "线索状态筛选: new/contacted/qualified/lost"},
                "search": {"type": "string", "description": "搜索关键词"},
            },
        },
    )
    async def list_leads(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        status = args.get("status")
        search = args.get("search", "")

        leads = await LeadService.get_leads(db, skip, limit)

        return {
            "total": len(leads),
            "items": [
                {
                    "id": l.id,
                    "company": l.company,
                    "contact_name": l.contact_name,
                    "email": l.email,
                    "phone": l.phone,
                    "lead_source": l.lead_source,
                    "lead_status": l.lead_status,
                    "lead_score": l.lead_score,
                    "assigned_to": l.assigned_to,
                    "created_at": str(getattr(l, 'created_at')) if getattr(l, 'created_at') else None,
                }
                for l in leads
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_lead",
        description="根据线索ID获取线索详情",
        input_schema={
            "type": "object",
            "properties": {
                "lead_id": {"type": "integer", "description": "线索ID"},
            },
            "required": ["lead_id"],
        },
    )
    async def get_lead(args: Dict[str, Any], db: AsyncSession, user: User):
        lead = await LeadService.get_lead(db, args["lead_id"])
        if not lead:
            return {"error": f"线索 {args['lead_id']} 不存在"}
        return {
            "id": lead.id,
            "company": lead.company,
            "contact_name": lead.contact_name,
            "email": lead.email,
            "phone": lead.phone,
            "website": lead.website,
            "industry": lead.industry,
            "lead_source": lead.lead_source,
            "lead_status": lead.lead_status,
            "lead_score": lead.lead_score,
            "notes": lead.notes,
            "assigned_to": lead.assigned_to,
            "is_converted": lead.is_converted,
            "created_at": str(getattr(lead, 'created_at')) if getattr(lead, 'created_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_lead",
        description="创建新线索",
        input_schema={
            "type": "object",
            "properties": {
                "company": {"type": "string", "description": "公司名称（必填）"},
                "contact_name": {"type": "string", "description": "联系人姓名"},
                "email": {"type": "string", "description": "邮箱"},
                "phone": {"type": "string", "description": "电话"},
                "lead_source": {"type": "string", "description": "线索来源"},
                "notes": {"type": "string", "description": "备注"},
            },
            "required": ["company"],
        },
    )
    async def create_lead(args: Dict[str, Any], db: AsyncSession, user: User):
        lead_data = LeadCreate(
            company=args["company"],
            contact_name=args.get("contact_name"),
            email=args.get("email"),
            phone=args.get("phone"),
            lead_source=args.get("lead_source"),
            notes=args.get("notes"),
        )
        lead = await LeadService.create_lead(db, lead_data, getattr(user, 'id'))
        return {"success": True, "id": lead.id, "company": lead.company, "message": "线索创建成功"}

    @staticmethod
    @mcp_tool(
        name="crm_update_lead_status",
        description="更新线索状态",
        input_schema={
            "type": "object",
            "properties": {
                "lead_id": {"type": "integer", "description": "线索ID（必填）"},
                "status": {
                    "type": "string",
                    "description": "新状态: new(新建)/contacted(已联系)/qualified(已转化)/lost(已丢失)",
                },
            },
            "required": ["lead_id", "status"],
        },
    )
    async def update_lead_status(args: Dict[str, Any], db: AsyncSession, user: User):
        lead = await LeadService.get_lead(db, args["lead_id"])
        if not lead:
            return {"error": f"线索 {args['lead_id']} 不存在"}
        updated = await LeadService.update_lead(db, args["lead_id"], LeadUpdate(lead_status=args["status"]))
        if not updated:
            return {"error": f"线索 {args['lead_id']} 状态更新失败"}
        return {"success": True, "id": getattr(updated, 'id'), "status": getattr(updated, 'lead_status'), "message": "线索状态更新成功"}

    @staticmethod
    @mcp_tool(
        name="crm_delete_lead",
        description="删除线索",
        input_schema={
            "type": "object",
            "properties": {
                "lead_id": {"type": "integer", "description": "线索ID（必填）"},
            },
            "required": ["lead_id"],
        },
    )
    async def delete_lead(args: Dict[str, Any], db: AsyncSession, user: User):
        lead = await LeadService.get_lead(db, args["lead_id"])
        if not lead:
            return {"error": f"线索 {args['lead_id']} 不存在"}
        await LeadService.delete_lead(db, args["lead_id"])
        return {"success": True, "message": f"线索 {args['lead_id']} 已删除"}

if TYPE_CHECKING:
    from app.models.users import User
