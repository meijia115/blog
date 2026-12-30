# 给反重力（Antigravity · 氢模型 High 思考强度）的分阶段开工指令

> 使用方法：在 Antigravity 中打开 `C:\Users\ATing\Desktop\项目\hono-blog`，**每个里程碑只复制对应的一段话发给它**。等它跑通 `npm run check` 并让您验收满意后，再发下一段。

## 第一步：M0 开工指令（地基骨架与构建流水线）
```text
请你作为本项目的高级全栈工程师，先完整阅读以下 5 份项目规范文件：
1. AGENTS.md（项目宪法，所有红线必须严格遵守）
2. docs/ARCHITECTURE.md
3. docs/SCHEMA.md
4. docs/UI_AND_PERF_SPEC.md
5. docs/MILESTONES.md 与 PROGRESS.md

注意：
- 本机环境为 Windows 11 + Node.js v26.13.0 + Git 2.56.1。
- 目录 `2028blog-flyio-main/` 是旧版 PHP 项目的只读参考区，严禁修改里面的文件，也严禁直接照搬原版庞大的 CSS/JS。
- 现在**只执行里程碑 M0**（不要提前编写 M1-M5 的任何业务页面）。

请完成 M0 的全部交付物，运行 `npm run build` 和 `npm run check` 直到全部通过，更新 `PROGRESS.md`，最后用通俗的中文告诉我如何启动并验收 `/healthz`。
```

## 第二步：M1 开工指令（宣纸书壳、零闪烁 PJAX 与认证闭环）
```text
M0 验收通过。请严格遵守 `AGENTS.md` 与 `docs/UI_AND_PERF_SPEC.md`，现在**只执行里程碑 M1**：
1. 全新重写原生模块化 CSS 书壳（复用 `public/assets/` 下的 10 片字体、图标与纸纹，严格锁定 1200px 版心、240px 静态书脊、5 色宣纸色板，严禁暗黑模式）。
2. 实现 `FrontShell`、`AdminShell` 与前后台统一 Fragment PJAX 引擎（含 65ms 悬停预取与按需 CSS/JS 动态加载）。
3. 实现 `/setup` 首次初始化、登录/登出、CSRF、多端 Session 会话管理与 TOTP 2FA。
4. 参考 `2028blog-flyio-main/` 确认文案与印章细节，但代码必须 100% 现代组件化重写。

完成后必须运行 `npm run build` 与 `npm run check`（确保公共书壳 .br ≤ 20KB、零 CSP 违规），更新 `PROGRESS.md`，然后停下来告诉我如何肉眼验收。
```

## 第三步：M2 开工指令（核心写作、阅读、按年归档与 SEO）
```text
M1 验收通过。请严格遵守 `AGENTS.md`，现在**只执行里程碑 M2**：
完成首页、岁月日志列表/详情（含时辰、天气心情印章、可折叠章节目次、A-/A+ 字号调节、加密解锁、灯箱懒加载）、按年归档（必须走数据库 `published_year` 索引按年按需查询）、后台文章管理与沉浸式写作台（专注全屏、本地防丢草稿、Ctrl+S、右侧抽屉 AI 写作助手）、分类管理，以及 RSS/Sitemap/robots.txt/JSON-LD。

完成后必须跑通 `npm run build` 与 `npm run check`（首页总代码 .br ≤ 35KB，单页样式 ≤ 6KB / 脚本 ≤ 10KB），更新 `PROGRESS.md`，停下来等待我验收。
```

## 第四步：M3 开工指令（多存储、相册与网盘）
```text
M2 验收通过。请严格遵守 `AGENTS.md`，现在**只执行里程碑 M3**：
1. 实现 S3/R2（纯 Web Crypto SigV4 签名，302 直连与分片直传）、Local（/data/uploads）与 OpenList 存储驱动及后台挂载管理。
2. 实现生活相册前后台：前台触摸灯箱/EXIF/加密；后台强制分页、批量操作、浏览器端 WebP 转码+缩略图+剥离 GPS 上传队列。
3. 实现个人网盘前后台：302 下载、合集/密码/分享口令、音频歌词按需播放、DOCX/XLSX 浏览器端按需懒加载预览、后台分页与 S3 分片直传；并打通文章编辑器从相册/网盘插素材。

完成后必须跑通 `npm run build` 与 `npm run check`（确认无 Node 依赖泄漏进业务层），更新 `PROGRESS.md`，停下来等待我验收。
```

## 第五步：M4 开工指令（留言板、HTTP 邮件、导航与四象限待办）
```text
M3 验收通过。请严格遵守 `AGENTS.md`，现在**只执行里程碑 M4**：
1. 实现访客留言与全站评论（Turnstile 懒加载、限速、审核、拉黑）、后台列表内快捷回复，以及 HTTP 邮件 API（默认 Resend + 预留 Brevo/Webhook，保留宣纸信笺 HTML 模板）。
2. 实现常用导航前后台（公开/私密分组、拖拽排序）。
3. 实现我的待办四象限书斋看板（手机端四标签页切换、拖拽、详备注、25 分钟番茄钟专注模式、软删除回收站、统计报表与导出）。

完成后必须跑通 `npm run build` 与 `npm run check`，更新 `PROGRESS.md`，停下来等待我验收。
```

## 第六步：M5 开工指令（仪表盘、系统设置、秒级热备与全站终检）
```text
M4 验收通过。请严格遵守 `AGENTS.md`，现在**只执行里程碑 M5（收官）**：
1. 实现书斋简报仪表盘（统计卡、最近草稿续写、未读留言快捷处理、健康体检栏：SQLite 大小 / 磁盘空间 / 最近备份状态）。
2. 实现分标签系统设置（带底部“有未保存更改”浮动条）：基础外观、频道开关与命名、字体本机/R2 切换与测速、安全与会话/TOTP 管理。
3. 实现 SQLite `VACUUM INTO` 秒级热备与还原、`/cron/backup` 定时接口、全站 Markdown 导出。
4. 全面自检 404 页面、iOS Safari / 微信浏览器适配（44px 触控、16px 输入框、安全区）、ETag 304 缓存与 Fly.io Dockerfile 构建。

完成后跑通 `npm run build` 与 `npm run check`，更新 `PROGRESS.md`，给我一份最终上线部署核对清单。
```
