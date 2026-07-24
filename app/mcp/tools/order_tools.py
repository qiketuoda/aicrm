"""
订单管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.order_service import OrderService
from app.schemas.orders import OrderCreate, OrderUpdate
from app.mcp.registry import mcp_tool


class OrderTools:
    """订单管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_orders",
        description="查询订单列表，支持分页和状态筛选",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
                "status": {"type": "string", "description": "订单状态筛选"},
                "customer_id": {"type": "integer", "description": "按客户ID筛选"},
            },
        },
    )
    async def list_orders(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        status = args.get("status")
        customer_id = args.get("customer_id")

        orders = await OrderService.get_orders(db, skip, limit)

        return {
            "total": len(orders),
            "items": [
                {
                    "id": o.id,
                    "order_number": o.order_number,
                    "amount": float(getattr(o, 'amount') or 0),
                    "status": o.status,
                    "customer_id": o.customer_id,
                    "order_date": str(getattr(o, 'order_date')) if getattr(o, 'order_date') else None,
                    "expected_delivery_date": str(getattr(o, 'expected_delivery_date')) if getattr(o, 'expected_delivery_date') else None,
                    "assigned_to": o.assigned_to,
                    "created_at": str(getattr(o, 'created_at')) if getattr(o, 'created_at') else None,
                }
                for o in orders
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_order",
        description="根据订单ID获取订单详情",
        input_schema={
            "type": "object",
            "properties": {
                "order_id": {"type": "integer", "description": "订单ID"},
            },
            "required": ["order_id"],
        },
    )
    async def get_order(args: Dict[str, Any], db: AsyncSession, user: User):
        order = await OrderService.get_order(db, args["order_id"])
        if not order:
            return {"error": f"订单 {args['order_id']} 不存在"}
        return {
            "id": order.id,
            "order_number": order.order_number,
            "description": order.description,
            "amount": float(getattr(order, 'amount') or 0),
            "currency": order.currency,
            "status": order.status,
            "order_date": str(getattr(order, 'order_date')) if getattr(order, 'order_date') else None,
            "expected_delivery_date": str(getattr(order, 'expected_delivery_date')) if getattr(order, 'expected_delivery_date') else None,
            "actual_delivery_date": str(getattr(order, 'actual_delivery_date')) if getattr(order, 'actual_delivery_date') else None,
            "customer_id": order.customer_id,
            "contact_id": order.contact_id,
            "assigned_to": order.assigned_to,
            "created_at": str(getattr(order, 'created_at')) if getattr(order, 'created_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_order",
        description="创建新订单",
        input_schema={
            "type": "object",
            "properties": {
                "amount": {"type": "number", "description": "订单金额（必填）"},
                "customer_id": {"type": "integer", "description": "关联客户ID（必填）"},
                "description": {"type": "string", "description": "订单描述"},
                "order_date": {"type": "string", "description": "订单日期，格式: YYYY-MM-DD"},
                "contact_id": {"type": "integer", "description": "关联联系人ID"},
            },
            "required": ["amount", "customer_id"],
        },
    )
    async def create_order(args: Dict[str, Any], db: AsyncSession, user: User):
        order_data = OrderCreate(
            amount=args["amount"],
            customer_id=args["customer_id"],
            description=args.get("description"),
            order_date=args.get("order_date"),
            contact_id=args.get("contact_id"),
        )
        try:
            order = await OrderService.create_order(db, order_data, assigned_to=getattr(user, 'id'))
            return {"success": True, "id": order.id, "order_number": order.order_number, "message": "订单创建成功"}
        except ValueError as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    @mcp_tool(
        name="crm_update_order_status",
        description="更新订单状态",
        input_schema={
            "type": "object",
            "properties": {
                "order_id": {"type": "integer", "description": "订单ID（必填）"},
                "status": {
                    "type": "string",
                    "description": "新状态: pending(待处理)/processing(处理中)/shipped(已发货)/delivered(已交付)/cancelled(已取消)",
                },
            },
            "required": ["order_id", "status"],
        },
    )
    async def update_order_status(args: Dict[str, Any], db: AsyncSession, user: User):
        order = await OrderService.get_order(db, args["order_id"])
        if not order:
            return {"error": f"订单 {args['order_id']} 不存在"}
        updated = await OrderService.update_order(db, args["order_id"], OrderUpdate(status=args["status"]))
        if not updated:
            return {"error": f"订单 {args['order_id']} 状态更新失败"}
        return {"success": True, "id": getattr(updated, 'id'), "status": getattr(updated, 'status'), "message": "订单状态更新成功"}

    @staticmethod
    @mcp_tool(
        name="crm_delete_order",
        description="删除订单",
        input_schema={
            "type": "object",
            "properties": {
                "order_id": {"type": "integer", "description": "订单ID（必填）"},
            },
            "required": ["order_id"],
        },
    )
    async def delete_order(args: Dict[str, Any], db: AsyncSession, user: User):
        order = await OrderService.get_order(db, args["order_id"])
        if not order:
            return {"error": f"订单 {args['order_id']} 不存在"}
        await OrderService.delete_order(db, args["order_id"])
        return {"success": True, "message": f"订单 {args['order_id']} 已删除"}

if TYPE_CHECKING:
    from app.models.users import User
