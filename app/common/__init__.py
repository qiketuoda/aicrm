"""
系统通用模块，例如状态枚举、错误枚举、信息分类等
"""
from .constants import (
    CustomerConstants,
    OpportunityConstants,
    ContractConstants,
    OrderConstants,
    FollowUpConstants,
    LeadConstants,
    UserConstants,
    CommonConstants,
    ProjectConstants,
    get_constant_options,
    CONSTANT_MAPS
)

__all__ = [
    "CustomerConstants",
    "OpportunityConstants", 
    "ContractConstants",
    "OrderConstants",
    "FollowUpConstants",
    "LeadConstants",
    "UserConstants",
    "CommonConstants",
    "ProjectConstants",
    "get_constant_options",
    "CONSTANT_MAPS"
]