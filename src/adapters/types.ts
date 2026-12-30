/**
 * 岁月博客 Hono 重构版 · 四大平台适配器纯 TypeScript 契约
 * 未来切换 Cloudflare Workers（D1 / R2）分支时，仅需替换 src/adapters/*.flyio.ts 实现。
 */
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type { Schema } from '../db/schema.js';

export type AppDatabase = BaseSQLiteDatabase<'sync' | 'async', unknown, Schema>;

export interface IDbAdapter {
  readonly kind: 'sqlite' | 'd1';
  readonly db: AppDatabase;
  exec(sqlText: string): Promise<void>;
  ping(): Promise<boolean>;
  transaction<T>(fn: (tx: AppDatabase) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface StorageObjectMeta {
  key: string;
  size: number;
  etag?: string;
  mime?: string;
  lastModified?: number;
}

export interface StorageListResult {
  items: StorageObjectMeta[];
  nextCursor?: string;
}

export interface StoragePutOptions {
  contentType?: string;
  cacheControl?: string;
}

export interface IStorageDriver {
  readonly type: 'local' | 's3' | 'openlist';
  put(
    key: string,
    body: ReadableStream<Uint8Array> | Uint8Array | ArrayBuffer,
    options?: StoragePutOptions,
  ): Promise<void>;
  getStream(key: string): Promise<{ stream: ReadableStream<Uint8Array>; meta: StorageObjectMeta } | null>;
  getSignedUrl(key: string, expiresInSeconds?: number): Promise<string | null>;
  head(key: string): Promise<StorageObjectMeta | null>;
  list(prefix?: string, cursor?: string, limit?: number): Promise<StorageListResult>;
  delete(key: string): Promise<void>;
  multipartInit(key: string, options?: StoragePutOptions): Promise<{ uploadId: string }>;
  multipartComplete(
    key: string,
    uploadId: string,
    parts: Array<{ partNumber: number; etag: string }>,
  ): Promise<void>;
  multipartAbort(key: string, uploadId: string): Promise<void>;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface IMailAdapter {
  send(message: MailMessage): Promise<{ ok: boolean; id?: string; error?: string }>;
}

export interface BackupResult {
  fileName: string;
  size: number;
  path: string;
  storageId: number | null;
}

export interface IBackupAdapter {
  createSnapshot(triggerType: 'auto' | 'manual'): Promise<BackupResult>;
  exportMarkdownZip(): Promise<ReadableStream<Uint8Array>>;
}
