# 图纸 4：六阶段施工排期与业主验收卡（MILESTONES）

> 严格执行里程碑推进制度：**一次只做一个里程碑**。每完成一个里程碑，必须跑通 `npm run check`，更新 `PROGRESS.md`，并停下来等待业主验收放行。

## M0：地基骨架、构建流水线与门禁就绪
- **本阶段交付物**：
  - 初始化 `package.json`（Node 26 LTS、Hono、`@hono/node-server`、Drizzle ORM、`better-sqlite3`、Zod、`esbuild`、`lightningcss`、`tsx`、`typescript`）。
  - 创建 `src/db/schema.ts`（15 张完整表定义与索引）与 `src/db/migrate.ts`（自动建表迁移）。
  - 创建 `src/adapters/types.ts`、`src/adapters/db.flyio.ts`（开启 WAL + 16MB cache）与健康检查路由 `GET /healthz`。
  - 实现 `scripts/build-client.mjs`（编译 TS + Lightning CSS 压缩 + 预生成 `.br`/`.gz` + `manifest.json`）。
  - 完善 Fly.io 部署文件：`Dockerfile`（`node:26-slim` 多阶段构建）、`fly.toml`（`sin` / `256mb` / `/data`）、`.github/workflows/deploy-fly.yml`、`.gitignore`（忽略 `2028blog-flyio-main/`、`.local-data/`、`node_modules/`）。
- **禁止提前做**：严禁编写任何前台或后台业务页面。
- **机器门禁**：`npm run build` 成功，`npm run check` 全绿，本地访问 `http://localhost:3000/healthz` 返回 `{"ok":true,"db":"sqlite"}`。
- **业主验收卡**：能顺利启动本地服务，浏览器打开 `http://localhost:3000/healthz` 看到正常 JSON 响应。

## M1：宣纸书壳、零闪烁片段引擎与安全认证闭环
- **本阶段交付物**：
  - 全新重写 `src/client/css/shell/` 原生宣纸样式 + `FrontShell` / `AdminShell`（1200px 版心、240px 静态书脊、手机顶栏与抽屉、10 片字体加载）。
  - 实现 `src/client/ts/core.ts`（Fragment PJAX 引擎、65ms 悬停预取、事件委托、Toast/Modal、按需 CSS/JS 加载器）。
  - 实现 `src/lib/crypto.ts`、`src/lib/totp.ts`、首次初始化 `/setup`、登录/登出/CSRF/HttpOnly Session/多端会话管理与 TOTP 2FA 验证。
  - 提供前后台占位页面验证跨频道零闪烁切换。
- **禁止提前做**：严禁实现文章编辑器、相册上传、网盘或待办业务。
- **机器门禁**：`npm run check` 全绿（含 `shell` ≤ 20KB 过磅检查、CSP 零内联脚本检查）。
- **业主验收卡**：电脑打开页面，宣纸质感和书脊调性对味；点书脊切换频道**零闪烁**；手机模式（F12）抽屉菜单丝滑不挡字；能完成 `/setup` 创建管理员并登录进后台。

## M2：核心写作、阅读、按年归档与 SEO 闭环
- **本阶段交付物**：
  - 前台：首页（农历干支抬头、朱砂「阅」印、题记、最近文字、运行天数）、岁月日志列表（置顶/分类/分页）、文章详情（时辰、天气/心情印章、可折叠章节目次、`A-`/`A+` 字号调节、密码解锁、灯箱懒加载）、**按年归档**（数据库 `published_year` 聚合目录 + 按需拉取单年列表）。
  - 后台：文章管理（快筛标签/年份筛选/分页/置顶/移动/删除）、沉浸式写作台（专注全屏/自动本地防丢草稿/`Ctrl+S`/粘贴拖图/右侧抽屉 AI 写作助手）、分类管理。
  - SEO：`/feed.xml`（RSS 2.0）、`/sitemap.xml`、`/robots.txt`、JSON-LD 结构化数据。
- **禁止提前做**：严禁编写相册、网盘、留言、导航、待办模块。
- **机器门禁**：`npm run check` 全绿；首页总代码 ≤ 35KB，单页 CSS ≤ 6KB / JS ≤ 10KB。
- **业主验收卡**：发 2 篇测试文章（含 1 篇加密、1 篇不同年份），检查首页、详情页字号调节、天气心情印章、归档按年展开是否全部丝滑可用。

## M3：多存储体系、生活相册与个人网盘
- **本阶段交付物**：
  - 存储层：`S3Driver`（纯 Web Crypto SigV4 签名，302 直连 + 分片直传）、`LocalDriver`（`/data/uploads`）、`OpenListDriver` 与后台存储挂载管理。
  - 生活相册：前台相册列表/详情（加密/灯箱触摸滑动与双指缩放/EXIF 展示）、后台相册与照片管理（**强制分页**、批量操作、**浏览器端 WebP 转码 + 缩略图 + 去 GPS 上传队列**）。
  - 个人网盘：前台网盘列表/详情（合集/密码/分享口令/302 直连下载/音频歌词按需播放/DOCX & XLSX 浏览器端按需预览）、后台网盘管理（强制分页、S3 分片直传、目录导入）；文章编辑器接入「从相册/网盘插素材」弹窗。
- **禁止提前做**：严禁编写留言、导航、待办与备份模块。
- **机器门禁**：`npm run check` 全绿；验证业务层无 `node:*` 泄漏，重模块（压缩上传/文档预览/播放器）均为独立懒加载分包。
- **业主验收卡**：新建相册批量拖入几张照片体验压缩上传与手机灯箱滑动；网盘上传 1 首音频或文档测试预览与下载。

## M4：访客留言（HTTP 邮件）、常用导航与四象限待办
- **本阶段交付物**：
  - 访客留言与全站评论：前台评论树（Turnstile 懒加载、反垃圾/限速/敏感词与 IP 拉黑）、后台留言管理（未读微点、列表内快捷回复、批量处理）、HTTP 邮件通知（Resend 默认 + Brevo/Webhook 预设 + 宣纸信笺 HTML 模板）。
  - 常用导航：前台公开/私密分组导航、后台分组与站点拖拽排序。
  - 我的待办：四象限书斋看板（手机端四标签页切换、拖拽排序、「详」备注、长期/截止徽章、25 分钟番茄钟专注模式、软删除回收站、统计报表与导出）。
- **机器门禁**：`npm run check` 全绿。
- **业主验收卡**：提交一条留言测试审核与快捷回复；体验待办四象限、番茄钟和手机端切换。

## M5：仪表盘、系统设置、秒级热备与全站大厂级验收
- **本阶段交付物**：
  - 书斋简报仪表盘（统计卡、最近草稿续写、最新未读留言、健康体检栏：SQLite 大小 / 磁盘空间 / 最近备份状态）。
  - 系统设置（分标签组织 + 底部“有未保存更改”浮动提示条）：基础与外观、频道开关与自定义中英文名、字体本机/R2 切换与测速、安全与多端会话/TOTP 管理。
  - 备份与还原：SQLite `VACUUM INTO` 秒级快照传 R2/本地、定时备份 Cron 接口（`/cron/backup`）、一键导出全站 Markdown。
  - 全站收尾巡检：404 页面、iOS Safari / 微信浏览器适配复核、ETag `304` 缓存验证、`Dockerfile` 与 Fly.io 部署验证。
- **机器门禁**：`npm run check` 全绿 + 全量端到端冒烟测试通过。
- **业主验收卡**：本地全流程体验通过后，推送 GitHub `flyio` 分支触发自动部署，用真实手机（含微信内打开）实测大陆访问丝滑度。
