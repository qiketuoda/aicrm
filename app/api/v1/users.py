# 用户相关API

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List

from app.database import get_db
from app.services import UserService
from app.controller import (
    delete_user_by_id, update_user_by_id, get_user_by_id,
)
from app.schemas import (
    User, UserCreate, UserUpdate
)
from app.api.auth import (get_current_user, 
                          get_current_active_user, 
                          get_current_active_superuser
)




router = APIRouter(prefix="/crm", tags=["CRM用户管理api"])

@router.post("/users", response_model=User)
async def create_user(
    user: UserCreate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """创建用户"""
    # 检查用户名是否已存在
    db_user = await UserService.get_user_by_username(db, username=user.username)
    if db_user:
        raise HTTPException(status_code=400, detail="用户名已被注册")
    
    # 检查手机号是否已存在
    try:
        return await UserService.create_user(db, user)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/users/admin", response_model=User)
async def create_admin_user(
    user: UserCreate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """创建管理员用户"""
    # 检查用户名是否已存在
    db_user = await UserService.get_user_by_username(db, username=user.username)
    if db_user:
        raise HTTPException(status_code=400, detail="用户名已被注册")
    
    # 检查手机号是否已存在
    try:
        return await UserService.create_admin_user(db, user)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/users/me", response_model=User)
async def read_users_me(current_user: User = Depends(get_current_active_user)):
    """获取当前用户信息"""
    return current_user

@router.get("/users/{user_id}", response_model=User)
async def read_user(
    user_id: str, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """根据用户ID（整型或字符串）获取用户详情"""
    # 尝试将user_id转换为整数，如果失败则保持为字符串
    try:
        user_identifier = int(user_id)
    except ValueError:
        user_identifier = user_id

    db_user = await get_user_by_id(db, user_identifier)
    if db_user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return db_user

@router.get("/users", response_model=List[User])
async def read_users(
    skip: int = 0, 
    limit: int = 100, 
    user_type: str = None,  # 可选参数，过滤用户类型
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """获取用户列表"""
    users = await UserService.get_users(db, skip=skip, limit=limit, user_type=user_type)
    return users

@router.put("/users/{user_id}", response_model=User)
async def update_user(
    user_id: str,  # 修改为str类型以支持字符串user_id和整型id
    user_update: UserUpdate, 
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """根据用户ID（整型或字符串）更新用户信息"""
    try:
        # 尝试将user_id转换为整数，如果失败则保持为字符串
        try:
            user_identifier = int(user_id)
        except ValueError:
            user_identifier = user_id
            
        result = await update_user_by_id(db, user_identifier, user_update)
        if result is None:
            raise HTTPException(status_code=404, detail="User not found")
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))



@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,  # 修改为str类型以支持字符串user_id和整型id
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """根据用户ID（整型或字符串）删除用户"""
    # 尝试将user_id转换为整数，如果失败则保持为字符串
    try:
        user_identifier = int(user_id)
    except ValueError:
        user_identifier = user_id

    # 使用统一控制器查询用户是否存在
    db_user = await get_user_by_id(db, user_identifier)

    if db_user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if db_user["id"] == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    
    try:
        result = await delete_user_by_id(db, user_identifier)
        if not result:
            raise HTTPException(status_code=404, detail="User not found")
        return {"message": "User deleted successfully"}
    except Exception as e:
        # 记录错误日志
        import logging
        logging.error(f"Error deleting user {user_id}: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Failed to delete user: {str(e)}")

















# from app.database import get_db
# from app.services.crm import UserService
# from app.schemas import (
#     User, UserCreate, UserUpdate
# )
# from app.api.auth import (get_current_user, 
#                           get_current_active_user, 
#                           get_current_active_superuser
# )

# router = APIRouter(prefix="/crm", tags=["CRM用户管理api"])





# @router.post("/users", response_model=User)
# async def create_user(
#     user: UserCreate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_superuser)
# ):
#     """创建用户"""
#     # 检查用户名是否已存在
#     db_user = await UserService.get_user_by_username(db, username=user.username)
#     if db_user:
#         raise HTTPException(status_code=400, detail="用户名已被注册")
    
#     # 检查手机号是否已存在
#     try:
#         return await UserService.create_user(db, user)
#     except ValueError as e:
#         raise HTTPException(status_code=400, detail=str(e))



# @router.get("/users/me", response_model=User)
# async def read_users_me(current_user = Depends(get_current_active_user)):
#     """获取当前用户信息"""
#     return current_user



# @router.get("/users/{user_id}", response_model=User)
# async def read_user(
#     user_id: str, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """根据字符串用户ID获取用户详情"""
#     db_user = await UserService.get_user_by_user_id(db, user_id=user_id)
#     if db_user is None:
#         raise HTTPException(status_code=404, detail="User not found")
#     return db_user


# @router.get("/users", response_model=List[User])
# async def read_users(
#     skip: int = 0, 
#     limit: int = 100, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """获取用户列表"""
#     users = await UserService.get_users(db, skip=skip, limit=limit)
#     return users


# @router.put("/users/{user_id}", response_model=User)
# async def update_user(
#     user_id: str, 
#     user_update: UserUpdate, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """根据字符串ID更新用户"""
#     try:
#         db_user = await UserService.update_user(db, user_id=user_id, user_update=user_update)
#         if db_user is None:
#             raise HTTPException(status_code=404, detail="User not found")
#         return db_user
#     except ValueError as e:
#         raise HTTPException(status_code=400, detail=str(e))


# @router.delete("/users/{user_id}")
# async def delete_user(
#     user_id: str, 
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_superuser)
# ):
#     """根据字符串删除用户"""
#     db_user = await UserService.get_user_by_user_id(db, user_id=user_id)
#     if db_user is None:
#         raise HTTPException(status_code=404, detail="User not found")
    
#     result = await UserService.delete_user(db, db_user.id)
#     if not result:
#         raise HTTPException(status_code=404, detail="User not found")
#     return {"message": "User deleted successfully"}



# @router.post("/users/{user_id}/unlink-wechat")
# async def unlink_wechat_work_account(
#     user_id: str,
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_superuser)
# ):
#     """
#     解除普通用户与企业微信账户的关联 (仅限超级管理员访问)
#     """
#     try:
#         # 查找普通用户
#         stmt = select(User).where(User.id == user_id)
#         result = await db.execute(stmt)
#         user = result.scalar_one_or_none()
        
#         if not user:
#             raise HTTPException(status_code=404, detail="用户未找到")
        
#         # 检查是否存在企业微信关联
#         if not user.wechat_work_id:
#             raise HTTPException(status_code=400, detail="该用户未关联企业微信账户")
        
#         # 解除关联
#         wechat_work_id = user.wechat_work_id
#         user.wechat_work_id = None
        
#         # 更新额外数据中的企业微信信息（如果存在）
#         if user.extra_data and isinstance(user.extra_data, dict):
#             # 移除企业微信相关的信息
#             keys_to_remove = [key for key in user.extra_data.keys() if 'wechat_work' in key]
#             for key in keys_to_remove:
#                 user.extra_data.pop(key, None)
        
#         await db.commit()
#         await db.refresh(user)
        
#         return {
#             "success": True,
#             "message": f"已成功解除用户 {user.username} 与企业微信账户 {wechat_work_id} 的关联"
#         }
#     except HTTPException:
#         raise
#     except Exception as e:
#         await db.rollback()
#         raise HTTPException(status_code=500, detail=f"解除关联失败: {str(e)}")








