/**
 * Hono 应用路由类型与共享上下文契约（纯 TypeScript，兼容 Cloudflare Workers）
 */
import type { Context } from 'hono';
import type { AssetManifest } from '../lib/assets.js';
import type { AuthSession, AuthService } from '../services/auth.service.js';
import type { SettingsService, SiteSettings } from '../services/settings.service.js';
import type { TotpService } from '../services/totp.service.js';

export interface AppServices {
  authService: AuthService;
  totpService: TotpService;
  settingsService: SettingsService;
  manifest: AssetManifest;
  isProduction: boolean;
}

export type AppEnv = {
  Variables: {
    auth: AuthSession | null;
    csrfToken: string;
    site: SiteSettings;
    isFragment: boolean;
    initialized: boolean;
  };
};

export type AppContext = Context<AppEnv>;

export const SESSION_COOKIE_NAME = 'sy_session';
export const CSRF_COOKIE_NAME = 'sy_csrf';

export function isSecureRequest(c: AppContext, isProduction: boolean): boolean {
  const proto = c.req.header('x-forwarded-proto')?.toLowerCase();
  if (proto === 'https') return true;
  if (proto === 'http') return false;
  return isProduction || c.req.url.startsWith('https://');
}
