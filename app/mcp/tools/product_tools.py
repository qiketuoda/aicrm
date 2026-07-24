"""
产品管理 MCP 工具
"""
from __future__ import annotations
from typing import TYPE_CHECKING


from typing import Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.crm.product_service import ProductService
from app.schemas.products import ProductCreate
from app.mcp.registry import mcp_tool


class ProductTools:
    """产品管理工具集合"""

    @staticmethod
    @mcp_tool(
        name="crm_list_products",
        description="查询产品列表，支持分页",
        input_schema={
            "type": "object",
            "properties": {
                "skip": {"type": "integer", "description": "跳过的记录数", "default": 0},
                "limit": {"type": "integer", "description": "返回的最大记录数", "default": 100},
            },
        },
    )
    async def list_products(args: Dict[str, Any], db: AsyncSession, user: User):
        skip = args.get("skip", 0)
        limit = args.get("limit", 100)

        products = await ProductService.get_products(db, skip, limit)

        return {
            "total": len(products),
            "items": [
                {
                    "id": getattr(p, 'id'),
                    "product_code": getattr(p, 'product_code'),
                    "product_name": getattr(p, 'name'),
                    "product_category": getattr(p, 'category'),
                    "product_brand": getattr(p, 'brand'),
                    "unit_price": float(getattr(p, 'unit_price') or 0),
                    "stock_quantity": getattr(p, 'stock_quantity'),
                    "status": getattr(p, 'status'),
                    "created_at": str(getattr(p, 'created_at')) if getattr(p, 'created_at') else None,
                }
                for p in products
            ],
        }

    @staticmethod
    @mcp_tool(
        name="crm_get_product",
        description="根据产品ID获取产品详情",
        input_schema={
            "type": "object",
            "properties": {
                "product_id": {"type": "integer", "description": "产品ID"},
            },
            "required": ["product_id"],
        },
    )
    async def get_product(args: Dict[str, Any], db: AsyncSession, user: User):
        product = await ProductService.get_product(db, args["product_id"])
        if not product:
            return {"error": f"产品 {args['product_id']} 不存在"}
        return {
            "id": getattr(product, 'id'),
            "product_code": getattr(product, 'product_code'),
            "product_name": getattr(product, 'name'),
            "description": getattr(product, 'description'),
            "product_category": getattr(product, 'category'),
            "product_brand": getattr(product, 'brand'),
            "product_model": getattr(product, 'model'),
            "product_unit": getattr(product, 'unit'),
            "unit_price": float(getattr(product, 'unit_price') or 0),
            "currency": getattr(product, 'currency'),
            "stock_quantity": getattr(product, 'stock_quantity'),
            "min_stock_level": getattr(product, 'min_stock_level'),
            "status": getattr(product, 'status'),
            "created_at": str(getattr(product, 'created_at')) if getattr(product, 'created_at') else None,
        }

    @staticmethod
    @mcp_tool(
        name="crm_create_product",
        description="创建新产品",
        input_schema={
            "type": "object",
            "properties": {
                "product_name": {"type": "string", "description": "产品名称（必填）"},
                "product_code": {"type": "string", "description": "产品编码"},
                "product_category": {"type": "string", "description": "产品分类"},
                "unit_price": {"type": "number", "description": "单价"},
                "stock_quantity": {"type": "integer", "description": "库存数量"},
                "description": {"type": "string", "description": "产品描述"},
            },
            "required": ["product_name"],
        },
    )
    async def create_product(args: Dict[str, Any], db: AsyncSession, user: User):
        product_data = ProductCreate(
            product_code=args.get("product_code") or "",
            name=args["product_name"],
            unit_price=args.get("unit_price") or 0,
            stock_quantity=args.get("stock_quantity", 0),
            category=args.get("product_category"),
            description=args.get("description"),
        )
        try:
            product = await ProductService.create_product(db, product_data)
            return {"success": True, "id": getattr(product, 'id'), "product_name": getattr(product, 'name'), "message": "产品创建成功"}
        except ValueError as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    @mcp_tool(
        name="crm_delete_product",
        description="删除产品",
        input_schema={
            "type": "object",
            "properties": {
                "product_id": {"type": "integer", "description": "产品ID（必填）"},
            },
            "required": ["product_id"],
        },
    )
    async def delete_product(args: Dict[str, Any], db: AsyncSession, user: User):
        product = await ProductService.get_product(db, args["product_id"])
        if not product:
            return {"error": f"产品 {args['product_id']} 不存在"}
        await ProductService.delete_product(db, args["product_id"])
        return {"success": True, "message": f"产品 {args['product_id']} 已删除"}

if TYPE_CHECKING:
    from app.models.users import User
