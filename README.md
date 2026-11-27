<div align="center">
  <img src="./src/assets/notelogo.png" alt="ForgNote Logo" width="128" height="128" />
  <h1>ForgNote</h1>
  <p><strong>无需注册 · 打开即写 · URL 即笔记地址</strong></p>
  <p>基于 <strong>Cloudflare Workers + D1</strong> 的极简在线记事本，专为<strong>无剪贴板内网虚拟机传文本</strong>与<strong>公网轻量自建</strong>优化。</p>

  <p>
    <img src="https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Workers + D1" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/UI-Zero%20CDN%20%7C%20Mobile%20Ready-2b8a3e?style=flat-square" alt="Zero CDN & Mobile Ready" />
    <img src="https://img.shields.io/badge/CLI-curl%20%2F%20PowerShell-1f2937?style=flat-square" alt="CLI Friendly" />
  </p>
</div>

---

## 为什么做 ForgNote？

灵感来自经典的极简记事本 **Note.ms**，但在公网自建和公司内网虚拟机（禁用剪贴板、受限代理环境）使用场景下，解决了原版与传统 `Workers + KV` 方案的常见痛点：

| 痛点                             | ForgNote 的解决方案                                                                                           |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| **KV 写入额度低 & 延迟同步**     | 采用 **D1 (SQLite)** 强一致存储，免费额度高达 **10 万次写/天、500 万次读/天**，电脑写完另一台设备刷新立即可见 |
| **虚拟机里手敲链接容易看错**     | 默认生成 **4 位防错短链**（剔除 `0/o/1/l/i`），手敲几乎零失误                                                 |
| **内网旧浏览器无法一键复制**     | 零外部 CDN 依赖单次请求秒开；`navigator.clipboard` 不可用时自动降级 `execCommand('copy')`                     |
| **传完工作片段担心留在公网**     | 默认 **24 小时自动销毁**（可选 10 分钟 / 1 小时 / 7 天 / 永久）+ **一键传完即焚** + 单篇密码锁                |
| **公网部署担心被刷库或爬虫收录** | 内置每 IP 写入限流、有界请求体防 OOM、全站 `noindex` + `robots.txt`，并配有**隐藏双层鉴权后台**随时紧急拉闸   |

---

## 核心功能

### ✍️ 极简编辑与跨端体验

- **打开即写、自动保存**：访问 `/` 自动跳转随机短链；输入停顿自动防抖保存，关闭或切换标签页时通过 `keepalive` 兜底防丢字。
- **防覆盖版本乐观锁**：多设备同时编辑时自动检测版本冲突（`409 Conflict`），支持“加载最新”或“强制覆盖”，避免静默丢数据。
- **桌面 / 移动端自适应**：
  - 桌面端保持极简单行顶栏，全屏无干扰书写；
  - 移动端自动将功能区沉底为 **4 × 2 触控操作栏**，适配安全区与软键盘，支持亮色 / 暗色主题切换与等宽代码字体。
- **清空即回收**：正文清空保存后自动删除记录，贴合 Note.ms 习惯。

### 🖥️ 内网终端直通（`curl` / PowerShell）

无需浏览器，直接在 Linux / macOS / Windows 终端与外部互传文本或脚本：

```bash
# 1. 读取纯文本（自动识别 curl/Wget/PowerShell，或显式访问 /raw、?raw=1）
curl -sS https://你的域名/abcd

# 2. 写入文本 / 回传文件内容
echo "hello from vm" | curl -sS -X PUT --data-binary @- https://你的域名/abcd
cat deploy.log | curl -sS -X PUT --data-binary @- https://你的域名/abcd

# 3. 写入时指定自动销毁时间（单位：秒，如 600 = 10 分钟）
echo "temp token" | curl -sS -X PUT -H "X-Note-TTL: 600" --data-binary @- https://你的域名/abcd

# 4. 读取或写入带单篇密码保护的笔记
curl -sS -H "X-Note-Key: <单篇密码>" https://你的域名/abcd

# 5. 传完立即从服务器销毁
curl -sS -X DELETE https://你的域名/abcd
```

Windows PowerShell 读取：

```powershell
irm "https://你的域名/abcd?raw=1"
# 带密码
irm -Headers @{"X-Note-Key"="<单篇密码>"} "https://你的域名/abcd?raw=1"
```

### 🛡️ 隐藏后台与实时管控

- **前台零暴露**：普通页面和前端源码中完全不存在后台入口或路径；仅当同时配置了 Secrets `ADMIN_PATH` 和 `ADMIN_PASSWORD` 时启用。
- **双层防护**：自定义隐藏路径 + 服务端常量时间密码校验 + `HttpOnly; Secure; SameSite=Strict` HMAC 签名 Cookie + 登录频率限制。
- **笔记管理**：查看活跃笔记数量、总占用体积、搜索/预览全文、单删、一键清理过期或清空全部笔记。
- **动态全局策略（存 D1，实时生效）**：
  - 站点标题、默认过期时间、单篇体积上限、随机短链长度、每 IP 每分钟写入限流、保留路径黑名单；
  - **三种运行模式一键切换**：`开放读写`（默认） / `需全局写入口令`（防公网滥用） / `全局只读`（紧急拉闸）。

---

## 架构一览

```mermaid
flowchart LR
  A["浏览器 / 移动端 / 内网虚拟机"] -->|"HTML / JSON API"| W["Cloudflare Worker<br/>(forgnote)"]
  B["curl / PowerShell"] -->|"text/plain (PUT/GET/DELETE)"| W
  C["管理员 (隐藏路径 + Cookie)"] -->|"ADMIN_PATH/*"| W
  W -->|"notes / settings / rate_limits"| D[("Cloudflare D1<br/>SQLite")]
  T["Cron Trigger<br/>0 * * * *"] -->|"清理过期笔记 & 限流记录"| W
```

---

## 快速开始（本地开发）

需要 Node.js `>= 22.23`（推荐使用项目自带的 Cloudflare CLI `cf`）。

```bash
# 1. 安装依赖
npm install

# 2. 复制本地环境变量模板（配置本地隐藏后台路径与密码）
cp .dev.vars.example .dev.vars

# 3. 启动本地开发（自动模拟 D1，首次访问自动建表）
npm run dev
```

本地验证命令：

```bash
# 运行完整 Vitest 集成测试（基于真实 workerd + D1 运行时）
npm test

# 代码格式、Lint 与严格类型检查
npm run check

# 生产构建
npm run build
```

> 默认 `.dev.vars.example` 的本地隐藏后台地址为 `http://localhost:5173/_panel-dev-9x2k`。

---

## 部署到 Cloudflare

```bash
# 1. 登录 Cloudflare CLI
npx cf auth login

# 2. 创建远程 D1 数据库（亚太区推荐加上 --primary-location-hint apac）
npx cf d1 create --name forgnote-db --primary-location-hint apac

# 3. 将返回的新数据库 UUID 填入 cloudflare.config.ts 中 env.DB.id，然后执行迁移
npx cf d1 migrations apply <DATABASE_ID>

# 4. 部署 Worker
npm run deploy

# 5. 设置隐藏后台路径与密码（存于 Cloudflare Secrets，切勿提交到仓库）
npx wrangler secret put ADMIN_PATH --name forgnote
npx wrangler secret put ADMIN_PASSWORD --name forgnote
```

> 也可以在部署时直接通过 `--secrets-file` 一次性上传（JSON 或 `.env` 格式，文件切勿提交 Git）：
>
> ```bash
> npx cf deploy --secrets-file ./secrets.json
> ```

---

## 项目目录

```text
ForgNote/
├── cloudflare.config.ts   # Cloudflare CLI 强类型配置（D1、Secrets、Cron、Observability）
├── migrations/
│   └── 0001_init.sql      # D1 数据库初始化迁移脚本
├── src/
│   ├── index.ts           # Worker 入口（fetch / scheduled / 静态图标与 robots.txt）
│   ├── assets/            # 原始青蛙 Logo 与内置轻量化 PNG 数据
│   ├── db/schema.ts       # D1 表结构与首次启动兜底建表
│   ├── handlers/
│   │   ├── notes.ts       # 笔记页面、JSON API 与 CLI 读写路由
│   │   └── admin.ts       # 隐藏后台认证与管理 API
│   ├── lib/               # Web Crypto 加密鉴权、D1 读写、动态配置、限流、HTTP 工具
│   └── ui/
│       ├── notePage.ts    # 零依赖响应式笔记编辑器（桌面顶栏 / 移动端底部 4×2 栏）
│       └── adminPage.ts   # 隐藏后台登录与管理控制台界面
└── test/
    └── index.test.ts      # workerd + D1 端到端集成测试
```

---

## 安全提示

- 即使支持单篇密码与定时销毁，也**不建议在公网公开实例中长期存放高敏感密钥或生产核心凭证**；传完内网后建议随手点击「**销毁**」。
- 若发现公网地址被陌生脚本刷写，进入隐藏后台将「站点访问模式」切换为「**需全局写入口令**」即可立刻止损，且无需重新部署。
