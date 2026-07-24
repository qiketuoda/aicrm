"""部门服务类"""

from sqlalchemy.ext.asyncio import AsyncSession
from app.models.admin import Department
from app.schemas.admin import DepartmentCreate, DepartmentUpdate
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy import update, delete
from sqlalchemy.orm import selectinload

class DepartmentService:
    """部门服务类"""
    
    @staticmethod
    async def get_department(db: AsyncSession, department_id: int) -> Optional[Department]:
        """根据ID获取部门"""
        stmt = select(Department).where(Department.id == department_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_department_by_code(db: AsyncSession, code: str) -> Optional[Department]:
        """根据代码获取部门"""
        stmt = select(Department).where(Department.code == code)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_departments(db: AsyncSession, parent_id: Optional[int] = None) -> List[Department]:
        """获取部门列表，可按父级部门筛选"""
        stmt = select(Department)
        if parent_id is not None:
            stmt = stmt.where(Department.parent_id == parent_id)
        else:
            stmt = stmt.where(Department.parent_id.is_(None))
        stmt = stmt.order_by(Department.order)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def get_department_tree(db: AsyncSession) -> List[Department]:
        """获取部门树结构"""
        stmt = select(Department).options(selectinload(Department.children)).where(Department.parent_id.is_(None)).order_by(Department.order)
        result = await db.execute(stmt)
        return list(result.scalars().all())
    
    @staticmethod
    async def create_department(db: AsyncSession, department: DepartmentCreate) -> Department:
        """创建部门"""
        db_department = Department(**department.dict())
        db.add(db_department)
        await db.commit()
        await db.refresh(db_department)
        return db_department
    
    @staticmethod
    async def update_department(db: AsyncSession, department_id: int, department_update: DepartmentUpdate) -> Optional[Department]:
        """更新部门"""
        stmt = select(Department).where(Department.id == department_id)
        result = await db.execute(stmt)
        db_department = result.scalar_one_or_none()
        
        if db_department is None:
            return None
            
        update_data = department_update.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(db_department, field, value)
            
        await db.commit()
        await db.refresh(db_department)
        return db_department
    
    @staticmethod
    async def delete_department(db: AsyncSession, department_id: int) -> bool:
        """删除部门"""
        # 先删除子部门
        stmt = delete(Department).where(Department.parent_id == department_id)
        await db.execute(stmt)
        
        # 再删除当前部门
        stmt = delete(Department).where(Department.id == department_id)
        result = await db.execute(stmt)
        await db.commit()
        return getattr(result, 'rowcount', 0) > 0