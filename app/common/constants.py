"""
业务数据模型相关常量定义
统一管理所有业务模型中的常量值
"""
from enum import Enum
from typing import Dict, List,Any
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.admin.dictionaries_service import DictionaryService


class CustomerConstants:
    """客户相关常量定义"""
    
    # 默认常量值（当数据库中没有配置时使用）
    DEFAULT_COMPANY_SIZES = {
        "SIZE_1_10": "1-10人",
        "SIZE_11_50": "11-50人", 
        "SIZE_51_100": "51-100人",
        "SIZE_101_500": "101-500人",
        "SIZE_501_1000": "501-1000人",
        "SIZE_1000_PLUS": "1000人以上"
    }
    
    DEFAULT_INDUSTRIES = {
        "TECHNOLOGY": "科技",
        "FINANCE": "金融",
        "MANUFACTURING": "制造业", 
        "HEALTHCARE": "医疗",
        "EDUCATION": "教育",
        "RETAIL": "零售",
        "OTHER": "其他"
    }
    
    DEFAULT_CUSTOMER_TYPES = {
        "COMPANY": "company",
        "INDIVIDUAL": "individual"
    }
    # 公司规模常量定义
    SIZE_1_10 = "1-10人"
    SIZE_11_50 = "11-50人"
    SIZE_51_100 = "51-100人"
    SIZE_101_500 = "101-500人"
    SIZE_501_1000 = "501-1000人"
    SIZE_1000_PLUS = "1000人以上"
    
    # 所有规模列表
    COMPANY_SIZES: List[str] = [
        SIZE_1_10,
        SIZE_11_50,
        SIZE_51_100,
        SIZE_101_500,
        SIZE_501_1000,
        SIZE_1000_PLUS
    ]
    
    # 行业常量定义
    INDUSTRY_TECHNOLOGY = "科技"
    INDUSTRY_FINANCE = "金融"
    INDUSTRY_MANUFACTURING = "制造业"
    INDUSTRY_HEALTHCARE = "医疗"
    INDUSTRY_EDUCATION = "教育"
    INDUSTRY_RETAIL = "零售"
    INDUSTRY_OTHER = "其他"
    
    # 所有行业列表
    INDUSTRIES: List[str] = [
        INDUSTRY_TECHNOLOGY,
        INDUSTRY_FINANCE,
        INDUSTRY_MANUFACTURING,
        INDUSTRY_HEALTHCARE,
        INDUSTRY_EDUCATION,
        INDUSTRY_RETAIL,
        INDUSTRY_OTHER
    ]
    
    # 客户类型常量
    CUSTOMER_TYPE_COMPANY = "company"
    CUSTOMER_TYPE_INDIVIDUAL = "individual"
    
    CUSTOMER_TYPES: List[str] = [
        CUSTOMER_TYPE_COMPANY,
        CUSTOMER_TYPE_INDIVIDUAL
    ]

    # 客户子类型常量定义
    CUSTOMER_SUBTYPE_SCHOOL = "学校"
    CUSTOMER_SUBTYPE_RESEARCH_INSTITUTION = "教研单位"
    CUSTOMER_SUBTYPE_EDUCATIONAL_INSTITUTION = "教育机构"

    CUSTOMER_SUBTYPES = [
        CUSTOMER_SUBTYPE_SCHOOL,
        CUSTOMER_SUBTYPE_RESEARCH_INSTITUTION,
        CUSTOMER_SUBTYPE_EDUCATIONAL_INSTITUTION
    ]

    DEFAULT_CUSTOMER_SUBTYPES = {
        "SCHOOL": "学校",
        "RESEARCH_INSTITUTION": "教研单位",
        "EDUCATIONAL_INSTITUTION": "教育机构"
    }

    # 客情状态常量定义
    RELATIONSHIP_STATUS_EXCELLENT = "优秀"
    RELATIONSHIP_STATUS_GOOD = "良好"
    RELATIONSHIP_STATUS_AVERAGE = "一般"
    RELATIONSHIP_STATUS_UNESTABLISHED = "未建联"

    RELATIONSHIP_STATUSES = [
        RELATIONSHIP_STATUS_EXCELLENT,
        RELATIONSHIP_STATUS_GOOD,
        RELATIONSHIP_STATUS_AVERAGE,
        RELATIONSHIP_STATUS_UNESTABLISHED
    ]

    DEFAULT_RELATIONSHIP_STATUSES = {
        "EXCELLENT": "优秀",
        "GOOD": "良好",
        "AVERAGE": "一般",
        "UNESTABLISHED": "未建联"
    }

    @staticmethod
    async def get_company_sizes(db_session: AsyncSession) -> List[str]:
        """从数据库获取公司规模选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "company_size")
            return list(result.values()) if result else list(CustomerConstants.DEFAULT_COMPANY_SIZES.values())
        except Exception:
            return list(CustomerConstants.DEFAULT_COMPANY_SIZES.values())

    @staticmethod
    async def get_company_sizes_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取公司规模选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "company_size")
            return result if result else CustomerConstants.DEFAULT_COMPANY_SIZES
        except Exception:
            return CustomerConstants.DEFAULT_COMPANY_SIZES

    @staticmethod
    async def get_industries(db_session: AsyncSession) -> List[str]:
        """从数据库获取行业选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "industry")
            return list(result.values()) if result else list(CustomerConstants.DEFAULT_INDUSTRIES.values())
        except Exception:
            return list(CustomerConstants.DEFAULT_INDUSTRIES.values())

    @staticmethod
    async def get_industries_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取行业选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "industry")
            return result if result else CustomerConstants.DEFAULT_INDUSTRIES
        except Exception:
            return CustomerConstants.DEFAULT_INDUSTRIES

    @staticmethod
    async def get_customer_types(db_session: AsyncSession) -> List[str]:
        """从数据库获取客户类型选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "customer_type")
            return list(result.values()) if result else list(CustomerConstants.DEFAULT_CUSTOMER_TYPES.values())
        except Exception:
            return list(CustomerConstants.DEFAULT_CUSTOMER_TYPES.values())

    @staticmethod
    async def get_customer_subtypes(db_session: AsyncSession) -> List[str]:
        """从数据库获取客户子类型选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "customer_subtype")
            return list(result.values()) if result else list(CustomerConstants.DEFAULT_CUSTOMER_SUBTYPES.values())
        except Exception:
            return list(CustomerConstants.DEFAULT_CUSTOMER_SUBTYPES.values())

    @staticmethod
    async def get_relationship_statuses(db_session: AsyncSession) -> List[str]:
        """从数据库获取客情状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "relationship_status")
            return list(result.values()) if result else list(CustomerConstants.DEFAULT_RELATIONSHIP_STATUSES.values())
        except Exception:
            return list(CustomerConstants.DEFAULT_RELATIONSHIP_STATUSES.values())

class OpportunityConstants:
    """商机相关常量定义"""
    DEFAULT_STAGES = {
        "NEW": "新商机",
        "CONTACTED": "已联系", 
        "QUALIFIED": "已合格",
        "PROPOSAL": "提案阶段",
        "NEGOTIATION": "谈判阶段",
        "WON": "已成交", 
        "LOST": "已丢失"
    }
    
    DEFAULT_STATUS = {
        "ACTIVE": "active",
        "INACTIVE": "inactive", 
        "ARCHIVED": "archived"
    }
    # 保持向后兼容的商机阶段常量
    STAGE_NEW = "新商机"
    STAGE_CONTACTED = "已联系"
    STAGE_QUALIFIED = "已合格"
    STAGE_PROPOSAL = "提案阶段"
    STAGE_NEGOTIATION = "谈判阶段"
    STAGE_WON = "已成交"
    STAGE_LOST = "已丢失"
    
    OPPORTUNITY_STAGES: List[str] = [
        STAGE_NEW,
        STAGE_CONTACTED,
        STAGE_QUALIFIED,
        STAGE_PROPOSAL,
        STAGE_NEGOTIATION,
        STAGE_WON,
        STAGE_LOST
    ]
    
    # 商机状态常量
    STATUS_ACTIVE = "active"
    STATUS_INACTIVE = "inactive"
    STATUS_ARCHIVED = "archived"
    
    OPPORTUNITY_STATUS: List[str] = [
        STATUS_ACTIVE,
        STATUS_INACTIVE,
        STATUS_ARCHIVED
    ]

    @staticmethod
    async def get_stages(db_session: AsyncSession) -> List[str]:
        """从数据库获取商机阶段选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "opportunity_stage")
            return list(result.values()) if result else list(OpportunityConstants.DEFAULT_STAGES.values())
        except Exception:
            return list(OpportunityConstants.DEFAULT_STAGES.values())

    @staticmethod
    async def get_stages_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取商机阶段选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "opportunity_stage")
            return result if result else OpportunityConstants.DEFAULT_STAGES
        except Exception:
            return OpportunityConstants.DEFAULT_STAGES

    @staticmethod
    async def get_status(db_session: AsyncSession) -> List[str]:
        """从数据库获取商机状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "opportunity_status")
            return list(result.values()) if result else list(OpportunityConstants.DEFAULT_STATUS.values())
        except Exception:
            return list(OpportunityConstants.DEFAULT_STATUS.values())




class ContractConstants:
    """合同相关常量定义"""
    
    DEFAULT_STATUSES = {
        "DRAFT": "草稿",
        "PENDING_APPROVAL": "待审批",
        "APPROVED": "已审批", 
        "SIGNED": "已签署",
        "ACTIVE": "执行中",
        "COMPLETED": "已完成",
        "TERMINATED": "已终止"
    }
    # 保持向后兼容的常量属性
    STATUS_DRAFT = "草稿"
    STATUS_PENDING_APPROVAL = "待审批"
    STATUS_APPROVED = "已审批"
    STATUS_SIGNED = "已签署"
    STATUS_ACTIVE = "执行中"
    STATUS_COMPLETED = "已完成"
    STATUS_TERMINATED = "已终止"
    
    CONTRACT_STATUSES: List[str] = [
        STATUS_DRAFT,
        STATUS_PENDING_APPROVAL,
        STATUS_APPROVED,
        STATUS_SIGNED,
        STATUS_ACTIVE,
        STATUS_COMPLETED,
        STATUS_TERMINATED
    ]

    @staticmethod
    async def get_statuses(db_session: AsyncSession) -> List[str]:
        """从数据库获取合同状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "contract_status")
            return list(result.values()) if result else list(ContractConstants.DEFAULT_STATUSES.values())
        except Exception:
            return list(ContractConstants.DEFAULT_STATUSES.values())

    @staticmethod
    async def get_statuses_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取合同状态选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "contract_status")
            return result if result else ContractConstants.DEFAULT_STATUSES
        except Exception:
            return ContractConstants.DEFAULT_STATUSES




class ContractApprovalConstants:
    """合同审批相关常量定义"""
    # 添加合同审批状态和审批结果常量默认
    DEFAULT_STATUSES = {
        "PENDING": "待审批",
        "APPROVED": "已审批", 
        "REJECTED": "已拒绝",
        "CANCELLED": "已取消"
    }
    DEFAULT_RESULTS = {
        "APPROVED": "已审批", 
        "REJECTED": "已拒绝",
        "CANCELLED": "已取消"
    }

    # 保持向后兼容的合同审批状态常量
    STATUS_PENDING = "待审批"
    STATUS_APPROVED = "已审批"
    STATUS_REJECTED = "已拒绝"
    STATUS_CANCELLED = "已取消"

    CONTRACT_APPROVAL_STATUSES: List[str] = [
        STATUS_PENDING,
        STATUS_APPROVED,
        STATUS_REJECTED,
        STATUS_CANCELLED
    ]

    # 审批结果常量
    RESULT_APPROVED = "已审批"
    RESULT_REJECTED = "已拒绝"
    RESULT_CANCELLED = "已取消"

    CONTRACT_APPROVAL_RESULTS: List[str] = [
        RESULT_APPROVED,
        RESULT_REJECTED,
        RESULT_CANCELLED
    ]

    @staticmethod
    async def get_statuses(db_session: AsyncSession) -> List[str]:
        """从数据库获取合同审批状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "contract_approval_status")
            return list(result.values()) if result else list(ContractApprovalConstants.DEFAULT_STATUSES.values())
        except Exception:
            return list(ContractApprovalConstants.DEFAULT_STATUSES.values())

    @staticmethod
    async def get_results(db_session: AsyncSession) -> List[str]:
        """从数据库获取合同审批结果选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "contract_approval_result")
            return list(result.values()) if result else list(ContractApprovalConstants.DEFAULT_RESULTS.values())
        except Exception:
            return list(ContractApprovalConstants.DEFAULT_RESULTS.values())

    @staticmethod
    async def get_results_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取合同审批结果选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "contract_approval_result")
            return result if result else ContractApprovalConstants.DEFAULT_RESULTS
        except Exception:
            return ContractApprovalConstants.DEFAULT_RESULTS



class OrderConstants:
    """订单相关常量定义"""
    
    DEFAULT_STATUSES = {
        "PENDING": "待处理",
        "CONFIRMED": "已确认", 
        "PROCESSING": "处理中",
        "SHIPPED": "已发货",
        "DELIVERED": "已交付",
        "CANCELLED": "已取消"
    }
    # 保持向后兼容的常量属性
    STATUS_PENDING = "待处理"
    STATUS_CONFIRMED = "已确认"
    STATUS_PROCESSING = "处理中"
    STATUS_SHIPPED = "已发货"
    STATUS_DELIVERED = "已交付"
    STATUS_CANCELLED = "已取消"
    
    ORDER_STATUSES: List[str] = [
        STATUS_PENDING,
        STATUS_CONFIRMED,
        STATUS_PROCESSING,
        STATUS_SHIPPED,
        STATUS_DELIVERED,
        STATUS_CANCELLED
    ]

    @staticmethod
    async def get_statuses(db_session: AsyncSession) -> List[str]:
        """从数据库获取订单状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "order_status")
            return list(result.values()) if result else list(OrderConstants.DEFAULT_STATUSES.values())
        except Exception:
            return list(OrderConstants.DEFAULT_STATUSES.values())

    @staticmethod
    async def get_statuses_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取订单状态选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "order_status")
            return result if result else OrderConstants.DEFAULT_STATUSES
        except Exception:
            return OrderConstants.DEFAULT_STATUSES


class FollowUpConstants:
    """跟进记录相关常量定义"""
    
    DEFAULT_TYPES = {
        "CALL": "电话",
        "EMAIL": "邮件",
        "MEETING": "会议",
        "VISIT": "拜访",
        "OTHER": "其他"
    }
    DEFAULT_STATUSES = {
        "SCHEDULED": "已安排",
        "COMPLETED": "已完成",
        "CANCELLED": "已取消"
    }

    # 保持向后兼容的常量属性
    FOLLOW_UP_TYPE_CALL = "电话"
    FOLLOW_UP_TYPE_EMAIL = "邮件"
    FOLLOW_UP_TYPE_MEETING = "会议"
    FOLLOW_UP_TYPE_VISIT = "拜访"
    FOLLOW_UP_TYPE_OTHER = "其他"
    
    FOLLOW_UP_TYPES: List[str] = [
        FOLLOW_UP_TYPE_CALL,
        FOLLOW_UP_TYPE_EMAIL,
        FOLLOW_UP_TYPE_MEETING,
        FOLLOW_UP_TYPE_VISIT,
        FOLLOW_UP_TYPE_OTHER
    ]
    
    # 跟进状态
    FOLLOW_UP_STATUS_SCHEDULED = "已安排"
    FOLLOW_UP_STATUS_COMPLETED = "已完成"
    FOLLOW_UP_STATUS_CANCELLED = "已取消"
    
    FOLLOW_UP_STATUSES: List[str] = [
        FOLLOW_UP_STATUS_SCHEDULED,
        FOLLOW_UP_STATUS_COMPLETED,
        FOLLOW_UP_STATUS_CANCELLED
    ]

    @staticmethod
    async def get_types(db_session: AsyncSession) -> List[str]:
        """从数据库获取跟进类型选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "follow_up_type")
            return list(result.values()) if result else list(FollowUpConstants.DEFAULT_TYPES.values())
        except Exception:
            return list(FollowUpConstants.DEFAULT_TYPES.values())

    @staticmethod
    async def get_statuses(db_session: AsyncSession) -> List[str]:
        """从数据库获取跟进状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "follow_up_status")
            return list(result.values()) if result else list(FollowUpConstants.DEFAULT_STATUSES.values())
        except Exception:
            return list(FollowUpConstants.DEFAULT_STATUSES.values())

    @staticmethod
    async def get_types_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取跟进类型选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "follow_up_type")
            return result if result else FollowUpConstants.DEFAULT_TYPES
        except Exception:
            return FollowUpConstants.DEFAULT_TYPES


class LeadConstants:
    """线索相关常量定义"""
    
    DEFAULT_SOURCES = {
        "WEBSITE": "官网",
        "PHONE": "电话",
        "EMAIL": "邮件", 
        "REFERRAL": "推荐",
        "ADVERTISING": "广告",
        "OTHER": "其他"
    }
    
    DEFAULT_STATUSES = {
        "NEW": "新线索",
        "CONTACTED": "已联系",
        "QUALIFIED": "合格",
        "UNQUALIFIED": "不合格"
    }

    # 保持向后兼容的常量属性
    LEAD_SOURCE_WEBSITE = "官网"
    LEAD_SOURCE_PHONE = "电话"
    LEAD_SOURCE_EMAIL = "邮件"
    LEAD_SOURCE_REFERRAL = "推荐"
    LEAD_SOURCE_ADVERTISING = "广告"
    LEAD_SOURCE_OTHER = "其他"
    
    LEAD_SOURCES: List[str] = [
        LEAD_SOURCE_WEBSITE,
        LEAD_SOURCE_PHONE,
        LEAD_SOURCE_EMAIL,
        LEAD_SOURCE_REFERRAL,
        LEAD_SOURCE_ADVERTISING,
        LEAD_SOURCE_OTHER
    ]
    
    # 线索状态
    LEAD_STATUS_NEW = "新线索"
    LEAD_STATUS_CONTACTED = "已联系"
    LEAD_STATUS_QUALIFIED = "合格"
    LEAD_STATUS_UNQUALIFIED = "不合格"
    
    LEAD_STATUSES: List[str] = [
        LEAD_STATUS_NEW,
        LEAD_STATUS_CONTACTED,
        LEAD_STATUS_QUALIFIED,
        LEAD_STATUS_UNQUALIFIED
    ]

    @staticmethod
    async def get_sources(db_session: AsyncSession) -> List[str]:
        """从数据库获取线索来源选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "lead_source")
            return list(result.values()) if result else list(LeadConstants.DEFAULT_SOURCES.values())
        except Exception:
            return list(LeadConstants.DEFAULT_SOURCES.values())

    @staticmethod
    async def get_statuses(db_session: AsyncSession) -> List[str]:
        """从数据库获取线索状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "lead_status")
            return list(result.values()) if result else list(LeadConstants.DEFAULT_STATUSES.values())
        except Exception:
            return list(LeadConstants.DEFAULT_STATUSES.values())

    @staticmethod
    async def get_sources_with_keys(db_session: AsyncSession) -> Dict[str, str]:
        """从数据库获取线索来源选项（包含键值对）"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "lead_source")
            return result if result else LeadConstants.DEFAULT_SOURCES
        except Exception:
            return LeadConstants.DEFAULT_SOURCES


class UserConstants:
    """用户相关常量定义"""
    
    DEFAULT_TYPES = {
        "CRM": "crm",
        "ADMIN": "admin"
    }

    # 保持向后兼容的常量属性
    USER_TYPE_CRM = "crm"
    USER_TYPE_ADMIN = "admin"
    
    USER_TYPES: List[str] = [
        USER_TYPE_CRM,
        USER_TYPE_ADMIN
    ]

    @staticmethod
    async def get_types(db_session: AsyncSession) -> List[str]:
        """从数据库获取用户类型选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "user_type")
            return list(result.values()) if result else list(UserConstants.DEFAULT_TYPES.values())
        except Exception:
            return list(UserConstants.DEFAULT_TYPES.values())


class CommonConstants:
    """通用常量定义"""
    
    DEFAULT_STATUSES = {
        "ACTIVE": "active",
        "INACTIVE": "inactive", 
        "DELETED": "deleted"
    }

    # 保持向后兼容的常量属性
    STATUS_ACTIVE = "active"
    STATUS_INACTIVE = "inactive"
    STATUS_DELETED = "deleted"
    
    COMMON_STATUSES: List[str] = [
        STATUS_ACTIVE,
        STATUS_INACTIVE,
        STATUS_DELETED
    ]
    
    @staticmethod
    async def get_statuses(db_session: AsyncSession) -> List[str]:
        """从数据库获取通用状态选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "common_status")
            return list(result.values()) if result else list(CommonConstants.DEFAULT_STATUSES.values())
        except Exception:
            return list(CommonConstants.DEFAULT_STATUSES.values())


class ProjectConstants:
    """项目相关常量定义"""
    
    DEFAULT_PROJECT_CATEGORIES = {
        "PEIBEIKAOHUI": "备考会",
        "KAOSHI_PINGCE": "考试测评",
        "KUANGJIA_CHUANMEI": "框架传媒",
        "GAOZHAOHUI": "高招会"
    }
    
    # 项目类别常量定义
    PEIBEIKAOHUI = "备考会"
    KAOSHI_PINGCE = "考试测评"
    KUANGJIA_CHUANMEI = "框架传媒"
    GAOZHAOHUI = "高招会"
    
    PROJECT_CATEGORIES: List[str] = [
        PEIBEIKAOHUI,
        KAOSHI_PINGCE,
        KUANGJIA_CHUANMEI,
        GAOZHAOHUI
    ]
    
    @staticmethod
    async def get_project_categories(db_session: AsyncSession) -> List[str]:
        """从数据库获取项目类别选项"""
        try:
            result = await DictionaryService.get_dictionary_map(db_session, "project_category")
            return list(result.values()) if result else list(ProjectConstants.DEFAULT_PROJECT_CATEGORIES.values())
        except Exception:
            return list(ProjectConstants.DEFAULT_PROJECT_CATEGORIES.values())


# 统一的常量映射
CONSTANT_MAPS: Dict[str, List[str]] = {
    "company_size": CustomerConstants.COMPANY_SIZES,
    "industry": CustomerConstants.INDUSTRIES,
    "customer_type": CustomerConstants.CUSTOMER_TYPES,
    "customer_subtype": CustomerConstants.CUSTOMER_SUBTYPES,
    "relationship_status": CustomerConstants.RELATIONSHIP_STATUSES,
    "opportunity_stage": OpportunityConstants.OPPORTUNITY_STAGES,
    "opportunity_status": OpportunityConstants.OPPORTUNITY_STATUS,
    "contract_status": ContractConstants.CONTRACT_STATUSES,
    "contract_approval_status": ContractApprovalConstants.CONTRACT_APPROVAL_STATUSES,
    "contract_approval_result": ContractApprovalConstants.CONTRACT_APPROVAL_RESULTS,
    "order_status": OrderConstants.ORDER_STATUSES,
    "follow_up_type": FollowUpConstants.FOLLOW_UP_TYPES,
    "follow_up_status": FollowUpConstants.FOLLOW_UP_STATUSES,
    "lead_source": LeadConstants.LEAD_SOURCES,
    "lead_status": LeadConstants.LEAD_STATUSES,
    "user_type": UserConstants.USER_TYPES,
    "common_status": CommonConstants.COMMON_STATUSES,
    "project_category": ProjectConstants.PROJECT_CATEGORIES,
}


async def get_constant_options(db_session: AsyncSession, constant_type: str) -> List[str]:
    """
    获取指定类型的常量选项列表
    
    Args:
        constant_type: 常量类型名称
        
    Returns:
        List[str]: 常量选项列表
    """
    # 根据常量类型调用相应的异步方法
    if constant_type == "company_size":
        return await CustomerConstants.get_company_sizes(db_session)
    elif constant_type == "industry":
        return await CustomerConstants.get_industries(db_session)
    elif constant_type == "customer_type":
        return await CustomerConstants.get_customer_types(db_session)
    elif constant_type == "customer_subtype":
        return await CustomerConstants.get_customer_subtypes(db_session)
    elif constant_type == "relationship_status":
        return await CustomerConstants.get_relationship_statuses(db_session)
    elif constant_type == "opportunity_stage":
        return await OpportunityConstants.get_stages(db_session)
    elif constant_type == "opportunity_status":
        return await OpportunityConstants.get_status(db_session)
    elif constant_type == "contract_status":
        return await ContractConstants.get_statuses(db_session)
    elif constant_type == "contract_approval_status":
        return await ContractApprovalConstants.get_statuses(db_session)
    elif constant_type == "contract_approval_result":
        return await ContractApprovalConstants.get_results(db_session)
    elif constant_type == "order_status":
        return await OrderConstants.get_statuses(db_session)
    elif constant_type == "follow_up_type":
        return await FollowUpConstants.get_types(db_session)
    elif constant_type == "follow_up_status":
        return await FollowUpConstants.get_statuses(db_session)
    elif constant_type == "lead_source":
        return await LeadConstants.get_sources(db_session)
    elif constant_type == "lead_status":
        return await LeadConstants.get_statuses(db_session)
    elif constant_type == "user_type":
        return await UserConstants.get_types(db_session)
    elif constant_type == "common_status":
        return await CommonConstants.get_statuses(db_session)
    else:
        # 返回默认值
        return CONSTANT_MAPS.get(constant_type, [])