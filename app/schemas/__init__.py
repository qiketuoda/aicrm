# 数据模型验证，将管理员用户 和 普通用户区分开，admin_user 和 user两种
"""
数据模型验证，将管理员用户 和 普通用户区分开，admin_user 和 user两种
"""
from .users import UserBase, UserCreate, UserUpdate, UserInDBBase, User, UserInDB
from .leads import Lead, LeadCreate, LeadUpdate, LeadInDBBase
from .customers import Customer, CustomerCreate, CustomerUpdate, CustomerBase
from .contacts import Contact, ContactCreate, ContactUpdate, ContactInDBBase, ContactIdsRequest,ImportResult,ValidationResult
from .opportunities import Opportunity, OpportunityCreate, OpportunityUpdate, OpportunityInDBBase,ContractIdsRequest
from .follow_ups import FollowUp, FollowUpCreate, FollowUpUpdate, FollowUpInDBBase
from .token import Token, TokenData
from .admin import (
                    AdminRoleBase,AdminRoleCreate, 
                    AdminRoleUpdate, AdminRoleInDBBase, 
                    AdminRole,AdminPermissionBase,
                    AdminPermissionCreate,AdminPermissionUpdate,
                    AdminPermissionInDBBase,AdminPermission,
                    AdminMenuBase,AdminMenuCreate,
                    AdminMenuUpdate,AdminMenuInDBBase,
                    AdminMenuResponse,DepartmentBase,
                    DepartmentCreate,
                    DepartmentUpdate,
                    DepartmentInDBBase,
                    Department
)

from .dashboard import (
    DashboardReportBase,
    DashboardReportCreate,
    DashboardReportUpdate,
    DashboardReportInDBBase,
    DashboardReport,
    DashboardChartBase,
    DashboardChartCreate,
    DashboardChartUpdate,
    DashboardChartInDBBase,
    DashboardChart,
    DashboardKPIBase,
    DashboardKPICreate,
    DashboardKPIUpdate,
    DashboardKPIInDBBase,
    DashboardKPI,
    StatisticResult,
    SalesFunnelResult,
    SalesPerformanceResult,
    CustomerAnalysisResult
)

# 合同管理数据模型
from .contracts import (
    Contract,ContractCreate, ContractUpdate, ContractQuery, ContractResponse,ContractListData,
    ContractListResponse, ContractAttachmentCreate, ContractAttachmentResponse,
    ContractApprovalCreate, ContractApprovalResponse
)

from .products import (
    ProductBase,ProductCreate, ProductUpdate, ProductInDBBase, Product
)

from .orders import (
    OrderItemBase,OrderItemCreate,OrderItemUpdate,OrderItemInDBBase,OrderItem, OrderBase, OrderCreate, OrderUpdate,
    OrderInDBBase, Order
)
from .invoices import (
    InvoiceBase,InvoiceCreate,InvoiceUpdate,InvoiceInDBBase,Invoice
)

from .filestorage import (
    FileStorageBase, FileStorageCreate, FileStorageUpdate, FileStorageInDBBase, FileStorage,
    FileStorageResponse, FileStorageListResponse
)


__all__ = [
    "User", "UserCreate", "UserUpdate", "UserInDB",
    "Lead", "LeadCreate", "LeadUpdate", "LeadInDBBase",
    "Customer", "CustomerCreate", "CustomerUpdate", "CustomerBase",
    "Contact", "ContactCreate", "ContactUpdate", "ContactInDBBase",
    "ContactIdsRequest", "ImportResult", "ValidationResult",
    "Opportunity", "OpportunityCreate", "OpportunityUpdate", "OpportunityInDBBase","ContractIdsRequest",
    "FollowUp", "FollowUpCreate", "FollowUpUpdate", "FollowUpInDBBase",
    "Token", "TokenData",
    "UserBase", "UserCreate", "UserUpdate", "UserInDBBase", "User", "UserInDB",
    "AdminRoleBase", "AdminRoleCreate", "AdminRoleUpdate", "AdminRoleInDBBase", "AdminRole", "AdminPermissionBase", "AdminPermissionCreate", "AdminPermissionUpdate", "AdminPermissionInDBBase", "AdminPermission", "AdminMenuBase", "AdminMenuCreate", "AdminMenuUpdate", "AdminMenuInDBBase", "AdminMenuResponse",
    "DepartmentBase", "DepartmentCreate", "DepartmentUpdate", "DepartmentInDBBase", "Department",
    "DashboardReportBase",
    "DashboardReportCreate",
    "DashboardReportUpdate",
    "DashboardReportInDBBase",
    "DashboardReport",
    "DashboardChartBase",
    "DashboardChartCreate",
    "DashboardChartUpdate",
    "DashboardChartInDBBase",
    "DashboardChart",
    "DashboardKPIBase",
    "DashboardKPICreate",
    "DashboardKPIUpdate",
    "DashboardKPIInDBBase",
    "DashboardKPI",
    "StatisticResult",
    "SalesFunnelResult",
    "SalesPerformanceResult",
    "CustomerAnalysisResult",
    "Contract",
    "ContractCreate",
    "ContractUpdate",
    "ContractQuery",
    "ContractResponse",
    "ContractListData",
    "ContractListResponse",
    "ContractAttachmentCreate",
    "ContractAttachmentResponse",
    "ContractApprovalCreate",
    "ContractApprovalResponse",
    "ProductBase", "ProductCreate", "ProductUpdate", "ProductInDBBase", "Product",
    "OrderItemBase", "OrderItemCreate", "OrderItemUpdate", "OrderItemInDBBase", "OrderItem", "OrderBase", "OrderCreate", "OrderUpdate",
    "OrderInDBBase", "Order",
    "InvoiceBase", "InvoiceCreate", "InvoiceUpdate", "InvoiceInDBBase", "Invoice",
    "FileStorageBase", "FileStorageCreate", "FileStorageUpdate", "FileStorageInDBBase", "FileStorage",
    "FileStorageResponse", "FileStorageListResponse"
]