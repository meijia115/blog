/**
 * 认证、初始化、会话管理与 TOTP 2FA JSON API（全部经 CSRF + Zod 校验）
 */
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { getRequestIp } from '../../lib/format.js';
import { createAuthGuard, createCsrfGuard } from '../middleware.js';
import { SESSION_COOKIE_NAME, isSecureRequest, type AppEnv, type AppServices } from '../types.js';

const setupSchema = z.object({
  blogTitle: z.string().trim().max(24).optional(),
  username: z.string().trim().min(2).max(30),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  username: z.string().trim().min(1).max(30),
  password: z.string().min(1).max(128),
  totpCode: z.string().trim().max(16).optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

const totpVerifySchema = z.object({
  password: z.string().min(1).max(128),
  code: z.string().trim().min(6).max(16),
});

const revokeSchema = z.object({
  sessionId: z.number().int().positive(),
});

export function createAuthApiRoutes(services: AppServices): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const csrfGuard = createCsrfGuard();
  const authGuard = createAuthGuard();

  app.post('/api/setup', csrfGuard, zValidator('json', setupSchema), async (c) => {
    const body = c.req.valid('json');
    const ip = getRequestIp(c.req.raw.headers);
    const ua = c.req.header('user-agent') ?? '';
    const res = await services.authService.setupFirstAdmin(body.username, body.password, body.blogTitle, ip, ua);
    if (!res.ok) {
      return c.json({ ok: false, message: res.message }, res.locked ? 404 : 400);
    }
    setCookie(c, SESSION_COOKIE_NAME, res.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      secure: isSecureRequest(c, services.isProduction),
      maxAge: res.maxAgeSec,
    });
    return c.json({ ok: true, redirect: '/admin/dashboard' });
  });

  app.post('/api/auth/login', csrfGuard, zValidator('json', loginSchema), async (c) => {
    const body = c.req.valid('json');
    const ip = getRequestIp(c.req.raw.headers);
    const ua = c.req.header('user-agent') ?? '';
    const res = await services.authService.login(body.username, body.password, body.totpCode, ip, ua);
    if (res.status === 'need_totp') {
      return c.json({ ok: false, status: 'need_totp', message: res.message }, 200);
    }
    if (res.status === 'error') {
      return c.json({ ok: false, message: res.message }, res.httpStatus);
    }
    setCookie(c, SESSION_COOKIE_NAME, res.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      secure: isSecureRequest(c, services.isProduction),
      maxAge: res.maxAgeSec,
    });
    return c.json({ ok: true, status: 'ok', redirect: '/admin/dashboard' });
  });

  app.post('/api/auth/logout', csrfGuard, async (c) => {
    await services.authService.logout(getCookie(c, SESSION_COOKIE_NAME));
    deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
    return c.json({ ok: true });
  });

  app.post('/api/auth/password', csrfGuard, authGuard, zValidator('json', passwordSchema), async (c) => {
    const auth = c.get('auth')!;
    const body = c.req.valid('json');
    const res = await services.authService.changePassword(
      auth.userId,
      body.currentPassword,
      body.newPassword,
      auth.sessionId,
    );
    if (!res.ok) return c.json({ ok: false, message: res.message }, 400);
    return c.json({ ok: true });
  });

  app.get('/api/auth/sessions', authGuard, async (c) => {
    const auth = c.get('auth')!;
    const items = await services.authService.listSessions(auth.userId, auth.sessionId);
    return c.json({ ok: true, items });
  });

  app.post('/api/auth/sessions/revoke', csrfGuard, authGuard, zValidator('json', revokeSchema), async (c) => {
    const auth = c.get('auth')!;
    const { sessionId } = c.req.valid('json');
    const ok = await services.authService.revokeSession(auth.userId, sessionId, auth.sessionId);
    if (!ok) return c.json({ ok: false, message: '不能在此处下线当前本机会话' }, 400);
    return c.json({ ok: true });
  });

  app.post('/api/auth/sessions/revoke-others', csrfGuard, authGuard, async (c) => {
    const auth = c.get('auth')!;
    await services.authService.revokeOtherSessions(auth.userId, auth.sessionId);
    return c.json({ ok: true });
  });

  app.post('/api/auth/totp/setup', csrfGuard, authGuard, async (c) => {
    const auth = c.get('auth')!;
    const data = await services.totpService.startSetup(auth.userId, auth.username);
    return c.json({ ok: true, ...data });
  });

  app.post('/api/auth/totp/enable', csrfGuard, authGuard, zValidator('json', totpVerifySchema), async (c) => {
    const auth = c.get('auth')!;
    const body = c.req.valid('json');
    const res = await services.totpService.enable(auth.userId, body.password, body.code);
    if (!res.ok) return c.json({ ok: false, message: res.message }, 400);
    return c.json({ ok: true, recoveryCodes: res.recoveryCodes });
  });

  app.post('/api/auth/totp/disable', csrfGuard, authGuard, zValidator('json', totpVerifySchema), async (c) => {
    const auth = c.get('auth')!;
    const body = c.req.valid('json');
    const res = await services.totpService.disable(auth.userId, body.password, body.code);
    if (!res.ok) return c.json({ ok: false, message: res.message }, 400);
    return c.json({ ok: true });
  });

  app.post('/api/auth/totp/recovery', csrfGuard, authGuard, zValidator('json', totpVerifySchema), async (c) => {
    const auth = c.get('auth')!;
    const body = c.req.valid('json');
    const res = await services.totpService.regenerateRecoveryCodes(auth.userId, body.password, body.code);
    if (!res.ok) return c.json({ ok: false, message: res.message }, 400);
    return c.json({ ok: true, recoveryCodes: res.recoveryCodes });
  });

  return app;
}
