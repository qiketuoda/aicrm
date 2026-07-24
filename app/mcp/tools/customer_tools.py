"""
客户管理 MCP 工具

提供客户的CRUD操作和查询能力。
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.customer_service import CustomerService
from app.schemas.customers import CustomerCreate, CustomerUpdate
from app.mcp.registry import mcp_tool


class CustomerTools:
    """客户管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_customers",
        description="查询客户列表，支持分页和关键词搜索",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {
                    "type": "integer",
                    "description": "跳过的记录数，默认0",
                    "default": 0,
                },
                "limit": {
                    "type": "integer",
                    "description": "返回的最大记录数，默认100",
                    "default": 100,
                },
                "search": {
                    "type": "string",
                    "description": "搜索关键词（按客户名称模糊匹配）",
                },
            },
        },
    )
    async def list_customers(args: Dict[str, Any], db: AsyncSession, user: User):
        """查询客户列表"""
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)

        customers = await CustomerService.get_customers(db, skip, limit)

        return {
            "total": len(customers),
            "items": [
                {
                    "id": c.id,
                    "customer_name": c.customer_name,
                    "customer_type": c.customer_type,
                    "relationship_status": c.relationship_status,
                    "phone": c.phone,
                    "email": c.email,
                    "is_public": c.is_public,
                    "assigned_to": c.assigned_to,
                    "created_at": str(getattr(c, 'created_at')) if getattr(c, 'created_at') else None,
                }
                for c in customers
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_customer",
        description="根据客户ID获取客户详情",
        input_schema={
            "type": "object",
            "properties": {
                "customer_id": {
                    "type": "integer",
                    "description": "客户ID",
                },
            },
            "required": ["customer_id"],
        },
    )
    async def get_customer(args: Dict[str, Any], db: AsyncSession, user: User):
        """获取客户详情"""
        customer = await CustomerService.get_customer(db, args["customer_id"])
        if not customer:
            return {"error": f"客户 {args['customer_id']} 不存在"}

        return {
            "id": customer.id,
            "customer_name": customer.customer_name,
            "customer_type": customer.customer_type,
            "customer_subtype": customer.customer_subtype,
            "relationship_status": customer.relationship_status,
            "phone": customer.phone,
            "email": customer.email,
            "address": customer.address,
            "website": customer.website,
            "industry": customer.industry,
            "company_size": customer.company_size,
            "annual_revenue": customer.annual_revenue,
            "notes": customer.notes,
            "is_public": customer.is_public,
            "is_active": customer.is_active,
            "assigned_to": customer.assigned_to,
            "created_at": str(getattr(customer, 'created_at')) if getattr(customer, 'created_at') else None,
            "updated_at": str(getattr(customer, 'updated_at')) if getattr(customer, 'updated_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_customer",
        description="创建新客户",
        input_schema={
            "type": "object",
            "properties": {
                "customer_name": {
                    "type": "string",
                    "description": "客户名称（必填）",
                },
                "customer_type": {
                    "type": "string",
                    "description": "客户类型：company(企业)/individual(个人)",
                    "default": "company",
                },
                "phone": {"type": "string", "description": "联系电话"},
                "email": {"type": "string", "description": "邮箱"},
                "address": {"type": "string", "description": "地址"},
                "website": {"type": "string", "description": "网站"},
                "industry": {"type": "string", "description": "行业"},
                "notes": {"type": "string", "description": "备注"},
            },
            "required": ["customer_name"],
        },
    )
    async def create_customer(args: Dict[str, Any], db: AsyncSession, user: User):
        """创建客户"""
        customer_data = CustomerCreate.model_construct(
            customer_name=args["customer_name"],
            customer_type=args.get("customer_type", "company"),
            phone=args.get("phone"),
            address=args.get("address"),
            website=args.get("website"),
            industry=args.get("industry"),
            notes=args.get("notes"),
        )
        try:
            customer = await CustomerService.create_customer(
                db, customer_data, getattr(user, 'id')
            )
            return {
                "success": True,
                "id": customer.id,
                "customer_name": customer.customer_name,
                "message": "客户创建成功",
            }
        except ValueError as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    @mcp_tool(
        name="crm_update_customer",
        description="更新客户信息",
        input_schema={
            "type": "object",
            "properties": {
                "customer_id": {
                    "type": "integer",
                    "description": "客户ID（必填）",
                },
                "customer_name": {"type": "string", "description": "客户名称"},
                "phone": {"type": "string", "description": "联系电话"},
                "email": {"type": "string", "description": "邮箱"},
                "address": {"type": "string", "description": "地址"},
                "notes": {"type": "string", "description": "备注"},
            },
            "required": ["customer_id"],
        },
    )
    async def update_customer(args: Dict[str, Any], db: AsyncSession, user: User):
        """更新客户"""
        customer = await CustomerService.get_customer(db, args["customer_id"])
        if not customer:
            return {"error": f"客户 {args['customer_id']} 不存在"}

        update_data = CustomerUpdate.model_construct(
            customer_name=args.get("customer_name"),
            phone=args.get("phone"),
            address=args.get("address"),
            notes=args.get("notes"),
        )
        updated = await CustomerService.update_customer(
            db, args["customer_id"], update_data
        )
        if not updated:
            return {"error": f"客户 {args['customer_id']} 更新失败"}
        return {
            "success": True,
            "id": getattr(updated, 'id'),
            "customer_name": getattr(updated, 'customer_name'),
            "message": "客户更新成功",
        }

    @staticmethod
    @mcp_tool(
        name="crm_delete_customer",
        description="删除客户",
        input_schema={
            "type": "object",
            "properties": {
                "customer_id": {
                    "type": "integer",
                    "description": "客户ID（必填）",
                },
            },
            "required": ["customer_id"],
        },
    )
    async def delete_customer(args: Dict[str, Any], db: AsyncSession, user: User):
        """删除客户"""
        customer = await CustomerService.get_customer(db, args["customer_id"])
        if not customer:
            return {"error": f"客户 {args['customer_id']} 不存在"}

        await CustomerService.delete_customer(db, args["customer_id"])
        return {"success": True, "message": f"客户 {args['customer_id']} 已删除"}

    @staticmethod
    @mcp_tool(
        name="crm_list_public_customers",
        description="查询公海客户列表",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {
                    "type": "integer",
                    "description": "跳过的记录数，默认0",
                    "default": 0,
                },
                "limit": {
                    "type": "integer",
                    "description": "返回的最大记录数，默认100",
                    "default": 100,
                },
            },
        },
    )
    async def list_public_customers(args: Dict[str, Any], db: AsyncSession, user: User):
        """查询公海客户"""
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)
        customers = await CustomerService.get_public_customers(db, skip, limit)
        return {
            "total": len(customers),
            "items": [
                {
                    "id": c.id,
                    "customer_name": c.customer_name,
                    "customer_type": c.customer_type,
                    "phone": c.phone,
                    "created_at": str(getattr(c, 'created_at')) if getattr(c, 'created_at') else None,
                }
                for c in customers
            ],
        }

if TYPE_CHECKING:
    from app.models.users import User
