"""系统配置管理服务"""
import os
import base64
from cryptography.fernet import Fernet
from typing import List
from app.schemas.admin import ConfigItem
from app.core.config import Settings



class ConfigService:
    def __init__(self):
        # 从环境变量获取加密密钥，如果没有则生成一个
        self.encryption_key = os.getenv("CONFIG_ENCRYPTION_KEY")
        if not self.encryption_key:
            self.encryption_key = Fernet.generate_key().decode()
        
        # 创建加密器
        self.cipher_suite = Fernet(self.encryption_key.encode())

        # 定义需要完全过滤掉的配置项（不出现在前端面板）
        self.filtered_keys = {
            "SECRET_KEY",
            "ALGORITHM",
            "POSTGRES_USER",
            "POSTGRES_SERVER",
            "POSTGRES_PORT",
            "POSTGRES_DB",
            "POSTGRES_PASSWORD",
            "WECHAT_WORK_SECRET",
            "DINGTALK_STREAM_CLIENT_SECRET",
            "OSS_ACCESS_KEY_SECRET",
            "FRONTEND_PRIVATE_KEY"
        }
        
        # 定义敏感配置项
        self.sensitive_keys = {
            "WECHAT_WORK_CORP_ID",
            "WECHAT_WORK_AGENT_ID",
            
            "DINGTALK_APP_ID",
            "POSTGRES_CLIENT_ID",
            "DINGTALK_CLIENT_SECRET",
            
            "DINGTALK_STREAM_CLIENT_ID",
            "OSS_ACCESS_KEY_ID",
            
            "OSS_ENDPOINT",
            "OSS_BUCKET_NAME",
            "PUBLIC_PATHS",
            "ADMIN_PATHS",
            "USER_PATHS",
            "CACHE_REDIS_URL",
            "NO_CACHE_PATHS",
            "PERMISSION_CONFIG",
            "FRONTEND_CONFIG_MAPPING",
            "FRONTEND_DEFAULT_CONFIG",
            
            "FRONTEND_PUBLIC_KEY",
            "LIST_API_DEFAULT_LIMIT",
            "LIST_API_DEFAULT_LIMIT_CUSTOMER",
            "LIST_API_DEFAULT_LIMIT_CONTACT",
            "LIST_API_DEFAULT_LIMIT_FOLLOW_UP",
            "LIST_API_DEFAULT_LIMIT_OPPORTUNITY",
            "LIST_API_DEFAULT_LIMIT_CONTRACT",
            "LIST_API_DEFAULT_LIMIT_ORDER",
            "LIST_API_DEFAULT_LIMIT_INVOICE",
        }
        
        # 配置项描述
        self.config_descriptions = {
            "POSTGRES_USER": "PostgreSQL数据库用户名",
            "POSTGRES_PASSWORD": "PostgreSQL数据库密码",
            "POSTGRES_SERVER": "PostgreSQL服务器地址",
            "POSTGRES_PORT": "PostgreSQL端口号",
            "POSTGRES_DB": "PostgreSQL数据库名",
            "FRONTEND_URL": "前端地址",
            "INIT_DB_ON_STARTUP": "启动时是否初始化数据库",
            "SECRET_KEY": "JWT密钥",
            "ALGORITHM": "JWT算法",
            "ACCESS_TOKEN_EXPIRE_MINUTES": "访问令牌过期时间(分钟)",
            "ENVIRONMENT": "运行环境(DEV/PRO)",
            "DEBUG": "调试模式",
            "ENABLE_DETAILED_LOGGING": "启用详细日志记录",
            "LOG_FILE_PATH": "日志文件路径",
            "PROJECT_NAME": "项目名称",
            "PROJECT_DESCRIPTION": "项目描述",
            "PROJECT_VERSION": "项目版本",
            "WECHAT_WORK_CORP_ID": "企业微信企业ID",
            "WECHAT_WORK_AGENT_ID": "企业微信应用ID",
            "WECHAT_WORK_SECRET": "企业微信应用密钥",
            "WECHAT_WORK_REDIRECT_URI": "企业微信重定向URI",
            "ENABLE_WECHAT_WORK_LOGIN": "启用企业微信登录",
            "DINGTALK_APP_ID": "钉钉应用ID",
            "DINGTALK_CLIENT_ID": "钉钉客户端ID",
            "DINGTALK_CLIENT_SECRET": "钉钉客户端密钥",
            "DINGTALK_REDIRECT_URI": "钉钉重定向URI",
            "DINGTALK_STREAM_CLIENT_ID": "钉钉Stream客户端ID",
            "DINGTALK_STREAM_CLIENT_SECRET": "钉钉Stream客户端密钥",
            "ENABLE_DINGTALK_LOGIN": "启用钉钉登录",
            "OSS_ACCESS_KEY_ID": "阿里云OSS访问密钥ID",
            "OSS_ACCESS_KEY_SECRET": "阿里云OSS访问密钥",
            "OSS_ENDPOINT": "阿里云OSS终端节点",
            "OSS_BUCKET_NAME": "阿里云OSS存储桶名称",
            "FILE_STORAGE_TYPE": "对象存储类型",
            "LOCAL_STORAGE_PATH": "本地存储路径",
            "CACHE_TYPE": "缓存类型，支持内存缓存和redis缓存，默认momery内存缓存",
            "CACHE_DEFAULT_TIMEOUT": "缓存默认超时时间(秒)",
            "CACHE_REDIS_URL": "缓存Redis连接URL,如redis://:mypassword@redis.example.com:6379",
            "CACHE_REDIS_DB": "缓存Redis数据库索引，0-15正数",
            "CACHE_CONFIG": "缓存Profix配置，在需要缓存的类对象里添加Profix匹配设置，会使不同对象具备不同的缓存过期时间",
            "PUBLIC_PATHS": "公开路径",
            "ADMIN_PATHS": "路由鉴权要求：需要鉴权的路径",
            "USER_PATHS": "需要用户权限的路径前缀",
            "NO_CACHE_PATHS": "不缓存路径",
            "PERMISSION_CONFIG": "权限配置",
            "FRONTEND_CONFIG_WHITELIST": "前端配置白名单",
            "FRONTEND_CONFIG_MAPPING": "前端配置映射",
            "FRONTEND_DEFAULT_CONFIG": "前端默认配置",
            "FRONTEND_PRIVATE_KEY": "前端配置获取接口非对称加密私钥",
            "FRONTEND_PUBLIC_KEY": "前端配置获取接口非对称加密公钥",
            "BULK_IMPORT_TEMPLATE_FIELDS": "批量导入模板字段",
            "LIST_API_DEFAULT_LIMIT": "列表API默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_CUSTOMER": "客户列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_CONTACT": "联系人列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_FOLLOW_UP": "跟进记录列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_OPPORTUNITY": "商机列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_CONTRACT": "合同列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_ORDER": "订单列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_INVOICE": "发票列表默认列表加载数量limit配置",
        }
        
        # 配置项分类
        self.config_categories = {
            "POSTGRES_USER": "数据库",
            "POSTGRES_PASSWORD": "数据库",
            "POSTGRES_SERVER": "数据库",
            "POSTGRES_PORT": "数据库",
            "POSTGRES_DB": "数据库",
            "INIT_DB_ON_STARTUP": "数据库",
            "SECRET_KEY": "安全",
            "ALGORITHM": "安全",
            "ACCESS_TOKEN_EXPIRE_MINUTES": "安全",
            "ENVIRONMENT": "系统",
            "DEBUG": "系统",
            "ENABLE_DETAILED_LOGGING": "日志",
            "LOG_FILE_PATH": "日志",
            "PROJECT_NAME": "应用",
            "PROJECT_DESCRIPTION": "应用",
            "PROJECT_VERSION": "应用",
            "WECHAT_WORK_CORP_ID": "企业微信",
            "WECHAT_WORK_AGENT_ID": "企业微信",
            "WECHAT_WORK_SECRET": "企业微信",
            "WECHAT_WORK_REDIRECT_URI": "企业微信",
            "ENABLE_WECHAT_WORK_LOGIN": "企业微信",
            "DINGTALK_APP_ID": "钉钉",
            "DINGTALK_CLIENT_ID": "钉钉",
            "DINGTALK_CLIENT_SECRET": "钉钉",
            "DINGTALK_REDIRECT_URI": "钉钉",
            "DINGTALK_STREAM_CLIENT_ID": "钉钉",
            "DINGTALK_STREAM_CLIENT_SECRET": "钉钉",
            "ENABLE_DINGTALK_LOGIN": "钉钉",
            "OSS_ACCESS_KEY_ID": "存储",
            "OSS_ACCESS_KEY_SECRET": "存储",
            "OSS_ENDPOINT": "存储",
            "OSS_BUCKET_NAME": "存储",
            "FILE_STORAGE_TYPE": "存储",
            "LOCAL_STORAGE_PATH": "存储",
            "CACHE_TYPE": "缓存",
            "CACHE_DEFAULT_TIMEOUT": "缓存",
            "CACHE_REDIS_URL": "缓存",
            "CACHE_REDIS_DB": "缓存",
            "CACHE_CONFIG": "缓存",
            "FRONTEND_CONFIG_WHITELIST": "前端配置项",
            "FRONTEND_CONFIG_MAPPING": "前端配置项",
            "FRONTEND_DEFAULT_CONFIG": "前端配置项",
            "FRONTEND_PRIVATE_KEY": "前端配置项",
            "FRONTEND_PUBLIC_KEY": "前端配置项",
            "BULK_IMPORT_TEMPLATE_FIELDS":"前端配置项",
            "LIST_API_DEFAULT_LIMIT": "列表API默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_CUSTOMER": "客户列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_CONTACT": "联系人列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_FOLLOW_UP": "跟进记录列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_OPPORTUNITY": "商机列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_CONTRACT": "合同列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_ORDER": "订单列表默认列表加载数量limit配置",
            "LIST_API_DEFAULT_LIMIT_INVOICE": "发票列表默认列表加载数量limit配置",
        }

    def encrypt_value(self, value: str) -> str:
        """加密敏感配置项"""
        return self.cipher_suite.encrypt(value.encode()).decode()

    def decrypt_value(self, encrypted_value: str) -> str:
        """解密敏感配置项"""
        return self.cipher_suite.decrypt(encrypted_value.encode()).decode()

    def get_all_config_items(self) -> List[ConfigItem]:
        """获取所有配置项"""
        settings = Settings()
        config_items = []
        
        # 获取Settings类的所有字段
        for field_name, field_info in Settings.model_fields.items():
            # 跳过需要完全过滤的配置项
            if field_name in self.filtered_keys:
                continue
            # 跳过属性方法
            if callable(getattr(settings, field_name)):
                continue
                
            value = getattr(settings, field_name)
            default_value = field_info.default
            
            # 处理从环境变量获取的默认值
            if hasattr(Settings, field_name):
                field = getattr(Settings, field_name)
                if hasattr(field, 'default'):
                    default_value = field.default
            
            is_sensitive = field_name in self.sensitive_keys
            
            # 对于敏感配置项，隐藏实际值
            display_value = "********" if is_sensitive and value else str(value) if value is not None else None
            display_default = "********" if is_sensitive and default_value else str(default_value) if default_value is not None else None
            
            config_item = ConfigItem(
                key=field_name,
                value=display_value,
                default_value=display_default,
                description=self.config_descriptions.get(field_name, ""),
                is_sensitive=is_sensitive,
                category=self.config_categories.get(field_name, "其他")
            )
            config_items.append(config_item)
            
        return config_items

    def update_config_item(self, key: str, value: str) -> bool:
        """更新配置项"""
        # 检查配置项是否存在
        if key not in Settings.model_fields:
            return False
            
        env_file_path = ".env"
        env_lines = []
        
        # 如果.env文件存在，则读取现有内容
        if os.path.exists(env_file_path):
            with open(env_file_path, "r", encoding="utf-8") as f:
                env_lines = f.readlines()
        
        # 处理敏感配置项的加密
        final_value = value
        if key in self.sensitive_keys:
            final_value = self.encrypt_value(value)
        
        # 查找并更新配置项
        key_found = False
        for i, line in enumerate(env_lines):
            if line.strip() and not line.startswith("#"):
                if "=" in line:
                    env_key, _ = line.split("=", 1)
                    if env_key.strip() == key:
                        env_lines[i] = f"{key}={final_value}\n"
                        key_found = True
                        break
        
        # 如果没有找到配置项，则添加新的配置项
        if not key_found:
            env_lines.append(f"{key}={final_value}\n")
        
        # 写入文件
        with open(env_file_path, "w", encoding="utf-8") as f:
            f.writelines(env_lines)
            
        return True

    def get_encryption_key(self) -> str:
        """获取加密密钥"""
        return self.encryption_key or ""
    
