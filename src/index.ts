/**
 * Fly.io 服务启动入口（Node.js 26 LTS + @hono/node-server）
 */
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createFlyioDbAdapter, resolveDefaultDbPath } from './adapters/db.flyio.js';
import { runMigrations } from './db/migrate.js';
import { createApp } from './app.js';

function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

async function main(): Promise<void> {
  loadLocalEnv();

  const portRaw = Number(process.env.PORT ?? '3000');
  const port = Number.isInteger(portRaw) && portRaw > 0 && portRaw < 65536 ? portRaw : 3000;
  const dbPath = resolveDefaultDbPath();

  const dbAdapter = createFlyioDbAdapter(dbPath);
  await runMigrations(dbAdapter);

  const app = createApp({ dbAdapter });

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
