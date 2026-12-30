/**
 * 后台路由（M1：AdminShell 占位板块 + /admin/settings 安全、TOTP 2FA 与会话管理）
 */
import { Hono } from 'hono';
import { resolveAsset, resolveAssets } from '../lib/assets.js';
import { AdminShell } from '../views/layouts/AdminShell.js';
import { AdminPlaceholder } from '../views/admin/DashboardPlaceholder.js';
import { SecuritySettingsView } from '../views/admin/SecuritySettingsView.js';
import type { AppContext, AppEnv, AppServices } from './types.js';

interface AdminPlaceholderSpec {
  path: string;
  active: string;
  title: string;
  subtitle: string;
  sealBg: string;
  sealChar: string;
  milestone: string;
}

const ADMIN_PLACEHOLDERS: AdminPlaceholderSpec[] = [
  { path: '/admin/dashboard', active: 'admin/dashboard', title: '管理仪表盘', subtitle: '内容概览 · 快捷入口', sealBg: 'Admin', sealChar: '治', milestone: 'M5 完整交付' },
  { path: '/admin/posts', active: 'admin/posts', title: '文章管理', subtitle: '岁月日志列表与沉浸写作台', sealBg: 'Posts', sealChar: '文', milestone: 'M2 完整交付' },
  { path: '/admin/albums', active: 'admin/albums', title: '相册管理', subtitle: '分页照片管理与浏览器端 WebP 压缩上传', sealBg: 'Albums', sealChar: '影', milestone: 'M3 完整交付' },
  { path: '/admin/drive', active: 'admin/drive', title: '网盘管理', subtitle: '多存储节点与 S3 分片直传', sealBg: 'Drive', sealChar: '藏', milestone: 'M3 完整交付' },
  { path: '/admin/nav', active: 'admin/nav', title: '导航管理', subtitle: '分组与站点拖拽排序', sealBg: 'Links', sealChar: '引', milestone: 'M4 完整交付' },
  { path: '/admin/comments', active: 'admin/comments', title: '留言管理', subtitle: '未读微点与宣纸信笺快捷回复', sealBg: 'Letters', sealChar: '笺', milestone: 'M4 完整交付' },
];

function respondAdmin(
  c: AppContext,
  services: AppServices,
  opts: { title: string; active: string; pageCss?: string[]; moduleKey?: string; body: unknown },
) {
  const site = c.get('site');
  const fullTitle = `${opts.title} · 后台管理 · ${site.blogTitle}`;
  const cssList = opts.pageCss ? resolveAssets(services.manifest, opts.pageCss) : [];
  const moduleUrl = opts.moduleKey ? resolveAsset(services.manifest, opts.moduleKey) : '';

  if (c.get('isFragment')) {
    c.header('X-Sy-Title', encodeURIComponent(fullTitle));
    c.header('X-Sy-Active', opts.active);
    c.header('X-Sy-Css', cssList.join(','));
    c.header('X-Sy-Module', moduleUrl);
    c.header('X-Sy-Layout', 'admin');
    c.header('Vary', 'X-Sy-Fragment, Cookie');
    return c.html(opts.body as never);
  }

  return c.html(
    <AdminShell
      title={fullTitle}
      active={opts.active}
      site={site}
      csrfToken={c.get('csrfToken')}
      manifest={services.manifest}
      pageCss={opts.pageCss}
      moduleKey={opts.moduleKey}
    >
      {opts.body as never}
    </AdminShell>,
  );
}

export function createAdminRoutes(services: AppServices): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get('/admin', (c) => {
    if (!c.get('initialized')) return c.redirect('/setup');
    if (!c.get('auth')) return c.redirect('/admin/login');
    return c.redirect('/admin/dashboard');
  });

  app.use('/admin/*', async (c, next) => {
    if (c.req.path === '/admin/login') return next();
    if (!c.get('initialized')) return c.redirect('/setup');
    if (!c.get('auth')) return c.redirect('/admin/login');
    return next();
  });

  for (const spec of ADMIN_PLACEHOLDERS) {
    app.get(spec.path, (c) => {
      const auth = c.get('auth')!;
      return respondAdmin(c, services, {
        title: spec.title,
        active: spec.active,
        body: (
          <AdminPlaceholder
            title={spec.title}
            subtitle={spec.subtitle}
            sealBg={spec.sealBg}
            sealChar={spec.sealChar}
            milestone={spec.milestone}
            username={auth.username}
            totpEnabled={auth.totpEnabled}
          />
        ),
      });
    });
  }

  app.get('/admin/settings', async (c) => {
    const auth = c.get('auth')!;
    const site = c.get('site');
    const [totp, sessionList] = await Promise.all([
      services.totpService.getStatus(auth.userId),
      services.authService.listSessions(auth.userId, auth.sessionId),
    ]);
    return respondAdmin(c, services, {
      title: '系统设置 · 安全',
      active: 'admin/settings',
      pageCss: ['admin/security.css'],
      moduleKey: 'modules/admin-security.js',
      body: (
        <SecuritySettingsView
          username={auth.username}
          timezone={site.timezone}
          totp={totp}
          sessions={sessionList}
        />
      ),
    });
  });

  return app;
}
