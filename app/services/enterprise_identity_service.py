"""
企业身份映射服务
==========

提供 TRAE 企业版和 Workbuddy(CodeBuddy) 企业版用户身份
与 CRM 用户的自动映射功能。

核心功能:
- 通过手机号/邮箱自动匹配企业用户到CRM用户
- 通过企业ID匹配用户身份
- 手动绑定/解绑企业身份
- 批量导入企业用户并绑定身份
- OIDC用户信息回调处理（Workbuddy）
- TRAE企业版API调用（用户同步）
"""

from __future__ import annotations
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import Optional, Dict, Any, List, Tuple
from app.models.users import User
from app.utils.logger import get_logger
import httpx
import json

logger = get_logger(__name__)


class EnterprisePlatform:
    """企业平台枚举"""
    TRAE = "trae"
    WORKBUDDY = "codebuddy"  # CodeBuddy = Workbuddy


class EnterpriseIdentityService:
    """企业身份映射服务"""

    @staticmethod
    async def find_user_by_trae_id(
        db: AsyncSession,
        trae_enterprise_id: str
    ) -> Optional[User]:
        """根据TRAE企业用户ID查找CRM用户"""
        stmt = select(User).where(User.trae_enterprise_id == trae_enterprise_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def find_user_by_trae_email(
        db: AsyncSession,
        trae_enterprise_email: str
    ) -> Optional[User]:
        """根据TRAE企业邮箱查找CRM用户"""
        # 优先匹配trae_enterprise_email字段
        stmt = select(User).where(User.trae_enterprise_email == trae_enterprise_email)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if user is not None:
            return user

        # 如果没找到，尝试匹配主邮箱字段
        stmt = select(User).where(User.email == trae_enterprise_email)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def find_user_by_codebuddy_id(
        db: AsyncSession,
        codebuddy_enterprise_id: str
    ) -> Optional[User]:
        """根据Workbuddy企业用户ID查找CRM用户"""
        stmt = select(User).where(User.codebuddy_enterprise_id == codebuddy_enterprise_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def find_user_by_codebuddy_email(
        db: AsyncSession,
        codebuddy_enterprise_email: str
    ) -> Optional[User]:
        """根据Workbuddy企业邮箱查找CRM用户"""
        # 优先匹配codebuddy_enterprise_email字段
        stmt = select(User).where(User.codebuddy_enterprise_email == codebuddy_enterprise_email)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if user is not None:
            return user

        # 如果没找到，尝试匹配主邮箱字段
        stmt = select(User).where(User.email == codebuddy_enterprise_email)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def find_user_by_phone(
        db: AsyncSession,
        phone: str
    ) -> Optional[User]:
        """根据手机号查找CRM用户"""
        stmt = select(User).where(User.phone == phone)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def find_user_by_phone_or_email(
        db: AsyncSession,
        phone: Optional[str] = None,
        email: Optional[str] = None
    ) -> Optional[User]:
        """
        根据手机号或邮箱查找CRM用户

        匹配优先级:
        1. 手机号精确匹配（国内常用，手机号唯一性高）
        2. 邮箱精确匹配（兜底方案）
        """
        user = None

        # 1. 先按手机号匹配（国内默认使用手机号）
        if phone:
            phone_clean = phone.strip().replace(" ", "").replace("-", "")
            user = await EnterpriseIdentityService.find_user_by_phone(db, phone_clean)

        # 2. 手机号未匹配到，按邮箱匹配
        if user is None and email:
            stmt = select(User).where(User.email == email.strip())
            result = await db.execute(stmt)
            user = result.scalar_one_or_none()

        return user

    @staticmethod
    async def bind_trae_identity(
        db: AsyncSession,
        crm_user_id: int,
        trae_enterprise_id: str,
        trae_enterprise_email: str
    ) -> Optional[User]:
        """
        将TRAE企业身份绑定到CRM用户

        返回: 绑定成功返回User对象，失败返回None
        """
        stmt = select(User).where(User.id == crm_user_id)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if user is None:
            return None
        # 检查ID是否已被其他用户绑定
        existing = await EnterpriseIdentityService.find_user_by_trae_id(
            db, trae_enterprise_id
        )
        if existing is not None and getattr(existing, 'id') != crm_user_id:
            # ID已被绑定，无法重复绑定
            logger.warning(
                f"TRAE企业ID {trae_enterprise_id} 已被用户 {existing.id} 绑定，"
                f"无法绑定到用户 {crm_user_id}"
            )
            return None

        setattr(user, 'trae_enterprise_id', trae_enterprise_id)
        setattr(user, 'trae_enterprise_email', trae_enterprise_email)

        await db.commit()
        await db.refresh(user)

        logger.info(
            f"TRAE企业身份绑定成功: CRM用户ID={crm_user_id}, "
            f"TRAE企业ID={trae_enterprise_id}, 邮箱={trae_enterprise_email}"
        )
        return user

    @staticmethod
    async def bind_codebuddy_identity(
        db: AsyncSession,
        crm_user_id: int,
        codebuddy_enterprise_id: str,
        codebuddy_enterprise_email: str
    ) -> Optional[User]:
        """
        将Workbuddy企业身份绑定到CRM用户

        返回: 绑定成功返回User对象，失败返回None
        """
        stmt = select(User).where(User.id == crm_user_id)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if user is None:
            return None
        # 检查ID是否已被其他用户绑定
        existing = await EnterpriseIdentityService.find_user_by_codebuddy_id(
            db, codebuddy_enterprise_id
        )
        if existing is not None and getattr(existing, 'id') != crm_user_id:
            logger.warning(
                f"Workbuddy企业ID {codebuddy_enterprise_id} 已被用户 {existing.id} 绑定，"
                f"无法绑定到用户 {crm_user_id}"
            )
            return None

        setattr(user, 'codebuddy_enterprise_id', codebuddy_enterprise_id)
        setattr(user, 'codebuddy_enterprise_email', codebuddy_enterprise_email)

        await db.commit()
        await db.refresh(user)

        logger.info(
            f"Workbuddy企业身份绑定成功: CRM用户ID={crm_user_id}, "
            f"CodeBuddy企业ID={codebuddy_enterprise_id}, 邮箱={codebuddy_enterprise_email}"
        )
        return user

    @staticmethod
    async def unbind_trae_identity(
        db: AsyncSession,
        crm_user_id: int
    ) -> bool:
        """解除TRAE企业身份绑定"""
        stmt = select(User).where(User.id == crm_user_id)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if not user:
            return False

        setattr(user, 'trae_enterprise_id', None)
        setattr(user, 'trae_enterprise_email', None)

        await db.commit()
        logger.info(f"TRAE企业身份解除绑定: CRM用户ID={crm_user_id}")
        return True

    @staticmethod
    async def unbind_codebuddy_identity(
        db: AsyncSession,
        crm_user_id: int
    ) -> bool:
        """解除Workbuddy企业身份绑定"""
        stmt = select(User).where(User.id == crm_user_id)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if not user:
            return False

        setattr(user, 'codebuddy_enterprise_id', None)
        setattr(user, 'codebuddy_enterprise_email', None)

        await db.commit()
        logger.info(f"Workbuddy企业身份解除绑定: CRM用户ID={crm_user_id}")
        return True

    @staticmethod
    async def auto_resolve_enterprise_user(
        db: AsyncSession,
        platform: str,
        enterprise_email: Optional[str] = None,
        enterprise_id: Optional[str] = None
    ) -> Optional[User]:
        """
        自动解析企业用户身份

        优先级:
        1. 企业ID精确匹配
        2. 企业邮箱精确匹配
        3. 如果未找到，返回None（需要管理员手动绑定）

        Args:
            platform: "trae" 或 "codebuddy"
            enterprise_email: 企业用户邮箱
            enterprise_id: 企业用户ID

        Returns:
            解析成功返回CRM User对象，失败返回None
        """
        user = None

        if platform == EnterprisePlatform.TRAE:
            if enterprise_id:
                user = await EnterpriseIdentityService.find_user_by_trae_id(
                    db, enterprise_id
                )
            if user is None and enterprise_email:
                user = await EnterpriseIdentityService.find_user_by_trae_email(
                    db, enterprise_email
                )

        elif platform == EnterprisePlatform.WORKBUDDY:
            if enterprise_id:
                user = await EnterpriseIdentityService.find_user_by_codebuddy_id(
                    db, enterprise_id
                )
            if user is None and enterprise_email:
                user = await EnterpriseIdentityService.find_user_by_codebuddy_email(
                    db, enterprise_email
                )

        if user is not None and bool(getattr(user, 'is_active')):
            logger.info(
                f"企业用户自动解析成功: 平台={platform}, "
                f"邮箱={enterprise_email}, 匹配CRM用户ID={user.id}"
            )
            return user

        if user is not None and not bool(getattr(user, 'is_active')):
            logger.warning(
                f"企业用户自动解析失败: 匹配到的用户已被禁用, "
                f"平台={platform}, 邮箱={enterprise_email}"
            )
            return None

        logger.warning(
            f"企业用户自动解析失败: 未找到匹配的CRM用户, "
            f"平台={platform}, 邮箱={enterprise_email}"
        )
        return None

    @staticmethod
    async def get_codebuddy_access_token(
        client_id: str,
        client_secret: str,
        code: str,
        redirect_uri: str
    ) -> Optional[Dict[str, Any]]:
        """
        Workbuddy OIDC: 通过授权码获取访问令牌

        API文档: https://www.codebuddy.cn/apiDocs/open-platform.html#%E6%96%B9%E6%A1%88-b%E7%94%A8%E6%88%B7%E6%8E%88%E6%9D%83authorization-code-oidc
        """
        token_url = "https://copilot.tencent.com/oauth2/token"

        data = {
            "grant_type": "authorization_code",
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
            "redirect_uri": redirect_uri
        }

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    token_url,
                    data=data,
                    headers={
                        "Content-Type": "application/x-www-form-urlencoded"
                    }
                )

                if response.status_code == 200:
                    result = response.json()
                    logger.info("CodeBuddy获取访问令牌成功")
                    return result
                else:
                    logger.error(
                        f"CodeBuddy获取访问令牌失败: "
                        f"status={response.status_code}, response={response.text}"
                    )
                    return None
        except Exception as e:
            logger.error(f"CodeBuddy获取访问令牌异常: {str(e)}", exc_info=True)
            return None

    @staticmethod
    async def get_codebuddy_userinfo(
        access_token: str
    ) -> Optional[Dict[str, Any]]:
        """
        Workbuddy OIDC: 获取用户信息
        """
        userinfo_url = "https://copilot.tencent.com/oauth2/userinfo"

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    userinfo_url,
                    headers={
                        "Authorization": f"Bearer {access_token}",
                        "Content-Type": "application/json"
                    }
                )

                if response.status_code == 200:
                    userinfo = response.json()
                    logger.info(
                        f"CodeBuddy获取用户信息成功: "
                        f"openid={userinfo.get('openid')}, email={userinfo.get('email')}"
                    )
                    return userinfo
                else:
                    logger.error(
                        f"CodeBuddy获取用户信息失败: "
                        f"status={response.status_code}, response={response.text}"
                    )
                    return None
        except Exception as e:
            logger.error(f"CodeBuddy获取用户信息异常: {str(e)}", exc_info=True)
            return None

    @staticmethod
    async def get_trae_access_token(
        app_id: str,
        app_secret: str,
        trae_api_domain: str = "https://api.enterprise.trae.cn"
    ) -> Optional[Dict[str, Any]]:
        """
        TRAE企业版: 获取应用访问令牌

        API文档: https://docs.trae.cn/enterprise_authentication
        """
        token_url = f"{trae_api_domain.rstrip('/')}/openapi/v1/auth/token"

        data = {
            "app_id": app_id,
            "app_secret": app_secret
        }

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    token_url,
                    json=data,
                    headers={
                        "Content-Type": "application/json"
                    }
                )

                if response.status_code == 200:
                    result = response.json()
                    logger.info("TRAE获取访问令牌成功")
                    return result
                else:
                    logger.error(
                        f"TRAE获取访问令牌失败: "
                        f"status={response.status_code}, response={response.text}"
                    )
                    return None
        except Exception as e:
            logger.error(f"TRAE获取访问令牌异常: {str(e)}", exc_info=True)
            return None

    @staticmethod
    async def get_trae_users(
        access_token: str,
        trae_api_domain: str = "https://api.enterprise.trae.cn"
    ) -> Optional[List[Dict[str, Any]]]:
        """
        TRAE企业版: 获取企业成员列表

        用于企业管理员批量同步用户信息
        """
        url = f"{trae_api_domain.rstrip('/')}/openapi/v1/users"

        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    url,
                    headers={
                        "Authorization": f"Bearer {access_token}",
                        "Content-Type": "application/json"
                    }
                )

                if response.status_code == 200:
                    result = response.json()
                    users = result.get("data", {}).get("users", [])
                    logger.info(f"TRAE获取用户列表成功: 共{len(users)}个用户")
                    return users
                else:
                    logger.error(
                        f"TRAE获取用户列表失败: "
                        f"status={response.status_code}, response={response.text}"
                    )
                    return None
        except Exception as e:
            logger.error(f"TRAE获取用户列表异常: {str(e)}", exc_info=True)
            return None

    # ============================================================
    # 批量导入方法
    # ============================================================

    @staticmethod
    def get_import_template_fields() -> List[Dict[str, Any]]:
        """
        获取企业用户批量导入模板字段定义

        返回的字段列表，用于前端生成导入模板（CSV/Excel）。

        导入逻辑：
        - 国内默认以手机号为主匹配键，邮箱为备用匹配键
        - 系统根据手机号查找CRM用户，找到则绑定企业身份
        - 未找到则记录为导入失败
        """
        return [
            {"field": "platform", "display_name": "企业平台", "required": True,
             "description": "trae 或 codebuddy"},
            {"field": "enterprise_user_id", "display_name": "企业用户ID", "required": True,
             "description": "TRAE/Workbuddy企业版中的用户唯一标识"},
            {"field": "enterprise_email", "display_name": "企业邮箱", "required": False,
             "description": "TRAE/Workbuddy企业版中的用户邮箱"},
            {"field": "phone", "display_name": "手机号", "required": False,
             "description": "CRM用户手机号，用于匹配（国内默认主匹配键）"},
            {"field": "email", "display_name": "邮箱", "required": False,
             "description": "CRM用户邮箱，用于匹配（当手机号匹配不到时使用）"},
        ]

    @staticmethod
    def get_import_template_download() -> List[List[str]]:
        """
        获取企业用户导入模板下载数据（CSV格式）

        Returns:
            [header_row, example_row]
        """
        fields = EnterpriseIdentityService.get_import_template_fields()
        header = [f["display_name"] for f in fields]
        example = [
            "trae",                               # 企业平台
            "trae_user_abc123",                    # 企业用户ID
            "zhangsan@company.com",                # 企业邮箱
            "13800138000",                         # 手机号（匹配主键）
            "zhangsan@company.com",                # 邮箱（备用匹配）
        ]
        return [header, example]

    @staticmethod
    async def batch_import_enterprise_users(
        db: AsyncSession,
        rows: List[Dict[str, Any]],
        admin_user_id: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        批量导入企业用户身份绑定

        导入流程:
        1. 遍历每一行数据
        2. 按手机号（优先）或邮箱查找CRM用户
        3. 找到则绑定企业身份，未找到则记录失败
        4. 返回导入结果统计

        Args:
            db: 数据库会话
            rows: 导入数据行列表，每行包含:
                - platform: 企业平台 (trae/codebuddy)
                - enterprise_user_id: 企业用户ID
                - enterprise_email: 企业邮箱
                - phone: 手机号（匹配主键）
                - email: 邮箱（备用匹配）
            admin_user_id: 执行导入操作的管理员用户ID

        Returns:
            {
                "total": 总行数,
                "success": 成功绑定数,
                "failed": 失败数,
                "errors": [错误详情列表]
            }
        """
        total = len(rows)
        success = 0
        failed = 0
        errors = []

        for idx, row in enumerate(rows):
            row_num = idx + 2  # +2 因为Excel有表头
            platform = (row.get("platform") or "").strip().lower()
            enterprise_user_id = (row.get("enterprise_user_id") or "").strip()
            enterprise_email = (row.get("enterprise_email") or "").strip()
            phone = (row.get("phone") or "").strip()
            email = (row.get("email") or "").strip()

            # ===== 校验 =====
            if platform not in ("trae", "codebuddy"):
                errors.append({
                    "row": row_num,
                    "enterprise_user_id": enterprise_user_id,
                    "reason": f"无效的企业平台 '{platform}'，必须是 trae 或 codebuddy"
                })
                failed += 1
                continue

            if not enterprise_user_id:
                errors.append({
                    "row": row_num,
                    "enterprise_user_id": enterprise_user_id,
                    "reason": "企业用户ID不能为空"
                })
                failed += 1
                continue

            if not phone and not email:
                errors.append({
                    "row": row_num,
                    "enterprise_user_id": enterprise_user_id,
                    "reason": "手机号和邮箱不能同时为空，至少提供一个用于匹配"
                })
                failed += 1
                continue

            # ===== 按手机号/邮箱查找CRM用户 =====
            crm_user = await EnterpriseIdentityService.find_user_by_phone_or_email(
                db, phone=phone, email=email
            )

            if crm_user is None:
                errors.append({
                    "row": row_num,
                    "enterprise_user_id": enterprise_user_id,
                    "reason": f"未找到匹配的CRM用户（手机号: {phone or '无'}, 邮箱: {email or '无'}）"
                })
                failed += 1
                continue

            if not bool(getattr(crm_user, 'is_active')):
                errors.append({
                    "row": row_num,
                    "enterprise_user_id": enterprise_user_id,
                    "reason": f"匹配到的CRM用户 '{crm_user.username}' 已被禁用"
                })
                failed += 1
                continue

            # ===== 绑定企业身份 =====
            try:
                if platform == "trae":
                    result = await EnterpriseIdentityService.bind_trae_identity(
                        db=db,
                        crm_user_id=getattr(crm_user, 'id'),
                        trae_enterprise_id=enterprise_user_id,
                        trae_enterprise_email=enterprise_email
                    )
                else:  # codebuddy
                    result = await EnterpriseIdentityService.bind_codebuddy_identity(
                        db=db,
                        crm_user_id=getattr(crm_user, 'id'),
                        codebuddy_enterprise_id=enterprise_user_id,
                        codebuddy_enterprise_email=enterprise_email
                    )

                if result:
                    logger.info(
                        f"批量导入成功: 第{row_num}行, "
                        f"平台={platform}, 企业ID={enterprise_user_id}, "
                        f"CRM用户={crm_user.username}(id={crm_user.id})"
                    )
                    success += 1
                else:
                    errors.append({
                        "row": row_num,
                        "enterprise_user_id": enterprise_user_id,
                        "reason": "绑定失败，该企业ID可能已被其他用户绑定"
                    })
                    failed += 1
            except Exception as e:
                logger.error(
                    f"批量导入异常: 第{row_num}行, 企业ID={enterprise_user_id}, 错误={str(e)}"
                )
                errors.append({
                    "row": row_num,
                    "enterprise_user_id": enterprise_user_id,
                    "reason": f"绑定异常: {str(e)}"
                })
                failed += 1

        logger.info(
            f"企业用户批量导入完成: "
            f"总数={total}, 成功={success}, 失败={failed}"
        )

        return {
            "total": total,
            "success": success,
            "failed": failed,
            "errors": errors
        }
