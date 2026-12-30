# 岁月博客 Hono（Fly.io 专版）施工进度账本

> 规则：反重力每完成一个里程碑并通过 `npm run check` 后，在此记录交付摘要、实测体积数据与待业主验收项，然后暂停等待业主确认。

| 里程碑 | 内容概要 | 状态 | `npm run check` | 业主验收 |
| --- | --- | --- | --- | --- |
| **M0** | 地基骨架、15 张表 Schema、构建与预压缩流水线、Fly.io 配置 | `[x] 待业主验收` | 通过（0 失败 / 0 警告） | 待确认 |
| **M1** | 宣纸书壳、原生核心 CSS、零闪烁 PJAX 引擎、认证与 TOTP 2FA | `[ ] 待开始` | — | — |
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
