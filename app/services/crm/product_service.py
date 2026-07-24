"""
产品服务层
"""

from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from app.models.products import Product as ProductModel
from app.schemas.products import ProductCreate, ProductUpdate
from datetime import datetime


class ProductService:
    @staticmethod
    async def get_products(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[ProductModel]:
        result = await db.execute(select(ProductModel).offset(skip).limit(limit))
        return list(result.scalars().all())

    @staticmethod
    async def get_product(db: AsyncSession, product_id: int) -> Optional[ProductModel]:
        result = await db.execute(select(ProductModel).filter(ProductModel.id == product_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def create_product(db: AsyncSession, product: ProductCreate) -> ProductModel:
        # 将ProductCreate对象转换为字典，排除未设置的字段
        product_data = product.dict(exclude_unset=True)
        
        # 确保必需字段有默认值
        if 'status' not in product_data or product_data['status'] is None:
            product_data['status'] = 'active'
        if 'currency' not in product_data or product_data['currency'] is None:
            product_data['currency'] = 'CNY'
        if 'created_at' not in product_data or product_data['created_at'] is None:
            product_data['created_at'] = datetime.utcnow()
        if 'updated_at' not in product_data or product_data['updated_at'] is None:
            product_data['updated_at'] = datetime.utcnow()
        
        # 创建产品对象
        db_product = ProductModel(**product_data)
        db.add(db_product)
        
        try:
            await db.commit()
            await db.refresh(db_product)
            return db_product
        except Exception as e:
            await db.rollback()
            raise e

    @staticmethod
    async def update_product(db: AsyncSession, product_id: int, product_update: ProductUpdate) -> Optional[ProductModel]:
        result = await db.execute(select(ProductModel).filter(ProductModel.id == product_id))
        db_product = result.scalar_one_or_none()
        if db_product:
            # 更新产品字段
            update_data = product_update.dict(exclude_unset=True)
            for field, value in update_data.items():
                setattr(db_product, field, value)
            
            setattr(db_product, 'updated_at', datetime.utcnow())
            
            try:
                await db.commit()
                await db.refresh(db_product)
            except Exception as e:
                await db.rollback()
                raise e
            return db_product
        return db_product

    @staticmethod
    async def delete_product(db: AsyncSession, product_id: int) -> bool:
        result = await db.execute(select(ProductModel).filter(ProductModel.id == product_id))
        db_product = result.scalar_one_or_none()
        if db_product:
            try:
                await db.delete(db_product)
                await db.commit()
                return True
            except Exception as e:
                await db.rollback()
                raise e
        return False
    

    @staticmethod
    async def apply_search_filter(query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在产品名称、描述等字段中搜索
            search_filter = or_(
                ProductModel.name.contains(search_term),
                ProductModel.description.contains(search_term)
            )
            query = query.where(search_filter)
        return query
    
    @staticmethod
    async def apply_date_range_filter(query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(ProductModel.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(ProductModel.created_at <= end_datetime)
        return query
    
    @staticmethod
    async def apply_category_filter(query, category: str):
        """应用类别过滤器"""
        if category:
            query = query.where(ProductModel.category == category)
        return query
    
    @staticmethod
    async def apply_price_range_filter(query, min_price: Optional[float] = None, max_price: Optional[float] = None):
        """应用价格范围过滤器"""
        if min_price is not None:
            query = query.where(ProductModel.unit_price >= min_price)  # 修正：使用unit_price而不是price
        if max_price is not None:
            query = query.where(ProductModel.unit_price <= max_price)  # 修正：使用unit_price而不是price
        return query