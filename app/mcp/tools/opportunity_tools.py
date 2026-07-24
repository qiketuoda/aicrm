"""
商机管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.opportunity_service import OpportunityService
from app.schemas.opportunities import OpportunityCreate, OpportunityUpdate
from app.mcp.registry import mcp_tool


class OpportunityTools:
    """商机管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_opportunities",
        description="查询商机列表，支持分页和阶段筛选",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
                "stage": {"type": "string", "description": "商机阶段筛选"},
                "customer_id": {"type": "integer", "description": "按客户ID筛选"},
            },
        },
    )
    async def list_opportunities(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        stage = args.get("stage")
        customer_id = args.get("customer_id")

        if customer_id:
            opps = await OpportunityService.get_opportunities_by_customer(db, customer_id)
        elif stage:
            opps = await OpportunityService.get_opportunities_by_stage(db, stage)
        else:
            opps = await OpportunityService.get_opportunities(db, skip, limit)

        return {
            "total": len(opps),
            "items": [
                {
                    "id": o.id,
                    "opportunity_name": o.opportunity_name,
                    "opportunity_stage": o.opportunity_stage,
                    "amount": float(getattr(o, 'amount') or 0),
                    "probability": o.probability,
                    "customer_id": o.customer_id,
                    "contact_id": o.contact_id,
                    "expected_close_date": str(getattr(o, 'expected_close_date')) if getattr(o, 'expected_close_date') else None,
                    "assigned_to": o.assigned_to,
                    "created_at": str(getattr(o, 'created_at')) if getattr(o, 'created_at') else None,
                }
                for o in opps
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_opportunity",
        description="根据商机ID获取商机详情",
        input_schema={
            "type": "object",
            "properties": {
                "opportunity_id": {"type": "integer", "description": "商机ID"},
            },
            "required": ["opportunity_id"],
        },
    )
    async def get_opportunity(args: Dict[str, Any], db: AsyncSession, user: User):
        opp = await OpportunityService.get_opportunity(db, args["opportunity_id"])
        if not opp:
            return {"error": f"商机 {args['opportunity_id']} 不存在"}
        return {
            "id": opp.id,
            "opportunity_name": opp.opportunity_name,
            "description": opp.description,
            "opportunity_stage": opp.opportunity_stage,
            "amount": float(getattr(opp, 'amount') or 0),
            "currency": opp.currency,
            "probability": opp.probability,
            "expected_close_date": str(getattr(opp, 'expected_close_date')) if getattr(opp, 'expected_close_date') else None,
            "customer_id": opp.customer_id,
            "contact_id": opp.contact_id,
            "assigned_to": opp.assigned_to,
            "created_at": str(getattr(opp, 'created_at')) if getattr(opp, 'created_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_opportunity",
        description="创建新商机",
        input_schema={
            "type": "object",
            "properties": {
                "opportunity_name": {"type": "string", "description": "商机名称（必填）"},
                "description": {"type": "string", "description": "商机描述"},
                "amount": {"type": "number", "description": "商机金额"},
                "probability": {"type": "integer", "description": "成交概率(0-100)"},
                "customer_id": {"type": "integer", "description": "关联客户ID（必填）"},
                "contact_id": {"type": "integer", "description": "关联联系人ID"},
                "expected_close_date": {"type": "string", "description": "预计成交日期，格式: YYYY-MM-DD"},
            },
            "required": ["opportunity_name", "customer_id"],
        },
    )
    async def create_opportunity(args: Dict[str, Any], db: AsyncSession, user: User):
        opp_data = OpportunityCreate(
            name=args["opportunity_name"],
            description=args.get("description"),
            amount=args.get("amount"),
            probability=args.get("probability"),
            customer_id=args["customer_id"],
            contact_id=args.get("contact_id"),
            expected_close_date=args.get("expected_close_date"),
            assigned_to=getattr(user, 'id'),
        )
        opp = await OpportunityService.create_opportunity(db, opp_data, getattr(user, 'id'))
        return {"success": True, "id": opp.id, "opportunity_name": opp.opportunity_name, "message": "商机创建成功"}

    @staticmethod
    @mcp_tool(
        name="crm_update_opportunity_stage",
        description="更新商机阶段",
        input_schema={
            "type": "object",
            "properties": {
                "opportunity_id": {"type": "integer", "description": "商机ID（必填）"},
                "stage": {
                    "type": "string",
                    "description": "新阶段: prospecting(初步沟通)/qualification(需求分析)/proposal(方案报价)/negotiation(商务谈判)/closed_won(赢单)/closed_lost(输单)",
                },
            },
            "required": ["opportunity_id", "stage"],
        },
    )
    async def update_opportunity_stage(args: Dict[str, Any], db: AsyncSession, user: User):
        opp = await OpportunityService.get_opportunity(db, args["opportunity_id"])
        if not opp:
            return {"error": f"商机 {args['opportunity_id']} 不存在"}
        updated = await OpportunityService.update_opportunity(
            db, args["opportunity_id"],
            OpportunityUpdate(name=getattr(opp, 'name'), opportunity_stage=args["stage"])
        )
        if not updated:
            return {"error": f"商机 {args['opportunity_id']} 阶段更新失败"}
        return {"success": True, "id": getattr(updated, 'id'), "stage": getattr(updated, 'opportunity_stage'), "message": "商机阶段更新成功"}

    @staticmethod
    @mcp_tool(
        name="crm_delete_opportunity",
        description="删除商机",
        input_schema={
            "type": "object",
            "properties": {
                "opportunity_id": {"type": "integer", "description": "商机ID（必填）"},
            },
            "required": ["opportunity_id"],
        },
    )
    async def delete_opportunity(args: Dict[str, Any], db: AsyncSession, user: User):
        opp = await OpportunityService.get_opportunity(db, args["opportunity_id"])
        if not opp:
            return {"error": f"商机 {args['opportunity_id']} 不存在"}
        await OpportunityService.delete_opportunity(db, args["opportunity_id"])
        return {"success": True, "message": f"商机 {args['opportunity_id']} 已删除"}

if TYPE_CHECKING:
    from app.models.users import User
