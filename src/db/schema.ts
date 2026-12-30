/**
 * 岁月博客 Hono 重构版 · 15 张核心数据库表契约（Drizzle ORM SQLite）
 * 与未来 Cloudflare D1 100% 通用，严禁导入任何 Node 专属模块。
 */
import { desc, sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// ---- A. 身份与安全（3 张） ----

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  totpSecretEnc: text('totp_secret_enc'),
  totpEnabled: integer('totp_enabled').notNull().default(0),
  totpRecoveryEnc: text('totp_recovery_enc'),
  totpLastStep: integer('totp_last_step').notNull().default(0),
  lastLoginAt: integer('last_login_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const sessions = sqliteTable(
  'sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    ip: text('ip').notNull().default(''),
    ua: text('ua').notNull().default(''),
    lastSeenAt: integer('last_seen_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_sessions_user_seen').on(t.userId, desc(t.lastSeenAt)),
    index('idx_sessions_expires').on(t.expiresAt),
  ],
);

export const rateLimits = sqliteTable(
  'rate_limits',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    scope: text('scope', { enum: ['login', 'comment', 'unlock'] }).notNull(),
    keyHash: text('key_hash').notNull(),
    hits: integer('hits').notNull().default(0),
    windowStart: integer('window_start').notNull(),
  },
  (t) => [
    uniqueIndex('uq_rate_limits_scope_key').on(t.scope, t.keyHash),
    index('idx_rate_limits_window').on(t.windowStart),
  ],
);

// ---- B. 站点配置（1 张） ----

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// ---- F1. 存储节点（前置定义供外键引用） ----

export const storages = sqliteTable('storages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['local', 's3', 'openlist'] }).notNull(),
  configEnc: text('config_enc').notNull().default(''),
  rootPath: text('root_path').notNull().default('/'),
  status: text('status').notNull().default('online'),
  remark: text('remark'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// ---- C. 内容与分类（3 张） ----

export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    type: text('type', { enum: ['post', 'album', 'drive', 'nav'] }).notNull(),
    parentId: integer('parent_id').notNull().default(0),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    storageSubdir: text('storage_subdir'),
    visibility: text('visibility', { enum: ['public', 'private', 'password'] }).notNull().default('public'),
    sort: integer('sort').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_categories_type_slug').on(t.type, t.slug),
    index('idx_categories_tree').on(t.type, t.parentId, t.sort),
  ],
);

export const posts = sqliteTable(
  'posts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    contentMd: text('content_md').notNull().default(''),
    contentHtml: text('content_html').notNull().default(''),
    excerpt: text('excerpt').notNull().default(''),
    tagsJson: text('tags_json').notNull().default('[]'),
    coverUrl: text('cover_url'),
    status: text('status', { enum: ['draft', 'published'] }).notNull().default('draft'),
    visibility: text('visibility', { enum: ['public', 'private', 'password'] }).notNull().default('public'),
    passwordHash: text('password_hash'),
    isPinned: integer('is_pinned').notNull().default(0),
    weather: text('weather'),
    mood: text('mood'),
    wordCount: integer('word_count').notNull().default(0),
    readMinutes: integer('read_minutes').notNull().default(1),
    views: integer('views').notNull().default(0),
    commentCount: integer('comment_count').notNull().default(0),
    publishedYear: integer('published_year').notNull(),
    publishedAt: integer('published_at').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_posts_list').on(t.status, t.visibility, desc(t.isPinned), desc(t.publishedAt)),
    index('idx_posts_cat').on(t.status, t.visibility, t.categoryId, desc(t.publishedAt)),
    index('idx_posts_archive_year').on(t.status, t.visibility, desc(t.publishedYear), desc(t.publishedAt)),
  ],
);

export const attachments = sqliteTable(
  'attachments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    postId: integer('post_id').references(() => posts.id, { onDelete: 'set null' }),
    storageId: integer('storage_id').notNull().references(() => storages.id),
    path: text('path').notNull(),
    name: text('name').notNull(),
    size: integer('size').notNull().default(0),
    mime: text('mime').notNull().default('application/octet-stream'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_attachments_post').on(t.postId),
    index('idx_attachments_storage_path').on(t.storageId, t.path),
  ],
);

// ---- D. 相册与网盘（3 张） ----

export const albums = sqliteTable(
  'albums',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    albumDate: text('album_date'),
    location: text('location'),
    description: text('description'),
    coverPhotoId: integer('cover_photo_id'),
    coverUrl: text('cover_url'),
    visibility: text('visibility', { enum: ['public', 'private', 'password'] }).notNull().default('public'),
    passwordHash: text('password_hash'),
    sort: integer('sort').notNull().default(0),
    photoCount: integer('photo_count').notNull().default(0),
    visiblePhotoCount: integer('visible_photo_count').notNull().default(0),
    commentCount: integer('comment_count').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_albums_list').on(t.visibility, desc(t.sort), desc(t.albumDate), desc(t.id)),
    index('idx_albums_cat').on(t.categoryId, desc(t.sort)),
  ],
);

export const photos = sqliteTable(
  'photos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    albumId: integer('album_id').notNull().references(() => albums.id, { onDelete: 'cascade' }),
    storageId: integer('storage_id').notNull().references(() => storages.id),
    path: text('path').notNull(),
    thumbPath: text('thumb_path'),
    title: text('title'),
    description: text('description'),
    exifJson: text('exif_json'),
    width: integer('width').notNull().default(0),
    height: integer('height').notNull().default(0),
    size: integer('size').notNull().default(0),
    isHidden: integer('is_hidden').notNull().default(0),
    sort: integer('sort').notNull().default(0),
    takenAt: integer('taken_at'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('idx_photos_album_list').on(t.albumId, t.isHidden, t.sort, t.id)],
);

export const driveFiles = sqliteTable(
  'drive_files',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    storageId: integer('storage_id').notNull().references(() => storages.id),
    path: text('path').notNull(),
    name: text('name').notNull(),
    size: integer('size').notNull().default(0),
    mime: text('mime').notNull().default('application/octet-stream'),
    fileType: text('file_type', { enum: ['audio', 'video', 'image', 'doc', 'archive', 'other'] })
      .notNull()
      .default('other'),
    collection: text('collection'),
    description: text('description'),
    visibility: text('visibility', { enum: ['public', 'private', 'password'] }).notNull().default('public'),
    passwordHash: text('password_hash'),
    shareToken: text('share_token').unique(),
    isHidden: integer('is_hidden').notNull().default(0),
    downloads: integer('downloads').notNull().default(0),
    commentCount: integer('comment_count').notNull().default(0),
    sort: integer('sort').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_drive_cat_list').on(t.categoryId, t.isHidden, t.sort, desc(t.id)),
    index('idx_drive_visibility').on(t.visibility, desc(t.createdAt)),
    index('idx_drive_collection').on(t.collection),
  ],
);

// ---- E. 互动与效率（3 张） ----

export const comments = sqliteTable(
  'comments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    targetType: text('target_type', { enum: ['post', 'album', 'drive', 'guestbook'] }).notNull(),
    targetId: integer('target_id').notNull().default(0),
    parentId: integer('parent_id').notNull().default(0),
    author: text('author').notNull(),
    email: text('email'),
    url: text('url'),
    content: text('content').notNull(),
    ip: text('ip'),
    ua: text('ua'),
    status: text('status', { enum: ['approved', 'pending', 'spam'] }).notNull().default('pending'),
    isRead: integer('is_read').notNull().default(0),
    isAdmin: integer('is_admin').notNull().default(0),
    isPrivate: integer('is_private').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_comments_target').on(t.targetType, t.targetId, t.status, t.createdAt),
    index('idx_comments_inbox').on(t.status, t.isRead, desc(t.createdAt)),
  ],
);

export const navSites = sqliteTable(
  'nav_sites',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    url: text('url').notNull(),
    icon: text('icon'),
    faviconData: text('favicon_data'),
    description: text('description'),
    visibility: text('visibility', { enum: ['public', 'private', 'password'] }).notNull().default('public'),
    sort: integer('sort').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('idx_nav_cat_sort').on(t.categoryId, t.sort)],
);

export const todos = sqliteTable(
  'todos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    quadrant: integer('quadrant').notNull().default(1),
    text: text('text').notNull(),
    note: text('note'),
    isLongTerm: integer('is_long_term').notNull().default(0),
    dueDate: text('due_date'),
    done: integer('done').notNull().default(0),
    doneAt: integer('done_at'),
    deletedAt: integer('deleted_at'),
    sort: integer('sort').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('idx_todos_board').on(t.deletedAt, t.done, t.quadrant, t.sort)],
);

// ---- F2. 备份记录（第 15 张表） ----

export const backups = sqliteTable('backups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  fileName: text('file_name').notNull(),
  size: integer('size').notNull().default(0),
  storageId: integer('storage_id').references(() => storages.id, { onDelete: 'set null' }),
  path: text('path').notNull(),
  triggerType: text('trigger_type', { enum: ['auto', 'manual'] }).notNull().default('manual'),
  status: text('status', { enum: ['ok', 'fail'] }).notNull().default('ok'),
  message: text('message'),
  createdAt: integer('created_at').notNull().default(sql`(unixepoch())`),
});

export const schema = {
  users,
  sessions,
  rateLimits,
  settings,
  storages,
  categories,
  posts,
  attachments,
  albums,
  photos,
  driveFiles,
  comments,
  navSites,
  todos,
  backups,
};

export type Schema = typeof schema;
