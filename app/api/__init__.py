# 路由统一模块
"""
路由统一模块
"""
# CRM功能模块

from fastapi import APIRouter

#统一认证路由导入
from app.api.v1.crm.auth import router as auth_router

# CRMxit 用户路由
from app.api.v1.users import router as users_router

# 导入CRM各模块路由
from app.api.v1.crm.leads import router as leads_router
from app.api.v1.crm.customers import router as customers_router
from app.api.v1.crm.opportunities import router as opportunities_router
from app.api.v1.crm.contacts import router as contacts_router
from app.api.v1.crm.follow_ups import router as followups_router
from app.api.v1.crm.dashboard import dashboard_router as dashboard_router
from app.api.v1.crm.wechatdingsync import router as wechatdingsync_router
from app.api.v1.crm.files import router as files_router
from app.api.v1.crm.contracts import router as contracts_router
from app.api.v1.crm.bulk_import import router as bulk_import_router
from app.api.v1.crm.bulk_export import router as bulk_export_router
from app.api.v1.crm.orders import router as orders_router
from app.api.v1.crm.invoices import router as invoices_router
from app.api.v1.crm.products import router as products_router
from app.api.v1.crm.crm_controller import router as crm_controller_router
from app.api.v1.crm.ai_assistant import router as ai_assistant_router
from app.api.v1.crm.project_analysis import router as project_analysis_router
from app.api.v1.crm.wechat_approval import router as wechat_approval_router
from app.api.v1.crm.approval_config import router as approval_config_router
from app.api.v1.crm.native_approval import router as native_approval_router

# 导入管理员路由
from app.api.v1.admin.admin_role import role_router, permission_router
from app.api.v1.admin.admin_log import log_router as admin_log_router
from app.api.v1.admin.admin_configapi import router as config_router
from app.api.v1.admin.admin_dictionaries import router as dictionaries_router
from app.api.v1.admin.department import department_router as department_router
from app.api.v1.admin.admin_menu import menu_router as menu_router
from app.api.v1.admin.admin_frontendconfig  import router  as admin_frontendconfig_router
from app.api.v1.admin.bulk_import_config import router as bulk_import_config_router
from app.api.v1.admin.bulk_import_template import router as bulk_import_template_router



from app.core.config import settings as app_settings

router = APIRouter(prefix=f"/{app_settings.API_VERSION}")


# 统一认证路由
router.include_router(auth_router, tags=["CRM用户认证api"])


# 用户路由
router.include_router(users_router, tags=["CRM用户管理api"])


# 包含CRM各模块路由
router.include_router(leads_router, tags=["CRM线索管理api"])
router.include_router(opportunities_router, tags=["CRM商机管理api"])
router.include_router(customers_router, tags=["CRM客户管理api"])
router.include_router(contacts_router, tags=["CRM联系人管理api"])
router.include_router(followups_router, tags=["CRM跟进记录管理api"])
router.include_router(dashboard_router, tags=["CRM数据看板api"])
router.include_router(wechatdingsync_router, tags=["企微和钉钉组织成员信息手动刷新api"])
router.include_router(files_router, tags=["CRM文件管理api"])
router.include_router(contracts_router, tags=["CRM合同管理api"])
router.include_router(bulk_import_router, tags=["管理导入模板的api"])
router.include_router(bulk_export_router, tags=["批量导出api"])
router.include_router(orders_router, tags=["CRM订单管理api"])
router.include_router(invoices_router, tags=["CRM发票管理api"])
router.include_router(products_router, tags=["CRM产品管理api"])
router.include_router(crm_controller_router, tags=["CRM复合业务api"])
router.include_router(ai_assistant_router,tags=["CRM-AI助手"])
router.include_router(project_analysis_router, tags=["CRM项目分析api"])
router.include_router(wechat_approval_router, tags=["企微审批回调api"])
router.include_router(approval_config_router, tags=["审批配置api"])
router.include_router(native_approval_router, tags=["企微原生审批api"])



# 包含了管理员路由
router.include_router(role_router, tags=["管理员角色管理api"])
router.include_router(permission_router, tags=["管理员权限管理api"])
router.include_router(admin_log_router, tags=["管理员操作日志管理api"])
router.include_router(config_router, tags=["配置项管理api"])
router.include_router(dictionaries_router, tags=["字典管理api"])
router.include_router(department_router, tags=["管理员部门管理api"])
router.include_router(menu_router, tags=["管理员菜单管理api"])
router.include_router(admin_frontendconfig_router, tags=["管理员前端配置管理api"])
router.include_router(bulk_import_config_router, tags=["批量导入模板字段管理api"])
router.include_router(bulk_import_template_router, tags=["批量导入模板管理api"])


__all__ = [
    "router"
]
