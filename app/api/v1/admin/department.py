"""部门相关API"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional

from app.database import get_db
from app.services.admin import DepartmentService
from app.schemas.admin import (
    Department, DepartmentCreate, DepartmentUpdate
)
from app.api.auth import get_current_active_admin_superuser

# 部门管理路由
department_router = APIRouter(prefix="/admin", tags=["管理员部门管理api"])

@department_router.post("/departments", response_model=Department)
async def create_department(
    department: DepartmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """创建部门"""
    # 检查部门代码是否已存在
    db_department = await DepartmentService.get_department_by_code(db, code=department.code)
    if db_department:
        raise HTTPException(status_code=400, detail="Department code already registered")
    return await DepartmentService.create_department(db, department)


@department_router.get("/departments/tree", response_model=List[Department])
async def read_department_tree(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """获取部门树结构"""
    departments = await DepartmentService.get_department_tree(db)
    return departments



@department_router.get("/departments", response_model=List[Department])
async def read_departments(
    parent_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """获取部门列表"""
    departments = await DepartmentService.get_departments(db, parent_id=parent_id)
    return departments


@department_router.get("/departments/{department_id}", response_model=Department)
async def read_department(
    department_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """获取部门详情"""
    db_department = await DepartmentService.get_department(db, department_id=department_id)
    if db_department is None:
        raise HTTPException(status_code=404, detail="Department not found")
    return db_department



@department_router.put("/departments/{department_id}", response_model=Department)
async def update_department(
    department_id: int,
    department: DepartmentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """更新部门"""
    db_department = await DepartmentService.update_department(db, department_id=department_id, department_update=department)
    if db_department is None:
        raise HTTPException(status_code=404, detail="Department not found")
    return db_department

@department_router.delete("/departments/{department_id}")
async def delete_department(
    department_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """删除部门"""
    result = await DepartmentService.delete_department(db, department_id=department_id)
    if not result:
        raise HTTPException(status_code=404, detail="Department not found")
    return {"message": "Department deleted successfully"}