"""
数据模型模块，将超级管理员用户 和 普通登录用户区分开，admin_user 和 user
"""


from .users import User
from .leads import Lead
from .customers import Customer
from .contacts import Contact
from .opportunities import Opportunity
from .follow_ups import FollowUp
from .admin import ( AdminRole, 
                    AdminPermission, AdminMenu, 
                    Department, admin_user_roles, 
                    role_permissions, permission_menus,
                    SystemDictionary,
                    BulkImportTemplate

)
from .dashboard import DashboardReport, DashboardChart, DashboardKPI, DashboardDataCache
# 合同管理相关模型
from .contracts import Contract, ContractAttachment, ContractApproval
from .orders import Order, OrderItem
from .products import Product
from .invoices import Invoice
from .filestorage import FileStorage


__all__ = ["User", "Lead", 
           "Customer", 
           "Contact", 
           "Opportunity", 
           "FollowUp",
           "AdminRole",
           "AdminPermission",
           "AdminMenu",
           "Department",
           "admin_user_roles",
           "role_permissions",
           "permission_menus",
           "DashboardReport",
           "DashboardChart",
           "DashboardKPI",
           "DashboardDataCache",
           "Contract",
           "ContractAttachment",
           "ContractApproval",
           "Order",
           "OrderItem",
           "Product",
           "Invoice",
           "FileStorage",
           "SystemDictionary",
           "BulkImportTemplate",
           ]