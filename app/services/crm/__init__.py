# crm功能服务模块
"""
crm功能服务模块，包含:
智能表单   
线索管理  
商机管理   
报价单  
客户及公海管理  
订单和汇款管理   
数据看板
CRM普通用户管理
"""

from .lead_service import LeadService
from .customer_service import CustomerService
from .contact_service import ContactService
from .opportunity_service import OpportunityService
from .followup_service import FollowUpService
from .dashboard_service import DashboardService
from .wechat_service import WeChatWorkService
from .dingtalk_service import DingTalkService
from .dingtalk_stream_service import DingTalkStreamService
from .file_service import file_service
from .wechat_message_service import WeChatMessageService

# 合同管理服务
from .contract_service import ContractService
# 业务常量服务
from .constants_service import BusinessConstantsService
# 订单相关服务
from .order_service import OrderService
# 产品和服务相关服务
from .product_service import ProductService
# 发票相关服务
from .invoice_service import InvoiceService
# 会话管理
from .session_service import SessionService
# 编号生成服务
from .number_service import number_service

__all__ = [
    "LeadService",
    "CustomerService", 
    "ContactService",
    "OpportunityService",
    "FollowUpService",
    "DashboardService",
    "WeChatWorkService",
    "DingTalkService",
    "DingTalkStreamService",
    "file_service",
    "ContractService",
    "BusinessConstantsService",
    "OrderService",
    "ProductService",
    "InvoiceService",
    "SessionService",
    "number_service",
    "WeChatMessageService"
]