"""
MCP 服务器核心

基于MCP Python SDK实现MCP协议服务端，提供HTTP+SSE传输支持。
管理工具注册、会话管理和请求分发。

参考: https://github.com/modelcontextprotocol/python-sdk
"""

from __future__ import annotations
import json
import asyncio
import uuid
from typing import Any, Dict, Optional, TYPE_CHECKING
from sqlalchemy.ext.asyncio import AsyncSession

from app.mcp.config import mcp_settings
from app.mcp.registry import tool_registry
from app.utils.logger import get_logger

if TYPE_CHECKING:
    from app.mcp.auth import verify_mcp_request

logger = get_logger(__name__)


class MCPToolResult:
    """MCP工具调用结果包装"""
    def __init__(self, content: Any, is_error: bool = False):
        self.content = content
        self.is_error = is_error


class MCPServer:
    """
    MCP 服务器核心类
    
    管理MCP会话、工具调用生命周期，提供JSON-RPC兼容的消息处理。
    支持SSE（Server-Sent Events）传输协议。
    """

    def __init__(self):
        self.server_name = mcp_settings.MCP_SERVER_NAME
        self.server_version = mcp_settings.MCP_SERVER_VERSION
        self._sessions: Dict[str, Dict[str, Any]] = {}
        self._initialized = False

    def get_capabilities(self) -> Dict[str, Any]:
        """获取服务器能力声明"""
        return {
            "server_name": self.server_name,
            "server_version": self.server_version,
            "capabilities": {
                "tools": {
                    "listChanged": True,
                },
                "resources": {},
                "prompts": {},
            },
        }

    def get_tools_list(self) -> list[dict[str, Any]]:
        """获取工具列表"""
        return tool_registry.list_tools()

    async def handle_tools_call(
        self,
        tool_name: str,
        arguments: Dict[str, Any],
        db: AsyncSession,
        current_user: Any,
    ) -> MCPToolResult:
        """处理工具调用请求"""
        try:
            result = await tool_registry.call_tool(
                tool_name, arguments, db, current_user
            )
            return MCPToolResult(content=result)
        except ValueError as e:
            logger.error(f"工具调用失败: {tool_name}, 错误: {str(e)}")
            return MCPToolResult(content={"error": str(e)}, is_error=True)
        except Exception as e:
            logger.error(f"工具调用异常: {tool_name}, 错误: {str(e)}")
            return MCPToolResult(
                content={"error": f"工具调用内部错误: {str(e)}"},
                is_error=True,
            )


# 全局MCP服务器实例
mcp_server = MCPServer()


def create_mcp_server() -> MCPServer:
    """
    工厂方法：创建并初始化MCP服务器实例
    
    在应用启动时调用，确保所有工具已注册到注册表中。
    """
    logger.info(f"MCP服务器初始化完成: {mcp_server.server_name} v{mcp_server.server_version}")
    logger.info(f"已注册 {len(tool_registry.get_tool_names())} 个工具")
    return mcp_server