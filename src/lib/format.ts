/**
 * 轻量日期与客户端信息格式化工具（纯 Web API，兼容 Cloudflare Workers）
 */

export function formatUnixDate(unixSec: number | null | undefined, tz = 'Asia/Shanghai', withTime = false): string {
  if (!unixSec || unixSec <= 0) return '—';
  const date = new Date(unixSec * 1000);
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const d = `${get('year')}-${get('month')}-${get('day')}`;
    return withTime ? `${d} ${get('hour')}:${get('minute')}` : d;
  } catch {
    return date.toISOString().slice(0, withTime ? 16 : 10).replace('T', ' ');
  }
}

export function summarizeUserAgent(ua: string): string {
  if (!ua) return '未知客户端';
  let os = '未知系统';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = '浏览器';
  if (/MicroMessenger/i.test(ua)) browser = '微信内置浏览器';
  else if (/QQ\//i.test(ua)) browser = 'QQ 内置浏览器';
  else if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${os} · ${browser}`;
}

export function getRequestIp(reqHeaders: Headers): string {
  const cfIp = reqHeaders.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const flyIp = reqHeaders.get('fly-client-ip')?.trim();
  if (flyIp) return flyIp;
  const xff = reqHeaders.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (xff) return xff;
  const realIp = reqHeaders.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}
