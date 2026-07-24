# 应用的配置关键，使用pydantic_settings

from pydantic_settings import BaseSettings
from typing import Optional,List,Dict,Set,Union,Any
import os
from dotenv import load_dotenv
import json

load_dotenv()


class Settings(BaseSettings):
    # 数据库配置
    POSTGRES_USER: str = os.getenv("POSTGRES_USER", "postgres")
    POSTGRES_PASSWORD: str = os.getenv("POSTGRES_PASSWORD", "postgres")
    POSTGRES_SERVER: str = os.getenv("POSTGRES_SERVER", "localhost")
    POSTGRES_PORT: str = os.getenv("POSTGRES_PORT", "5432")
    POSTGRES_DB: str = os.getenv("POSTGRES_DB", "cloud_provider")
    
    @property
    def DATABASE_URL(self) -> str:
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
    
    # 认证方式配置: 'cookie' 或 'localstorage'
    AUTH_METHOD:str = os.getenv('AUTH_METHOD', 'cookie')
    
    # 前端定向地址
    FRONTEND_URL:str =os.getenv("FRONTEND_URL", "")

    # 数据库初始化开关
    INIT_DB_ON_STARTUP: bool = os.getenv("INIT_DB_ON_STARTUP", "False").lower() == "true"

    # JWT配置
    SECRET_KEY: str = os.getenv("SECRET_KEY", "")  # 在生产环境中应该使用更安全的密钥
    ALGORITHM: str = os.getenv("ALGORITHM", "")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "600"))

    # 环境配置 (DEV/PRO)
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "DEV")  # DEV or PRO

    # FastAPI 接口文档独立开关（生产环境建议关闭）
    # 优先级高于 ENVIRONMENT 属性，设为 true 即关闭对应端点
    DISABLE_DOCS: bool = os.getenv("DISABLE_DOCS", "False").lower() == "true"
    DISABLE_REDOC: bool = os.getenv("DISABLE_REDOC", "False").lower() == "true"
    DISABLE_OPENAPI: bool = os.getenv("DISABLE_OPENAPI", "False").lower() == "true"

    @property
    def OPENAPI_URL(self) -> Optional[str]:
        if self.DISABLE_OPENAPI or self.ENVIRONMENT == "PRO":
            return None
        return "/openapi.json"
    
    @property
    def DOCS_URL(self) -> Optional[str]:
        if self.DISABLE_DOCS or self.ENVIRONMENT == "PRO":
            return None
        return "/docs"
    
    @property
    def REDOC_URL(self) -> Optional[str]:
        if self.DISABLE_REDOC or self.ENVIRONMENT == "PRO":
            return None
        return "/redoc"
    
    # 应用配置
    DEBUG: bool = os.getenv("DEBUG", "True").lower() == "true"

     # 日志配置
    ENABLE_DETAILED_LOGGING: bool = os.getenv("ENABLE_DETAILED_LOGGING", "False").lower() == "true"
    LOG_FILE_PATH: str = os.getenv("LOG_FILE_PATH", "logs/app.log")

    PROJECT_NAME: str = os.getenv("PROJECT_NAME", "Cloud Provider CRM System")
    PROJECT_DESCRIPTION: str = os.getenv("PROJECT_DESCRIPTION", "Cloud Provider CRM System")
    PROJECT_VERSION: str = os.getenv("PROJECT_VERSION", "1.0.0")
    # API 版本号前缀，统一管理方便切换版本（完整路径：/api/{API_VERSION}/...）
    API_VERSION: str = os.getenv("API_VERSION", "v1")
    

    # 企微相关配置
    WECHAT_WORK_CORP_ID: str = os.getenv("WECHAT_WORK_CORP_ID", "")
    WECHAT_WORK_AGENT_ID: str = os.getenv("WECHAT_WORK_AGENT_ID", "")
    WECHAT_WORK_SECRET: str = os.getenv("WECHAT_WORK_SECRET", "")
    WECHAT_WORK_REDIRECT_URI: str = os.getenv("WECHAT_WORK_REDIRECT_URI", "")
    # 控制是否启用企业微信登录
    ENABLE_WECHAT_WORK_LOGIN: bool = os.getenv("ENABLE_WECHAT_WORK_LOGIN", "False").lower() == "true"
    # ========== 企微消息推送相关配置 ==========
    ENABLE_WECHAT_WORK_MESSAGE: bool = os.getenv("ENABLE_WECHAT_WORK_MESSAGE", "False").lower() == "true"  # 是否启用企微消息推送
    WECHAT_WORK_MESSAGE_AGENT_ID: str = os.getenv("WECHAT_WORK_MESSAGE_AGENT_ID", "")  # 消息推送应用AgentId
    WECHAT_WORK_MESSAGE_FRONTEND_URL: str = os.getenv("WECHAT_WORK_MESSAGE_FRONTEND_URL", "")  # 前端跳转链接
    WECHAT_WORK_MESSAGE_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("WECHAT_WORK_MESSAGE_TOKEN_EXPIRE_MINUTES", "60"))  # 令牌过期时间，默认60分钟
    
    # ========== 企微自建应用审批相关配置 ==========
    ENABLE_WECHAT_WORK_APPROVAL: bool = os.getenv("ENABLE_WECHAT_WORK_APPROVAL", "False").lower() == "true"  # 是否启用企微审批
    WECHAT_WORK_APPROVAL_TEMPLATE_ID: str = os.getenv("WECHAT_WORK_APPROVAL_TEMPLATE_ID", "a3e88b908201f407de3271c72a834806_932090922")  # 审批模板ID
    # ========== 企微回调URL验证相关配置 ==========
    WECHAT_WORK_CALLBACK_TOKEN: str = os.getenv("WECHAT_WORK_CALLBACK_TOKEN", "")  # 企微回调Token
    WECHAT_WORK_ENCODING_AES_KEY: str = os.getenv("WECHAT_WORK_ENCODING_AES_KEY", "")  # 企微EncodingAESKey


    # 钉钉相关配置（新方案）
    DINGTALK_APP_ID: str = os.getenv("DINGTALK_APP_ID", "")
    DINGTALK_CLIENT_ID: str = os.getenv("DINGTALK_CLIENT_ID", "")
    DINGTALK_CLIENT_SECRET: str = os.getenv("DINGTALK_CLIENT_SECRET", "")
    DINGTALK_REDIRECT_URI: str = os.getenv("DINGTALK_REDIRECT_URI", "")
    # Stream模式专用参数
    DINGTALK_STREAM_CLIENT_ID: str = os.getenv("DINGTALK_STREAM_CLIENT_ID", "")
    DINGTALK_STREAM_CLIENT_SECRET: str = os.getenv("DINGTALK_STREAM_CLIENT_SECRET", "")
    # 控制是否启用钉钉登录
    ENABLE_DINGTALK_LOGIN: bool = os.getenv("ENABLE_DINGTALK_LOGIN", "False").lower() == "true"
    # 控制是否启用钉钉Stream服务
    ENABLE_DINGTALK_STREAM: bool = os.getenv("ENABLE_DINGTALK_STREAM", "False").lower() == "true"
    
    # ========== CodeBuddy (Workbuddy) 企业版 OIDC 配置 ==========
    CODEBUDDY_CLIENT_ID: str = os.getenv("CODEBUDDY_CLIENT_ID", "")  # Workbuddy 企业应用 Client ID
    CODEBUDDY_CLIENT_SECRET: str = os.getenv("CODEBUDDY_CLIENT_SECRET", "")  # Workbuddy 企业应用 Client Secret
    
    # ========== TRAE 企业版 API 配置 ==========
    TRAE_APP_ID: str = os.getenv("TRAE_APP_ID", "")  # TRAE 企业版应用 ID
    TRAE_APP_SECRET: str = os.getenv("TRAE_APP_SECRET", "")  # TRAE 企业版应用 Secret
    
    
    
    # OSS配置
    OSS_ACCESS_KEY_ID: str = os.getenv("OSS_ACCESS_KEY_ID", "")
    OSS_ACCESS_KEY_SECRET: str = os.getenv("OSS_ACCESS_KEY_SECRET", "")
    OSS_ENDPOINT: str = os.getenv("OSS_ENDPOINT", "")
    OSS_BUCKET_NAME: str = os.getenv("OSS_BUCKET_NAME", "")


    FILE_STORAGE_TYPE: str = os.getenv("FILE_STORAGE_TYPE", "oss")
    LOCAL_STORAGE_PATH: str = os.getenv("LOCAL_STORAGE_PATH", "")


    # 文件自动迁移开关：True（启用自动迁移）或 False（禁用自动迁移）
    # 仅在 FILE_STORAGE_STRUCTURE='user-based' 时生效
    FILE_AUTO_MIGRATION: bool = os.getenv("FILE_AUTO_MIGRATION", "True").lower() == "true"
    
    # 文件目录结构模式：'legacy'（旧的平行结构）或 'user-based'（新的嵌套结构）
    FILE_STORAGE_STRUCTURE: str = os.getenv("FILE_STORAGE_STRUCTURE", "legacy")


    # 登录安全配置
    # 登录尝试次数限制配置
    LOGIN_MAX_ATTEMPTS: int = int(os.getenv("LOGIN_MAX_ATTEMPTS", "5"))
    LOGIN_LOCKOUT_DURATION: int = int(os.getenv("LOGIN_LOCKOUT_DURATION", "1800"))  # 默认30分钟
    
    # 用户并发访问限制配置
    USER_CONCURRENT_LIMIT: int = int(os.getenv("USER_CONCURRENT_LIMIT", "10"))
    USER_RATE_LIMIT_WINDOW: int = int(os.getenv("USER_RATE_LIMIT_WINDOW", "60"))  # 默认60秒
    
    #路由鉴权要求：不需要鉴权的路径
    PUBLIC_PATHS: List[str] = [
        "/login",
        "/register",
        "/api/v1/auth/login",
        "/api/v1/admin/auth/login",
        "/docs",
        "/redoc",
        "/openapi.json",
        "/api/v1/crm/wechat/approval-callback",
        "/mcp/events",          # MCP 前端数据同步 SSE 端点（无鉴权）
        "/mcp/sse"              # MCP 协议 SSE 连接端点（URL参数鉴权）
     ]
    

    # 路由鉴权要求：需要鉴权的路径，但不需要路径映射数据库约束
    ADMIN_PATHS: List[str] = [
        "/admin"
    ]
    
    # 需要用户权限的路径前缀
    USER_PATHS: List[str] = [
        "/crm",
        "/dashboard"
    ]


    # Casbin 配置
    ENABLE_CASBIN: bool = os.getenv("ENABLE_CASBIN", "True").lower() == "true"
    CASBIN_MODEL_PATH: str = os.getenv("CASBIN_MODEL_PATH", "app/core/casbin_model.conf")
    CASBIN_POLICY_PATH: str = os.getenv("CASBIN_POLICY_PATH", "app/core/casbin_policy.csv")
    CASBIN_ADAPTER_TYPE: str = os.getenv("CASBIN_ADAPTER_TYPE", "file")  # file or database
    CASBIN_FALLBACK_TO_OLD: bool = os.getenv("CASBIN_FALLBACK_TO_OLD", "True").lower() == "true"  # Casbin 失效时是否回退到旧权限系统

    # 缓存配置
    CACHE_ENABLED: bool = os.getenv("CACHE_ENABLED", "False").lower() == "true"
    CACHE_TYPE: str = os.getenv("CACHE_TYPE", "memory")  # 或 "redis"
    CACHE_DEFAULT_TIMEOUT: int = int(os.getenv("CACHE_DEFAULT_TIMEOUT", "300"))  # 默认缓存时间(秒)
    CACHE_REDIS_URL: str = os.getenv("CACHE_REDIS_URL", "redis://localhost:6379/1")  # Redis连接URL
    CACHE_REDIS_DB: int = int(os.getenv("CACHE_REDIS_DB", "1"))
    # 缓存配置字典，JSON格式字符串
    CACHE_CONFIG: str = os.getenv("CACHE_CONFIG", json.dumps({
        'dict:*': 3600,      # 字典缓存1小时
        'user:*': 1800,      # 用户缓存30分钟
        'config:*': 7200,    # 配置缓存2小时
        'session:*': 3600,   # 会话缓存1小时
    }))
    # 不需要缓存的路由路径
    NO_CACHE_PATHS: List[str] = [
        "/api/v1/auth/login",
        "/api/v1/admin/auth/login",
        "/api/v1/users/me",
        "/api/v1/admin/users/me",
        "/api/v1/auth/logout"
    ]

    # 代理配置 - 用于云端部署时的缓存键生成
    PROXY_HEADERS_ENABLED: bool = os.getenv("PROXY_HEADERS_ENABLED", "False").lower() == "true"  # 是否启用代理头处理
    PROXY_HEADER_SCHEME: str = os.getenv("PROXY_HEADER_SCHEME", "X-Forwarded-Proto")  # 代理协议头名称
    PROXY_HEADER_HOST: str = os.getenv("PROXY_HEADER_HOST", "X-Forwarded-Host")     # 代理主机头名称
    PROXY_HEADER_PATH: str = os.getenv("PROXY_HEADER_PATH", "X-Forwarded-Path")

    # 会话管理配置
    SESSION_CLEANUP_INTERVAL: int = int(os.getenv("SESSION_CLEANUP_INTERVAL", "3600"))  # 会话清理间隔(秒)，默认1小时
    SESSION_EXPIRE_TIME: int = int(os.getenv("SESSION_EXPIRE_TIME", "86400"))  # 会话过期时间(秒)，默认24小时
    TEMP_FILE_RETENTION_TIME: int = int(os.getenv("TEMP_FILE_RETENTION_TIME", "172800"))  # 临时文件保留时间(秒)，默认48小时
    
    # 合同编号生成规则
    # 格式：前缀 + 日期 + 序号
    # 例如：HT + 年月日 + 4位序号 = HT202602180001
    CONTRACT_NUMBER_PREFIX: str = os.getenv("CONTRACT_NUMBER_PREFIX", "HT")
    CONTRACT_NUMBER_DATE_FORMAT: str = os.getenv("CONTRACT_NUMBER_DATE_FORMAT", "%Y%m%d")
    CONTRACT_NUMBER_SEQUENCE_LENGTH: int = int(os.getenv("CONTRACT_NUMBER_SEQUENCE_LENGTH", "4"))
    
    # 订单编号生成规则
    # 格式：前缀 + 日期 + 序号
    # 例如：DD + 年月日 + 4位序号 = DD202602180001
    ORDER_NUMBER_PREFIX: str = os.getenv("ORDER_NUMBER_PREFIX", "DD")
    ORDER_NUMBER_DATE_FORMAT: str = os.getenv("ORDER_NUMBER_DATE_FORMAT", "%Y%m%d")
    ORDER_NUMBER_SEQUENCE_LENGTH: int = int(os.getenv("ORDER_NUMBER_SEQUENCE_LENGTH", "4"))


    # 权限配置数据过滤配置
    PERMISSION_CONFIG: Dict[str, Any] = {
    "customer": {
        "actions": ["create", "read", "update", "delete", "export"],
        "data_scopes": ["all", "department", "self"],
        "public_field": "is_public",  # 公海字段
        "assigned_to_field": "assigned_to"  # 分配字段
    },
    "contact": {
        "actions": ["create", "read", "update", "delete"],
        "data_scopes": ["all", "department", "self"],
        "assigned_to_field": "assigned_to"
    },
    "follow_up": {
        "actions": ["create", "read", "update", "delete"],
        "data_scopes": ["all", "department", "self"],
        "assigned_to_field": "assigned_to"
    },
    "opportunity": {
        "actions": ["create", "read", "update", "delete"],
        "data_scopes": ["all", "department", "self"],
        "assigned_to_field": "assigned_to"
    },
    "contract": {
        "actions": ["create", "read", "update", "delete"],
        "data_scopes": ["all", "department", "self"],
        "assigned_to_field": "assigned_to"
    },
    "order": {
        "actions": ["create", "read", "update", "delete"],
        "data_scopes": ["all", "department", "self"],
        "assigned_to_field": "assigned_to"
    },
    "product": {
        "actions": ["create", "read", "update", "delete"],
        "data_scopes": ["all"],  # 产品对所有用户可见
        "assigned_to_field": "assigned_to"
    },
    "role": {
    "actions": ["create", "read", "update", "delete"],
    "data_scopes": ["all"],
    "assigned_to_field": "assigned_to"
    },
    # 添加发票实体权限配置
        "invoice": {
            "actions": ["create", "read", "update", "delete", "export"],
            "data_scopes": ["all", "department", "self"],
            "assigned_to_field": "assigned_to"
        }
    }


    # 定义前端可访问的配置项白名单
    FRONTEND_CONFIG_WHITELIST: Set[str] = {
        "PROJECT_NAME",
        "ENABLE_WECHAT_WORK_LOGIN",
        "ENABLE_DINGTALK_LOGIN",
        "ENABLE_WECHAT_WORK_MESSAGE",
        "ENABLE_WECHAT_WORK_APPROVAL",
        "FRONTEND_URL",
        "DEBUG"
    }
    # 前端配置项映射关系
    # 将后端配置项映射到前端配置项
    FRONTEND_CONFIG_MAPPING: Dict[str, str] = {
        "PROJECT_NAME": "appName",
        "ENABLE_WECHAT_WORK_LOGIN": "enableWechatWorkLogin",
        "ENABLE_DINGTALK_LOGIN": "enableDingtalkLogin",
        "ENABLE_WECHAT_WORK_MESSAGE": "enableWechatWorkMessage",
        "ENABLE_WECHAT_WORK_APPROVAL": "enableWechatWorkApproval",
        "FRONTEND_URL": "apiBaseUrl",
        "DEBUG": "debug"
    }
    # 前端默认配置值（用于前端特有配置项）
    FRONTEND_DEFAULT_CONFIG: Dict[str, Any] = {
        "wechatWorkLoginMode": "iframe",
        "useDemoData": False,
        "demoDataMode": "static"
    }
    # 前端RSA私钥（用于签名前端配置）
    FRONTEND_PRIVATE_KEY: str = os.getenv("FRONTEND_PRIVATE_KEY", "")
    
    # 前端RSA公钥（用于验证签名）
    FRONTEND_PUBLIC_KEY: str = os.getenv("FRONTEND_PUBLIC_KEY", "")



    # 批量导入默认字段配置
    BULK_IMPORT_DEFAULT_FIELDS: Dict[str, List[str]] = {
        'customer': [
        'customer_name', 'customer_type', 'customer_subtype', 
        'relationship_status', 'senior_student_size', 'total_size', 'address', 
        'assigned_to', 'notes'
    ],
    'lead': [
        'company', 'contact_name', 'email', 'phone', 'website',
        'industry', 'lead_source', 'lead_status', 'lead_score', 'notes',
        'assigned_to', 'assigned_to_type', 'is_converted', 'converted_customer_id',
        'created_at', 'updated_at', 'extra_data'
    ],
    'contact': [
        'name', 'email', 'phone', 'mobile', 'job_title', 'department', 'birthday',
        'notes', 'customer_id', 'assigned_to', 'is_primary', 'created_at', 'updated_at', 'extra_data'
    ],
    'opportunity': [
        'opportunity_name', 'description', 'opportunity_stage', 'expected_close_date',
        'probability', 'amount', 'currency', 'customer_id', 'contact_id', 'assigned_to',
        'created_at', 'updated_at', 'extra_data'
    ],
    'contract': [
        'contract_number', 'contract_name', 'description', 'amount', 'currency',
        'signing_date', 'effective_date', 'expiration_date', 'customer_id', 'opportunity_id', 'contact_id',
        'assigned_to', 'status', 'created_at', 'updated_at', 'extra_data'
    ],
    'order': [
        'order_number', 'description', 'amount', 'currency', 'order_date',
        'expected_delivery_date', 'actual_delivery_date', 'customer_id', 'contact_id', 'assigned_to',
        'status', 'created_at', 'updated_at', 'extra_data'
    ],
    'product': [
        'product_code', 'product_name', 'description', 'product_category',
        'product_brand', 'product_model', 'product_unit', 'unit_price', 'currency',
        'stock_quantity', 'min_stock_level', 'status', 'assigned_to', 'created_at', 'updated_at', 'extra_data'
    ],
    'invoice': [
        'invoice_number', 'amount', 'currency', 'issue_date', 'due_date',
        'customer_id', 'contract_id', 'order_id', 'invoice_type', 'status', 'notes',
        'assigned_to', 'created_at', 'updated_at', 'extra_data'
    ],
    'followup': [
        'subject', 'content', 'follow_up_type', 'follow_up_status', 'scheduled_time',
        'completed_time', 'lead_id', 'customer_id', 'contact_id', 'opportunity_id', 'assigned_to',
        'created_at', 'updated_at', 'extra_data'
    ],
    'public-customer': [
        'public_customer_id','public_customer_name', 'public_customer_type', 'public_customer_subtype', 
        'public_relationship_status', 'public_industry', 'public_company_size', 'public_annual_revenue', 
        'public_website', 'public_phone', 'public_fax', 'public_address', 'public_city', 'public_state', 
        'public_country', 'public_zipcode', 'public_description', 'public_notes', 'public_assigned_to', 
        'public_assigned_to_type', 'public_is_active', 'public_is_public', 'public_entered_public_at', 
        'public_created_at', 'public_updated_at', 'public_extra_data'
    ],
    # 复数形式（与单数形式相同配置）
    'customers': [
            'customer_name', 'customer_type', 'customer_subtype', 
            'relationship_status', 'senior_student_size', 'total_size', 'address', 
            'assigned_to', 'notes'
        ],
        'leads': [
            'company', 'contact_name', 'email', 'phone', 'website',
            'industry', 'lead_source', 'lead_status', 'lead_score', 'notes',
            'assigned_to', 'assigned_to_type', 'is_converted', 'converted_customer_id',
            'created_at', 'updated_at', 'extra_data'
        ],
        'contacts': [
            'name', 'email', 'phone', 'mobile', 'job_title', 'department', 'birthday',
            'notes', 'customer_id', 'assigned_to', 'is_primary', 'created_at', 'updated_at', 'extra_data'
        ],
        'opportunities': [
            'opportunity_name', 'description', 'opportunity_stage', 'expected_close_date',
            'probability', 'amount', 'currency', 'customer_id', 'contact_id', 'assigned_to',
            'created_at', 'updated_at', 'extra_data'
        ],
        'contracts': [
            'contract_number', 'contract_name', 'description', 'amount', 'currency',
            'signing_date', 'effective_date', 'expiration_date', 'customer_id', 'opportunity_id', 'contact_id',
            'assigned_to', 'status', 'created_at', 'updated_at', 'extra_data'
        ],
        'orders': [
            'order_number', 'description', 'amount', 'currency', 'order_date',
            'expected_delivery_date', 'actual_delivery_date', 'customer_id', 'contact_id', 'assigned_to',
            'status', 'created_at', 'updated_at', 'extra_data'
        ],
        'products': [
            'product_code', 'product_name', 'description', 'product_category',
            'product_brand', 'product_model', 'product_unit', 'unit_price', 'currency',
            'stock_quantity', 'min_stock_level', 'status', 'assigned_to', 'created_at', 'updated_at', 'extra_data'
        ],
        'invoices': [
            'invoice_number', 'amount', 'currency', 'issue_date', 'due_date',
            'customer_id', 'contract_id', 'order_id', 'invoice_type', 'status', 'notes',
            'assigned_to', 'created_at', 'updated_at', 'extra_data'
        ],
        'followups': [
            'subject', 'content', 'follow_up_type', 'follow_up_status', 'scheduled_time',
            'completed_time', 'lead_id', 'customer_id', 'contact_id', 'opportunity_id', 'assigned_to',
            'created_at', 'updated_at', 'extra_data'
        ],
        'public-customers': [
            'public_customer_id','public_customer_name', 'public_customer_type', 'public_customer_subtype', 
            'public_relationship_status', 'public_industry', 'public_company_size', 'public_annual_revenue', 
            'public_website', 'public_phone', 'public_fax', 'public_address', 'public_city', 'public_state', 
            'public_country', 'public_zipcode', 'public_description', 'public_notes', 'public_assigned_to', 
            'public_assigned_to_type', 'public_is_active', 'public_is_public', 'public_entered_public_at', 
            'public_created_at', 'public_updated_at', 'public_extra_data'
        ]
    }



    # 批量导入字段显示名称映射
    BULK_IMPORT_FIELD_DISPLAY_NAMES: Dict[str, str] = {
    # Customer相关字段
    'customer_name': '客户名称（官方全称）',
    'customer_type': '客户类型',
    'customer_subtype': '客户子类型',
    'relationship_status': '客情状态',
    'senior_student_size': '高三人数规模',
    'total_size': '整体规模',
    'address': '客户地址',
    'assigned_to': '业务负责人',
    'notes': '备注',
    
    # Lead相关字段
    'company': '公司',
    'contact_name': '联系人',
    'email': '邮箱',
    'lead_source': '线索来源',
    'lead_status': '线索状态',
    'lead_score': '线索评分',
    'is_converted': '是否已转化',
    'converted_customer_id': '转化客户ID',
    
    # Contact相关字段
    'name': '姓名',
    'job_title': '职位',
    'department': '部门',
    'mobile': '手机',
    'birthday': '生日',
    'is_primary': '主要联系人',
    
    # Follow-up相关字段
    'subject': '主题',
    'content': '内容',
    'follow_up_type': '跟进类型',
    'follow_up_status': '跟进状态',
    'scheduled_time': '计划时间',
    'completed_time': '完成时间',

    # 公海客户相关字段
    'public_customer_id': '公海客户ID',
    'public_customer_name': '公海客户名称',
    'public_customer_type': '公海客户类型',
    'public_customer_subtype': '公海客户子类型',
    'public_relationship_status': '公海客情状态',
    'public_industry': '公海行业',
    'public_company_size': '公海公司规模',
    'public_annual_revenue': '公海年营业额',
    'public_website': '公海网站',
    'public_phone': '公海电话',
    'public_fax': '公海传真',
    'public_address': '公海地址',
    'public_city': '公海城市',
    'public_state': '公海省份',
    'public_country': '公海国家',
    'public_zipcode': '公海邮编',
    'public_description': '公海描述',
    'public_notes': '公海备注',
    'public_assigned_to': '公海负责人',
    'public_assigned_to_type': '公海负责人类型',
    'public_is_active': '公海是否活跃',
    'public_is_public': '公海是否公海',
    'public_entered_public_at': '公海进入公海时间',
    'public_created_at': '公海创建时间',
    'public_updated_at': '公海更新时间',
    'public_extra_data': '公海扩展数据',

    # Opportunity相关字段
    'opportunity_name': '商机名称',
    'opportunity_stage': '商机阶段',
    'expected_close_date': '预计成交日期',
    'probability': '成交概率',
    'amount': '金额',
    'currency': '货币',
    
    # Contract相关字段
    'contract_number': '合同编号',
    'contract_name': '合同名称',
    'signing_date': '签署日期',
    'effective_date': '生效日期',
    'expiration_date': '到期日期',
    'status': '状态',
    
    # Order相关字段
    'order_number': '订单编号',
    'order_date': '订单日期',
    'expected_delivery_date': '预计交付日期',
    'actual_delivery_date': '实际交付日期',
    'customer_id': '客户ID',
    'contact_id': '联系人ID',
    
    # Product相关字段
    'product_code': '产品编码',
    'product_name': '产品名称',
    'product_category': '产品分类',
    'product_brand': '品牌',
    'product_model': '型号',
    'product_unit': '单位',
    'unit_price': '单价',
    'stock_quantity': '库存数量',
    'min_stock_level': '最低库存',
    
    # Invoice相关字段
    'invoice_number': '发票编号',
    'issue_date': '开票日期',
    'due_date': '到期日期',
    'invoice_type': '发票类型',
    
    # User相关字段
    'user_id': '用户ID',
    'username': '用户名',
    'full_name': '全名',
    'is_admin': '是否管理员',
    'is_superuser': '是否超级用户',
    'user_type': '用户类型',
    
    # 其他通用字段
    'id': 'ID',
    }
    # 批量导入批次大小
    BULK_IMPORT_BATCH_SIZE: int = int(os.getenv("BULK_IMPORT_BATCH_SIZE", "50"))
    DEV_MODE_CONFIG_COMPARE: bool = os.getenv("DEV_MODE_CONFIG_COMPARE", "False").lower() == "true"


    LIST_API_DEFAULT_LIMIT: int = int(os.getenv("LIST_API_DEFAULT_LIMIT", "1000"))
    LIST_API_DEFAULT_LIMIT_CUSTOMER: int = int(os.getenv("LIST_API_DEFAULT_LIMIT_CUSTOMER", str(LIST_API_DEFAULT_LIMIT)))
    LIST_API_DEFAULT_LIMIT_CONTACT: int = int(os.getenv("LIST_API_DEFAULT_LIMIT_CONTACT", str(LIST_API_DEFAULT_LIMIT)))
    LIST_API_DEFAULT_LIMIT_FOLLOW_UP: int = int(os.getenv("LIST_API_DEFAULT_LIMIT_FOLLOW_UP", str(LIST_API_DEFAULT_LIMIT)))
    LIST_API_DEFAULT_LIMIT_OPPORTUNITY: int = int(os.getenv("LIST_API_DEFAULT_LIMIT_OPPORTUNITY", str(LIST_API_DEFAULT_LIMIT)))
    LIST_API_DEFAULT_LIMIT_CONTRACT: int = int(os.getenv("LIST_API_DEFAULT_LIMIT_CONTRACT", str(LIST_API_DEFAULT_LIMIT)))
    LIST_API_DEFAULT_LIMIT_ORDER: int = int(os.getenv("LIST_API_DEFAULT_LIMIT_ORDER", str(LIST_API_DEFAULT_LIMIT)))
    LIST_API_DEFAULT_LIMIT_INVOICE: int = int(os.getenv("LIST_API_DEFAULT_LIMIT_INVOICE", str(LIST_API_DEFAULT_LIMIT)))


    # 审批模式配置: 'js-sdk' 或 'native'
    APPROVAL_MODE: str = os.getenv("APPROVAL_MODE", "js-sdk")
    # AI助手相关配置
    DASHSCOPE_API_KEY: Optional[str] = os.getenv("DASHSCOPE_API_KEY")
    BAILIAN_APP_ID: Optional[str] = os.getenv("BAILIAN_APP_ID")
    AI_ASSISTANT_SESSION_TIMEOUT: int = int(os.getenv("AI_ASSISTANT_SESSION_TIMEOUT", "30"))  # AI助手会话超时时间（秒）

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        #忽略多余字段
        extra = "ignore"

settings = Settings()