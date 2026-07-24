"""
合同管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING
from datetime import datetime


from typing import Any, Dict, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.contract_service import ContractService
from app.schemas.contracts import ContractCreate, ContractUpdate
from app.mcp.registry import mcp_tool


class ContractTools:
    """合同管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_contracts",
        description="查询合同列表，支持分页和状态筛选",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
                "status": {"type": "string", "description": "合同状态筛选"},
                "customer_id": {"type": "integer", "description": "按客户ID筛选"},
            },
        },
    )
    async def list_contracts(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        status = args.get("status")
        customer_id = args.get("customer_id")

        service = ContractService()
        from app.schemas.contracts import ContractQuery

        query = ContractQuery.model_construct(
            status=status or None,
            customer_id=customer_id or None,
            page=skip // limit + 1 if limit else 1,
            page_size=limit,
        )

        contracts = await service.get_contracts(db, query, user, skip, limit)

        return {
            "total": len(contracts),
            "items": [
                {
                    "id": c.id,
                    "contract_number": c.contract_number,
                    "contract_name": c.contract_name,
                    "amount": float(getattr(c, 'amount') or 0),
                    "status": c.status,
                    "customer_id": c.customer_id,
                    "signing_date": str(getattr(c, 'signing_date')) if getattr(c, 'signing_date') else None,
                    "effective_date": str(getattr(c, 'effective_date')) if getattr(c, 'effective_date') else None,
                    "expiration_date": str(getattr(c, 'expiration_date')) if getattr(c, 'expiration_date') else None,
                    "assigned_to": c.assigned_to,
                    "created_at": str(getattr(c, 'created_at')) if getattr(c, 'created_at') else None,
                }
                for c in contracts
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_contract",
        description="根据合同ID获取合同详情",
        input_schema={
            "type": "object",
            "properties": {
                "contract_id": {"type": "integer", "description": "合同ID"},
            },
            "required": ["contract_id"],
        },
    )
    async def get_contract(args: Dict[str, Any], db: AsyncSession, user: User):
        service = ContractService()
        contract = await service.get_contract_by_id(db, args["contract_id"])
        if not contract:
            return {"error": f"合同 {args['contract_id']} 不存在"}
        return {
            "id": contract.id,
            "contract_number": contract.contract_number,
            "contract_name": contract.contract_name,
            "description": contract.description,
            "amount": float(getattr(contract, 'amount') or 0),
            "currency": contract.currency,
            "status": contract.status,
            "signing_date": str(getattr(contract, 'signing_date')) if getattr(contract, 'signing_date') else None,
            "effective_date": str(getattr(contract, 'effective_date')) if getattr(contract, 'effective_date') else None,
            "expiration_date": str(getattr(contract, 'expiration_date')) if getattr(contract, 'expiration_date') else None,
            "customer_id": contract.customer_id,
            "opportunity_id": contract.opportunity_id,
            "contact_id": contract.contact_id,
            "assigned_to": contract.assigned_to,
            "created_at": str(getattr(contract, 'created_at')) if getattr(contract, 'created_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_contract",
        description="创建新合同",
        input_schema={
            "type": "object",
            "properties": {
                "contract_name": {"type": "string", "description": "合同名称（必填）"},
                "amount": {"type": "number", "description": "合同金额（必填）"},
                "customer_id": {"type": "integer", "description": "关联客户ID（必填）"},
                "signing_date": {"type": "string", "description": "签署日期，格式: YYYY-MM-DD"},
                "effective_date": {"type": "string", "description": "生效日期，格式: YYYY-MM-DD"},
                "expiration_date": {"type": "string", "description": "到期日期，格式: YYYY-MM-DD"},
                "description": {"type": "string", "description": "合同描述"},
            },
            "required": ["contract_name", "amount", "customer_id"],
        },
    )
    async def create_contract(args: Dict[str, Any], db: AsyncSession, user: User):
        contract_data = ContractCreate.model_construct(
            name=args["contract_name"],
            amount=args["amount"],
            customer_id=args["customer_id"],
            contract_number=None,
            currency="CNY",
            opportunity_id=None,
            contact_id=None,
            assigned_to=None,
            signing_date=args.get("signing_date"),
            effective_date=args.get("effective_date"),
            expiration_date=args.get("expiration_date"),
            description=args.get("description"),
        )
        try:
            service = ContractService()
            contract = await service.create_contract(db, contract_data, user)
            return {"success": True, "id": contract.id, "contract_number": contract.contract_number, "message": "合同创建成功"}
        except ValueError as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    @mcp_tool(
        name="crm_update_contract_status",
        description="更新合同状态",
        input_schema={
            "type": "object",
            "properties": {
                "contract_id": {"type": "integer", "description": "合同ID（必填）"},
                "status": {
                    "type": "string",
                    "description": "新状态: draft(草稿)/active(生效)/completed(已完成)/terminated(已终止)",
                },
            },
            "required": ["contract_id", "status"],
        },
    )
    async def update_contract_status(args: Dict[str, Any], db: AsyncSession, user: User):
        service = ContractService()
        contract = await service.get_contract_by_id(db, args["contract_id"])
        if not contract:
            return {"error": f"合同 {args['contract_id']} 不存在"}
        update_data = ContractUpdate.model_construct(
            name=getattr(contract, 'name'),
            amount=getattr(contract, 'amount'),
            customer_id=getattr(contract, 'customer_id'),
            status=args["status"],
        )
        updated = await service.update_contract(db, args["contract_id"], update_data, user)
        if not updated:
            return {"error": "合同状态更新失败"}
        return {"success": True, "id": getattr(updated, 'id'), "status": getattr(updated, 'status'), "message": "合同状态更新成功"}

    @staticmethod
    @mcp_tool(
        name="crm_delete_contract",
        description="删除合同",
        input_schema={
            "type": "object",
            "properties": {
                "contract_id": {"type": "integer", "description": "合同ID（必填）"},
            },
            "required": ["contract_id"],
        },
    )
    async def delete_contract(args: Dict[str, Any], db: AsyncSession, user: User):
        service = ContractService()
        contract = await service.get_contract_by_id(db, args["contract_id"])
        if not contract:
            return {"error": f"合同 {args['contract_id']} 不存在"}
        await service.delete_contract(db, args["contract_id"], user)
        return {"success": True, "message": f"合同 {args['contract_id']} 已删除"}

if TYPE_CHECKING:
    from app.models.users import User
