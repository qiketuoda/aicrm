"""业务常量服务类"""
# from app.models.customers import Customer
# from app.models.opportunities import Opportunity
# from app.utils import cache_manager
from typing import Dict, List, Any
from sqlalchemy.ext.asyncio import AsyncSession
from app.common.constants import (
    CustomerConstants, 
    OpportunityConstants, 
    ContractConstants,
    ContractApprovalConstants,
    OrderConstants,
    FollowUpConstants,
    LeadConstants,
    UserConstants,
    CommonConstants,
    ProjectConstants,
    get_constant_options
)


class BusinessConstantsService:
    """业务常量服务类"""

    @staticmethod
    async def get_customer_industries(db_session: AsyncSession) -> List[str]:
        """获取客户行业选项"""
        return await CustomerConstants.get_industries(db_session)

    @staticmethod
    async def get_company_sizes(db_session: AsyncSession) -> List[str]:
        """获取公司规模选项"""
        return await CustomerConstants.get_company_sizes(db_session)

    @staticmethod
    async def get_customer_subtypes(db_session: AsyncSession) -> List[str]:
        """获取客户子类型选项"""
        return await CustomerConstants.get_customer_subtypes(db_session)

    @staticmethod
    async def get_relationship_statuses(db_session: AsyncSession) -> List[str]:
        """获取客情状态选项"""
        return await CustomerConstants.get_relationship_statuses(db_session)

    @staticmethod
    async def get_opportunity_stages(db_session: AsyncSession) -> List[str]:
        """获取商机阶段选项"""
        return await OpportunityConstants.get_stages(db_session)

    @staticmethod
    async def get_contract_statuses(db_session: AsyncSession) -> List[str]:
        """获取合同状态选项"""
        return await ContractConstants.get_statuses(db_session)

    @staticmethod
    async def get_order_statuses(db_session: AsyncSession) -> List[str]:
        """获取订单状态选项"""
        return await OrderConstants.get_statuses(db_session)

    @staticmethod
    async def get_follow_up_types(db_session: AsyncSession) -> List[str]:
        """获取跟进类型选项"""
        return await FollowUpConstants.get_types(db_session)

    @staticmethod
    async def get_follow_up_statuses(db_session: AsyncSession) -> List[str]:
        """获取跟进状态选项"""
        return await FollowUpConstants.get_statuses(db_session)

    @staticmethod
    async def get_lead_sources(db_session: AsyncSession) -> List[str]:
        """获取线索来源选项"""
        return await LeadConstants.get_sources(db_session)

    @staticmethod
    async def get_lead_statuses(db_session: AsyncSession) -> List[str]:
        """获取线索状态选项"""
        return await LeadConstants.get_statuses(db_session)

    @staticmethod
    async def get_user_types(db_session: AsyncSession) -> List[str]:
        """获取用户类型选项"""
        return await UserConstants.get_types(db_session)

    @staticmethod
    async def get_common_statuses(db_session: AsyncSession) -> List[str]:
        """获取通用状态选项"""
        return await CommonConstants.get_statuses(db_session)

    @staticmethod
    async def get_project_categories(db_session: AsyncSession) -> List[str]:
        """获取项目类别选项"""
        return await ProjectConstants.get_project_categories(db_session)

    @staticmethod
    async def get_all_constants(db_session: AsyncSession) -> Dict[str, Any]:
        """获取所有业务常量"""
        return {
            "customer_industries": await CustomerConstants.get_industries(db_session),
            "company_sizes": await CustomerConstants.get_company_sizes(db_session),
            "opportunity_stages": await OpportunityConstants.get_stages(db_session),
            "contract_statuses": await ContractConstants.get_statuses(db_session),
            "contract_approval_statuses": await ContractApprovalConstants.get_statuses(db_session),
            "contract_approval_results": await ContractApprovalConstants.get_results(db_session),
            "order_statuses": await OrderConstants.get_statuses(db_session),
            "follow_up_types": await FollowUpConstants.get_types(db_session),
            "follow_up_statuses": await FollowUpConstants.get_statuses(db_session),
            "lead_sources": await LeadConstants.get_sources(db_session),
            "lead_statuses": await LeadConstants.get_statuses(db_session),
            "user_types": await UserConstants.get_types(db_session),
            "common_statuses": await CommonConstants.get_statuses(db_session),
            "project_categories": await ProjectConstants.get_project_categories(db_session),
        }

    @staticmethod
    async def get_constant_by_type(db_session: AsyncSession, constant_type: str) -> List[str]:
        """根据类型获取常量选项"""
        return await get_constant_options(db_session, constant_type)





# class BusinessConstantsService:
#     """业务常量服务类"""
#     @staticmethod
#     async def get_cached_customer_industries(db_session):
#         """获取缓存的客户行业选项"""
#         cache_key = "business_constants:customer_industries"
#         cached = await cache_manager.get(cache_key)
        
#         if cached:
#             return cached
        
#         industries = await BusinessConstantsService.get_customer_industries(db_session)
#         await cache_manager.set(cache_key, industries)
#         return industries
    
#     @staticmethod
#     async def get_customer_industries(db_session):
#         """获取客户行业选项"""
#         # 优先从字典系统获取，如果没有则使用默认值
#         from app.services.admin import DictionaryService
#         try:
#             industries = await DictionaryService.get_dictionary_map(db_session, "industry")
#             return industries if industries else Customer.get_default_industries()
#         except Exception:
#             return Customer.get_default_industries()
    
#     @staticmethod
#     async def get_company_sizes(db_session):
#         """获取公司规模选项"""
#         from app.services.admin import DictionaryService
#         try:
#             sizes = await DictionaryService.get_dictionary_map(db_session, "company_size")
#             return sizes if sizes else Customer.get_default_sizes()
#         except Exception:
#             return Customer.get_default_sizes()
    
#     @staticmethod
#     async def get_opportunity_stages(db_session):
#         """获取商机阶段选项"""
#         from app.services.admin import DictionaryService
#         try:
#             stages = await DictionaryService.get_dictionary_map(db_session, "opportunity_stage")
#             return stages if stages else Opportunity.get_default_stages()
#         except Exception:
#             return Opportunity.get_default_stages()