# 钉钉授权服务，request库方法
"""
钉钉授权登录服务
"""
import requests
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.core.config import settings
from app.models.users import User
from typing import Optional, Dict, Any, Union
from datetime import datetime
from urllib.parse import quote
from app.utils.logger import get_logger
import uuid

# 使用项目定义的日志服务
logger = get_logger(__name__)

class DingTalkService:
    """钉钉服务类"""

    def __init__(self):
        self.app_id = settings.DINGTALK_APP_ID
        self.client_id = settings.DINGTALK_CLIENT_ID
        self.client_secret = settings.DINGTALK_CLIENT_SECRET
        self.redirect_uri = settings.DINGTALK_REDIRECT_URI

    def _generate_user_id(self) -> str:
        """生成系统用户ID"""
        return f"user_{uuid.uuid4().hex[:16]}"
    
    def _generate_admin_user_id(self) -> str:
        """生成管理员用户ID"""
        return f"admin_{uuid.uuid4().hex[:16]}"
    

    def get_authorize_url(self) -> str:
        """
        生成钉钉授权URL（兼容Stream模式）
        """
        redirect_uri_encoded = quote(self.redirect_uri, safe='')
        authorize_url = (
            f"https://oapi.dingtalk.com/connect/qrconnect"
            f"?appid={self.client_id}"  # 使用新的client_id参数
            f"&response_type=code"
            f"&scope=snsapi_login"
            f"&state=dingtalk_login"
            f"&redirect_uri={redirect_uri_encoded}"
        )
        return authorize_url

    async def get_access_token(self) -> str:
        """
        获取钉钉应用的access_token
        """
        url = "https://oapi.dingtalk.com/gettoken"
        params = {
            "appkey": self.client_id,      # 使用新的client_id参数
            "appsecret": self.client_secret  # 使用新的client_secret参数
        }

        response = requests.get(url, params=params)
        data = response.json()

        if data.get("errcode") == 0:
            return data.get("access_token")
        else:
            raise Exception(f"获取access_token失败: {data}")

    async def get_user_info(self, code: str) -> Dict[str, Any]:
        """
        根据授权码获取用户基本信息
        """
        try:
            # 先获取access_token
            access_token = await self.get_access_token()
            
            # 通过临时授权码获取用户信息
            url = "https://oapi.dingtalk.com/topapi/v2/user/getuserinfo"
            params = {
                "access_token": access_token
            }
            json_data = {
                "code": code
            }

            response = requests.post(url, params=params, json=json_data)
            data = response.json()

            if data.get("errcode") == 0:
                return data.get("result", {})
            else:
                raise Exception(f"获取用户信息失败: {data}")
        except Exception as e:
            raise Exception(f"获取用户信息异常: {str(e)}")

    async def get_user_detail(self, unionid: str) -> Dict[str, Any]:
        """
        根据用户unionid获取用户详细信息
        """
        try:
            access_token = await self.get_access_token()
            url = "https://oapi.dingtalk.com/topapi/v2/user/get"
            params = {
                "access_token": access_token
            }
            
            # 需要先通过unionid获取userid
            userid_url = "https://oapi.dingtalk.com/topapi/user/getbyunionid"
            userid_params = {
                "access_token": access_token
            }
            userid_data = {
                "unionid": unionid
            }
            
            userid_response = requests.post(userid_url, params=userid_params, json=userid_data)
            userid_result = userid_response.json()
            
            if userid_result.get("errcode") != 0:
                raise Exception(f"获取用户ID失败: {userid_result}")
                
            userid = userid_result.get("result", {}).get("userid")
            if not userid:
                raise Exception("无法获取用户ID")
            
            # 获取用户详细信息
            json_data = {
                "userid": userid
            }
            
            response = requests.post(url, params=params, json=json_data)
            data = response.json()

            if data.get("errcode") == 0:
                return data.get("result", {})
            else:
                raise Exception(f"获取用户详细信息失败: {data}")
        except Exception as e:
            raise Exception(f"获取用户详细信息异常: {str(e)}")

    async def get_admin_user_detail(self, unionid: str) -> Dict[str, Any]:
        """
        根据用户unionid获取管理员用户详细信息
        """
        try:
            access_token = await self.get_access_token()
            url = "https://oapi.dingtalk.com/topapi/v2/user/get"
            params = {
                "access_token": access_token
            }
            
            # 需要先通过unionid获取userid
            userid_url = "https://oapi.dingtalk.com/topapi/user/getbyunionid"
            userid_params = {
                "access_token": access_token
            }
            userid_data = {
                "unionid": unionid
            }
            
            userid_response = requests.post(userid_url, params=userid_params, json=userid_data)
            userid_result = userid_response.json()
            
            if userid_result.get("errcode") != 0:
                raise Exception(f"获取用户ID失败: {userid_result}")
                
            userid = userid_result.get("result", {}).get("userid")
            if not userid:
                raise Exception("无法获取用户ID")
            
            # 获取用户详细信息
            json_data = {
                "userid": userid
            }
            
            response = requests.post(url, params=params, json=json_data)
            data = response.json()

            if data.get("errcode") == 0:
                return data.get("result", {})
            else:
                raise Exception(f"获取管理员用户详细信息失败: {data}")
        except Exception as e:
            raise Exception(f"获取管理员用户详细信息异常: {str(e)}")

    async def is_admin_user(self, userid: str) -> bool:
        """
        判断用户是否为管理员（主管理员或子管理员）
        """
        try:
            access_token = await self.get_access_token()
            
            # 获取用户角色信息
            url = "https://oapi.dingtalk.com/topapi/user/getrole"
            params = {
                "access_token": access_token
            }
            data = {
                "userid": userid
            }
            
            response = requests.post(url, params=params, json=data)
            result = response.json()
            
            if result.get("errcode") == 0:
                # 检查是否为主管理员（角色ID为101）或子管理员（角色ID为102）
                role_list = result.get("role_list", [])
                for role in role_list:
                    if role.get("roleId") in [101, 102]:  # 101: 主管理员, 102: 子管理员
                        return True
                return False
            else:
                # 如果获取角色信息失败，默认认为不是管理员
                return False
        except Exception as e:
            # 如果出现异常，默认认为不是管理员
            return False

    async def get_or_create_user(self, db: AsyncSession, dingtalk_user_info: Dict[str, Any]) -> Optional[User]:
        """
        根据钉钉用户信息获取或创建系统用户
        按照手机号优先、邮箱其次的原则匹配用户
        """
        userid = dingtalk_user_info.get("userid")
        unionid = dingtalk_user_info.get("unionid")

        # 首先尝试查找普通用户
        stmt_user = select(User).where(User.dingtalk_id == userid)
        result_user = await db.execute(stmt_user)
        user = result_user.scalar_one_or_none()

        if user:
            # 用户已存在，更新其信息
            try:
                user_detail = await self.get_user_detail(unionid or "")
                name = user_detail.get("name", "")
                email = user_detail.get("email", "")
                mobile = user_detail.get("mobile", "")
                department_ids = user_detail.get("dept_id_list", [])
                department = ", ".join([str(d) for d in department_ids]) if department_ids else ""
                position = user_detail.get("title", "")
                
                # 准备额外数据
                extra_data = user.extra_data or {}
                extra_data.update({
                    "dingtalk_unionid": unionid,
                    "is_dingtalk_user": True,
                    "dingtalk_department": department,
                    "dingtalk_position": position,
                })
                
                # 更新用户信息，保持user_id不变
                user.username = name
                user.full_name = name
                setattr(user, 'email', email if email else f"{userid}@dingtalk.local")
                user.phone = mobile  # 更新手机号
                setattr(user, 'department_name', department)  # 更新部门
                user.position = position  # 更新职位
                setattr(user, 'extra_data', extra_data)
                
                await db.commit()
                await db.refresh(user)
            except Exception:
                pass  # 如果更新失败，不影响登录
            
            return user
            
            # 如果管理员用户也不存在，则创建新用户
            if not admin_user:
                # 获取用户详细信息
                try:
                    user_detail = await self.get_user_detail(unionid)
                    userid = user_detail.get("userid", userid)  # 钉钉用户ID
                    name = user_detail.get("name", "")  # 钉钉用户姓名
                    email = user_detail.get("email", "")
                    mobile = user_detail.get("mobile", "")
                    department_ids = user_detail.get("dept_id_list", [])
                    department = ", ".join([str(d) for d in department_ids]) if department_ids else ""
                    position = user_detail.get("title", "")
                except Exception as e:
                    # 如果获取详细信息失败，使用基本信息
                    userid = userid
                    name = dingtalk_user_info.get("name", "")
                    email = ""
                    mobile = ""
                    department = ""
                    position = ""

                # 判断用户是否为管理员（主管理员或子管理员）
                is_admin = await self.is_admin_user(userid)
                
                # 准备额外数据
                extra_data = {
                    "dingtalk_unionid": unionid,
                    "is_dingtalk_user": True,
                    "dingtalk_department": department,
                    "dingtalk_position": position,
                    "dingtalk_roles": []  # 可以根据需要进一步扩展
                }
                
                # 确保邮箱不为空
                if not email:
                    email = f"{userid}@dingtalk.local"
                
                # 根据手机号或邮箱查找现有用户（手机号优先）
                existing_user = None
                if mobile:
                    # 根据is_admin决定在哪个用户类型中查找
                    if is_admin:
                        # 在管理员用户中查找 (user_type="admin")
                        stmt_check_user_mobile = select(User).where(
                            User.phone == mobile,
                            User.user_type == "admin"
                        )
                    else:
                        # 在普通用户中查找 (user_type="crm")
                        stmt_check_user_mobile = select(User).where(
                            User.phone == mobile,
                            User.user_type == "crm"
                        )
                    
                    result_check_user_mobile = await db.execute(stmt_check_user_mobile)
                    existing_user = result_check_user_mobile.scalar_one_or_none()
                
                if not existing_user and email:
                    # 如果手机号没找到，再按邮箱查找
                    if is_admin:
                        # 在管理员用户中查找 (user_type="admin")
                        stmt_check_user_email = select(User).where(
                            User.email == email,
                            User.user_type == "admin"
                        )
                    else:
                        # 在普通用户中查找 (user_type="crm")
                        stmt_check_user_email = select(User).where(
                            User.email == email,
                            User.user_type == "crm"
                        )
                        
                    result_check_user_email = await db.execute(stmt_check_user_email)
                    existing_user = result_check_user_email.scalar_one_or_none()
                # if mobile:
                #     # 优先按手机号查找
                #     stmt_check_user_mobile = select(User).where(User.phone == mobile)
                #     result_check_user_mobile = await db.execute(stmt_check_user_mobile)
                #     existing_user = result_check_user_mobile.scalar_one_or_none()
                    
                #     if not existing_user:
                #         stmt_check_admin_mobile = select(User).where(User.phone == mobile)
                #         result_check_admin_mobile = await db.execute(stmt_check_admin_mobile)
                #         existing_user = result_check_admin_mobile.scalar_one_or_none()
                
                # if not existing_user and email:
                #     # 如果手机号没找到，再按邮箱查找
                #     stmt_check_user_email = select(User).where(User.email == email)
                #     result_check_user_email = await db.execute(stmt_check_user_email)
                #     existing_user = result_check_user_email.scalar_one_or_none()
                    
                #     if not existing_user:
                #         stmt_check_admin_email = select(User).where(User.email == email)
                #         result_check_admin_email = await db.execute(stmt_check_admin_email)
                #         existing_user = result_check_admin_email.scalar_one_or_none()
                
                # 如果找到现有用户，则关联钉钉账号
                if existing_user:
                    if not existing_user.dingtalk_id:
                        # 如果用户还没有钉钉ID，则关联
                        existing_user.dingtalk_id = userid
                        existing_user.username = name
                        existing_user.full_name = name
                        existing_user.phone = mobile or existing_user.phone  # 更新手机号（如果钉钉有提供）
                        existing_user.email = email if email else existing_user.email
                        existing_user.department_name = department
                        existing_user.position = position
                        existing_user.is_active = True
                        existing_user.extra_data = extra_data

                        await db.commit()
                        await db.refresh(existing_user)
                        return existing_user
                    else:
                        # 如果用户已经有钉钉ID，说明已经关联过钉钉账号
                        return existing_user
                
                # 如果是管理员用户
                if is_admin:
                    # 创建管理员用户，保持user_id为系统生成，仅设置dingtalk_id
                    admin_user = User(
                        user_id=self._generate_admin_user_id(),  # 系统生成的用户ID
                        dingtalk_id=userid,
                        username=name,
                        email=email,
                        hashed_password="",  # 钉钉登录用户不需要密码
                        full_name=name,
                        phone=mobile,  # 添加手机号
                        is_active=True,
                        user_type="admin",  # 设置用户类型为管理员
                        is_superuser=False,  # 默认不是超级管理员
                        department_name=department,  # 添加部门
                        position=position,  # 添加职位
                        extra_data=extra_data
                    )
                    db.add(admin_user)
                    await db.commit()
                    await db.refresh(admin_user)
                    return admin_user
                else:
                    # 检查是否已经存在相同用户名的普通用户
                    stmt_check_user = select(User).where(User.username == name)
                    result_check_user = await db.execute(stmt_check_user)
                    existing_user = result_check_user.scalar_one_or_none()

                    # 如果用户名已存在且不是钉钉用户，则更新该用户
                    if existing_user and not existing_user.dingtalk_id:
                        # 规则1: 如果用户存在，那么原有用户id不变，就把钉钉用户id添加到已有用户dingtalk_id字段中，
                        # 而用钉钉用户组织内的名字取代用户原有用户名；
                        existing_user.dingtalk_id = userid
                        existing_user.username = name
                        existing_user.full_name = name
                        existing_user.phone = mobile
                        existing_user.email = email if email else f"{userid}@dingtalk.local"
                        existing_user.department_name = department
                        existing_user.position = position
                        existing_user.is_active = True
                        existing_user.extra_data = extra_data

                        await db.commit()
                        await db.refresh(existing_user)
                        return existing_user
                    elif existing_user and existing_user.dingtalk_id:
                        # 如果是钉钉用户且用户名重复，则在用户名后添加时间戳
                        name = f"{name}_{int(datetime.utcnow().timestamp())}"

                    # 创建新普通用户，保持user_id为系统生成，仅设置dingtalk_id
                    user = User(
                        user_id=self._generate_user_id(),  # 系统生成的用户ID
                        dingtalk_id=userid,     # 使用钉钉userid映射到系统的dingtalk_id字段
                        username=name,          # 使用钉钉name作为登录用户名
                        email=email,
                        hashed_password="",     # 钉钉登录用户不需要密码
                        full_name=name,         # 使用钉钉name映射到系统的full_name字段
                        phone=mobile,           # 添加手机号
                        is_active=True,
                        user_type="crm",        # 设置用户类型为普通用户
                        is_superuser=False,     # 默认不是超级管理员
                        department_name=department,  # 添加部门
                        position=position,      # 添加职位
                        extra_data=extra_data
                    )
                    db.add(user)
                    await db.commit()
                    await db.refresh(user)
                    return user

        return None

    # 用于同步钉钉组织架构用户到CRM系统    
    async def sync_dingtalk_users(self, db: AsyncSession) -> Dict[str, Any]:
        """
        同步钉钉组织架构用户到CRM系统
        """
        try:
            # 获取钉钉部门列表
            access_token = await self.get_access_token()
            
            # 获取所有部门
            departments_url = "https://oapi.dingtalk.com/department/list"
            dept_params = {
                "access_token": access_token
            }
            
            dept_response = requests.get(departments_url, params=dept_params)
            dept_data = dept_response.json()
            
            if dept_data.get("errcode") != 0:
                raise Exception(f"获取钉钉部门列表失败: {dept_data}")
            
            departments = dept_data.get("department", [])
            
            # 统计信息
            stats = {
                "total_departments": len(departments),
                "processed_users": 0,
                "created_users": 0,
                "updated_users": 0,
                "failed_users": 0
            }
            
            # 遍历所有部门，获取用户列表
            for dept in departments:
                dept_id = dept.get("id")
                
                # 获取部门用户列表
                users_url = "https://oapi.dingtalk.com/user/listbypage"
                user_params = {
                    "access_token": access_token,
                    "department_id": dept_id,
                    "offset": 0,
                    "size": 100
                }
                
                while True:
                    user_response = requests.get(users_url, params=user_params)
                    user_data = user_response.json()
                    
                    if user_data.get("errcode") != 0:
                        break
                    
                    user_list = user_data.get("userlist", [])
                    
                    # 处理每个用户
                    for dingtalk_user in user_list:
                        userid = ""
                        try:
                            # 处理用户信息
                            userid = dingtalk_user.get("userid", "")
                            name = dingtalk_user.get("name", "")
                            email = dingtalk_user.get("email", "")
                            mobile = dingtalk_user.get("mobile", "")
                            position = dingtalk_user.get("position", "")
                            
                            # 部门信息
                            dept_ids = dingtalk_user.get("department", [])
                            department = ", ".join([str(d) for d in dept_ids]) if dept_ids else ""
                            
                            # 准备额外数据
                            extra_data = {
                                "is_dingtalk_user": True,
                                "dingtalk_department": department,
                                "dingtalk_position": position,
                            }
                            
                            # 检查用户是否已存在
                            stmt = select(User).where(User.dingtalk_id == userid)
                            result = await db.execute(stmt)
                            existing_user = result.scalar_one_or_none()
                            
                            if existing_user:
                                # 更新现有用户
                                existing_user.username = name
                                existing_user.full_name = name
                                setattr(existing_user, 'email', email if email else f"{userid}@dingtalk.local")
                                existing_user.phone = mobile
                                setattr(existing_user, 'department_name', department)
                                existing_user.position = position
                                setattr(existing_user, 'is_active', True)
                                setattr(existing_user, 'extra_data', extra_data)
                                stats["updated_users"] += 1
                            else:
                                if not email:
                                    email = f"{userid}@dingtalk.local"
                                
                                # 判断是否为管理员用户
                                is_admin = await self.is_admin_user(userid)
                                
                                user = User(
                                    user_id=self._generate_admin_user_id() if is_admin else self._generate_user_id(),
                                    dingtalk_id=userid,
                                    username=name,
                                    email=email,
                                    hashed_password="",
                                    full_name=name,
                                    phone=mobile,
                                    is_active=True,
                                    user_type="admin" if is_admin else "crm",
                                    is_superuser=False,
                                    department_name=department,
                                    position=position,
                                    extra_data=extra_data
                                )
                                db.add(user)
                                stats["created_users"] += 1
                            
                            stats["processed_users"] += 1
                            
                        except Exception as e:
                            stats["failed_users"] += 1
                            logger.error(f"处理钉钉用户 {userid} 失败: {str(e)}")
                    
                    # 检查是否有更多用户
                    if len(user_list) < 100:
                        break
                    else:
                        user_params["offset"] = int(user_params.get("offset", 0)) + 100
            
            await db.commit()
            return stats
            
        except Exception as e:
            await db.rollback()
            raise Exception(f"同步钉钉用户失败: {str(e)}")