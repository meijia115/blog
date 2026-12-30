/**
 * /setup（初始化后永久锁定返回 404）与 /admin/login 独立页面路由
 */
import { Hono } from 'hono';
import { SetupView } from '../views/auth/SetupView.js';
import { LoginView } from '../views/auth/LoginView.js';
import type { AppEnv, AppServices } from './types.js';

export function createAuthPageRoutes(services: AppServices): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get('/setup', (c) => {
    if (c.get('initialized')) {
      return c.text('Not Found', 404);
    }
    const site = c.get('site');
    return c.html(
      <SetupView
        csrfToken={c.get('csrfToken')}
        manifest={services.manifest}
        defaultTitle={site.blogTitle}
      />,
    );
  });

  app.get('/admin/login', (c) => {
    if (!c.get('initialized')) {
      return c.redirect('/setup');
    }
    if (c.get('auth')) {
      return c.redirect('/admin/dashboard');
    }
    const site = c.get('site');
    return c.html(
      <LoginView
        blogTitle={site.blogTitle}
        csrfToken={c.get('csrfToken')}
        manifest={services.manifest}
      />,
    );
  });

  return app;
}
