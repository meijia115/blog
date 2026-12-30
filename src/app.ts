/**
 * 岁月博客 Hono 重构版 · 应用装配（M1：宣纸书壳、Fragment PJAX、认证与 TOTP 2FA）
 */
import { Hono, type MiddlewareHandler } from 'hono';
import type { IDbAdapter } from './adapters/types.js';
import type { AssetManifest } from './lib/assets.js';
import { createSettingsService } from './services/settings.service.js';
import { createTotpService } from './services/totp.service.js';
import { createAuthService } from './services/auth.service.js';
import {
  createEtagMiddleware,
  createSecurityHeadersMiddleware,
  createSessionContextMiddleware,
} from './routes/middleware.js';
import { createFrontRoutes } from './routes/front.js';
import { createAdminRoutes } from './routes/admin.js';
import { createAuthPageRoutes } from './routes/auth-pages.js';
import { createAuthApiRoutes } from './routes/api/auth.js';
import type { AppEnv, AppServices } from './routes/types.js';

export interface AppBindings {
  dbAdapter: IDbAdapter;
  manifest: AssetManifest;
  appSecret: string;
  isProduction: boolean;
  staticMiddleware?: MiddlewareHandler;
}

export function createApp({
  dbAdapter,
  manifest,
  appSecret,
  isProduction,
  staticMiddleware,
}: AppBindings): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  const settingsService = createSettingsService(dbAdapter);
  const totpService = createTotpService(dbAdapter, settingsService, appSecret);
  const authService = createAuthService(dbAdapter, settingsService, totpService);

  const services: AppServices = {
    authService,
    totpService,
    settingsService,
    manifest,
    isProduction,
  };

  if (staticMiddleware) {
    app.use('*', staticMiddleware as MiddlewareHandler<AppEnv>);
  }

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

  app.use('*', createSecurityHeadersMiddleware());
  app.use('*', createSessionContextMiddleware(services));
  app.use('*', createEtagMiddleware());

  app.route('/', createAuthPageRoutes(services));
  app.route('/', createAuthApiRoutes(services));
  app.route('/', createAdminRoutes(services));
  app.route('/', createFrontRoutes(services));

  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ ok: false, message: '接口不存在' }, 404);
    }
    return c.text('页面不存在 (404)', 404);
  });

  return app;
}
