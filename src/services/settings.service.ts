/**
 * 站点设置服务（M1 最小版：文案默认值 1:1 对齐原版 core/Settings.php）
 * 全部 async/await，含 30 秒内存缓存，兼容 Cloudflare Workers。
 */
import type { IDbAdapter } from '../adapters/types.js';
import { settings } from '../db/schema.js';

export interface SiteSettings {
  blogTitle: string;
  subtitle: string;
  spineEn: string;
  copyright: string;
  footerText: string;
  timezone: string;
  sessionDays: number;
  rememberLogin: boolean;
  fontMode: 'local' | 'r2';
  fontCdn: string;
  enableAlbums: boolean;
  enableDrive: boolean;
  enableNav: boolean;
  enableGuestbook: boolean;
  enableTodo: boolean;
  channelNames: Record<string, string>;
  channelSubs: Record<string, string>;
}

const DEFAULT_CHANNEL_NAMES: Record<string, string> = {
  home: '博客首页',
  posts: '岁月日志',
  albums: '生活相册',
  drive: '个人网盘',
  nav: '常用导航',
  archive: '文章归档',
  guestbook: '访客留言',
  todo: '我的待办',
};

const DEFAULT_CHANNEL_SUBS: Record<string, string> = {
  home: 'Home & Courtyard',
  posts: 'Journal & Essays',
  albums: 'Moments & Memories',
  drive: 'Files & Archives',
  nav: 'Links & Bookmarks',
  archive: 'Chronicle & Timeline',
  guestbook: 'Guestbook & Letters',
  todo: 'Focus & Reflections',
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  blogTitle: '三十而立',
  subtitle: '记录 · 沉淀 · 回忆',
  spineEn: 'The Chronicle',
  copyright: '© 2024 - 2064',
  footerText: '朝花夕拾 · 岁月静好',
  timezone: 'Asia/Shanghai',
  sessionDays: 7,
  rememberLogin: true,
  fontMode: 'local',
  fontCdn: '',
  enableAlbums: true,
  enableDrive: true,
  enableNav: true,
  enableGuestbook: true,
  enableTodo: true,
  channelNames: { ...DEFAULT_CHANNEL_NAMES },
  channelSubs: { ...DEFAULT_CHANNEL_SUBS },
};

export function createSettingsService(dbAdapter: IDbAdapter) {
  let cached: { value: SiteSettings; expireAt: number } | null = null;
  const TTL_MS = 30_000;

  async function load(): Promise<SiteSettings> {
    const now = Date.now();
    if (cached && cached.expireAt > now) {
      return cached.value;
    }

    const rows = await dbAdapter.db.select().from(settings);
    const map = new Map<string, string>();
    for (const row of rows) {
      map.set(row.key, row.value);
    }

    const getStr = (key: string, fallback: string): string => {
      const val = map.get(key);
      return val !== undefined && val !== '' ? val : fallback;
    };
    const getBool = (key: string, fallback: boolean): boolean => {
      const val = map.get(key);
      if (val === undefined) return fallback;
      return val === '1' || val === 'true';
    };
    const sessionDaysRaw = Number(map.get('session_days') ?? DEFAULT_SITE_SETTINGS.sessionDays);
    const sessionDays = Number.isInteger(sessionDaysRaw) && sessionDaysRaw >= 0 ? sessionDaysRaw : 7;

    const channelNames = { ...DEFAULT_CHANNEL_NAMES };
    const rawNames = map.get('channel_names_json');
    if (rawNames) {
      try {
        const parsed = JSON.parse(rawNames) as Record<string, unknown>;
        for (const key of Object.keys(DEFAULT_CHANNEL_NAMES)) {
          if (typeof parsed[key] === 'string' && parsed[key]!.trim() !== '') {
            channelNames[key] = parsed[key]!.trim().slice(0, 12);
          }
        }
      } catch {
        // 保留默认名称
      }
    }

    const value: SiteSettings = {
      blogTitle: getStr('blog_title', DEFAULT_SITE_SETTINGS.blogTitle),
      subtitle: getStr('subtitle', DEFAULT_SITE_SETTINGS.subtitle),
      spineEn: getStr('spine_en', DEFAULT_SITE_SETTINGS.spineEn),
      copyright: getStr('copyright', DEFAULT_SITE_SETTINGS.copyright),
      footerText: getStr('footer_text', DEFAULT_SITE_SETTINGS.footerText),
      timezone: getStr('timezone', DEFAULT_SITE_SETTINGS.timezone),
      sessionDays,
      rememberLogin: getBool('remember_login', DEFAULT_SITE_SETTINGS.rememberLogin),
      fontMode: map.get('font_mode') === 'r2' ? 'r2' : 'local',
      fontCdn: map.get('font_cdn') ?? '',
      enableAlbums: getBool('enable_albums', true),
      enableDrive: getBool('enable_drive', true),
      enableNav: getBool('enable_nav', true),
      enableGuestbook: getBool('enable_guestbook', true),
      enableTodo: getBool('enable_todo', true),
      channelNames,
      channelSubs: { ...DEFAULT_CHANNEL_SUBS },
    };

    cached = { value, expireAt: now + TTL_MS };
    return value;
  }

  async function setMany(entries: Record<string, string>): Promise<void> {
    const nowSec = Math.floor(Date.now() / 1000);
    await dbAdapter.transaction(async (tx) => {
      for (const [key, value] of Object.entries(entries)) {
        await tx
          .insert(settings)
          .values({ key, value, updatedAt: nowSec })
          .onConflictDoUpdate({
            target: settings.key,
            set: { value, updatedAt: nowSec },
          });
      }
    });
    cached = null;
  }

  function invalidate(): void {
    cached = null;
  }

  return { load, setMany, invalidate };
}

export type SettingsService = ReturnType<typeof createSettingsService>;
