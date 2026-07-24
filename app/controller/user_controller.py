"""用户控制器层"""
from typing import Union, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app.services import UserService
from app.schemas import UserUpdate, User


async def delete_user_by_id(db: AsyncSession, user_identifier: Union[int, str]) -> bool:
        """
        统一的删除用户方法，支持使用整型id或字符串user_id删除用户
        
        Args:
            db: 数据库会话
            user_identifier: 用户标识符，可以是整型id或字符串user_id
            
        Returns:
            bool: 删除成功返回True，否则返回False
        """
        if isinstance(user_identifier, int):
            # 如果是整型id，使用delete_user方法
            return await UserService.delete_user(db, user_identifier)
        elif isinstance(user_identifier, str):
            # 如果是字符串user_id，使用delete_user_by_user_id方法
            return await UserService.delete_user_by_user_id(db, user_identifier)
        else:
            raise ValueError(f"Invalid user identifier type: {type(user_identifier)}. Expected int or str.")

def _user_to_dict(user) -> dict:
        """将 User ORM 对象转为统一的接口响应字典"""
        return {
            "id": user.id,
            "user_id": user.user_id,
            "username": user.username,
            "email": user.email,
            "full_name": user.full_name,
            "is_active": user.is_active,
            "is_superuser": user.is_superuser,
            "department_name": user.department_name,
            "position": user.position,
            "created_at": user.created_at,
            "updated_at": user.updated_at,
            "user_type": user.user_type,
            "phone": user.phone
        }

async def update_user_by_id(db: AsyncSession, user_identifier: Union[int, str], user_update: UserUpdate) -> Optional[dict]:
        """
        统一的更新用户信息方法，支持使用整型id或字符串user_id更新用户信息
        
        Args:
            db: 数据库会话
            user_identifier: 用户标识符，可以是整型id或字符串user_id
            user_update: 包含更新信息的UserUpdate对象
            
        Returns:
            Optional[dict]: 更新成功返回用户信息字典，否则返回None
        """
        if isinstance(user_identifier, int):
            updated_user = await UserService.update_user(db, user_identifier, user_update)
        elif isinstance(user_identifier, str):
            updated_user = await UserService.update_user_by_user_id(db, user_identifier, user_update)
        else:
            raise ValueError(f"Invalid user identifier type: {type(user_identifier)}. Expected int or str.")
        return _user_to_dict(updated_user) if updated_user else None


async def get_user_by_id(db: AsyncSession, user_identifier: Union[int, str]) -> Optional[dict]:
        """
        统一的获取用户信息方法，支持使用整型id或字符串user_id获取用户信息
        
        Args:
            db: 数据库会话
            user_identifier: 用户标识符，可以是整型id或字符串user_id
            
        Returns:
            Optional[dict]: 查询成功返回用户信息字典，否则返回None
        """
        if isinstance(user_identifier, int):
            user = await UserService.get_user(db, user_identifier)
        elif isinstance(user_identifier, str):
            user = await UserService.get_user_by_user_id(db, user_identifier)
        else:
            raise ValueError(f"Invalid user identifier type: {type(user_identifier)}. Expected int or str.")
        return _user_to_dict(user) if user else None