"""
发票管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.invoice_service import InvoiceService
from app.schemas.invoices import InvoiceCreate, InvoiceUpdate
from app.mcp.registry import mcp_tool


class InvoiceTools:
    """发票管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_invoices",
        description="查询发票列表，支持分页和状态筛选",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
                "status": {"type": "string", "description": "发票状态筛选"},
                "customer_id": {"type": "integer", "description": "按客户ID筛选"},
            },
        },
    )
    async def list_invoices(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        status = args.get("status")
        customer_id = args.get("customer_id")

        if customer_id:
            invoices = await InvoiceService.get_invoices_by_customer(db, customer_id, skip, limit)
        elif status:
            invoices = await InvoiceService.get_invoices_by_status(db, status, skip, limit)
        else:
            invoices = await InvoiceService.get_invoices(db, skip, limit)

        return {
            "total": len(invoices),
            "items": [
                {
                    "id": i.id,
                    "invoice_number": i.invoice_number,
                    "amount": float(i.amount) if i.amount else 0,
                    "status": i.status,
                    "invoice_type": i.invoice_type,
                    "customer_id": i.customer_id,
                    "issue_date": str(i.issue_date) if i.issue_date else None,
                    "due_date": str(i.due_date) if i.due_date else None,
                    "assigned_to": i.assigned_to,
                    "created_at": str(i.created_at) if i.created_at else None,
                }
                for i in invoices
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_invoice",
        description="根据发票ID获取发票详情",
        input_schema={
            "type": "object",
            "properties": {
                "invoice_id": {"type": "integer", "description": "发票ID"},
            },
            "required": ["invoice_id"],
        },
    )
    async def get_invoice(args: Dict[str, Any], db: AsyncSession, user: User):
        invoice = await InvoiceService.get_invoice(db, args["invoice_id"])
        if not invoice:
            return {"error": f"发票 {args['invoice_id']} 不存在"}
        return {
            "id": invoice.id,
            "invoice_number": invoice.invoice_number,
            "amount": float(invoice.amount) if invoice.amount else 0,
            "currency": invoice.currency,
            "status": invoice.status,
            "invoice_type": invoice.invoice_type,
            "issue_date": str(invoice.issue_date) if invoice.issue_date else None,
            "due_date": str(invoice.due_date) if invoice.due_date else None,
            "customer_id": invoice.customer_id,
            "contract_id": invoice.contract_id,
            "order_id": invoice.order_id,
            "notes": invoice.notes,
            "assigned_to": invoice.assigned_to,
            "created_at": str(invoice.created_at) if invoice.created_at else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_invoice",
        description="创建新发票",
        input_schema={
            "type": "object",
            "properties": {
                "amount": {"type": "number", "description": "发票金额（必填）"},
                "customer_id": {"type": "integer", "description": "关联客户ID（必填）"},
                "invoice_type": {"type": "string", "description": "发票类型: VAT(增值税)/normal(普通)"},
                "issue_date": {"type": "string", "description": "开票日期，格式: YYYY-MM-DD"},
                "due_date": {"type": "string", "description": "到期日期，格式: YYYY-MM-DD"},
                "contract_id": {"type": "integer", "description": "关联合同ID"},
                "order_id": {"type": "integer", "description": "关联订单ID"},
                "notes": {"type": "string", "description": "备注"},
            },
            "required": ["amount", "customer_id"],
        },
    )
    async def create_invoice(args: Dict[str, Any], db: AsyncSession, user: User):
        from datetime import datetime, date
        invoice_data = InvoiceCreate(
            invoice_number=f"INV-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
            amount=args["amount"],
            customer_id=args["customer_id"],
            issue_date=args.get("issue_date") or date.today(),
            due_date=args.get("due_date"),
            contract_id=args.get("contract_id"),
            order_id=args.get("order_id"),
            notes=args.get("notes"),
        )
        try:
            invoice = await InvoiceService.create_invoice(db, invoice_data, assigned_to=getattr(user, 'id'))
            return {"success": True, "id": invoice.id, "invoice_number": invoice.invoice_number, "message": "发票创建成功"}
        except ValueError as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    @mcp_tool(
        name="crm_update_invoice_status",
        description="更新发票状态",
        input_schema={
            "type": "object",
            "properties": {
                "invoice_id": {"type": "integer", "description": "发票ID（必填）"},
                "status": {
                    "type": "string",
                    "description": "新状态: draft(草稿)/issued(已开具)/paid(已付款)/cancelled(已取消)",
                },
            },
            "required": ["invoice_id", "status"],
        },
    )
    async def update_invoice_status(args: Dict[str, Any], db: AsyncSession, user: User):
        invoice = await InvoiceService.get_invoice(db, args["invoice_id"])
        if not invoice:
            return {"error": f"发票 {args['invoice_id']} 不存在"}
        update_data = InvoiceUpdate(status=args["status"])
        try:
            updated = await InvoiceService.update_invoice(db, args["invoice_id"], update_data)
        except Exception as e:
            return {"error": f"发票状态更新失败: {str(e)}"}
        if not updated:
            return {"error": "发票状态更新失败"}
        return {"success": True, "id": getattr(updated, 'id'), "status": getattr(updated, 'status'), "message": "发票状态更新成功"}

    @staticmethod
    @mcp_tool(
        name="crm_delete_invoice",
        description="删除发票",
        input_schema={
            "type": "object",
            "properties": {
                "invoice_id": {"type": "integer", "description": "发票ID（必填）"},
            },
            "required": ["invoice_id"],
        },
    )
    async def delete_invoice(args: Dict[str, Any], db: AsyncSession, user: User):
        invoice = await InvoiceService.get_invoice(db, args["invoice_id"])
        if not invoice:
            return {"error": f"发票 {args['invoice_id']} 不存在"}
        await InvoiceService.delete_invoice(db, args["invoice_id"])
        return {"success": True, "message": f"发票 {args['invoice_id']} 已删除"}

if TYPE_CHECKING:
    from app.models.users import User
