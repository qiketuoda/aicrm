# 企业微信授权服务
"""
企业微信授权登录服务
"""
import requests
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.core.config import settings
from app.models import User
from typing import Optional, Dict, Any, Union,List
from datetime import datetime
import uuid
from app.utils.cache_manager import cache_manager
from app.utils.logger import get_logger


# 使用项目定义的日志服务
logger = get_logger(__name__)


class WeChatWorkService:
    """企业微信服务类"""
    
    def __init__(self):
        self.corp_id = settings.WECHAT_WORK_CORP_ID
        self.agent_id = settings.WECHAT_WORK_AGENT_ID
        self.secret = settings.WECHAT_WORK_SECRET
        self.redirect_uri = settings.WECHAT_WORK_REDIRECT_URI
    
    def get_authorize_url(self) -> str:
        """
        生成企业微信授权URL，使用snsapi_privateinfo以获取更多用户信息
        """
        from urllib.parse import quote
        redirect_uri_encoded = quote(self.redirect_uri, safe='')
        authorize_url = (
            f"https://open.weixin.qq.com/connect/oauth2/authorize"
            f"?appid={self.corp_id}"
            f"&redirect_uri={redirect_uri_encoded}"
            f"&response_type=code"
            # f"&scope=snsapi_base"  # 先使用基础授权范围进行测试
            f"&scope=snsapi_privateinfo"  # 改为snsapi_privateinfo以获取详细信息
            f"&agentid={self.agent_id}"
            f"&state=crm_login"
            f"#wechat_redirect"
        )
        return authorize_url
    
    async def get_access_token(self) -> str:
        """
        获取企业微信应用的access_token
        """
        url = "https://qyapi.weixin.qq.com/cgi-bin/gettoken"
        params = {
            "corpid": self.corp_id,
            "corpsecret": self.secret
        }
        
        try:
            response = requests.get(url, params=params, timeout=10)
            data = response.json()
            
            if data.get("errcode") == 0:
                return data.get("access_token")
            else:
                error_code = data.get("errcode")
                error_msg = data.get("errmsg")
                # 提供更详细的错误信息
                if error_code == 60020:
                    raise Exception(f"IP地址未授权，请将服务器IP {requests.get('https://httpbin.org/ip').json().get('origin')} 添加到企业微信IP白名单中")
                else:
                    raise Exception(f"获取access_token失败: 错误代码 {error_code}, 错误信息 {error_msg}")
        except requests.exceptions.RequestException as e:
            raise Exception(f"网络请求异常: {str(e)}")
        except Exception as e:
            raise Exception(f"获取access_token异常: {str(e)}")
        
    
    
    async def get_user_info(self, code: str) -> Dict[str, Any]:
        """
        根据授权码获取用户基本信息
        """
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/auth/getuserinfo"
            params = {
                "access_token": access_token,
                "code": code
            }
            
            response = requests.get(url, params=params)
            data = response.json()
            
            if data.get("errcode") == 0:
                return data
            else:
                raise Exception(f"获取用户信息失败: {data}")
        except Exception as e:
            raise Exception(f"获取用户信息异常: {str(e)}")
        
    #获取敏感信息的函数，包含手机号    
    async def get_user_detail_by_auth(self, user_ticket: str) -> Dict[str, Any]:
        """
        根据user_ticket获取用户详细信息（授权接口）
        用于获取当前登录用户详细信息，包括敏感信息
        """
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/auth/getuserdetail"
            params = {
                "access_token": access_token
            }
            
            # POST请求获取用户详细信息
            response = requests.post(url, params=params, json={"user_ticket": user_ticket})
            data = response.json()
            
            if data.get("errcode") == 0:
                return data
            else:
                raise Exception(f"获取用户详细信息失败: {data}")
        except Exception as e:
            raise Exception(f"获取用户详细信息异常: {str(e)}")
        
    #获取企微通讯录的函数，不含敏感信息，可以获取部门id和部门负责人字段
    async def get_user_detail(self, userid: str) -> Dict[str, Any]:
        """
        根据企微用户ID获取用户详细信息
        """
        # 检查userid长度是否超过企业微信限制
        if userid and len(userid) > 64:
            raise ValueError(f"企业微信用户ID长度不能超过64个字符，当前长度: {len(userid)}")
        
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/user/get"
            params = {
                "access_token": access_token,
                "userid": userid
            }
            
            response = requests.get(url, params=params)
            data = response.json()
            
            if data.get("errcode") == 0:
                return data
            else:
                raise Exception(f"获取用户详细信息失败: {data}")
        except Exception as e:
            raise Exception(f"获取用户详细信息异常: {str(e)}")
        
    async def get_agent_info(self) -> Dict[str, Any]:
        """
        获取应用信息，包括应用管理员列表
        """
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/agent/get"
            params = {
                "access_token": access_token,
                "agentid": self.agent_id
            }
            
            response = requests.get(url, params=params)
            data = response.json()
            
            if data.get("errcode") == 0:
                return data
            else:
                raise Exception(f"获取应用信息失败: {data}")
        except Exception as e:
            raise Exception(f"获取应用信息异常: {str(e)}")
        

    async def get_department_users(self, department_id: int = 1) -> Dict[str, Any]:
        """
        获取指定部门的用户列表
        """
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/user/list"
            params = {
                "access_token": access_token,
                "department_id": department_id,
                "fetch_child": 1  # 递归获取子部门成员
            }
            
            response = requests.get(url, params=params)
            data = response.json()
            
            if data.get("errcode") == 0:
                return data
            else:
                raise Exception(f"获取部门用户列表失败: {data}")
        except Exception as e:
            raise Exception(f"获取部门用户列表异常: {str(e)}")
        
    async def get_tag_list(self) -> Dict[str, Any]:
        """
        获取标签列表，通过自定义的“管理员”标签来判断当前授权用户是否是管理员
        https://developer.work.weixin.qq.com/document/path/90216
        """
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/tag/list"
            params = {
                "access_token": access_token
            }
            
            response = requests.get(url, params=params, timeout=10)
            data = response.json()
            
            if data.get("errcode") == 0:
                return data
            else:
                error_code = data.get("errcode")
                error_msg = data.get("errmsg")
                raise Exception(f"获取标签列表失败: 错误代码 {error_code}, 错误信息 {error_msg}")
        except requests.exceptions.RequestException as e:
            raise Exception(f"网络请求异常: {str(e)}")
        except Exception as e:
            raise Exception(f"获取标签列表异常: {str(e)}")
        
    async def get_tag_users(self, tag_id: int) -> Dict[str, Any]:
        """
        获取标签成员，通过自定义的“管理员”标签来判断当前授权用户是否是管理员
        https://developer.work.weixin.qq.com/document/path/90218
        """
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/tag/get"
            params = {
                "access_token": access_token,
                "tagid": tag_id
            }
            
            response = requests.get(url, params=params, timeout=10)
            data = response.json()
            
            if data.get("errcode") == 0:
                return data
            else:
                error_code = data.get("errcode")
                error_msg = data.get("errmsg")
                raise Exception(f"获取标签成员失败: 错误代码 {error_code}, 错误信息 {error_msg}")
        except requests.exceptions.RequestException as e:
            raise Exception(f"网络请求异常: {str(e)}")
        except Exception as e:
            raise Exception(f"获取标签成员异常: {str(e)}")
        
    async def _is_admin_user(self, user_detail: Dict[str, Any]) -> bool:
        """
        判断企业微信用户是否为管理员
        通过自定义标签"管理员"来识别管理员用户
        """
        try:
            # 获取用户ID
            user_id = user_detail.get("userid")
            if not user_id:
                return False
            
            # 获取标签列表
            tag_list_data = await self.get_tag_list()
            tag_list = tag_list_data.get("taglist", [])
            
            # 查找名为"管理员"的标签
            admin_tag_id = None
            for tag in tag_list:
                if tag.get("tagname") == "管理员":
                    admin_tag_id = tag.get("tagid")
                    break
            
            # 如果没有找到"管理员"标签，则默认不创建管理员用户
            if admin_tag_id is None:
                logger.warning("未找到名为'管理员'的标签，默认不创建管理员用户")
                return False
            
            # 获取标签成员列表
            tag_users_data = await self.get_tag_users(admin_tag_id)
            
            # 检查用户是否在管理员标签中
            userlist = tag_users_data.get("userlist", [])
            for user in userlist:
                if user.get("userid") == user_id:
                    return True
                    
        except Exception as e:
            logger.error(f"判断用户是否为管理员时出错: {str(e)}")
        
        return False
    
    async def _find_existing_user(self, db: AsyncSession, mobile: str, is_admin: bool) -> List[Union[User, User]]:
        """
        根据手机号查找系统中已存在的用户
        根据User用户数据模型中的user_type是admin ，还是crm参数决定在管理员用户还是普通用户中查找
        返回所有匹配的用户列表
        """
        if not mobile:
            return []
        
        # 根据is_admin参数决定在哪个用户类型中查找
        if is_admin:
            # 如果是管理员，只在管理员用户中查找 (user_type="admin")
            stmt = select(User).where(
                User.phone == mobile,
                User.user_type == "admin"
            )
            result = await db.execute(stmt)
            users = result.scalars().all()
            # 确保返回的都是User对象
            for user in users:
                if not isinstance(user, User):
                    raise Exception(f"Expected User object, got {type(user)}")
            return list(users)
        else:
            # 如果是普通用户，只在普通用户中查找 (user_type="crm")
            stmt = select(User).where(
                User.phone == mobile,
                User.user_type == "crm"
            )
            result = await db.execute(stmt)
            users = result.scalars().all()
            # 确保返回的都是User对象
            for user in users:
                if not isinstance(user, User):
                    raise Exception(f"Expected User object, got {type(user)}")
            return list(users)    
        # if is_admin:
        #     # 如果是管理员，只在管理员用户中查找
        #     admin_stmt = select(User).where(User.phone == mobile)
        #     admin_result = await db.execute(admin_stmt)
        #     admin_users = admin_result.scalars().all()
        #     # 确保返回的都是AdminUser对象
        #     for user in admin_users:
        #         if not isinstance(user, User):
        #             raise Exception(f"Expected AdminUser object, got {type(user)}")
        #     return list(admin_users)
        # else:
        #     # 如果是普通用户，只在普通用户中查找
        #     user_stmt = select(User).where(User.phone == mobile)
        #     user_result = await db.execute(user_stmt)
        #     users = user_result.scalars().all()
        #     # 确保返回的都是User对象
        #     for user in users:
        #         if not isinstance(user, User):
        #             raise Exception(f"Expected User object, got {type(user)}")
        #     return list(users)
        
    async def _check_phone_conflict(self, db: AsyncSession, phone: str, current_wechat_userid: Optional[str] = None) -> Optional[User]:
        """
        检查手机号是否与其他用户冲突
        :param db: 数据库会话
        :param phone: 要检查的手机号
        :param current_wechat_userid: 当前用户的企业微信ID，用于排除自己
        :return: 如果有冲突返回冲突的用户，否则返回None
        """
        stmt = select(User).where(User.phone == phone)
        if current_wechat_userid:
            stmt = stmt.where(User.wechat_work_id != current_wechat_userid)
        
        result = await db.execute(stmt)
        return result.scalar_one_or_none()


    def _generate_user_id(self) -> str:
        """生成系统用户ID"""
        return f"user_{uuid.uuid4().hex[:16]}"
    
    def _generate_admin_user_id(self) -> str:
        """生成管理员用户ID"""
        return f"admin_{uuid.uuid4().hex[:16]}"
    
    async def get_or_create_user(self, db: AsyncSession, wechat_user_info: Dict[str, Any]) -> Union[User, User]:
        """
        根据企业微信用户信息获取或创建系统用户
        改进规则：
        1. 企微用户id只映射到wechat_work_id，不映射到user_id
        2. 通过手机号匹配系统中已有的用户
        3. 根据用户是否为管理员创建对应类型的用户
        """
        logger.info(f"开始处理企业微信用户信息: {wechat_user_info}")
        # 首先从企微用户基本信息中提取用户id,赋值给过渡变量wechat_userid。方便后续传递
        wechat_userid = wechat_user_info.get("UserId") or wechat_user_info.get("userid") or wechat_user_info.get("userID")
        logger.info(f"提取的企业微信用户ID: {wechat_userid}")
        user_ticket = wechat_user_info.get("user_ticket")  # 获取user_ticket用于获取详细信息
        
        # 首先尝试通过wechat_work_id精确查找用户
        if wechat_userid:
            stmt = select(User).where(User.wechat_work_id == wechat_userid)
            result = await db.execute(stmt)
            user = result.scalar_one_or_none()
            
            if user:
                logger.info(f"通过wechat_work_id找到用户: {user.username}, 用户ID: {user.id}")
                return user
                
        # 获取用户详细信息
        user_detail = {}
        auth_user_detail = {}
        merged_user_detail = {}
        
        # 先通过通讯录接口获取基本信息
        if wechat_userid:
            try:
                user_detail = await self.get_user_detail(wechat_userid)
                logger.info(f"获取到企业微信用户基本信息: {user_detail}")
            except Exception as e:
                logger.error(f"获取企业微信用户基本信息失败: {e}")

        # 再通过授权接口获取敏感信息（包括手机号）
        if user_ticket:
            try:
                auth_user_detail = await self.get_user_detail_by_auth(user_ticket)
                logger.info(f"获取到企业微信用户敏感信息: {auth_user_detail}")
            except Exception as e:
                logger.error(f"获取企业微信用户敏感信息失败: {e}")
        # # 合并用户信息，auth_user_detail优先级更高
        # merged_user_detail.update(user_detail)
        # merged_user_detail.update(auth_user_detail)
        # if user_id:
        #     try:
        #         auth_user_detail = await self.get_auth_user_detail(user_id)
        #         logger.info(f"获取到企业微信认证用户详细信息: {auth_user_detail}")
        #     except Exception as e:
        #         logger.error(f"获取企业微信认证用户详细信息失败: {e}")
        
        # 合并用户信息，auth_user_detail优先级更高
        merged_user_detail.update(user_detail)
        merged_user_detail.update(auth_user_detail)
        
        userid = merged_user_detail.get("userid", wechat_userid)  # 企业微信用户ID
        name = merged_user_detail.get("name", "")  # 企业微信用户姓名
        email = merged_user_detail.get("email", "")
        mobile = merged_user_detail.get("mobile", "")
        department_ids = merged_user_detail.get("department", [])
        department = ", ".join([str(d) for d in department_ids]) if department_ids else ""
        position = merged_user_detail.get("position", "")
        is_leader_in_dept = merged_user_detail.get("is_leader_in_dept", [])
        
        # 判断是否为管理员用户
        is_admin = await self._is_admin_user(merged_user_detail) if merged_user_detail else False
        logger.info(f"企业微信用户 {userid} 是否为管理员: {is_admin}")
        
        # 尝试通过手机号匹配系统中已存在的用户
        # 根据用户是否为管理员优先在对应类型的用户中查找
        existing_users = await self._find_existing_user(db, mobile, is_admin)
        existing_user = existing_users[0] if existing_users else None
        logger.info(f"通过手机号 {mobile} 找到 {len(existing_users)} 个匹配用户")
        
        if existing_user:
            logger.info(f"通过手机号找到匹配用户: {existing_user.username}")
            # 检查用户是否已经关联了其他企业微信账户
            if getattr(existing_user, 'wechat_work_id') and existing_user.wechat_work_id != userid:
                logger.warning(f"用户 {existing_user.username} 已经关联了其他企业微信账户: {existing_user.wechat_work_id}")
            
            # 如果找到匹配的用户，更新其wechat_work_id
            setattr(existing_user, 'wechat_work_id', userid)
            logger.info(f"已将企业微信用户 {userid} 关联到用户 {existing_user.username}")
            
            # 更新用户信息
            existing_user.full_name = name
            if mobile:
                existing_user.phone = mobile
            setattr(existing_user, 'department_name', department)
            existing_user.position = position
            
            # 处理邮箱字段，如果为空则使用默认值
            if not getattr(existing_user, 'email') or existing_user.email.strip() == "":
                setattr(existing_user, 'email', f"{userid}@wechatwork.local" if userid else f"{name}@wechatwork.local")
            
            # 更新额外信息到extra_data字段
            extra_data = {
                "wechat_work_userid": userid,
                "wechat_work_name": name,
                "wechat_work_department": department_ids,
                "wechat_work_position": position,
                "wechat_work_is_leader_in_dept": is_leader_in_dept,
                "is_wechat_admin": is_admin  # 记录企业微信中的管理员身份
            }
            
            if getattr(existing_user, 'extra_data'):
                existing_user.extra_data.update(extra_data)
            else:
                setattr(existing_user, 'extra_data', extra_data)
            
            try:
                await db.commit()
                await db.refresh(existing_user)
            except Exception as e:
                await db.rollback()
                raise Exception(f"更新用户信息失败: {str(e)}")
            
            return existing_user
        
        # 如果手机号为空，且无法通过wechat_work_id找到用户，则不允许创建新用户
        if not mobile:
            raise Exception("无法通过手机号匹配到系统用户，且企业微信用户未提供手机号信息，无法创建新用户")
        
        
        # 创建新用户
        # 根据企业微信中的管理员身份设置CRM系统中的用户类型
        # 如果email为空，使用默认的占位符邮箱，避免唯一性约束问题
        effective_email = email if email else f"{userid}@wechatwork.local" if userid else f"{name}@wechatwork.local"
        user = User(
            user_id=self._generate_admin_user_id() if is_admin else self._generate_user_id(),
            wechat_work_id=userid,
            username=name,
            email=effective_email,# 使用处理后的email
            hashed_password="",  # 企业微信登录用户不需要密码
            full_name=name,
            phone=mobile,
            is_active=True,
            user_type="admin" if is_admin else "crm",  # 根据企业微信管理员身份设置用户类型
            is_superuser=False,  # 新创建的用户默认不是超级管理员
            department_name=department,
            position=position,
            extra_data={
                "wechat_work_userid": userid,
                "wechat_work_name": name,
                "wechat_work_department": department_ids,
                "wechat_work_position": position,
                "wechat_work_is_leader_in_dept": is_leader_in_dept,
                "is_wechat_admin": is_admin  # 记录企业微信中的管理员身份
            }
        )
        
        db.add(user)
        try:
            await db.commit()
            await db.refresh(user)
        except Exception as e:
            await db.rollback()
            raise Exception(f"创建用户失败: {str(e)}")
        
        logger.info(f"创建新的{'管理员' if is_admin else '普通'}用户: {user.username}")
        return user
        # logger.info(f"开始处理企业微信用户信息: {wechat_user_info}")
        # user_id = wechat_user_info.get("UserId") or wechat_user_info.get("userid") or wechat_user_info.get("userID")
        # logger.info(f"提取的企业微信用户ID: {user_id}") or wechat_user_info.get("UserId")
        # user_ticket = wechat_user_info.get("user_ticket")  # 获取user_ticket用于获取详细信息
        
        # # 首先尝试通过wechat_work_id精确查找用户（普通用户和管理员用户）
        # # 只有当user_id不为None时才执行查询
        # if user_id:
        #     user_stmt = select(User).where(User.wechat_work_id == user_id)
        #     user_result = await db.execute(user_stmt)
        #     users = user_result.scalars().all()
        #     user = users[0] if users else None
        #     logger.info(f"通过wechat_work_id '{user_id}' 查找普通用户，找到 {len(users)} 个结果")

        #     if user:
        #         # 确保返回的是User对象而不是其他类型
        #         if not isinstance(user, User):
        #             raise Exception(f"Expected User object, got {type(user)}")
        #         logger.info(f"通过wechat_work_id找到普通用户: {user.username}, 用户ID: {user.id}")
        #         return user
                
        #     admin_stmt = select(User).where(User.wechat_work_id == user_id)
        #     admin_result = await db.execute(admin_stmt)
        #     admin_users = admin_result.scalars().all()
        #     admin_user = admin_users[0] if admin_users else None
        #     logger.info(f"通过wechat_work_id '{user_id}' 查找管理员用户，找到 {len(admin_users)} 个结果")

        #     if admin_user:
        #         # 确保返回的是AdminUser对象而不是其他类型
        #         if not isinstance(admin_user, User):
        #             raise Exception(f"Expected AdminUser object, got {type(admin_user)}")
        #         logger.info(f"通过wechat_work_id找到管理员用户: {admin_user.username}, 用户ID: {admin_user.id}, 是否为超级管理员: {admin_user.is_superuser}")
        #         return admin_user   
        #     else:
        #         logger.info(f"通过wechat_work_id '{user_id}' 未找到任何用户，继续执行创建/关联逻辑")
        # else:
        #     logger.info("企业微信用户ID为空，跳过通过wechat_work_id查找用户步骤")

        # # 获取用户详细信息
        # user_detail = {}
        # auth_user_detail = {}
        
        # try:
        #     # 先通过通讯录接口获取用户基本信息
        #     user_detail = await self.get_user_detail(user_id)
        # except Exception as e:
        #     logger.warning(f"通过通讯录接口获取用户信息失败: {str(e)}")
            
        # try:
        #     # 如果有user_ticket，再通过授权接口获取用户详细信息（包括敏感信息）
        #     if user_ticket:
        #         auth_user_detail = await self.get_user_detail_by_auth(user_ticket)
        # except Exception as e:
        #     logger.warning(f"通过授权接口获取用户详细信息失败: {str(e)}")
        
        # # 合并两个接口获取的用户信息，授权接口的信息优先级更高
        # merged_user_detail = {**user_detail, **auth_user_detail}
        # if auth_user_detail:
        #     # 确保敏感信息被正确合并
        #     merged_user_detail.update(auth_user_detail)
        
        # userid = merged_user_detail.get("userid", user_id)  # 企业微信用户ID
        # name = merged_user_detail.get("name", "")  # 企业微信用户姓名
        # email = merged_user_detail.get("email", "")
        # mobile = merged_user_detail.get("mobile", "")
        # department_ids = merged_user_detail.get("department", [])
        # department = ", ".join([str(d) for d in department_ids]) if department_ids else ""
        # position = merged_user_detail.get("position", "")
        # is_leader_in_dept = merged_user_detail.get("is_leader_in_dept", [])
        
        # # 判断是否为管理员用户
        # is_admin = await self._is_admin_user(merged_user_detail) if merged_user_detail else False
        # logger.info(f"企业微信用户 {userid} 是否为管理员: {is_admin}")
        
        # # 尝试通过手机号匹配系统中已存在的用户(去掉邮箱匹配逻辑)
        # # 根据用户是否为管理员优先在对应类型的用户中查找
        # existing_users = await self._find_existing_user(db, mobile, is_admin)
        # existing_user = existing_users[0] if existing_users else None
        # logger.info(f"通过手机号 {mobile} 找到 {len(existing_users)} 个匹配用户")
        
        # # 确保existing_user是正确类型的对象或None
        # if existing_user is not None and not isinstance(existing_user, (User, User)):
        #     raise Exception(f"Expected User or AdminUser object, got {type(existing_user)}")
        
        # if existing_user:
        #     logger.info(f"通过手机号找到匹配用户: {existing_user.username}, 用户类型: {type(existing_user).__name__}")
        #     # 检查用户是否已经关联了其他企业微信账户
        #     if existing_user.wechat_work_id and existing_user.wechat_work_id != userid:
        #         logger.warning(f"用户 {existing_user.username} 已经关联了其他企业微信账户: {existing_user.wechat_work_id}")
            
        #     # 如果找到匹配的用户，更新其wechat_work_id
        #     existing_user.wechat_work_id = userid
        #     logger.info(f"已将企业微信用户 {userid} 关联到用户 {existing_user.username}")
            
        #     # 更新用户信息
        #     if hasattr(existing_user, 'full_name'):
        #         existing_user.full_name = name
        #     if hasattr(existing_user, 'phone') and mobile:
        #         existing_user.phone = mobile
        #     if hasattr(existing_user, 'department_name'):
        #         existing_user.department_name = department
        #     if hasattr(existing_user, 'position'):
        #         existing_user.position = position
            
        #     # 更新额外信息到extra_data字段
        #     extra_data = {
        #         "wechat_work_userid": userid,
        #         "wechat_work_name": name,
        #         "wechat_work_department": department_ids,
        #         "wechat_work_position": position,
        #         "wechat_work_is_leader_in_dept": is_leader_in_dept
        #     }
            
        #     if hasattr(existing_user, 'extra_data') and existing_user.extra_data:
        #         existing_user.extra_data.update(extra_data)
        #     elif hasattr(existing_user, 'extra_data'):
        #         existing_user.extra_data = extra_data
            
        #     try:
        #         await db.commit()
        #         await db.refresh(existing_user)
        #     except Exception as e:
        #         await db.rollback()
        #         raise Exception(f"更新用户信息失败: {str(e)}")
        #     # 确保返回的是正确类型的对象
        #     if not isinstance(existing_user, (User, User)):
        #         raise Exception(f"Expected User or AdminUser object after refresh, got {type(existing_user)}")
            
        #     return existing_user
        
        # # 如果手机号为空，且无法通过wechat_work_id找到用户，则不允许创建新用户
        # if not mobile:
        #     raise Exception("无法通过手机号匹配到系统用户，且企业微信用户未提供手机号信息，无法创建新用户")
        
        # # 创建新用户
        # if is_admin:
        #     # 创建管理员用户
        #     admin_user = User(
        #         user_id=self._generate_admin_user_id(),  # 系统生成的用户ID
        #         wechat_work_id=userid,  # 企业微信用户ID只映射到wechat_work_id
        #         username=name,  # 使用企业微信name作为登录用户名
        #         email=email,
        #         hashed_password="",  # 企业微信登录用户不需要密码
        #         full_name=name,  # 使用企业微信name映射到系统的full_name字段
        #         phone=mobile,
        #         is_active=True,
        #         user_type="admin",  # 设置用户类型为管理员
        #         is_superuser=False,  # 新创建的管理员用户默认不是超级管理员
        #         department_id=None,  # 不设置department_id，避免外键约束错误
        #         department_name=department,
        #         position=position,
        #         extra_data={
        #             "wechat_work_userid": userid,
        #             "wechat_work_name": name,
        #             "wechat_work_department": department_ids,
        #             "wechat_work_position": position,
        #             "wechat_work_is_leader_in_dept": is_leader_in_dept
        #         }
        #     )
        #     db.add(admin_user)
        #     try:
        #         await db.commit()
        #         await db.refresh(admin_user)
        #     except Exception as e:
        #         await db.rollback()
        #         raise Exception(f"创建管理员用户失败: {str(e)}")
            
        #     # 确保返回的是AdminUser对象
        #     if not isinstance(admin_user, User):
        #         raise Exception(f"Expected AdminUser object after creation, got {type(admin_user)}")
            
        #     logger.info(f"创建新的管理员用户: {admin_user.username}")
        #     return admin_user
        # else:
        #     # 创建普通用户
        #     user = User(
        #         user_id=self._generate_user_id(),  # 系统生成的用户ID
        #         wechat_work_id=userid,  # 企业微信用户ID只映射到wechat_work_id
        #         username=name,  # 使用企业微信name作为登录用户名
        #         email=email,
        #         hashed_password="",  # 企业微信登录用户不需要密码
        #         full_name=name,  # 使用企业微信name映射到系统的full_name字段
        #         phone=mobile,
        #         is_active=True,
        #         user_type="crm",  # 设置用户类型为普通用户
        #         is_superuser=False,  # 新创建的用户默认不是超级管理员
        #         department_id=None,  # 不设置department_id，避免外键约束错误
        #         department_name=department,
        #         position=position,
        #         extra_data={
        #             "wechat_work_userid": userid,
        #             "wechat_work_name": name,
        #             "wechat_work_department": department_ids,
        #             "wechat_work_position": position,
        #             "wechat_work_is_leader_in_dept": is_leader_in_dept
        #         }
        #     )
        #     db.add(user)
        #     try:
        #         await db.commit()
        #         await db.refresh(user)
        #     except Exception as e:
        #         await db.rollback()
        #         raise Exception(f"创建普通用户失败: {str(e)}")
            
        #     # 确保返回的是User对象
        #     if not isinstance(user, User):
        #         raise Exception(f"Expected User object after creation, got {type(user)}")
            
        #     logger.info(f"创建新的普通用户: {user.username}")
        #     return user
        
    
    async def sync_wechat_work_users(self, db: AsyncSession) -> Dict[str, Any]:
        """
        同步企业微信组织架构用户到CRM系统
        """
        try:
            # 获取企业微信access_token
            access_token = await self.get_access_token()
            
            # 获取所有部门
            departments_url = "https://qyapi.weixin.qq.com/cgi-bin/department/list"
            dept_params = {
                "access_token": access_token
            }
            
            dept_response = requests.get(departments_url, params=dept_params)
            dept_data = dept_response.json()
            
            if dept_data.get("errcode") != 0:
                raise Exception(f"获取企业微信部门列表失败: {dept_data}")
            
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
                users_url = "https://qyapi.weixin.qq.com/cgi-bin/user/list"
                user_params = {
                    "access_token": access_token,
                    "department_id": dept_id,
                    "fetch_child": 0
                }
                
                user_response = requests.get(users_url, params=user_params)
                user_data = user_response.json()
                
                if user_data.get("errcode") != 0:
                    continue
                
                user_list = user_data.get("userlist", [])
                
                # 处理每个用户
                userid = ""
                for wechat_user in user_list:
                    try:
                        # 处理用户信息
                        userid = wechat_user.get("userid", "")
                        name = wechat_user.get("name", "")
                        email = wechat_user.get("email", "")
                        mobile = wechat_user.get("mobile", "")
                        position = wechat_user.get("position", "")
                        
                        # 部门信息
                        dept_ids = wechat_user.get("department", [])
                        department = ", ".join([str(d) for d in dept_ids]) if dept_ids else ""
                        
                        # 准备额外数据
                        extra_data = {
                            "is_wechat_work_user": True,
                            "wechat_work_department": department,
                            "wechat_work_position": position,
                        }
                        
                        # 检查用户是否已存在
                        stmt = select(User).where(User.wechat_work_id == userid)
                        result = await db.execute(stmt)
                        existing_user = result.scalar_one_or_none()  # pyright: ignore[reportOptionalMemberAccess]

                        
                        if existing_user:
                            # 更新现有用户
                            existing_user.username = name
                            existing_user.full_name = name
                            setattr(existing_user, 'email', email if email else f"{userid}@wechatwork.local")
                            existing_user.phone = mobile
                            setattr(existing_user, 'department_name', department)
                            existing_user.position = position
                            setattr(existing_user, 'is_active', True)
                            setattr(existing_user, 'extra_data', extra_data)
                            stats["updated_users"] += 1
                        else:
                            # 创建新用户
                            # if not email:
                            #     email = f"{userid}@wechatwork.local"
                            
                            user = User(
                                wechat_work_id=userid,
                                username=name,
                                email=email,
                                hashed_password="",
                                full_name=name,
                                phone=mobile,
                                is_active=True,
                                department_name=department,
                                position=position,
                                extra_data=extra_data
                            )
                            db.add(user)
                            stats["created_users"] += 1
                        
                        stats["processed_users"] += 1
                        
                    except Exception as e:
                        stats["failed_users"] += 1
                        logger.error(f"处理企业微信用户 {userid} 失败: {str(e)}")
            
            await db.commit()
            return stats
            
        except Exception as e:
            await db.rollback()
            raise Exception(f"同步企业微信用户失败: {str(e)}")
        
    def get_qrconnect_url(self) -> str:
        """
        生成企业微信扫码登录URL
        """
        from urllib.parse import quote
        redirect_uri_encoded = quote(self.redirect_uri, safe='')
        qrconnect_url = (
            f"https://open.work.weixin.qq.com/wwopen/sso/qrConnect"
            f"?appid={self.corp_id}"
            f"&agentid={self.agent_id}"
            f"&redirect_uri={redirect_uri_encoded}"
            f"&state=wechat_qr_login"
            f"&usertype=member"  # 添加用户类型参数
        )
        logger.info(f"生成企业微信二维码登录URL: {qrconnect_url}")
        return qrconnect_url
    
    async def get_jsapi_ticket(self) -> str:
        """
        获取企业微信JSAPI Ticket
        """
        cache_key = f"wechat_jsapi_ticket_{self.corp_id}_{self.agent_id}"
        
        # 先尝试从缓存获取
        cached_ticket = cache_manager.get(cache_key)
        if cached_ticket:
            return cached_ticket
        
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/get_jsapi_ticket"
            params = {
                "access_token": access_token
            }
            
            response = requests.get(url, params=params, timeout=10)
            data = response.json()
            
            if data.get("errcode") == 0:
                ticket = data.get("ticket")
                expires_in = data.get("expires_in", 7200)
                
                # 缓存ticket，提前5分钟过期
                cache_manager.set(cache_key, ticket, expires_in - 300)
                return ticket
            else:
                error_code = data.get("errcode")
                error_msg = data.get("errmsg")
                raise Exception(f"获取jsapi_ticket失败: 错误代码 {error_code}, 错误信息 {error_msg}")
        except requests.exceptions.RequestException as e:
            raise Exception(f"网络请求异常: {str(e)}")
        except Exception as e:
            raise Exception(f"获取jsapi_ticket异常: {str(e)}")
    
    async def get_agent_jsapi_ticket(self) -> str:
        """
        获取企业微信应用JSAPI Ticket
        """
        cache_key = f"wechat_agent_jsapi_ticket_{self.corp_id}_{self.agent_id}"
        
        # 先尝试从缓存获取
        cached_ticket = cache_manager.get(cache_key)
        if cached_ticket:
            return cached_ticket
        
        try:
            access_token = await self.get_access_token()
            url = "https://qyapi.weixin.qq.com/cgi-bin/ticket/get"
            params = {
                "access_token": access_token,
                "type": "agent_config"
            }
            
            response = requests.get(url, params=params, timeout=10)
            data = response.json()
            
            if data.get("errcode") == 0:
                ticket = data.get("ticket")
                expires_in = data.get("expires_in", 7200)
                
                # 缓存ticket，提前5分钟过期
                cache_manager.set(cache_key, ticket, expires_in - 300)
                return ticket
            else:
                error_code = data.get("errcode")
                error_msg = data.get("errmsg")
                raise Exception(f"获取agent_jsapi_ticket失败: 错误代码 {error_code}, 错误信息 {error_msg}")
        except requests.exceptions.RequestException as e:
            raise Exception(f"网络请求异常: {str(e)}")
        except Exception as e:
            raise Exception(f"获取agent_jsapi_ticket异常: {str(e)}")
    
    async def generate_js_sdk_signature(self, url: str, use_agent_ticket: bool = False) -> Dict[str, Any]:
        """
        生成JS-SDK签名
        :param url: 当前页面URL
        :param use_agent_ticket: 是否使用应用ticket
        :return: 签名配置
        """
        import hashlib
        import time
        import random
        import string
        
        try:
            logger.info(f"========== 开始生成签名 ==========")
            logger.info(f"接收到的URL: {url}")
            logger.info(f"使用应用ticket: {use_agent_ticket}")
            
            if use_agent_ticket:
                ticket = await self.get_agent_jsapi_ticket()
                logger.info(f"获取到应用ticket: {ticket[:20]}...")
            else:
                ticket = await self.get_jsapi_ticket()
                logger.info(f"获取到企业ticket: {ticket[:20]}...")
            
            # 生成随机字符串
            nonce_str = ''.join(random.choices(string.ascii_letters + string.digits, k=16))
            logger.info(f"随机字符串: {nonce_str}")
            
            # 生成时间戳
            timestamp = int(time.time())
            logger.info(f"时间戳: {timestamp}")
            
            # 构造签名原始字符串
            # 注意：url需要是完整的当前页面URL，不包含#后面的部分
            original_url = url
            # 清理URL：去掉空格、反引号、引号等多余字符
            url = url.strip().strip('`').strip("'")
            if '#' in url:
                url = url.split('#')[0]
            logger.info(f"处理后的URL: {url}")
            
            sign_string = f"jsapi_ticket={ticket}&noncestr={nonce_str}&timestamp={timestamp}&url={url}"
            logger.info(f"签名原始字符串: {sign_string}")
            
            # 生成SHA1签名
            signature = hashlib.sha1(sign_string.encode('utf-8')).hexdigest()
            logger.info(f"生成的签名: {signature}")
            logger.info(f"========== 签名生成完成 ==========")
            
            return {
                "appId": self.corp_id,
                "timestamp": timestamp,
                "nonceStr": nonce_str,
                "signature": signature,
                "agentId": self.agent_id,  # 保持原样，兼容字符串和数字
                "agent_id": int(self.agent_id) if self.agent_id else None,  # 同时提供数字格式
                "debug_info": {
                    "original_url": original_url,
                    "processed_url": url,
                    "use_agent_ticket": use_agent_ticket
                }
            }
        except Exception as e:
            logger.error(f"生成JS-SDK签名失败: {str(e)}")
            raise Exception(f"生成JS-SDK签名失败: {str(e)}")
        



