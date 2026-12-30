# 图纸 1：系统架构与双端适配总纲（ARCHITECTURE）

## 1. 设计目标
- **长期稳定**：面向个人博客 30 年使用周期（约 6,000 篇日志 + 3,000 个相册 + 6–9 万张照片元数据，SQLite 体积约 230–350 MB）。
- **跨境极速**：境外 Fly.io 新加坡节点（无中国大陆备案），通过 SSR 首屏直出 + Fragment PJAX + 原生 CSS/JS 三层按需拆分 + 构建期 Brotli 预压缩 + 本机直出 10 片字体，让中国大陆访问流畅无卡顿。
- **双端最小改动**：先完成 `flyio` 专版；未来建 `cf` 分支时仅替换 `src/adapters/` 内的 4 个适配器与入口文件。

## 2. 推荐目录结构
```text
hono-blog/
├── .agent/rules/constitution.md   # Antigravity 自动生效宪法
├── AGENTS.md                      # 通用代理宪法
├── PROGRESS.md                    # M0-M5 施工进度账本
├── docs/                          # 四张施工图纸
├── scripts/
│   ├── build-client.mjs           # esbuild + Lightning CSS + .br/.gz 预压缩 + manifest.json
│   ├── check-gates.mjs            # 自动质检门禁
│   └── copy-reference-assets.ps1  # 从 2028blog-flyio-main 搬运字体/图标/纸纹
├── public/
│   ├── assets/                    # 搬运自原版的静态素材（fonts/ icons/ images/ static/）
│   └── dist/                      # 构建产物（带哈希指纹 + .br + .gz + manifest.json，不提交或按需构建）
├── src/
│   ├── index.ts                   # Fly.io 启动入口（@hono/node-server，监听 0.0.0.0:3000）
│   ├── app.ts                     # Hono 应用装配、中间件（安全头/CSP/ETag/IP/Session/CSRF/Fragment）
│   ├── adapters/                  # 【唯一允许与平台强绑定的目录】
│   │   ├── types.ts               # 4 大适配器纯 TypeScript 接口定义
│   │   ├── db.flyio.ts            # Drizzle + better-sqlite3（WAL / busy_timeout / 16MB cache）
│   │   ├── storage.flyio.ts       # LocalDriver(/data/uploads) + 复用通用 S3Driver / OpenListDriver
│   │   ├── mail.ts                # HTTP 邮件 API（Resend / Brevo / Webhook，双端通用）
│   │   └── backup.flyio.ts        # SQLite VACUUM INTO 秒级热备 + 上传 R2/S3
│   ├── db/
│   │   ├── schema.ts              # 14 张表 Drizzle SQLite Schema（与未来 CF D1 100% 通用）
│   │   └── migrate.ts             # 启动自动建表与安全增量迁移
│   ├── lib/                       # 纯 Web API 工具库（严禁 node:*）
│   │   ├── crypto.ts              # Web Crypto AES-GCM 密文、PBKDF2 密码哈希、随机 Token
│   │   ├── totp.ts                # RFC 6238 TOTP 两步验证（Web Crypto HMAC-SHA1）+ 防重放
│   │   ├── s3-signer.ts           # 纯 Web Crypto AWS SigV4 签名（零 AWS SDK 依赖）
│   │   ├── markdown.ts            # 安全 Markdown 渲染、TOC 目录提取、字数/阅读时长统计
│   │   ├── lunar.ts               # 农历干支纪年与传统时辰格式化（UTC+8）
│   │   ├── assets.ts              # 读取 manifest.json 解析带哈希的 CSS/JS 路径
│   │   └── cache.ts               # 轻量内存 LRU 缓存（设置缓存、归档年份统计缓存）
│   ├── services/                  # 纯业务逻辑（全部 async/await，严禁 node:*）
│   │   ├── auth.service.ts
│   │   ├── settings.service.ts
│   │   ├── post.service.ts
│   │   ├── album.service.ts
│   │   ├── drive.service.ts
│   │   ├── comment.service.ts
│   │   ├── nav.service.ts
│   │   ├── todo.service.ts
│   │   ├── ai.service.ts
│   │   └── seo.service.ts
│   ├── routes/                    # 路由分层（均使用 @hono/zod-validator）
│   │   ├── front/                 # 前台页面路由（home/posts/archive/albums/drive/nav/guestbook/todo/seo）
│   │   ├── admin/                 # 后台页面路由（dashboard/posts/post-edit/albums/drive/nav/comments/settings）
│   │   ├── media.ts               # 媒体/下载 302 直连或鉴权流式出口
│   │   └── api/                   # REST JSON API（auth/comment/admin/*）
│   ├── views/                     # hono/jsx 服务端组件（严格拆分，单文件 <= 350 行）
│   │   ├── layouts/               # FrontShell.tsx, AdminShell.tsx, Head.tsx
│   │   ├── components/            # SpineSidebar, MobileHeader, PageHeader, Pagination, Modal, CommentTree 等
│   │   ├── front/                 # 各前台频道正文片段组件
│   │   └── admin/                 # 各后台板块正文片段组件
│   └── client/                    # 前端源码（由 scripts/build-client.mjs 打包压缩）
│       ├── css/
│       │   ├── shell/             # tokens.css, reset.css, layout.css, spine.css, components.css
│       │   ├── front/             # home.css, posts.css, post.css, archive.css, albums.css, drive.css, nav.css, guestbook.css, todo.css
│       │   └── admin/             # admin-shell.css, dashboard.css, post-edit.css, albums.css, drive.css, settings.css
│       └── ts/
│           ├── core.ts            # 极简内核：PJAX 片段引擎、悬停预取、事件委托、Toast、Modal、字号调节
│           └── modules/           # 按需动态 import() 模块（post-lightbox, turnstile-lazy, archive, drive-player, drive-doc-preview, todo, admin-editor, admin-ai, admin-upload-compress, admin-settings 等）
├── Dockerfile                     # 多阶段构建（node:26-slim），镜像体积目标 <= 130MB
├── fly.toml                       # sin / shared-cpu-1x / 256mb / /data Volume / auto_stop = off
└── .github/workflows/deploy-fly.yml
```

## 3. 四个核心适配器契约（`src/adapters/types.ts`）
业务层只能依赖这 4 个接口，绝不直接触碰底层实现：
1. **`IDbAdapter`**：暴露 Drizzle SQLite 实例（统一 `async` 调用）与事务方法 `transaction(fn)`。
   - Fly.io：`better-sqlite3` 打开 `process.env.DB_PATH || '/data/blog.db'`，启动执行：
     - `PRAGMA journal_mode = WAL;`
     - `PRAGMA synchronous = NORMAL;`
     - `PRAGMA busy_timeout = 5000;`
     - `PRAGMA foreign_keys = ON;`
     - `PRAGMA cache_size = -16000;`（16MB 缓存，严格保护 256MB 容器）
2. **`IStorageDriver`**：统一 `put / getStream / getSignedUrl / head / list / delete / multipartInit / multipartComplete / multipartAbort`。
   - **S3/R2 驱动**：用 `src/lib/s3-signer.ts`（纯 Web Crypto AWS SigV4 + `fetch`）实现，**双端 100% 通用**；公开和私有资源均返回 302 临时签名直连（0 Fly.io 出站流量）。
   - **OpenList 驱动**：纯 `fetch` 实现，双端通用。
   - **Local 驱动（Fly.io 专属）**：读写 `/data/uploads`，私有文件走鉴权流式响应。
3. **`IMailAdapter`**：统一 `send({ to, subject, text, html })`，纯 `fetch` 调用 HTTP 邮件 API：
   - 预设 1：**Resend**（`POST https://api.resend.com/emails`，默认推荐）
   - 预设 2：**Brevo**（`POST https://api.brevo.com/v3/smtp/email`）
   - 预设 3：**自定义 HTTP Webhook**（POST JSON）
   - 留言通知异步触发，**绝不阻塞**访客提交评论的响应时间。
4. **`IBackupAdapter`**：
   - Fly.io：执行 `VACUUM INTO '/tmp/sy-backup-<ts>.db'` 生成秒级一致性快照（不锁读写、不超时），压缩后上传至绑定的 R2/S3 或存 `/data/backups/`，并按保留份数自动清理；同时支持导出全站 Markdown ZIP。

## 4. 前后台统一 Fragment PJAX 协议
- **直接访问 URL（无特殊请求头）**：服务端渲染完整 `FrontShell` / `AdminShell` + `<main id="main-content">...</main>`，保住首屏速度与 SEO。
- **站内点击（带 `X-Sy-Fragment: main`）**：
  - 服务端**只渲染 `<main>` 内部 HTML**，返回状态 200；
  - 通过响应头传递元信息：
    - `X-Sy-Title`（URI 编码的页面标题）
    - `X-Sy-Active`（书脊高亮频道标识）
    - `X-Sy-Css`（本页按需 CSS URL，逗号分隔）
    - `X-Sy-Module`（本页按需 JS ESM 模块 URL，可为空）
    - `X-Sy-Layout`（`front` 或 `admin`；若跨前后台切换则客户端自动整页跳转）
- **客户端 `core.ts` 行为**：
  - 监听链接悬停（PC 65ms）与触摸开始（Mobile `touchstart`），静默预拉片段存入内存 Map（60 秒 TTL）；
  - 切换时按需插入缺失的 `<link rel="stylesheet">`，替换 `#main-content`，更新 `document.title` 与书脊 `active` 态，并动态 `import(moduleUrl)` 执行页面挂载函数（切换离开时执行上一个模块的 `cleanup()` 释放监听与定时器）。

## 5. 构建期静态资源预压缩与缓存策略
- `scripts/build-client.mjs` 使用 `esbuild`（打包 TS 为 ESM + Tree-Shaking + Minify）和 `lightningcss`（压缩原生 CSS + 自动补齐 Chrome/Safari/Edge/Firefox/iOS 前缀）。
- 对 `public/dist/` 下所有 `.js`、`.css`、`.svg` 预生成 `.br`（Brotli quality 11）和 `.gz`（Gzip level 9）。
- Fly.io 静态文件中间件优先匹配 `Accept-Encoding: br` → 返回 `.br`，否则 `.gz`，并附加 `Cache-Control: public, max-age=31536000, immutable`；对 HTML 匿名 GET 响应附加弱 `ETag` 与 `304 Not Modified` 支持。

## 6. 初始化与环境变量（告别 `install.php` 与 `config.php`）
- 环境变量（本地 `.env` / Fly.io Secrets）：
  - `APP_SECRET`（必需，用于加密存储密钥与签发 Cookie）
  - `DB_PATH`（默认 `/data/blog.db`，本地开发默认 `./.local-data/blog.db`）
  - `UPLOAD_DIR`（默认 `/data/uploads`，本地默认 `./.local-data/uploads`）
  - `PORT`（默认 `3000`）
- 容器启动时自动执行 Drizzle 建表迁移；当 `users` 表为空时，访问 `/admin` 或 `/setup` 自动引导创建首个管理员账号，创建完成后 `/setup` 永久锁定返回 404。
