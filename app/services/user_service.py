# 用户服务类

from sqlalchemy.ext.asyncio import AsyncSession
from app.models import User
from app.schemas import UserCreate, UserUpdate, UserInDB
from typing import Optional, Sequence
from sqlalchemy.future import select
from sqlalchemy import update, delete
import uuid
from app.core.security import get_password_hash, verify_password



class UserService:
    """用户服务类"""
    
    @staticmethod
    def generate_user_id() -> str:
        """生成唯一的用户ID"""
        return f"user_{uuid.uuid4().hex[:16]}"
    
    @staticmethod
    def generate_admin_user_id() -> str:
        """生成管理员用户ID"""
        return f"admin_{uuid.uuid4().hex[:16]}"
    
    @staticmethod
    async def get_user(db: AsyncSession, user_id: int) -> Optional[User]:
        """根据数据库ID获取用户"""
        stmt = select(User).where(User.id == user_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_user_by_user_id(db: AsyncSession, user_id: str) -> Optional[User]:
        """根据字符串用户ID获取用户"""
        stmt = select(User).where(User.user_id == user_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_user_by_username(db: AsyncSession, username: str) -> Optional[User]:
        """根据用户名获取用户"""
        stmt = select(User).where(User.username == username)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_user_indb_by_username(db: AsyncSession, username: str) -> Optional[UserInDB]:
        """根据用户名获取UserInDB格式的用户"""
        user = await UserService.get_user_by_username(db, username)
        return UserService._to_user_indb(user)

        
    #根据整型用户ID获取UserInDB格式的用户
    @staticmethod
    async def get_user_indb_by_id(db: AsyncSession, user_id: int) -> Optional[UserInDB]:
        """根据整型用户ID获取UserInDB格式的用户"""
        user = await UserService.get_user(db, user_id)
        return UserService._to_user_indb(user)


    @staticmethod
    async def get_user_indb_by_user_id(db: AsyncSession, user_id: str) -> Optional[UserInDB]:
        """根据字符串用户ID获取UserInDB格式的用户"""
        user = await UserService.get_user_by_user_id(db, user_id)
        return UserService._to_user_indb(user)


    @staticmethod
    def _to_user_indb(user: Optional[User]) -> Optional[UserInDB]:
        """将 User ORM 对象转为 UserInDB 输出模型"""
        if not user:
            return None
        # UserInDBBase.Config.from_attributes = True，
        # Pydantic 可直接从 SQLAlchemy ORM 实例读取属性，
        # 无需手写字段映射，同时避免 Column 类型推断问题
        return UserInDB.model_validate(user)

    
    
    @staticmethod
    async def authenticate_user(db: AsyncSession, username: str, password: str):
        """验证用户（包括普通用户和管理员用户）"""
        user = await UserService.get_user_by_username(db, username)
        if not user:
            return False
        if not verify_password(password, user.hashed_password):
            return False
        return user
    
    @staticmethod
    async def get_users(db: AsyncSession, skip: int = 0, limit: int = 100, user_type: Optional[str] = None) -> Sequence[User]:
        """获取用户列表，可选择按用户类型筛选"""
        stmt = select(User)
        if user_type:
            stmt = stmt.where(User.user_type == user_type)
        stmt = stmt.offset(skip).limit(limit)
        result = await db.execute(stmt)
        return result.scalars().all()
    
    @staticmethod
    async def create_user(db: AsyncSession, user: UserCreate) -> User:
        """创建用户"""
        # 检查用户名是否已存在
        stmt = select(User).where(User.username == user.username)
        result = await db.execute(stmt)
        existing_user = result.scalar_one_or_none()
        if existing_user:
            raise ValueError("Username already registered")
            
        hashed_password = get_password_hash(user.password)
        db_user = User(
            user_id=UserService.generate_user_id(),  # 确保生成user_id
            username=user.username,
            email=user.email,
            full_name=user.full_name,
            is_active=user.is_active,
            is_superuser=False,  # 新创建的用户默认不是超级用户
            user_type="crm",  # 默认是CRM用户
            hashed_password=hashed_password
        )
        db.add(db_user)
        await db.commit()
        await db.refresh(db_user)
        return db_user
    
    @staticmethod
    async def create_admin_user(db: AsyncSession, user: UserCreate) -> User:
        """创建管理员用户"""
        # 检查用户名是否已存在
        stmt = select(User).where(User.username == user.username)
        result = await db.execute(stmt)
        existing_user = result.scalar_one_or_none()
        if existing_user:
            raise ValueError("Username already registered")
            
        hashed_password = get_password_hash(user.password)
        db_user = User(
            user_id=UserService.generate_admin_user_id(),  # 确保生成user_id
            username=user.username,
            email=user.email,
            full_name=user.full_name,
            is_active=user.is_active,
            is_superuser=user.is_superuser,  # 管理员可以设置是否为超级用户
            user_type="admin",  # 管理员用户
            hashed_password=hashed_password
        )
        db.add(db_user)
        await db.commit()
        await db.refresh(db_user)
        return db_user
    
    @staticmethod
    async def update_user(db: AsyncSession, user_id: int, user_update: UserUpdate) -> Optional[User]:
        """更新用户"""
        from app.core.security import get_password_hash
        
        stmt = select(User).where(User.id == user_id)
        result = await db.execute(stmt)
        db_user = result.scalar_one_or_none()
        
        if db_user is None:
            return None
            
        update_data = user_update.dict(exclude_unset=True)
        if "password" in update_data:
            update_data["hashed_password"] = get_password_hash(update_data["password"])
            del update_data["password"]
            
        for key, value in update_data.items():
            setattr(db_user, key, value)
            
        await db.commit()
        await db.refresh(db_user)
        return db_user

    # 利用字符串用户ID更新用户
    @staticmethod
    async def update_user_by_user_id(db: AsyncSession, user_id: str, user_update: UserUpdate) -> Optional[User]:
        """根据字符串用户ID更新用户"""
        from app.core.security import get_password_hash
        
        stmt = select(User).where(User.user_id == user_id)
        result = await db.execute(stmt)
        db_user = result.scalar_one_or_none()
        
        if db_user is None:
            return None
            
        update_data = user_update.dict(exclude_unset=True)
        if "password" in update_data:
            update_data["hashed_password"] = get_password_hash(update_data["password"])
            del update_data["password"]
            
        for key, value in update_data.items():
            setattr(db_user, key, value)
            
        await db.commit()
        await db.refresh(db_user)
        return db_user
    


    @staticmethod
    async def delete_user(db: AsyncSession, user_id: int) -> bool:
        """删除用户（事务由 get_db 统一管理，不在 service 层 commit/rollback）"""
        stmt = select(User).where(User.id == user_id)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if user is None:
            return False

        # 先删除关联的数据，解除外键约束
        from sqlalchemy import update, delete
        from app.models import Lead, Customer, FollowUp, Contract, Order, Opportunity, Invoice, Product
        from app.models.filestorage import FileStorage
        from app.models.admin.admin_menu import AdminMenu

        await db.execute(update(Lead).where(Lead.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Customer).where(Customer.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(FollowUp).where(FollowUp.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Contract).where(Contract.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Order).where(Order.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Opportunity).where(Opportunity.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Invoice).where(Invoice.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Product).where(Product.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(AdminMenu).where(AdminMenu.created_by == user_id).values(created_by=None))
        await db.execute(update(AdminMenu).where(AdminMenu.updated_by == user_id).values(updated_by=None))

        # 对于FileStorage表，如果使用的是user_id字符串字段，需要先查询用户user_id
        user_info = await db.execute(select(User.user_id).where(User.id == user_id))
        user_info_result = user_info.scalar_one_or_none()
        if user_info_result:
            await db.execute(delete(FileStorage).where(FileStorage.user_id == user_info_result))

        # flush 确保 UPDATE/DELETE 在 DELETE user 之前发送到数据库
        await db.flush()

        # 现在可以安全删除用户了
        await db.delete(user)
        return True
    

    # 根据字符串用户id删除用户，考虑到外键约束处理
    @staticmethod
    async def delete_user_by_user_id(db: AsyncSession, user_id: str) -> bool:
        """根据字符串用户ID删除用户（事务由 get_db 统一管理）"""
        stmt = select(User).where(User.user_id == user_id)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if user is None:
            return False

        # 先删除关联的数据，解除外键约束
        from sqlalchemy import update, delete
        from app.models import Lead, Customer, FollowUp, Contract, Order, Opportunity, Invoice, Product
        from app.models.filestorage import FileStorage
        from app.models.admin.admin_menu import AdminMenu

        await db.execute(update(Lead).where(Lead.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Customer).where(Customer.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(FollowUp).where(FollowUp.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Contract).where(Contract.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Order).where(Order.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Opportunity).where(Opportunity.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Invoice).where(Invoice.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(Product).where(Product.assigned_to == user_id).values(assigned_to=None))
        await db.execute(update(AdminMenu).where(AdminMenu.created_by == user_id).values(created_by=None))
        await db.execute(update(AdminMenu).where(AdminMenu.updated_by == user_id).values(updated_by=None))

        # 对于FileStorage表，如果使用的是user_id字符串字段，需要先查询用户user_id
        user_info = await db.execute(select(User.user_id).where(User.user_id == user_id))
        user_info_result = user_info.scalar_one_or_none()
        if user_info_result:
            await db.execute(delete(FileStorage).where(FileStorage.user_id == user_info_result))

        # flush 确保 UPDATE/DELETE 在 DELETE user 之前发送到数据库
        await db.flush()

        # 现在可以安全删除用户了
        await db.delete(user)
        return True





# # 用户服务类

# from sqlalchemy.ext.asyncio import AsyncSession
# from app.models import User
# from app.schemas import UserCreate, UserUpdate, UserInDB
# from typing import List, Optional
# from sqlalchemy.future import select
# from sqlalchemy import update, delete
# import uuid
# from app.core.security import get_password_hash, verify_password






    
#     @staticmethod
#     async def get_user(db: AsyncSession, user_id: int) -> Optional[User]:
#         """根据数据库ID获取用户"""
#         stmt = select(User).where(User.id == user_id)
#         result = await db.execute(stmt)
#         return result.scalar_one_or_none()
    
#     @staticmethod
#     async def get_user_by_user_id(db: AsyncSession, user_id: str) -> Optional[User]:
#         """根据字符串用户ID获取用户"""
#         stmt = select(User).where(User.user_id == user_id)
#         result = await db.execute(stmt)
#         return result.scalar_one_or_none()
    
#     @staticmethod
#     async def get_user_by_username(db: AsyncSession, username: str) -> Optional[User]:
#         """根据用户名获取用户"""
#         stmt = select(User).where(User.username == username)
#         result = await db.execute(stmt)
#         return result.scalar_one_or_none()
    
#     @staticmethod
#     async def get_user_indb_by_username(db: AsyncSession, username: str) -> Optional[UserInDB]:
#         """根据用户名获取UserInDB格式的用户"""
#         user = await UserService.get_user_by_username(db, username)
#         if user:
#             return UserInDB(
#                 id=user.id,
#                 user_id=user.user_id,
#                 username=user.username,
#                 email=user.email,
#                 full_name=user.full_name,
#                 is_active=user.is_active,
#                 is_superuser=user.is_superuser,
#                 department=user.department,
#                 position=user.position,
#                 created_at=user.created_at,
#                 updated_at=user.updated_at,
#                 hashed_password=user.hashed_password,
#                 extra_data=user.extra_data
#             )
#         return None
    
#     @staticmethod
#     async def get_user_indb_by_user_id(db: AsyncSession, user_id: str) -> Optional[UserInDB]:
#         """根据字符串用户ID获取UserInDB格式的用户"""
#         user = await UserService.get_user_by_user_id(db, user_id)
#         if user:
#             return UserInDB(
#                 id=user.id,
#                 user_id=user.user_id,
#                 username=user.username,
#                 email=user.email,
#                 full_name=user.full_name,
#                 is_active=user.is_active,
#                 is_superuser=user.is_superuser,
#                 department=user.department,
#                 position=user.position,
#                 created_at=user.created_at,
#                 updated_at=user.updated_at,
#                 hashed_password=user.hashed_password,
#                 extra_data=user.extra_data
#             )
#         return None
    
#     @staticmethod
#     async def authenticate_user(db: AsyncSession, username: str, password: str):
#         """验证普通用户"""
#         user = await UserService.get_user_by_username(db, username)
#         if not user:
#             return False
#         if not verify_password(password, user.hashed_password):
#             return False
#         return user
    
#     @staticmethod
#     async def get_users(db: AsyncSession, skip: int = 0, limit: int = 100) -> List[User]:
#         """获取用户列表"""
#         stmt = select(User).offset(skip).limit(limit)
#         result = await db.execute(stmt)
#         return result.scalars().all()
    
#     @staticmethod
#     async def create_user(db: AsyncSession, user: UserCreate) -> User:
#         """创建用户"""
#         # 检查手机号是否已存在
#         if user.phone:
#             stmt = select(User).where(User.phone == user.phone)
#             result = await db.execute(stmt)
#             existing_user = result.scalar_one_or_none()
#             if existing_user:
#                 raise ValueError("手机号已被其他用户绑定")
#         # 如果没有提供user_id，则生成一个
#         if not user.user_id:
#             user.user_id = UserService.generate_user_id()
        
#         # 处理密码哈希
#         hashed_password = get_password_hash(user.password)
        
#         db_user = User(
#             user_id=user.user_id,
#             username=user.username,
#             email=user.email,
#             full_name=user.full_name,
#             phone=user.phone,  # 添加手机号字段
#             department=user.department,
#             position=user.position,
#             is_active=user.is_active,
#             is_superuser=user.is_superuser,
#             hashed_password=hashed_password,
#             extra_data=user.extra_data
#         )
#         db.add(db_user)
#         await db.commit()
#         await db.refresh(db_user)
#         return db_user
    
#     @staticmethod
#     async def update_user(db: AsyncSession, user_id: int, user_update: UserUpdate) -> Optional[User]:
#         """更新用户"""
#         stmt = select(User).where(User.id == user_id)
#         result = await db.execute(stmt)
#         db_user = result.scalar_one_or_none()
        
#         if db_user is None:
#             return None
#         # 检查手机号是否已存在于其他用户中
#         if user_update.phone and user_update.phone != db_user.phone:
#             phone_check_stmt = select(User).where(
#                 User.phone == user_update.phone,
#                 User.id != user_id
#             )
#             phone_result = await db.execute(phone_check_stmt)
#             existing_user = phone_result.scalar_one_or_none()
#             if existing_user:
#                 raise ValueError("手机号已被其他用户绑定")
                
#         update_data = user_update.dict(exclude_unset=True)
#         if 'password' in update_data and update_data['password']:
#             update_data['hashed_password'] = get_password_hash(update_data['password'])
#             del update_data['password']
            
#         for field, value in update_data.items():
#             setattr(db_user, field, value)
            
#         await db.commit()
#         await db.refresh(db_user)
#         return db_user
    
#     @staticmethod
#     async def delete_user(db: AsyncSession, user_id: int) -> bool:
#         """删除用户"""
#         stmt = delete(User).where(User.id == user_id)
#         result = await db.execute(stmt)
#         await db.commit()
#         return result.rowcount > 0







