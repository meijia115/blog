# 图纸 3：宣纸书斋视觉契约、按需拆分与“过磅”红线（UI & PERF SPEC）

## 1. 宣纸书斋视觉色卡与铁律（严禁走样）
直接沿用原版 `tokens.css` 经过打磨的色卡，**严禁私自新增花哨主色或暗黑模式**：
```css
:root {
  --bg-body: #cfc6b5;        /* 书桌旧卡纸底色 */
  --paper-color: #f7f1e3;    /* 宣纸主底色 */
  --surface-color: #fdfbf6;  /* 素白卡片面 */
  --surface-alt: #f9f7f1;    /* 次级纸面 */
  --surface-muted: #efe9d8;  /* 浅印泥/分隔底 */
  --spine-color: #2c2a29;    /* 墨色书脊 */
  --text-main: #2c2c2c;      /* 墨黑主文字 */
  --text-muted: #5d5d5d;     /* 次要文字 */
  --text-hint: #6b655b;      /* 辅助提示（WCAG AA >= 4.5:1） */
  --accent-color: #8b3a3a;   /* 朱砂红主点缀 */
  --accent-hover: #a54444;
  --accent-dark: #6a1b15;
  --line-color: #dcd3b2;     /* 宣纸细线 */
  --state-ok: #4a6b65;       /* 青黛绿（成功/在线） */
  --state-warn: #7e5a0c;     /* 琥珀褐（警告） */
  --state-danger: #c4493c;   /* 危险/删除 */
  --seal: #a93226;           /* 印章朱砂 */
  --font-serif: 'Noto Serif SC Web', 'Songti SC', 'STSong', serif;
  --font-calli: 'Ma Shan Zheng', 'Kaiti SC', cursive;
  --font-hand: 'LXGW WenKai Screen', 'Kaiti SC', 'STKaiti', serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
```
- **版心锁定**：桌面端前后台统一 `max-width: 1200px` 居中书籍容器；左侧书脊宽 `240px`，**保持静态布局（`position: static`，不可 sticky、不可独立滚动条）**。
- **克制原则**：同一视口内**最多 1 个朱砂红实心主按钮**，其余操作一律墨灰细线按钮；保留原版低调「主」字印（后台「返」字印）、页面对角淡水印（首页「惑/印」、待办「策/心」）、文章详情页「天气/心情」印章与 `A-`/`A+`（15/17/19/21px，`localStorage` 记忆）字号切换。

## 2. 10 文件字体切片与跨境极速加载策略
- 复用从原仓库搬运的 10 个 `.woff2` 字体 + `fonts.css`（全部 `font-display: swap`，由 `unicode-range` 按字按需触发）：
  - `ma-shan-zheng-400.woff2`（59 KB）：`<head>` 中高优先级 `<link rel="preload" as="font" crossorigin>`。
  - `noto-serif-sc-400-p1.woff2` / `700-p1.woff2`：高频核心片，同连接直出。
  - `lxgw-wenkai-400-p1~p3.woff2`：正文楷体，按需触发。
- **默认通道**：Fly.io 本机直出（复用同一条 HTTP/2 连接，0 额外 DNS/TLS 握手，1 年 `immutable` 强缓存）；后台保留一键切换「R2 / 外部字体库」开关与连通性检测。

## 3. 原生 CSS 三层全新重写与“过磅”体积红线
严禁复用原版 3,369 行的 `shared.css`！所有样式用纯原生 CSS 按三层重写，经 `Lightning CSS` 压缩 + Brotli (`.br`) 预压缩后，必须满足自动门禁过磅标准：

| 层级 | 文件范围 | Brotli (`.br`) 体积红线 | 加载时机 |
| --- | --- | --- | --- |
| **L1 公共书壳** | `shell.css` + `core.js` 合计 | **≤ 20 KB** | 首屏加载 1 次，强缓存 1 年，PJAX 永不重载 |
| **L2 单页样式** | 任意单个前台频道 CSS（如 `home.css`, `post.css`, `albums.css`） | **≤ 6 KB / 页** | 仅访问该频道时按需加载并缓存 |
| **L2 单页脚本** | 任意单个前台频道 JS 模块（如 `archive.js`, `todo.js`） | **≤ 10 KB / 页** | 仅访问该频道时动态 `import()` |
| **首页总代码** | 首页首次加载的全部 CSS + JS（不含照片与字体） | **≤ 35 KB** | 首屏直出，零多余后台/编辑器代码 |
| **L3 页内重零件** | 灯箱缩放、Turnstile、音频歌词、DOCX/XLSX 浏览器解析、AI 抽屉、图片压缩上传 | 各自独立分包 | **点到/滚动到那一刻**才临时按需拉取 |

## 4. 主流浏览器兼容与移动端深度自适应规范
- **兼容目标**：Chrome、Safari（macOS / iOS）、Edge、Firefox、以及**微信 / QQ 内置浏览器**。禁用 `@view-transition`、禁用高耗电 `backdrop-filter`。
- **移动端专项规则（`@media (max-width: 768px)`）**：
  - 隐藏左侧桌面书脊，切换为顶部宣纸/墨脊导航栏 + 左侧滑出抽屉菜单 + 半透明遮罩；
  - 所有可点击按钮/链接热区 **≥ 44×44px**；
  - 所有 `<input>` / `<textarea>` / `<select>` 字号 **≥ 16px**（防止 iOS Safari 聚焦自动缩放页面）；
  - 底部固定操作栏与弹窗必须适配 `padding-bottom: env(safe-area-inset-bottom)`；
  - 相册灯箱支持原生触摸左右滑动切图与双指缩放；
  - 后台管理的所有表格在移动端自动切换为**宣纸卡片流**，支持单手审核留言、修改标题与发布短日志。

## 5. 后台管理 5 项体验升级规范
1. **前后台统一零闪烁 PJAX**：后台切换 7 个板块仅局部替换右侧宣纸工作区，不再整页重刷。
2. **沉浸式写作台**：支持一键全屏专注模式、`localStorage` 自动草稿防丢、`Ctrl+S` 静默保存；属性（分类/权限/天气/心情）收为顶部胶囊条；AI 助手采用右侧滑出抽屉 + 对比采纳；粘贴/拖图直接在浏览器端转 WebP + 去 GPS + 显示上传进度。
3. **30 年分页与批量管理**：后台文章、相册、照片网格、网盘列表全部强制分页（每页 24/30 条），支持批量隐藏/移动/删除；相册多图上传提供逐张队列进度卡与失败单张重试。
4. **高效留言处理**：未读朱砂微点提示、列表内直接展开快捷回复、回复自动标已读并异步发 Resend 宣纸信笺邮件、一键拉黑并批量清理。
5. **书斋简报仪表盘 + 防忘保存**：仪表盘内置「继续编辑最近草稿」「快捷处理未读留言」与「健康体检栏（SQLite 大小 / `/data` 剩余空间 / 上次备份状态）」；系统设置分标签组织，任何字段修改后底部浮出「有未保存更改 · 立即保存」提示条。
