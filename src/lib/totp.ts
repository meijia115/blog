/**
 * RFC 6238 TOTP 两步验证（纯 Web Crypto HMAC-SHA1，兼容 Cloudflare Workers）
 * - 支持 Base32 密钥生成与解析
 * - 支持 ±1 时间步漂移容错与防重放 lastStep 检查
 * - 支持 8 组一次性恢复码生成与校验
 */
import { randomBytes, timingSafeEqual } from './crypto.js';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i]!;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]!;
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31]!;
  }
  return out;
}

export function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]!);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function generateTotpSecret(byteLength = 20): string {
  return base32Encode(randomBytes(byteLength));
}

export function buildOtpAuthUri(issuer: string, account: string, secret: string): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

async function hotp(secretBase32: string, counter: number): Promise<string> {
  const keyBytes = base32Decode(secretBase32);
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  const hi = Math.floor(counter / 0x100000000);
  const lo = counter >>> 0;
  view.setUint32(0, hi, false);
  view.setUint32(4, lo, false);

  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
  const offset = mac[mac.length - 1]! & 0x0f;
  const binCode =
    ((mac[offset]! & 0x7f) << 24) |
    ((mac[offset + 1]! & 0xff) << 16) |
    ((mac[offset + 2]! & 0xff) << 8) |
    (mac[offset + 3]! & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

export interface TotpVerifyResult {
  valid: boolean;
  step: number;
}

export async function verifyTotpCode(
  secretBase32: string,
  codeInput: string,
  lastUsedStep = 0,
  nowMs = Date.now(),
): Promise<TotpVerifyResult> {
  const code = codeInput.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(code)) {
    return { valid: false, step: 0 };
  }
  const currentStep = Math.floor(nowMs / 1000 / 30);
  for (const drift of [-1, 0, 1]) {
    const step = currentStep + drift;
    if (step <= 0 || step <= lastUsedStep) continue;
    const expected = await hotp(secretBase32, step);
    if (timingSafeEqual(expected, code)) {
      return { valid: true, step };
    }
  }
  return { valid: false, step: 0 };
}

export function generateRecoveryCodes(count = 8): string[] {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = randomBytes(8);
    let str = '';
    for (let j = 0; j < 8; j++) {
      str += alphabet[raw[j]! % alphabet.length]!;
    }
    codes.push(`${str.slice(0, 4)}-${str.slice(4, 8)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
