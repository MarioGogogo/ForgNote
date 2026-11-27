# ForgNote

基于 **Cloudflare Workers + D1** 的极简在线记事本（复刻 Note.ms 理念），针对**无法复制粘贴的公司内网虚拟机传文本**及**公网自建防滥用**做了专项优化。

## 核心特性

- **打开即写、4 位防错短链**：访问 `/` 自动跳转到 4 位随机短路径（剔除易混淆字符 `0/o/1/l/i`），便于在虚拟机里手敲。
- **内网虚拟机友好**：
  - 零外部 CDN 依赖，单次请求秒开；
  - 支持**一键复制**（带 `execCommand('copy')` 降级兼容老旧/HTTP 浏览器）、**全选**、**等宽代码字体**；
  - 支持**传完即焚（一键销毁）**、定时自动销毁（默认 24 小时，可选 10 分钟 / 1 小时 / 24 小时 / 7 天 / 永不过期）；
  - 可选**单篇密码锁**与**只读锁定**；
  - **版本乐观锁**：多端同时编辑返回冲突提示，避免静默覆盖。
- **命令行直通 (`curl` / PowerShell)**：
  - 读取：`curl -sS https://你的域名/abcd`（或 `/abcd/raw`、`?raw=1`）
  - 写入：`echo 'hello' | curl -sS -X PUT --data-binary @- https://你的域名/abcd`
  - 带密码读取：`curl -sS -H "X-Note-Key: <密码>" https://你的域名/abcd`
  - 销毁：`curl -sS -X DELETE https://你的域名/abcd`
- **双层防护隐藏后台**（前台页面与源码中零入口）：
  - 仅通过 Cloudflare Secret 配置的自定义路径 `ADMIN_PATH` 访问，并强制验证 `ADMIN_PASSWORD` + `HttpOnly` 签名 Cookie；
  - 未配置 `ADMIN_PATH` 或 `ADMIN_PASSWORD` 时后台路由完全关闭；
  - 实时管理所有笔记（预览、搜索、单删、清过期、清空全部）并动态调整全局策略（默认有效期、单篇上限、短链长度、IP 限流、应急全局写入口令 / 全局只读拉闸）。
- **定时清理 & 防收录**：内置每小时 Cron Trigger 自动清理过期笔记与限流记录；全站默认 `robots.txt` + `X-Robots-Tag: noindex, nofollow`。

---

## 本地开发

```bash
# 1. 复制本地环境变量示例（隐藏后台路径与密码）
cp .dev.vars.example .dev.vars

# 2. 启动本地开发（自动模拟 D1，首次请求会自动初始化表结构）
npm run dev

# 3. 运行测试与类型/代码检查
npm test
npm run check
```

默认 `.dev.vars.example` 的本地隐藏后台地址为 `http://localhost:5173/_panel-dev-9x2k`。

---

## 部署到 Cloudflare

使用项目自带的 Cloudflare CLI (`cf`)：

```bash
# 1. 登录 Cloudflare
npx cf auth login

# 2. 创建远程 D1 数据库（名称与 cloudflare.config.ts 中的 forgnote-db 对应）
npx cf d1 create forgnote-db

# 3. 将数据库迁移应用到远程 D1（把 <DATABASE_ID> 替换为上一步返回的 uuid）
npx cf d1 migrations apply <DATABASE_ID>

# 4. 构建并部署 Worker（首次部署可先不带 secrets，或直接通过 --secrets-file 上传）
npm run deploy

# 5. 配置隐藏后台路径与密码（推荐用 Secrets，切勿写入源码）
npx wrangler secret put ADMIN_PATH --name forgnote
npx wrangler secret put ADMIN_PASSWORD --name forgnote
```

> 也可以准备一个不提交 Git 的 JSON 文件（如 `secrets.json`，包含 `{"ADMIN_PATH":"/_my-secret-path","ADMIN_PASSWORD":"strong-password"}`），部署时执行：
> `npx cf deploy --secrets-file ./secrets.json`
