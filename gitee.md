# 推送到Gitee仓库步骤

## 前置条件

1. **注册Gitee账号**
   - 访问 https://gitee.com/ 注册账号并登录

2. **创建Gitee仓库**
   - 登录后点击右上角「+」→「新建仓库」
   - 填写仓库名称（建议使用项目名：AICRM）
   - 选择公开或私有
   - 暂不勾选「初始化仓库」（保留空仓库）
   - 点击「创建」

3. **配置SSH密钥（推荐）或使用HTTPS**

   ### SSH方式（推荐）

   ```bash
   # 检查是否已有SSH密钥
   ls ~/.ssh/id_rsa.pub

   # 若无密钥，生成新密钥（一路回车即可）
   ssh-keygen -t rsa -C "your_email@example.com"

   # 复制公钥内容
   cat ~/.ssh/id_rsa.pub
   ```

   在Gitee设置中添加SSH公钥：
   - 点击右上角头像 →「设置」→「SSH公钥」
   - 粘贴公钥内容并保存

   ### HTTPS方式

   直接使用仓库URL，推送时输入用户名和密码（或使用访问令牌）

## 推送步骤

### 1. 初始化Git仓库

```bash
# 进入项目根目录
cd /path/to/AICRM

# 初始化Git仓库
git init
```

### 2. 配置用户信息

```bash
git config user.name "Your Name"
git config user.email "your_email@example.com"
```

### 3. 添加远程仓库

```bash
# SSH方式（推荐）
git remote add origin git@gitee.com:your_username/AICRM.git

# HTTPS方式
git remote add origin https://gitee.com/your_username/AICRM.git
```

### 4. 添加并提交文件

```bash
# 添加所有文件（会自动遵守.gitignore规则）
git add .

# 查看状态（确认没有忽略文件被误添加）
git status

# 提交文件
git commit -m "Initial commit: AICRM full-stack CRM system"
```

### 5. 推送到Gitee

```bash
# 推送到main分支（首次推送需设置上游）
git push -u origin main
```

## 后续操作

### 日常开发流程

```bash
# 修改代码后添加更改
git add .

# 提交更改
git commit -m "描述你的更改"

# 推送到远程
git push
```

### 常见问题

**Q: 推送时提示权限不足？**

- 使用SSH方式：确认SSH密钥已添加到Gitee
- 使用HTTPS方式：尝试使用Gitee访问令牌作为密码

**Q: 提示分支不存在？**

```bash
# 查看当前分支名
git branch

# 若分支名为master，重命名为main
git branch -m master main
git push -u origin main
```

**Q: .gitignore不生效？**

```bash
# 清除缓存并重新添加
git rm -r --cached .
git add .
git commit -m "Update .gitignore"
```

## 项目结构说明

```
AICRM/
├── app/              # 后端FastAPI代码
├── crmfrontend/      # 前端React代码
├── images/           # 页面截图/资源图片
├── logs/             # 日志文件（已忽略）
├── venv/             # Python虚拟环境（已忽略）
├── .gitignore        # Git忽略规则
├── env.example       # 环境变量示例（需提交）
├── requirements.txt  # Python依赖（需提交）
└── gitee.md          # 本说明文件
```