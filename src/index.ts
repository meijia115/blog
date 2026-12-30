/**
 * Fly.io 服务启动入口（Node.js 26 LTS + @hono/node-server）
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createFlyioDbAdapter, resolveDefaultDbPath } from './adapters/db.flyio.js';
import { createStaticMiddleware, loadAssetManifest } from './adapters/assets.flyio.js';
import { runMigrations } from './db/migrate.js';
import { createApp } from './app.js';

function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

function resolveAppSecret(isProduction: boolean): string {
  const envSecret = process.env.APP_SECRET?.trim() ?? '';
  if (envSecret && envSecret !== 'change-me-to-a-long-random-secret' && envSecret.length >= 16) {
    return envSecret;
  }
  if (isProduction) {
    throw new Error('生产环境必须配置至少 16 字节的 APP_SECRET 环境变量');
  }
  process.stderr.write(
    '[hono-blog] 警告：未配置 APP_SECRET，当前使用临时开发密钥（请在 .env 中配置固定密钥）\n',
  );
  return crypto.createHash('sha256').update(`dev:${process.cwd()}`).digest('hex');
}

async function main(): Promise<void> {
  loadLocalEnv();

  const isProduction = process.env.NODE_ENV === 'production';
  const portRaw = Number(process.env.PORT ?? '3000');
  const port = Number.isInteger(portRaw) && portRaw > 0 && portRaw < 65536 ? portRaw : 3000;
  const dbPath = resolveDefaultDbPath();
  const appSecret = resolveAppSecret(isProduction);

  const dbAdapter = createFlyioDbAdapter(dbPath);
  await runMigrations(dbAdapter);

  const publicDir = path.resolve(process.cwd(), 'public');
  const manifest = loadAssetManifest(publicDir);
  const staticMiddleware = createStaticMiddleware(publicDir);

  const app = createApp({
    dbAdapter,
    manifest,
    appSecret,
    isProduction,
    staticMiddleware,
  });

  const server = serve(
    {
      fetch: app.fetch,
      hostname: '0.0.0.0',
      port,
    },
    (info) => {
      process.stdout.write(
        `[hono-blog] 服务已启动：http://localhost:${info.port} (db: ${dbPath})\n`,
      );
    },
  );

  let closing = false;
  const shutdown = (signal: string): void => {
    if (closing) return;
    closing = true;
    process.stdout.write(`[hono-blog] 收到 ${signal}，正在安全关闭服务...\n`);
    server.close(async () => {
      await dbAdapter.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  process.stderr.write(`[hono-blog] 启动失败: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});
