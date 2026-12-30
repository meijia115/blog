---
trigger: always_on
---
# 岁月博客 Hono 重构版 · 项目宪法（Project Constitution）

> 本文件为本项目最高工程准则。任何 AI 编码代理（包括 Antigravity 高思考强度模型）在编写或修改任何代码前，**必须先阅读并严格遵守**本宪法及 `docs/` 下的 4 份施工图纸。

## 1. 项目定位与技术栈锁定
- **当前分支目标**：`flyio` 专版（Fly.io `sin` 新加坡节点，`shared-cpu-1x` / `256mb` 内存 + `1 GB` 持久化卷 `/data`）。
- **双端演进原则**：未来将基于本仓库拉出 `cf` 分支（Cloudflare Workers + D1 + R2）。因此本分支的所有业务层代码**必须天然兼容 Cloudflare Workers（WinterCG Web APIs）**，切 `cf` 分支时仅替换 `src/adapters/` 下的 4 个文件。
- **锁定技术栈（严禁私自替换或新增未批准重型依赖）**：
  - 运行时：**Node.js 26 LTS**（本地 `v26.13.0`，Docker `node:26-slim`）
  - Web 框架：**Hono** + `@hono/node-server` + `hono/jsx`（服务端渲染 SSR）
  - 数据层：**Drizzle ORM** + `better-sqlite3`（开启 WAL 模式，存 `/data/blog.db`）
  - 输入校验：**Zod** + `@hono/zod-validator`
  - 前端样式与脚本：**100% 原生模块化 CSS（禁止 Tailwind / Bootstrap / CSS-in-JS）** + **轻量原生 TypeScript（禁止 React / Vue / Next.js / Alpine / jQuery）**
  - 前端构建与预压缩：**esbuild + Lightning CSS** + Node 内置 `zlib`（构建期预生成 `.br` Brotli + `.gz` Gzip + 内容哈希清单 `manifest.json`）

## 2. 不可逾越的 7 条硬红线
1. **双端隔离红线（CF 兼容性）**：
   - `src/services/`、`src/routes/`、`src/views/`、`src/lib/` 中**严禁**导入任何 Node 专属模块（`node:fs`、`node:path`、`node:crypto`、`node:zlib`、`better-sqlite3`、`nodemailer` 等）。
   - 所有哈希、AES-GCM 加密、TOTP、AWS SigV4 签名、HTTP 请求必须使用标准 Web API（`crypto.subtle`、`fetch`、`ReadableStream`、`TextEncoder`）。
   - 所有 Drizzle 数据库查询**必须使用 `async/await`**（即使 `better-sqlite3` 支持同步，也严禁在业务层调用 `.sync()` 或直接操作原始 `sqlite` 实例）。
2. **反“加戏”红线（针对高思考强度模型）**：
   - **严禁**引入未经批准的架构或依赖（如 Redis、消息队列、GraphQL、ORM 替代品、前端状态管理库、CSS 框架）。
   - **严禁**跨里程碑偷跑：当前处于哪个里程碑（见 `PROGRESS.md`），就只实现该里程碑清单内的功能。
3. **宣纸视觉红线**：
   - 严守 `docs/UI_AND_PERF_SPEC.md` 中的 5 色宣纸色板、`1200px` 前后台统一版心、`240px` 静态左侧书脊（不可改为 sticky 或独立滚动）。
   - **严禁**添加暗黑模式（Dark Mode）、全局 `Cmd/Ctrl+K` 搜索弹窗、或高耗电 `backdrop-filter` / `@view-transition`。
4. **安全与严格 CSP 红线**：
   - 零内联脚本、零内联事件（严禁 `onclick=`、`onchange=`、`onload=`、`javascript:`、`style=` 中的动态脚本）。所有交互统一通过 `data-action` 事件委托实现。
   - 所有写操作接口（POST/PUT/DELETE）必须经过 CSRF 校验、Zod 参数校验与权限校验。
5. **体积与按需加载“过磅”红线**：
   - 构建后的压缩产物（Brotli `.br`）必须满足：`shell`（核心 CSS+JS）≤ 20 KB；任意单个前台页面专属 CSS ≤ 6 KB、专属 JS ≤ 10 KB；首页首次代码总量（不含字体与照片）≤ 35 KB。
6. **代码卫生红线**：
   - 单个源码文件（`.ts` / `.tsx` / `.css`）原则上 **≤ 350 行**（硬上限 500 行），超长必须合理拆分为子组件或子模块。
   - 禁止在仓库里留存无用死代码、调试 `console.log` 或旧 PHP 代码。
7. **参考代码只读红线**：
   - `2028blog-flyio-main/` 目录是**只读参考区**（已被 `.gitignore` 忽略），仅用于核对原版功能细节、文案、宣纸配色与交互逻辑；**严禁修改该目录，严禁直接照搬原版庞大的 `shared.css` / `core.js`**。

## 3. 交付与门禁纪律
- 每次完成一个里程碑前，**必须**执行 `npm run check`（调用 `scripts/check-gates.mjs`）。
- 任何一项自动门禁（TS 类型、CF 隔离扫描、CSP 扫描、单文件行数、构建产物过磅）不通过，**禁止宣布完成**。
- 通过后，更新 `PROGRESS.md` 中的里程碑状态，并用大白话列出“业主肉眼验收步骤”，**停下来等待业主确认后再进入下一里程碑**。
