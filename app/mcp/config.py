"""
MCP 配置模块

配置说明：
- MCP 作为 CRM 应用的内嵌模块，统一使用主应用 Settings（app.core.config.settings）
- 本模块仅保留 MCP 协议相关的专有配置项（API Key、超时、端点路径等）
- 企业版鉴权密钥（TRAE_APP_ID、CODEBUDDY_CLIENT_ID 等）统一在根目录 .env 中配置
"""

import os
from typing import List, Optional

from app.core.config import settings as app_settings


class MCPSettings:
    """MCP 服务专有配置（仅 MCP 协议相关项）"""

    # MCP API Key 鉴权
    MCP_API_KEY: str = os.getenv("MCP_API_KEY", "crm-mcp-dev-key-2026")

    # MCP API Key 到 CRM 用户的映射
    MCP_API_KEY_USER_MAPPING: str = os.getenv("MCP_API_KEY_USER_MAPPING", "{}")

    # 默认MCP映射用户（当API Key未指定映射时使用）
    MCP_DEFAULT_USERNAME: str = os.getenv("MCP_DEFAULT_USERNAME", "admin")

    # MCP 服务端点路径
    MCP_SSE_PATH: str = os.getenv("MCP_SSE_PATH", "/mcp/sse")
    MCP_MESSAGES_PATH: str = os.getenv("MCP_MESSAGES_PATH", "/mcp/messages")
    MCP_AUTH_TOKEN_PATH: str = os.getenv("MCP_AUTH_TOKEN_PATH", "/mcp/auth/token")
    MCP_TOOLS_LIST_PATH: str = os.getenv("MCP_TOOLS_LIST_PATH", "/mcp/tools")
    MCP_EVENTS_PATH: str = os.getenv("MCP_EVENTS_PATH", "/mcp/events")

    # MCP 服务器名称和版本
    MCP_SERVER_NAME: str = os.getenv("MCP_SERVER_NAME", "crm-mcp-server")
    MCP_SERVER_VERSION: str = os.getenv("MCP_SERVER_VERSION", "1.0.0")

    # MCP 工具前缀
    MCP_TOOL_PREFIX: str = os.getenv("MCP_TOOL_PREFIX", "crm_")

    # 工具执行超时
    MCP_TOOL_TIMEOUT: int = int(os.getenv("MCP_TOOL_TIMEOUT", "60"))

    # 是否启用企业身份自动映射
    MCP_ENABLE_ENTERPRISE_AUTO_MAP: bool = os.getenv(
        "MCP_ENABLE_ENTERPRISE_AUTO_MAP", "True"
    ).lower() == "true"

    # 是否启用MCP调试日志
    MCP_DEBUG: bool = os.getenv("MCP_DEBUG", "False").lower() == "true"

    # ----- 以下为委托给主 Settings 的配置属性 -----
    # 企业版鉴权密钥统一在根目录 .env 中通过主 Settings 配置
    # 文档: https://docs.trae.cn/enterprise_authentication
    # 文档: https://www.codebuddy.cn/apiDocs/open-platform.html

    @property
    def MCP_TRAE_APP_ID(self) -> str:
        return os.getenv("MCP_TRAE_APP_ID", app_settings.TRAE_APP_ID or "")

    @property
    def MCP_TRAE_APP_SECRET(self) -> str:
        return os.getenv("MCP_TRAE_APP_SECRET", app_settings.TRAE_APP_SECRET or "")

    MCP_TRAE_API_DOMAIN: str = os.getenv(
        "MCP_TRAE_API_DOMAIN", "https://api.enterprise.trae.cn"
    )

    @property
    def MCP_CODEBUDDY_CLIENT_ID(self) -> str:
        return os.getenv("MCP_CODEBUDDY_CLIENT_ID", app_settings.CODEBUDDY_CLIENT_ID or "")

    @property
    def MCP_CODEBUDDY_CLIENT_SECRET(self) -> str:
        return os.getenv("MCP_CODEBUDDY_CLIENT_SECRET", app_settings.CODEBUDDY_CLIENT_SECRET or "")

    # 允许的MCP API Key列表（用于多Key支持）
    @property
    def valid_api_keys(self) -> List[str]:
        """获取所有有效的API Key列表"""
        keys = [self.MCP_API_KEY]
        # 从映射中提取额外的key
        import json
        try:
            mapping = json.loads(self.MCP_API_KEY_USER_MAPPING)
            keys.extend(list(mapping.keys()))
        except (json.JSONDecodeError, TypeError):
            pass
        return keys

    @property
    def api_key_user_mapping(self) -> dict:
        """获取API Key到用户名映射"""
        import json
        try:
            return json.loads(self.MCP_API_KEY_USER_MAPPING)
        except (json.JSONDecodeError, TypeError):
            return {}

    def get_username_for_api_key(self, api_key: str) -> str:
        """根据API Key获取对应的CRM用户名"""
        mapping = self.api_key_user_mapping
        if api_key in mapping:
            return mapping[api_key]
        return self.MCP_DEFAULT_USERNAME


mcp_settings = MCPSettings()