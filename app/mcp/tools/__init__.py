"""
MCP 工具模块

所有CRM工具类的统一导出入口。
"""

from app.mcp.tools.customer_tools import CustomerTools
from app.mcp.tools.contact_tools import ContactTools
from app.mcp.tools.lead_tools import LeadTools
from app.mcp.tools.opportunity_tools import OpportunityTools
from app.mcp.tools.contract_tools import ContractTools
from app.mcp.tools.order_tools import OrderTools
from app.mcp.tools.invoice_tools import InvoiceTools
from app.mcp.tools.product_tools import ProductTools
from app.mcp.tools.user_tools import UserTools
from app.mcp.tools.dashboard_tools import DashboardTools

__all__ = [
    "CustomerTools",
    "ContactTools",
    "LeadTools",
    "OpportunityTools",
    "ContractTools",
    "OrderTools",
    "InvoiceTools",
    "ProductTools",
    "UserTools",
    "DashboardTools",
]