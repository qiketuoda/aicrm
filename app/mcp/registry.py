"""
MCP 工具注册表

管理所有MCP工具的定义和注册，提供统一的工具查询和调用接口。
"""

from __future__ import annotations
import re
from typing import Dict, Any, Callable, List, Optional, TYPE_CHECKING
from dataclasses import dataclass, field
from sqlalchemy.ext.asyncio import AsyncSession
from app.utils.logger import get_logger
from app.utils.cache_manager import cache_manager

if TYPE_CHECKING:
    from app.models.users import User

logger = get_logger(__name__)

# 工具名称到实体类型的映射规则
# 例如: "crm_create_customer" → entity_type="customer", action="create"
_TOOL_NAME_PATTERN = re.compile(r"^crm_(create|update|delete)_(.+)$")

# 实体类型 → API URL 路径映射，用于 MCP 写操作后触发缓存失效
_ENTITY_URL_MAP = {
    "customer": "/api/v1/crm/customers",
    "contact": "/api/v1/crm/contacts",
    "lead": "/api/v1/crm/leads",
    "opportunity": "/api/v1/crm/opportunities",
    "contract": "/api/v1/crm/contracts",
    "order": "/api/v1/crm/orders",
    "invoice": "/api/v1/crm/invoices",
    "product": "/api/v1/crm/products",
    "user": "/api/v1/crm/users",
    "followup": "/api/v1/crm/follow-ups",
}


def _parse_tool_name(tool_name: str) -> Optional[tuple[str, str]]:
    """
    从工具名称解析操作类型和实体类型
    
    返回: (action, entity_type) 或 None
    """
    match = _TOOL_NAME_PATTERN.match(tool_name)
    if match:
        action = match.group(1)
        entity_type = match.group(2)
        # 统一实体类型名称
        entity_type = entity_type.rstrip("s")  # customers → customer
        return action, entity_type
    return None


def _extract_entity_id(result: Any, tool_name: str) -> Optional[int]:
    """
    从工具调用结果中提取实体ID
    
    优先从 result 的 "id" 字段中提取
    """
    if isinstance(result, dict):
        # 创建操作返回的 id
        entity_id = result.get("id")
        if entity_id is not None:
            return int(entity_id)
        # 更新/删除操作可能从工具名称中推断
        # 对于 get_* 类型的查询，不需要提取
    return None


@dataclass
class MCPToolDef:
    """MCP 工具定义"""
    name: str
    description: str
    input_schema: Dict[str, Any]
    handler: Callable[..., Any]


class MCPToolRegistry:
    """MCP 工具注册表 - 单例模式"""

    _instance: Optional['MCPToolRegistry'] = None
    _tools: Dict[str, MCPToolDef] = {}

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._tools = {}
        return cls._instance

    def register_tool(self, tool_def: MCPToolDef):
        """注册一个工具"""
        if tool_def.name in self._tools:
            logger.warning(f"工具 '{tool_def.name}' 已存在，将被覆盖")
        self._tools[tool_def.name] = tool_def
        logger.info(f"注册MCP工具: {tool_def.name}")

    def get_tool(self, name: str) -> Optional[MCPToolDef]:
        """获取工具定义"""
        return self._tools.get(name)

    def list_tools(self) -> List[Dict[str, Any]]:
        """获取所有工具定义列表（MCP协议格式）"""
        tools = []
        for name, tool_def in self._tools.items():
            tools.append({
                "name": name,
                "description": tool_def.description,
                "inputSchema": tool_def.input_schema,
            })
        return tools

    def get_tool_names(self) -> List[str]:
        """获取所有注册的工具名称"""
        return list(self._tools.keys())

    async def call_tool(
        self, 
        name: str, 
        arguments: Dict[str, Any],
        db: AsyncSession,
        current_user: User,
    ) -> Any:
        """调用工具（携带用户上下文），成功后自动发射数据变更事件"""
        tool_def = self.get_tool(name)
        if tool_def is None:
            raise ValueError(f"未知工具: {name}")
        
        logger.info(f"调用MCP工具: {name}, 参数: {arguments}, 用户: {current_user.username}")
        result = await tool_def.handler(arguments, db, current_user)
        
        # 自动发射数据变更事件 + 触发缓存失效
        # 仅当结果为成功(success=True)且工具名匹配变更模式时
        parsed = _parse_tool_name(name)
        if parsed and isinstance(result, dict) and result.get("success"):
            action, entity_type = parsed
            entity_id = _extract_entity_id(result, name)
            # 延迟导入避免循环依赖
            from app.mcp.events import emit_change
            emit_change(
                entity_type=entity_type,
                action=action,
                entity_id=entity_id,
                user_id=getattr(current_user, "id", None),
            )
            # ★ 触发后端缓存失效：MCP 写操作后清除相关 GET 缓存
            entity_url = _ENTITY_URL_MAP.get(entity_type)
            if entity_url:
                cleared = cache_manager.invalidate_related_cache(entity_url, "POST")
                if cleared:
                    logger.info(f"MCP写操作缓存失效: entity={entity_type}, action={action}, cleared={cleared}条")
        
        return result


# 全局工具注册表实例
tool_registry = MCPToolRegistry()


def mcp_tool(name: str, description: str, input_schema: Dict[str, Any]):
    """
    工具注册装饰器
    
    用法:
        @mcp_tool("crm_list_customers", "查询客户列表", {...})
        async def list_customers(args, db, user):
            ...
    """
    def decorator(func):
        tool_def = MCPToolDef(
            name=name,
            description=description,
            input_schema=input_schema,
            handler=func,
        )
        tool_registry.register_tool(tool_def)
        return func
    return decorator