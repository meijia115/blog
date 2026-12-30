/**
 * 岁月博客 Hono 重构版 · 幂等建表与索引初始化迁移（15 张核心表）
 * 仅依赖 IDbAdapter.exec()，兼容 Fly.io SQLite 与未来 Cloudflare D1。
 */
import type { IDbAdapter } from '../adapters/types.js';

const SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    totp_secret_enc TEXT,
    totp_enabled INTEGER NOT NULL DEFAULT 0,
    totp_recovery_enc TEXT,
    totp_last_step INTEGER NOT NULL DEFAULT 0,
    last_login_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    ip TEXT NOT NULL DEFAULT '',
    ua TEXT NOT NULL DEFAULT '',
    last_seen_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user_seen ON sessions (user_id, last_seen_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);`,

  `CREATE TABLE IF NOT EXISTS rate_limits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scope TEXT NOT NULL CHECK (scope IN ('login', 'comment', 'unlock')),
    key_hash TEXT NOT NULL,
    hits INTEGER NOT NULL DEFAULT 0,
    window_start INTEGER NOT NULL
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_rate_limits_scope_key ON rate_limits (scope, key_hash);`,
  `CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits (window_start);`,

  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS storages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('local', 's3', 'openlist')),
    config_enc TEXT NOT NULL DEFAULT '',
    root_path TEXT NOT NULL DEFAULT '/',
    status TEXT NOT NULL DEFAULT 'online',
    remark TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('post', 'album', 'drive', 'nav')),
    parent_id INTEGER NOT NULL DEFAULT 0,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    storage_subdir TEXT,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'password')),
    sort INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_type_slug ON categories (type, slug);`,
  `CREATE INDEX IF NOT EXISTS idx_categories_tree ON categories (type, parent_id, sort);`,

  `CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    content_md TEXT NOT NULL DEFAULT '',
    content_html TEXT NOT NULL DEFAULT '',
    excerpt TEXT NOT NULL DEFAULT '',
    tags_json TEXT NOT NULL DEFAULT '[]',
    cover_url TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'password')),
    password_hash TEXT,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    weather TEXT,
    mood TEXT,
    word_count INTEGER NOT NULL DEFAULT 0,
    read_minutes INTEGER NOT NULL DEFAULT 1,
    views INTEGER NOT NULL DEFAULT 0,
    comment_count INTEGER NOT NULL DEFAULT 0,
    published_year INTEGER NOT NULL,
    published_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_posts_list ON posts (status, visibility, is_pinned DESC, published_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_posts_cat ON posts (status, visibility, category_id, published_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_posts_archive_year ON posts (status, visibility, published_year DESC, published_at DESC);`,

  `CREATE TABLE IF NOT EXISTS attachments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER REFERENCES posts(id) ON DELETE SET NULL,
    storage_id INTEGER NOT NULL REFERENCES storages(id),
    path TEXT NOT NULL,
    name TEXT NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    mime TEXT NOT NULL DEFAULT 'application/octet-stream',
    created_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_attachments_post ON attachments (post_id);`,
  `CREATE INDEX IF NOT EXISTS idx_attachments_storage_path ON attachments (storage_id, path);`,

  `CREATE TABLE IF NOT EXISTS albums (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    album_date TEXT,
    location TEXT,
    description TEXT,
    cover_photo_id INTEGER,
    cover_url TEXT,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'password')),
    password_hash TEXT,
    sort INTEGER NOT NULL DEFAULT 0,
    photo_count INTEGER NOT NULL DEFAULT 0,
    visible_photo_count INTEGER NOT NULL DEFAULT 0,
    comment_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_albums_list ON albums (visibility, sort DESC, album_date DESC, id DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_albums_cat ON albums (category_id, sort DESC);`,

  `CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    album_id INTEGER NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
    storage_id INTEGER NOT NULL REFERENCES storages(id),
    path TEXT NOT NULL,
    thumb_path TEXT,
    title TEXT,
    description TEXT,
    exif_json TEXT,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    size INTEGER NOT NULL DEFAULT 0,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    sort INTEGER NOT NULL DEFAULT 0,
    taken_at INTEGER,
    created_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_photos_album_list ON photos (album_id, is_hidden, sort ASC, id ASC);`,

  `CREATE TABLE IF NOT EXISTS drive_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    storage_id INTEGER NOT NULL REFERENCES storages(id),
    path TEXT NOT NULL,
    name TEXT NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    mime TEXT NOT NULL DEFAULT 'application/octet-stream',
    file_type TEXT NOT NULL DEFAULT 'other' CHECK (file_type IN ('audio', 'video', 'image', 'doc', 'archive', 'other')),
    collection TEXT,
    description TEXT,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'password')),
    password_hash TEXT,
    share_token TEXT UNIQUE,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    downloads INTEGER NOT NULL DEFAULT 0,
    comment_count INTEGER NOT NULL DEFAULT 0,
    sort INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_drive_cat_list ON drive_files (category_id, is_hidden, sort ASC, id DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_drive_visibility ON drive_files (visibility, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_drive_collection ON drive_files (collection);`,

  `CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_type TEXT NOT NULL CHECK (target_type IN ('post', 'album', 'drive', 'guestbook')),
    target_id INTEGER NOT NULL DEFAULT 0,
    parent_id INTEGER NOT NULL DEFAULT 0,
    author TEXT NOT NULL,
    email TEXT,
    url TEXT,
    content TEXT NOT NULL,
    ip TEXT,
    ua TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('approved', 'pending', 'spam')),
    is_read INTEGER NOT NULL DEFAULT 0,
    is_admin INTEGER NOT NULL DEFAULT 0,
    is_private INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_comments_target ON comments (target_type, target_id, status, created_at ASC);`,
  `CREATE INDEX IF NOT EXISTS idx_comments_inbox ON comments (status, is_read, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS nav_sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    icon TEXT,
    favicon_data TEXT,
    description TEXT,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'password')),
    sort INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_nav_cat_sort ON nav_sites (category_id, sort ASC);`,

  `CREATE TABLE IF NOT EXISTS todos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quadrant INTEGER NOT NULL DEFAULT 1 CHECK (quadrant IN (1, 2, 3, 4)),
    text TEXT NOT NULL,
    note TEXT,
    is_long_term INTEGER NOT NULL DEFAULT 0,
    due_date TEXT,
    done INTEGER NOT NULL DEFAULT 0,
    done_at INTEGER,
    deleted_at INTEGER,
    sort INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_todos_board ON todos (deleted_at, done, quadrant, sort ASC);`,

  `CREATE TABLE IF NOT EXISTS backups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    storage_id INTEGER REFERENCES storages(id) ON DELETE SET NULL,
    path TEXT NOT NULL,
    trigger_type TEXT NOT NULL DEFAULT 'manual' CHECK (trigger_type IN ('auto', 'manual')),
    status TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'fail')),
    message TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );`,
];

export async function runMigrations(dbAdapter: IDbAdapter): Promise<void> {
  await dbAdapter.exec(SCHEMA_STATEMENTS.join('\n'));
}
