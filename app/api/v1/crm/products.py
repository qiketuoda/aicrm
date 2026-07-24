"""
产品API路由
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from typing import List, Optional

from app.database import get_db
from app.schemas.products import Product as ProductSchema, ProductCreate, ProductUpdate
from app.models.products import Product as ProductModel
from app.services.crm.product_service import ProductService

router = APIRouter(prefix="/crm", tags=["CRM产品管理api"])

@router.get("/products", response_model=List[ProductSchema])
async def read_products(
    skip: int = 0, 
    limit: int = 100, 
    search: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    db: AsyncSession = Depends(get_db)
):
    # 获取基础查询
    query = select(ProductModel)
    
    # 应用搜索过滤
    if search:
        query = await ProductService.apply_search_filter(query, search)
        
    # 应用日期范围过滤
    if start_date or end_date:
        query = await ProductService.apply_date_range_filter(query, start_date, end_date)
        
    # 应用类别过滤
    if category:
        query = await ProductService.apply_category_filter(query, category)
        
    # 应用价格范围过滤
    if min_price is not None or max_price is not None:
        query = await ProductService.apply_price_range_filter(query, min_price, max_price)
    
    result = await db.execute(query.offset(skip).limit(limit))
    products = result.scalars().all()
    return products

@router.get("/products/{product_id}", response_model=ProductSchema)
async def read_product(product_id: int, db: AsyncSession = Depends(get_db)):
    db_product = await ProductService.get_product(db, product_id=product_id)
    if db_product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return db_product

@router.post("/products", response_model=ProductSchema)
async def create_product(product: ProductCreate, db: AsyncSession = Depends(get_db)):
    return await ProductService.create_product(db=db, product=product)

@router.put("/products/{product_id}", response_model=ProductSchema)
async def update_product(product_id: int, product_update: ProductUpdate, db: AsyncSession = Depends(get_db)):
    db_product = await ProductService.update_product(db=db, product_id=product_id, product_update=product_update)
    if db_product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return db_product

@router.delete("/products/{product_id}", response_model=bool)
async def delete_product(product_id: int, db: AsyncSession = Depends(get_db)):
    success = await ProductService.delete_product(db=db, product_id=product_id)
    if not success:
        raise HTTPException(status_code=404, detail="Product not found")
    return success