/**
 * 核心中间件：安全响应头 / 严格 CSP、Session / CSRF 双重校验、Fragment 识别与弱 ETag 304
 */
import type { MiddlewareHandler } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { randomToken, sha256Hex, timingSafeEqual } from '../lib/crypto.js';
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  isSecureRequest,
  type AppEnv,
  type AppServices,
} from './types.js';

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export function createSecurityHeadersMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    await next();
    if (!c.res.headers.has('Content-Security-Policy')) {
      c.res.headers.set('Content-Security-Policy', CSP_HEADER);
    }
    c.res.headers.set('X-Content-Type-Options', 'nosniff');
    c.res.headers.set('X-Frame-Options', 'DENY');
    c.res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  };
}

export function createSessionContextMiddleware(services: AppServices): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const reqPath = c.req.path;
    if (reqPath.startsWith('/dist/') || reqPath.startsWith('/assets/') || reqPath === '/healthz') {
      return next();
    }

    const [site, initialized] = await Promise.all([
      services.settingsService.load(),
      services.authService.isInitialized(),
    ]);

    const rawSession = getCookie(c, SESSION_COOKIE_NAME);
    const auth = await services.authService.resolveSession(rawSession);

    let csrfToken = getCookie(c, CSRF_COOKIE_NAME) ?? '';
    if (!csrfToken || csrfToken.length < 16) {
      csrfToken = randomToken(24);
      setCookie(c, CSRF_COOKIE_NAME, csrfToken, {
        path: '/',
        httpOnly: false,
        sameSite: 'Lax',
        secure: isSecureRequest(c, services.isProduction),
      });
    }

    c.set('site', site);
    c.set('initialized', initialized);
    c.set('auth', auth);
    c.set('csrfToken', csrfToken);
    c.set('isFragment', c.req.header('x-sy-fragment') === 'main');

    await next();
  };
}

export function createCsrfGuard(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const method = c.req.method;
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next();
    }
    const cookieToken = getCookie(c, CSRF_COOKIE_NAME) ?? '';
    const headerToken = c.req.header('x-csrf-token') ?? '';
    if (!cookieToken || !headerToken || !timingSafeEqual(cookieToken, headerToken)) {
      return c.json({ ok: false, message: '安全令牌无效或已过期，请刷新页面后重试' }, 403);
    }
    await next();
  };
}

export function createAuthGuard(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (!c.get('auth')) {
      return c.json({ ok: false, message: '请先加盖私印登录' }, 401);
    }
    await next();
  };
}

export function createEtagMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    await next();
    if (c.req.method !== 'GET' || c.get('auth') !== null || c.res.status !== 200) return;
    const ct = c.res.headers.get('content-type') ?? '';
    if (!ct.includes('text/html')) return;
    const body = await c.res.clone().text();
    const etag = `W/"${(await sha256Hex(body)).slice(0, 16)}"`;
    const isFragment = c.get('isFragment');
    c.res.headers.set('ETag', etag);
    c.res.headers.set('Vary', 'X-Sy-Fragment, Cookie');
    if (isFragment) {
      c.res.headers.set('Cache-Control', 'no-cache');
    }
    if (c.req.header('if-none-match') === etag) {
      const headers = new Headers({
        ETag: etag,
        Vary: 'X-Sy-Fragment, Cookie',
      });
      if (isFragment) {
        headers.set('Cache-Control', 'no-cache');
      }
      c.res.headers.forEach((value, key) => {
        if (key.toLowerCase().startsWith('x-sy-')) {
          headers.set(key, value);
        }
      });
      c.res = new Response(null, { status: 304, headers });
    }
  };
}
