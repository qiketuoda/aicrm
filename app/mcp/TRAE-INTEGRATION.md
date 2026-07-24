# CRM 与 TRAE Work / Workbuddy 集成指南

## 整体架构

```
┌─────────────────────────────────────────────────────────────────────┐
│  TRAE Work / Workbuddy (企业版)                                     │
│                                                                     │
│  ┌─────────────────────┐    ┌──────────────────────────────────┐   │
│  │  MCP Server 配置     │    │  CRM 技能 (skill)                │   │
│  │  url: /mcp/sse      │    │  身份识别 + 意图理解 + 数据组织   │   │
│  │  auth: API Key      │    │  工具参考 + 错误处理 + 使用规范   │   │
│  └─────────┬───────────┘    └───────────────┬──────────────────┘   │
│            │                                 │                      │
│            │ MCP 协议 (HTTP+SSE)            │ 按需加载              │
└────────────┼─────────────────────────────────┼──────────────────────┘
             │                                 │
┌────────────▼─────────────────────────────────▼──────────────────────┐
│  CRM 后端服务器                                                      │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  MCP Server 层                                                │  │
│  │  GET /mcp/sse       → SSE 传输通道                            │  │
│  │  POST /mcp/messages → JSON-RPC 消息处理 (36个工具)            │  │
│  │  GET /mcp/events    → 前端数据同步 SSE                        │  │
│  │  POST /mcp/auth/token → 获取 JWT Token                       │  │
│  │  GET /mcp/tools     → 工具列表 (调试用)                       │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  CRM 业务层 (services/crm/*)                                   │  │
│  │  CustomerService / LeadService / OpportunityService / ...     │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  PostgreSQL 数据库                                             │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

## 三步完成集成

### 第一步：部署 CRM 后端

确保 CRM 应用已启动，MCP 端点可用：

```bash
# 启动 CRM 服务
uvicorn app.main:app --host 0.0.0.0 --port 8000

# 验证 MCP 服务
curl -H "Authorization: Bearer crm-mcp-dev-key-2026" \
  http://localhost:8000/mcp/tools
```

### 第二步：在 TRAE Work 中配置 MCP Server

**TRAE Work 设置 → MCP → 创建 → 手动配置**：

```json
{
  "mcpServers": {
    "crm-system": {
      "url": "https://你的CRM服务器地址/mcp/sse",
      "headers": {
        "Authorization": "Bearer crm-mcp-dev-key-2026"
      }
    }
  }
}
```

> 对于 TRAE 企业版，在企业控制台 **个人设置 > MCP** 中配置。

### 第三步：安装 CRM 技能

将 `.trae/skills/crm-assistant/` 目录打包为 `.skill` 文件，在 TRAE Work 中上传安装。

## 身份识别流程

### API Key → CRM 用户映射

```
TRAE Work 用户 (企业版)
    │
    ├── MCP 请求携带 Authorization: Bearer <API_KEY>
    │
    ▼
MCP Server 验证 API Key
    │
    ├── 查找 MCP_API_KEY_USER_MAPPING 配置
    │   {"crm-key-001": "sales_zhang"}
    │
    ▼
    映射到 CRM 用户 "sales_zhang"
    │
    ├── 所有操作以该用户身份执行
    ├── 遵循 Casbin RBAC 权限控制
    └── 操作日志记录该用户行为
```

### 企业身份映射（推荐，支持多用户）

当 TRAE Work/Workbuddy 企业版通过 MCP 请求时，可通过以下请求头携带企业用户身份信息，实现多用户自动映射：

```
Authorization: Bearer <API_KEY>              # 标准鉴权（共享API Key）
X-Enterprise-Platform: codebuddy              # 企业平台: trae 或 codebuddy
X-Enterprise-User-Email: zhang@company.com    # 企业用户邮箱
X-Enterprise-User-Id: user_xxx               # 企业用户ID（可选）
```

MCP 鉴权层自动执行企业身份映射：
```
API Key 验证通过 → 获取基础映射用户
    → 检查 X-Enterprise-* 请求头
    → EnterpriseIdentityService.auto_resolve_enterprise_user()
    → 优先级: 企业ID精确匹配 > 企业邮箱匹配 > 主邮箱匹配
    → 如果找到匹配的CRM用户，覆盖API Key映射的用户身份
    → 所有操作以匹配到的CRM用户身份执行
```

**优势**: 多个企业用户可共享同一个 MCP API Key，系统通过邮箱/ID 自动匹配到各自的 CRM 用户，数据天然隔离。

### 企业身份绑定 API

用户登录 CRM 后，可通过以下 API 手动绑定企业身份：

| 操作 | 端点 | 说明 |
|------|------|------|
| 绑定 TRAE 身份 | `POST /api/v1/crm/auth/enterprise/trae/bind` | 绑定TRAE企业版用户ID和邮箱 |
| 绑定 Workbuddy 身份 | `POST /api/v1/crm/auth/enterprise/codebuddy/bind` | 绑定Workbuddy用户ID和邮箱 |
| 解除 TRAE 绑定 | `POST /api/v1/crm/auth/enterprise/trae/unbind` | 解绑TRAE企业身份 |
| 解除 Workbuddy 绑定 | `POST /api/v1/crm/auth/enterprise/codebuddy/unbind` | 解绑Workbuddy企业身份 |
| 查询绑定状态 | `GET /api/v1/crm/auth/enterprise/status` | 查看当前用户绑定的企业身份 |
| Workbuddy OIDC 登录 | `GET /api/v1/crm/auth/codebuddy/login-config` | 获取OIDC授权配置 |
| Workbuddy OIDC 回调 | `GET /api/v1/crm/auth/codebuddy/callback` | OIDC授权回调处理 |

### 配置示例

```bash
# .env 配置
MCP_API_KEY=crm-mcp-dev-key-2026
MCP_API_KEY_USER_MAPPING={"crm-mcp-dev-key-2026":"admin","crm-key-sales":"sales_zhang"}
MCP_DEFAULT_USERNAME=admin
```

## 技能工作流程

### 自动调用流程

当用户在 TRAE Work 中提问时：

```
用户: "帮我查一下最近新建的客户有哪些"
    │
    ▼
TRAE Work AI 扫描技能描述
    │ 匹配到 CRM 技能 → 按需加载 SKILL.md
    ▼
SKILL.md 指导 AI:
    │ 1. 识别意图 → "查询客户列表"
    │ 2. 选择工具 → crm_list_customers
    │ 3. 组织参数 → {limit: 10}
    ▼
AI 通过 MCP 调用 crm_list_customers
    │ 请求携带 API Key → 映射到 CRM 用户
    ▼
MCP Server 返回结果
    │ 工具执行成功 → 自动发射 SSE 事件
    ▼
AI 展示结果给用户
    │ 前端自动刷新（无需手动操作）
```

### 多步骤复杂操作

```
用户: "帮我创建一个客户叫'深圳科技公司'，然后添加联系人王工，再创建一个100万的商机"
    │
    ▼
AI 拆解步骤:
    1. crm_create_customer({customer_name: "深圳科技公司"})
       → 返回 customer.id = 1
    2. crm_create_contact({name: "王工", customer_id: 1})
       → 返回 contact.id = 2
    3. crm_create_opportunity({opportunity_name: "深圳科技合作项目",
                                customer_id: 1, amount: 1000000})
    │
    ▼
    每一步成功后自动触发 SSE 事件
    → 前端页面实时刷新数据
    │
    ▼
AI 汇总:
    "已完成！客户'深圳科技公司'已创建，联系人王工已添加，
     100万的商机已创建。前端数据已同步。"
```

## 数据同步机制

```
MCP 写操作 (create/update/delete)
    │
    ▼
registry.py call_tool()
    │ 解析工具名: "crm_create_customer"
    │ → action="create", entity_type="customer"
    │ → 发射事件: emit_change("customer", "create", id=123)
    │
    ▼
events.py DataChangeEventBus
    │ SSE 广播到所有连接的前端
    │
    ▼
前端 useDataSync Hook
    │ 收到 data_changed 事件
    │ 查找 Redux action 映射
    │ dispatch(fetchCustomers())
    │
    ▼
前端的 Redux Store 自动刷新
    → 用户看到最新数据
```

## 配置清单

### 后端环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `MCP_API_KEY` | MCP API Key | `crm-mcp-dev-key-2026` |
| `MCP_API_KEY_USER_MAPPING` | API Key 到 CRM 用户映射 | `{}` |
| `MCP_DEFAULT_USERNAME` | 默认 CRM 用户 | `admin` |
| `MCP_DEBUG` | 调试模式 | `False` |

### TRAE Work MCP 配置

```json
{
  "mcpServers": {
    "crm-system": {
      "url": "https://你的服务器地址/mcp/sse",
      "headers": {
        "Authorization": "Bearer crm-mcp-dev-key-2026",
        "RUN_MCP_TIMEOUT_MS": "60000"
      }
    }
  }
}
```

### 技能文件结构

```
.trae/skills/crm-assistant/
├── SKILL.md                    # 核心技能指令
└── resources/
    ├── mcp-config.md           # MCP Server 配置指南
    └── quickstart.md           # 快速使用指南
```

## 验证集成

配置完成后，在 TRAE Work 中依次测试：

```markdown
1. 身份识别: "我是谁"
   预期: 返回当前 CRM 用户信息

2. 数据查询: "查一下最近的客户"
   预期: 返回客户列表

3. 数据写入: "帮我创建一个客户叫'集成测试'"
   预期: 创建成功，返回客户ID

4. 前端同步: 打开 CRM 前端页面
   预期: "集成测试" 客户自动出现在列表中
```