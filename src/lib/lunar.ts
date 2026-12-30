/**
 * 农历（公历 → 农历，1900–2100 年），1:1 移植自原版 core/Lunar.php
 * 纯 TypeScript + Web API（零 node:* 依赖，100% 兼容 Cloudflare Workers）
 */

const LUNAR_INFO: readonly number[] = [
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
  0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
  0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
  0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
  0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06aa0, 0x1a6c4, 0x0aae0,
  0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
  0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
  0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
  0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a4d0, 0x0d150, 0x0f252,
  0x0d520,
];

const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
const MONTHS = ['', '正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'] as const;
const DAYS = [
  '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
] as const;

export interface LunarDate {
  year: number;
  month: number;
  day: number;
  leap: boolean;
}

function leapMonth(y: number): number {
  return (LUNAR_INFO[y - 1900] ?? 0) & 0xf;
}

function leapDays(y: number): number {
  if (!leapMonth(y)) return 0;
  return (LUNAR_INFO[y - 1900] ?? 0) & 0x10000 ? 30 : 29;
}

function monthDays(y: number, m: number): number {
  return (LUNAR_INFO[y - 1900] ?? 0) & (0x10000 >> m) ? 30 : 29;
}

function yearDays(y: number): number {
  const info = LUNAR_INFO[y - 1900] ?? 0;
  let sum = 348;
  for (let i = 0x8000; i > 0x8; i >>= 1) {
    sum += info & i ? 1 : 0;
  }
  return sum + leapDays(y);
}

export function cnYearDigits(y: number): string {
  return String(y)
    .split('')
    .map((ch) => DIGITS[Number(ch)] ?? ch)
    .join('');
}

export function ganzhiYear(lunarYear: number): string {
  const i = lunarYear - 4;
  return `${GAN[((i % 10) + 10) % 10]}${ZHI[((i % 12) + 12) % 12]}`;
}

export function solarToLunar(y: number, m: number, d: number): LunarDate | null {
  if (y < 1900 || y > 2100) return null;
  const baseUtc = Date.UTC(1900, 0, 31);
  const curUtc = Date.UTC(y, m - 1, d);
  let offset = Math.round((curUtc - baseUtc) / 86_400_000);
  if (offset < 0) return null;

  let ly = 1900;
  while (ly <= 2100) {
    const days = yearDays(ly);
    if (offset < days) break;
    offset -= days;
    ly++;
  }
  if (ly > 2100) return null;

  const leap = leapMonth(ly);
  for (let lm = 1; lm <= 12; lm++) {
    let days = monthDays(ly, lm);
    if (offset < days) {
      return { year: ly, month: lm, day: offset + 1, leap: false };
    }
    offset -= days;
    if (lm === leap) {
      days = leapDays(ly);
      if (offset < days) {
        return { year: ly, month: lm, day: offset + 1, leap: true };
      }
      offset -= days;
    }
  }
  return null;
}

function getDatePartsInTz(date: Date, timeZone: string): { y: number; m: number; d: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
    return { y: get('year'), m: get('month'), d: get('day') };
  } catch {
    return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
  }
}

/**
 * 首页抬头：['二零二六年', '农历 丙午年 十一月廿二']
 * 按站点时区计算“今天”
 */
export function lunarHeading(timeZone = 'Asia/Shanghai', now = new Date()): [string, string] {
  const { y, m, d } = getDatePartsInTz(now, timeZone);
  const title = `${cnYearDigits(y)}年`;
  const lunar = solarToLunar(y, m, d);
  if (!lunar) return [title, ''];
  const leapPrefix = lunar.leap ? '闰' : '';
  return [
    title,
    `农历 ${ganzhiYear(lunar.year)}年 ${leapPrefix}${MONTHS[lunar.month] ?? ''}月${DAYS[lunar.day] ?? ''}`,
  ];
}
