# CRM MCP 服务层

## 概述

为CRM系统提供[MCP (Model Context Protocol)](https://modelcontextprotocol.io)协议兼容的接口，供TRAE Work、Workbuddy等AI工具调用。通过标准化的工具定义和鉴权机制，实现AI驱动的CRM自动化操作。

## 架构

```
app/mcp/
├── config.py          # MCP配置（API Key、端点路径等）
├── auth.py            # 双重鉴权（API Key + CRM JWT）
├── registry.py        # 工具注册表（单例模式）
├── server.py          # MCP服务器核心
├── router.py          # FastAPI路由（SSE + JSON-RPC）
└── tools/             # CRM业务工具实现
    ├── customer_tools.py      # 客户管理
    ├── contact_tools.py       # 联系人管理
    ├── lead_tools.py          # 线索管理
    ├── opportunity_tools.py   # 商机管理
    ├── contract_tools.py      # 合同管理
    ├── order_tools.py         # 订单管理
    ├── invoice_tools.py       # 发票管理
    ├── product_tools.py       # 产品管理
    ├── user_tools.py          # 用户管理
    └── dashboard_tools.py     # 数据看板
```

## 快速开始

### 1. 配置环境变量

在 `app/.env` 或系统环境变量中添加：

```bash
# MCP API Key（用于AI工具鉴权，生产环境请更换）
MCP_API_KEY=crm-mcp-dev-key-2026

# API Key 到 CRM 用户的映射（可选）
# 格式: {"key1": "user1", "key2": "user2"}
MCP_API_KEY_USER_MAPPING={"crm-mcp-dev-key-2026": "admin"}

# 默认MCP映射用户（当API Key未指定映射时使用）
MCP_DEFAULT_USERNAME=admin

# 调试模式
MCP_DEBUG=True
```

### 2. 启动应用

```bash
uvicorn app.main:app --reload
```

### 3. 验证MCP服务

```bash
# 获取工具列表
curl -H "Authorization: Bearer crm-mcp-dev-key-2026" \
  http://localhost:8000/mcp/tools

# 调用工具（JSON-RPC格式）
curl -X POST http://localhost:8000/mcp/messages \
  -H "Authorization: Bearer crm-mcp-dev-key-2026" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "crm_list_customers",
      "arguments": {"limit": 5}
    },
    "id": "1"
  }'
```

## 鉴权方式

### 方式一：MCP API Key（推荐）

用于AI工具（TRAE Work/Workbuddy）集成：

```
Authorization: Bearer <MCP_API_KEY>
```

### 方式二：CRM JWT Token

用于手动调用：

```
1. 先获取Token:
POST /mcp/auth/token
Authorization: Bearer <MCP_API_KEY>
Body: {"username": "admin", "password": "xxx"}

2. 使用Token:
Authorization: Bearer <CRM_JWT_TOKEN>
```

## 支持的MCP协议方法

| 方法 | 说明 | 端点 |
|------|------|------|
| `initialize` | 初始化连接 | POST /mcp/messages |
| `tools/list` | 获取工具列表 | POST /mcp/messages |
| `tools/call` | 调用工具 | POST /mcp/messages |
| `resources/list` | 获取资源列表 | POST /mcp/messages |
| SSE连接 | 建立长连接 | GET /mcp/sse |

## 可用工具列表

### 客户管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_customers` | 查询客户列表 | skip, limit, search |
| `crm_get_customer` | 获取客户详情 | customer_id |
| `crm_create_customer` | 创建客户 | customer_name, customer_type, phone, email |
| `crm_update_customer` | 更新客户 | customer_id, customer_name, phone |
| `crm_delete_customer` | 删除客户 | customer_id |
| `crm_list_public_customers` | 查询公海客户 | skip, limit |

### 联系人管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_contacts` | 查询联系人列表 | skip, limit, customer_id |
| `crm_get_contact` | 获取联系人详情 | contact_id |
| `crm_create_contact` | 创建联系人 | name, customer_id, email, phone |
| `crm_update_contact` | 更新联系人 | contact_id, name, email |
| `crm_delete_contact` | 删除联系人 | contact_id |

### 线索管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_leads` | 查询线索列表 | skip, limit, status |
| `crm_get_lead` | 获取线索详情 | lead_id |
| `crm_create_lead` | 创建线索 | company, contact_name, email |
| `crm_update_lead_status` | 更新线索状态 | lead_id, status |
| `crm_delete_lead` | 删除线索 | lead_id |

### 商机管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_opportunities` | 查询商机列表 | skip, limit, stage |
| `crm_get_opportunity` | 获取商机详情 | opportunity_id |
| `crm_create_opportunity` | 创建商机 | opportunity_name, customer_id, amount |
| `crm_update_opportunity_stage` | 更新商机阶段 | opportunity_id, stage |
| `crm_delete_opportunity` | 删除商机 | opportunity_id |

### 合同管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_contracts` | 查询合同列表 | skip, limit, status |
| `crm_get_contract` | 获取合同详情 | contract_id |
| `crm_create_contract` | 创建合同 | contract_name, customer_id, amount |
| `crm_update_contract_status` | 更新合同状态 | contract_id, status |
| `crm_delete_contract` | 删除合同 | contract_id |

### 订单管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_orders` | 查询订单列表 | skip, limit, status |
| `crm_get_order` | 获取订单详情 | order_id |
| `crm_create_order` | 创建订单 | amount, customer_id |
| `crm_update_order_status` | 更新订单状态 | order_id, status |
| `crm_delete_order` | 删除订单 | order_id |

### 发票管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_invoices` | 查询发票列表 | skip, limit, status |
| `crm_get_invoice` | 获取发票详情 | invoice_id |
| `crm_create_invoice` | 创建发票 | amount, customer_id |
| `crm_update_invoice_status` | 更新发票状态 | invoice_id, status |
| `crm_delete_invoice` | 删除发票 | invoice_id |

### 产品管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_products` | 查询产品列表 | skip, limit, category |
| `crm_get_product` | 获取产品详情 | product_id |
| `crm_create_product` | 创建产品 | product_name |
| `crm_delete_product` | 删除产品 | product_id |

### 用户管理
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_list_users` | 查询用户列表 | skip, limit |
| `crm_get_current_user` | 获取当前用户信息 | 无参数 |
| `crm_get_user` | 获取指定用户详情 | user_id |

### 数据看板
| 工具名称 | 说明 | 主要参数 |
|---------|------|---------|
| `crm_get_dashboard_summary` | 获取概览统计 | 无参数 |
| `crm_get_dashboard_kpi` | 获取KPI指标 | days |
| `crm_get_opportunity_pipeline` | 获取商机管道 | 无参数 |
| `crm_get_upcoming_followups` | 获取即将到期的跟进 | days, limit |
| `crm_get_recent_activities` | 获取最近活动 | limit |

## 与TRAE Work / Workbuddy集成

### 配置MCP服务器

在TRAE Work或Workbuddy企业版中，通过MCP配置添加CRM服务：

```json
{
  "mcpServers": {
    "crm-system": {
      "type": "http",
      "url": "http://your-crm-server:8000/mcp/sse",
      "headers": {
        "Authorization": "Bearer crm-mcp-dev-key-2026"
      }
    }
  }
}
```

### 企业用户身份映射

TRAE Work/Workbuddy企业版支持用户身份传递。当AI工具调用MCP接口时：

1. 通过 `MCP_API_KEY` 识别调用来源
2. 通过 `MCP_API_KEY_USER_MAPPING` 将API Key映射到CRM用户
3. 所有操作以该CRM用户的身份执行，遵循Casbin RBAC权限控制

### 技能文档提示

在TRAE Work/Workbuddy中配置CRM技能时，完整技能文档位于 `.trae/skills/crm-assistant/SKILL.md`，包含：

- **身份识别**: 自动映射 TRAE 企业用户到 CRM 用户
- **意图理解**: 自然语言 → CRM 操作映射规则表
- **数据组织**: 各工具参数规范和数据格式要求
- **前端同步**: SSE 自动刷新机制说明
- **完整工具参考**: 36个工具的详细参数说明

安装方式：
1. 将 `.trae/skills/crm-assistant/` 目录打包为 `.skill` 文件
2. 在 TRAE Work 中 **技能 → 上传技能** 安装
3. 安装后 AI 会根据用户意图自动加载该技能

详细集成文档参考 `app/mcp/TRAE-INTEGRATION.md`

## 安全建议

1. 生产环境务必更换 `MCP_API_KEY` 为强随机字符串
2. 配置 `MCP_API_KEY_USER_MAPPING` 限制API Key可操作的CRM用户
3. 设置 `MCP_DEBUG=False` 关闭调试日志
4. 使用HTTPS部署MCP服务
5. 定期轮换MCP API Key