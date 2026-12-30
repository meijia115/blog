/**
 * 岁月博客 Hono 重构版 · 应用装配（M0 阶段仅提供健康检查端点）
 */
import { Hono } from 'hono';
import type { IDbAdapter } from './adapters/types.js';

export interface AppBindings {
  dbAdapter: IDbAdapter;
}

export function createApp({ dbAdapter }: AppBindings): Hono {
  const app = new Hono();

  app.get('/healthz', async (c) => {
    try {
      const ok = await dbAdapter.ping();
      if (!ok) {
        return c.json({ ok: false, db: dbAdapter.kind }, 503);
      }
      return c.json({ ok: true, db: dbAdapter.kind });
    } catch {
      return c.json({ ok: false, db: dbAdapter.kind }, 503);
    }
  });

  return app;
}
