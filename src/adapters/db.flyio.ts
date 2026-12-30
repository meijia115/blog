/**
 * Fly.io 专属 SQLite 适配器（Drizzle ORM + better-sqlite3）
 * 自动创建目录并启用 WAL / NORMAL / busy_timeout / foreign_keys / 16MB 缓存。
 */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { sql } from 'drizzle-orm';
import { schema } from '../db/schema.js';
import type { AppDatabase, IDbAdapter } from './types.js';

export function resolveDefaultDbPath(): string {
  if (process.env.DB_PATH && process.env.DB_PATH.trim() !== '') {
    return process.env.DB_PATH.trim();
  }
  return process.env.NODE_ENV === 'production'
    ? '/data/blog.db'
    : path.resolve(process.cwd(), '.local-data', 'blog.db');
}

export function createFlyioDbAdapter(dbPath: string = resolveDefaultDbPath()): IDbAdapter {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('synchronous = NORMAL');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('cache_size = -16000');

  const db = drizzle(sqlite, { schema }) as unknown as AppDatabase;

  return {
    kind: 'sqlite',
    db,
    async exec(sqlText: string): Promise<void> {
      sqlite.exec(sqlText);
    },
    async ping(): Promise<boolean> {
      const rows = await db.all<{ ok: number }>(sql`SELECT 1 AS ok`);
      return rows[0]?.ok === 1;
    },
    async transaction<T>(fn: (tx: AppDatabase) => Promise<T>): Promise<T> {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(db);
        sqlite.exec('COMMIT');
        return result;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    async close(): Promise<void> {
      sqlite.close();
    },
  };
}
