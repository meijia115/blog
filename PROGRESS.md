# 岁月博客 Hono（Fly.io 专版）施工进度账本

> 规则：反重力每完成一个里程碑并通过 `npm run check` 后，在此记录交付摘要、实测体积数据与待业主验收项，然后暂停等待业主确认。

| 里程碑 | 内容概要 | 状态 | `npm run check` | 业主验收 |
| --- | --- | --- | --- | --- |
| **M0** | 地基骨架、15 张表 Schema、构建与预压缩流水线、Fly.io 配置 | `[x] 已完成` | 通过（0 失败 / 0 警告） | 已通过 |
| **M1** | 宣纸书壳、原生核心 CSS、零闪烁 PJAX 引擎、认证与 TOTP 2FA | `[x] 待业主验收` | 通过（0 失败 / 0 警告） | 待确认 |
| **M2** | 首页、岁月日志、按年归档（DB 年份索引）、沉浸写作台、AI 助手、SEO | `[ ] 待开始` | — | — |
| **M3** | 多存储（S3/R2/Local/OpenList）、相册（浏览器端压缩）、网盘（按需预览） | `[ ] 待开始` | — | — |
| **M4** | 访客留言（HTTP 邮件 API）、常用导航、四象限待办与番茄钟 | `[ ] 待开始` | — | — |
| **M5** | 书斋仪表盘、系统设置、SQLite 秒级热备、移动端/微信兼容终检 | `[ ] 待开始` | — | — |

## 里程碑交工记录

### M0（2026-12-30）— 地基骨架、15 张表 Schema、构建流水线与 Fly.io 配置
- **交付清单**：
  - `package.json`：锁定 Node 26 LTS、Hono `5.0.7`、`@hono/node-server` `2.2.0`、`@hono/zod-validator` `0.9.3`、Drizzle ORM `0.45.4`、`better-sqlite3` `13.2.0`、Zod `4.6.7`、`esbuild` `0.28.2`、`lightningcss` `1.33.0`、`tsx` `4.23.18`、`typescript` `7.1.2`。
  - `tsconfig.json` / `tsconfig.build.json`：严格模式 + `hono/jsx` JSX 转换。
  - `src/db/schema.ts` + `src/db/migrate.ts`：完整 15 张表与 21 个自定义索引（含 `idx_posts_archive_year`、`idx_posts_list`、`idx_posts_cat` 等），幂等自动建表迁移。
  - `src/adapters/types.ts` + `src/adapters/db.flyio.ts`：4 大平台适配器契约与 SQLite 适配器（已启用 `WAL` / `NORMAL` / `busy_timeout = 5000` / `foreign_keys = ON` / `cache_size = -16000`）。
  - `src/app.ts` + `src/index.ts`：最小服务入口，仅提供 `GET /healthz`（未提前编写 M1–M5 业务页面）。
  - `scripts/build-client.mjs`：Lightning CSS + esbuild + Brotli q11 / Gzip l9 预压缩 + `public/dist/manifest.json`（M0 阶段已生成空清单）。
  - Fly.io 部署与工程配置：`Dockerfile`（`node:26-slim` 多阶段构建）、`fly.toml`（`sin` / `shared-cpu-1x` / `256mb` / `/data` 1GB 卷 / `auto_stop_machines = "off"`）、`.github/workflows/deploy-fly.yml`、`.gitignore`（已追加 `.local-data/` 与 `public/dist/`）、`.dockerignore`、`.env.example`。
- **门禁与实测结果**：
  - `npm run build`：通过（前后端均成功）。
  - `npm run check`：通过（**失败 0 项，警告 0 项**；扫描 6 个源码文件均 ≤ 350 行）。
  - `esbuild` 与 `lightningcss` 冒烟测试：均正常。
  - 实测 `GET http://localhost:3000/healthz`：返回 `HTTP 200` `{"ok":true,"db":"sqlite"}`。
  - 实测 SQLite `.local-data/blog.db`：共 **15 张表**、**21 个自定义索引**、`journal_mode = wal`。
- **待业主验收**：
  1. 在项目目录执行 `npm start`（或 `npm run dev`）。
  2. 浏览器访问 `http://localhost:3000/healthz`，确认看到 `{"ok":true,"db":"sqlite"}`。
  3. 确认无误后告知进入 **M1**。

### M1（2026-12-30）— 宣纸书壳、零闪烁 PJAX 引擎、认证与 TOTP 2FA
- **交付清单**：
  - 原生模块化宣纸书壳 CSS（零 Tailwind、零暗黑模式、零 `backdrop-filter` / `@view-transition`）：
    - `src/client/css/shell/{tokens,reset,layout,spine,components}.css`：锁定 5 色宣纸色板、`1200px` 居中版心、`240px` 静态墨色书脊（桌面不 sticky、无独立滚动条）、`paper-grain.png` 纸纹肌理、10 片字体本机直出与 `ma-shan-zheng-400` / `noto-serif-sc-400-p1` / `Phosphor.woff2` 预加载。
    - `src/client/css/admin/security.css`：L2 按需样式，移动端自动将多端会话表格转为宣纸卡片流。
  - `FrontShell` / `AdminShell` 与公共组件（`Head`、`SpineSidebar`、`LoginModal`、`PageHeader`、`PlaceholderView`、`AdminPlaceholder`、`SecuritySettingsView`、`SetupView`、`LoginView`）。
  - 统一 Fragment PJAX 引擎（`src/client/ts/core.ts` + `src/client/ts/pjax.ts`）：支持 `X-Sy-Fragment: main`、PC 悬停 65ms / 手机 `touchstart` 预取（60s 内存缓存）、按需动态加载 CSS 与 ESM 模块（含 `cleanup()` 生命周期）、`data-action` 全局事件委托、移动端抽屉、印泥登录弹窗、Toast、回到顶部。
  - 静态资源适配器与安全/认证闭环：
    - `src/adapters/assets.flyio.ts`：自动协商 `.br` / `.gz` 与 `immutable` 强缓存，带路径穿越防护。
    - `src/lib/{crypto,totp,qrcode,format,assets}.ts`：100% Web Crypto（PBKDF2-SHA256、AES-256-GCM、RFC 6238 TOTP HMAC-SHA1 防重放、8 组恢复码、零依赖本地 SVG 二维码生成器）。
    - `src/services/{settings,totp,auth}.service.ts`：全部 `async/await` 且零 `node:*` 依赖。
    - `/setup` 首次开印初始化（创建首个管理员后永久返回 404）、`/admin/login`、CSRF 双重校验、HttpOnly Session、登录限速、多端在线会话查看与撤销、TOTP 2FA 启用/关闭/恢复码重生成、密码修改（自动下线其他终端）、弱 `ETag` `304`。
- **实测体积与门禁结果**：
  - `shell.css`：`raw 13.59 KB` | `gz 3.46 KB` | **`br 3.05 KB`**
  - `core.js`：`raw 6.67 KB` | `gz 2.61 KB` | **`br 2.28 KB`**
  - **公共书壳合计（`.br`）：`5.33 KB / 20 KB`**（远低于红线）
  - L2 按需分包（`.br`）：`admin/security.css` `0.57 KB`、`modules/admin-security.js` `1.12 KB`、`modules/login-page.js` `0.47 KB`、`modules/setup.js` `0.43 KB`。
  - `npm run check`：**失败 0 项，警告 0 项**（43 个源码文件均 ≤ 350 行；TS 类型、CF 双端隔离、严格 CSP、Brotli 过磅全部通过）。
  - 端到端冒烟测试：13 项全部通过（`/healthz`、`.br` 协商、CSP、CSRF 拦截、`/setup` 锁定 404、HttpOnly Session、PJAX 片段头、ETag 304、TOTP 二维码生成、多端会话列表、登出失效）。
- **待业主验收**：
  1. 启动服务：`npm run dev`（或 `npm start`）。
  2. 打开 `http://localhost:3000` 查看宣纸底色、纸纹、1200px 版心、240px 静态墨色书脊与「主」字印；点击左侧书脊各频道，确认右侧宣纸**零闪烁**局部切换（浏览器 F12 Network 可见 `X-Sy-Fragment: main` 请求且字体不重载）。
  3. F12 切换手机模式（如 iPhone 宽度），确认顶部导航栏 + 左侧滑出抽屉菜单不挡字、热区易点。
  4. 点击首页提示条「前往开印初始化」（或访问 `http://localhost:3000/setup`）创建管理员并自动进入后台；再手动访问 `/setup` 确认已永久锁定返回 404。
  5. 在后台点击左侧「返」字印回到前台，确认「我的待办 / 后台管理」菜单可见；点击「系统设置」体验修改密码、TOTP 2FA 本地二维码绑定与多端在线会话管理。
  6. 验收通过后告知进入 **M2**。
