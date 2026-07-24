"""
MCP (Model Context Protocol) 层

为CRM系统提供MCP协议兼容的接口，供TRAE Work/Workbuddy等AI工具调用。
通过标准化的工具定义和鉴权机制，实现AI驱动的CRM自动化操作。

架构说明:
- HTTP+SSE 传输协议
- 双重鉴权: MCP API Key + CRM JWT Token
- 复用现有CRM业务服务层
"""