# 图纸 2：14 张全新科学化数据库表结构契约（SCHEMA）

> 数据全新开始，彻底抛弃原版 PHP 历史补丁字段。所有表使用 **Drizzle ORM (`drizzle-orm/sqlite-core`)** 定义在 `src/db/schema.ts`，100% 兼容 Fly.io SQLite 与未来 Cloudflare D1。

## 1. 全局设计规范
- **时间字段**：全部使用整型 **Unix 秒级时间戳**（`integer('created_at').notNull()`），索引极小、排序极快、无时区歧义；展示层统一按 `settings.timezone`（默认 `Asia/Shanghai`）格式化。
- **权限枚举统一**：文章、相册、网盘、分类、导航统一使用 `visibility`: `'public' | 'private' | 'password'`（取消历史 `is_hidden` 混用；单张照片/单文件隐藏用显式布尔 `is_hidden: 0 | 1`）。
- **强制分页索引**：所有面向 30 年增长的表必须具备覆盖排序与筛选的复合索引，严禁全表扫描。
- **外键约束**：开启 `PRAGMA foreign_keys = ON`，关联字段使用 `references()` 并明确 `onDelete` 策略（如 `set null` 或 `cascade`）。

## 2. 14 张核心表定义

### A. 身份与安全（3 张）
1. **`users`**（管理员表）
   - `id` (PK), `username` (TEXT UNIQUE), `password_hash` (TEXT, PBKDF2-SHA256)
   - `totp_secret_enc` (TEXT NULL, AES-GCM 加密), `totp_enabled` (INT default 0), `totp_recovery_enc` (TEXT NULL), `totp_last_step` (INT default 0)
   - `last_login_at` (INT NULL), `created_at` (INT), `updated_at` (INT)
2. **`sessions`**（多端在线会话表）
   - `id` (PK), `user_id` (INT FK → users.id ON DELETE CASCADE), `token_hash` (TEXT UNIQUE)
   - `ip` (TEXT), `ua` (TEXT), `last_seen_at` (INT), `expires_at` (INT), `created_at` (INT)
   - 索引：`(user_id, last_seen_at DESC)`、`(expires_at)`
3. **`rate_limits`**（通用限速表：登录暴力破解、评论频率限制）
   - `id` (PK), `scope` (TEXT: `'login' | 'comment' | 'unlock'`), `key_hash` (TEXT), `hits` (INT), `window_start` (INT)
   - 唯一索引：`(scope, key_hash)`；清理索引：`(window_start)`

### B. 站点配置（1 张）
4. **`settings`**（键值配置表，配合 Zod 强类型默认值与内存缓存）
   - `key` (TEXT PK), `value` (TEXT NOT NULL), `updated_at` (INT)
   - 包含：站点标题/副标题/题记/版权/印章字、每页条数、时区、字体来源（`local` / `r2`）与 R2 字体地址、5 个可选频道开关与 8 个频道自定义中英文名、留言审核/敏感词/拉黑规则、Turnstile 配置（密钥加密）、HTTP 邮件配置（服务商/API Key 加密/发件人/收件人）、AI 助手配置（厂商/BaseURL/模型/API Key 加密）、定时备份策略与 Cron Key、建站日期（算运行天数）。

### C. 内容与分类（3 张）
5. **`categories`**（统一分类目录表：文章 / 相册 / 网盘 / 导航）
   - `id` (PK), `type` (TEXT: `'post' | 'album' | 'drive' | 'nav'`), `parent_id` (INT default 0)
   - `name` (TEXT), `slug` (TEXT), `storage_subdir` (TEXT NULL), `visibility` (TEXT default `'public'`), `sort` (INT default 0)
   - `created_at` (INT), `updated_at` (INT)
   - 唯一索引：`(type, slug)`；查询索引：`(type, parent_id, sort)`
6. **`posts`**（岁月日志表 — **含按年归档专用字段**）
   - `id` (PK), `category_id` (INT NULL FK → categories.id ON DELETE SET NULL)
   - `title` (TEXT), `slug` (TEXT UNIQUE)
   - `content_md` (TEXT), `content_html` (TEXT), `excerpt` (TEXT), `tags_json` (TEXT default `'[]'`), `cover_url` (TEXT NULL)
   - `status` (TEXT: `'draft' | 'published'`), `visibility` (TEXT: `'public' | 'private' | 'password'`), `password_hash` (TEXT NULL)
   - `is_pinned` (INT default 0), `weather` (TEXT NULL), `mood` (TEXT NULL)
   - `word_count` (INT default 0), `read_minutes` (INT default 1), `views` (INT default 0), `comment_count` (INT default 0)
   - **`published_year` (INT NOT NULL)**（后端自动根据 `published_at` 计算写入，供归档页毫秒级按年查库！）
   - `published_at` (INT NOT NULL), `created_at` (INT), `updated_at` (INT)
   - **关键复合索引**：
     - 首页/列表分页：`(status, visibility, is_pinned DESC, published_at DESC)`
     - 分类筛选分页：`(status, visibility, category_id, published_at DESC)`
     - **30 年按年归档索引**：`(status, visibility, published_year DESC, published_at DESC)`
7. **`attachments`**（文章插图/附件库）
   - `id` (PK), `post_id` (INT NULL FK → posts.id ON DELETE SET NULL), `storage_id` (INT FK → storages.id)
   - `path` (TEXT), `name` (TEXT), `size` (INT), `mime` (TEXT), `created_at` (INT)
   - 索引：`(post_id)`、`(storage_id, path)`

### D. 相册与网盘（3 张）
8. **`albums`**（生活相册表）
   - `id` (PK), `category_id` (INT NULL FK → categories.id ON DELETE SET NULL)
   - `title` (TEXT), `slug` (TEXT UNIQUE), `album_date` (TEXT NULL, `YYYY-MM-DD`), `location` (TEXT NULL), `description` (TEXT NULL)
   - `cover_photo_id` (INT NULL), `cover_url` (TEXT NULL)
   - `visibility` (TEXT default `'public'`), `password_hash` (TEXT NULL), `sort` (INT default 0)
   - `photo_count` (INT default 0), `visible_photo_count` (INT default 0), `comment_count` (INT default 0)
   - `created_at` (INT), `updated_at` (INT)
   - 索引：`(visibility, sort DESC, album_date DESC, id DESC)`、`(category_id, sort DESC)`
9. **`photos`**（照片表 — 后台和前台均强制分页）
   - `id` (PK), `album_id` (INT FK → albums.id ON DELETE CASCADE), `storage_id` (INT FK → storages.id)
   - `path` (TEXT), `thumb_path` (TEXT NULL), `title` (TEXT NULL), `description` (TEXT NULL)
   - `exif_json` (TEXT NULL, 已在浏览器端剥离 GPS), `width` (INT default 0), `height` (INT default 0), `size` (INT default 0)
   - `is_hidden` (INT default 0), `sort` (INT default 0), `taken_at` (INT NULL), `created_at` (INT)
   - 索引：`(album_id, is_hidden, sort ASC, id ASC)`
10. **`drive_files`**（个人网盘表）
    - `id` (PK), `category_id` (INT NULL FK → categories.id ON DELETE SET NULL), `storage_id` (INT FK → storages.id)
    - `path` (TEXT), `name` (TEXT), `size` (INT default 0), `mime` (TEXT), `file_type` (TEXT: `'audio'|'video'|'image'|'doc'|'archive'|'other'`)
    - `collection` (TEXT NULL), `description` (TEXT NULL)
    - `visibility` (TEXT default `'public'`), `password_hash` (TEXT NULL), `share_token` (TEXT NULL UNIQUE)
    - `is_hidden` (INT default 0), `downloads` (INT default 0), `comment_count` (INT default 0), `sort` (INT default 0)
    - `created_at` (INT), `updated_at` (INT)
    - 索引：`(category_id, is_hidden, sort ASC, id DESC)`、`(visibility, created_at DESC)`、`(collection)`

### E. 互动与效率（3 张）
11. **`comments`**（统一评论与访客留言板）
    - `id` (PK), `target_type` (TEXT: `'post' | 'album' | 'drive' | 'guestbook'`), `target_id` (INT default 0), `parent_id` (INT default 0)
    - `author` (TEXT), `email` (TEXT NULL), `url` (TEXT NULL), `content` (TEXT)
    - `ip` (TEXT NULL), `ua` (TEXT NULL)
    - `status` (TEXT: `'approved' | 'pending' | 'spam'`), `is_read` (INT default 0), `is_admin` (INT default 0), `is_private` (INT default 0)
    - `created_at` (INT)
    - 索引：`(target_type, target_id, status, created_at ASC)`、`(status, is_read, created_at DESC)`
12. **`nav_sites`**（常用导航表）
    - `id` (PK), `category_id` (INT NULL FK → categories.id ON DELETE SET NULL)
    - `title` (TEXT), `url` (TEXT), `icon` (TEXT NULL), `favicon_data` (TEXT NULL), `description` (TEXT NULL)
    - `visibility` (TEXT default `'public'`), `sort` (INT default 0), `created_at` (INT), `updated_at` (INT)
    - 索引：`(category_id, sort ASC)`
13. **`todos`**（四象限待办表 — 含软删除回收站）
    - `id` (PK), `quadrant` (INT: `1|2|3|4`), `text` (TEXT), `note` (TEXT NULL)
    - `is_long_term` (INT default 0), `due_date` (TEXT NULL, `YYYY-MM-DD`)
    - `done` (INT default 0), `done_at` (INT NULL), `deleted_at` (INT NULL), `sort` (INT default 0)
    - `created_at` (INT), `updated_at` (INT)
    - 索引：`(deleted_at, done, quadrant, sort ASC)`

### F. 存储与备份（2 张 — 注：若把 `storage_bindings` 合并或独立共 14/15 张，这里保持清晰分离共 15 张表，也可将绑定存 `settings` JSON 保持 14 张）
14. **`storages`**（存储节点表：Local / S3-R2 / OpenList）
    - `id` (PK), `name` (TEXT), `type` (TEXT: `'local' | 's3' | 'openlist'`), `config_enc` (TEXT, AES-GCM 加密 JSON)
    - `root_path` (TEXT default `'/'`), `status` (TEXT default `'online'`), `remark` (TEXT NULL), `created_at` (INT), `updated_at` (INT)
    - 业务绑定（`attachments` / `albums` / `drive` / `backup` → `{ storage_id, root }`）存入 `settings` 的 `storage_bindings_json`（经 Zod 校验），减少关联查询并保持整洁 14 张表！
15. *(已合并)* `backups` 作为第 14 张？注意：上面 A(3)+B(1)+C(3)+D(3)+E(3)+F(1 `storages` + 1 `backups`) = **15 张表**（或把 `rate_limits` 放内存/表）。我们明确保留 **`backups`** 作为独立表，总计 **15 张高内聚表**：
    - **`backups`**：`id` (PK), `file_name` (TEXT), `size` (INT), `storage_id` (INT NULL), `path` (TEXT), `trigger_type` (TEXT: `'auto'|'manual'`), `status` (TEXT: `'ok'|'fail'`), `message` (TEXT NULL), `created_at` (INT)。

## 3. 归档页按年查询契约（30 年秒开核心）
- 打开 `/archive` 时：
  1. 查询年份目录：`SELECT published_year, COUNT(*) AS cnt FROM posts WHERE status='published' AND visibility IN (...) GROUP BY published_year ORDER BY published_year DESC`（走联合索引，仅返回 ~30 行）。
  2. 仅查询最新一年的轻量列表：`SELECT id, slug, title, category_id, visibility, published_at FROM posts WHERE ... AND published_year = ? ORDER BY published_at DESC`（**严禁 SELECT `content_md` / `content_html`**）。
- 点击展开其它年份时：请求 `/archive?year=2024`（带 `X-Sy-Fragment: archive-year`），仅返回该年份的轻量列表 HTML 片段。
