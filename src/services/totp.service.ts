/**
 * TOTP 2FA 专属业务服务（纯 async/await + Web Crypto，零 node:* 依赖）
 * 从 auth.service.ts 拆分，确保单文件 ≤ 350 行。
 */
import { eq } from 'drizzle-orm';
import type { IDbAdapter } from '../adapters/types.js';
import { users } from '../db/schema.js';
import { decryptSecret, encryptSecret, timingSafeEqual, verifyPassword } from '../lib/crypto.js';
import { renderQrDataUri } from '../lib/qrcode.js';
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  normalizeRecoveryCode,
  verifyTotpCode,
} from '../lib/totp.js';
import type { SettingsService } from './settings.service.js';

export function createTotpService(
  dbAdapter: IDbAdapter,
  settingsService: SettingsService,
  appSecret: string,
) {
  const { db } = dbAdapter;

  async function verifySecondFactor(
    userRow: typeof users.$inferSelect,
    codeInput: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const clean = codeInput.trim();
    if (!clean) return { ok: false, error: '请输入 6 位动态验证码或恢复码' };

    if (userRow.totpSecretEnc) {
      const secret = await decryptSecret(userRow.totpSecretEnc, appSecret);
      const totpRes = await verifyTotpCode(secret, clean, userRow.totpLastStep);
      if (totpRes.valid) {
        await db
          .update(users)
          .set({ totpLastStep: totpRes.step, updatedAt: Math.floor(Date.now() / 1000) })
          .where(eq(users.id, userRow.id));
        return { ok: true };
      }
    }

    if (userRow.totpRecoveryEnc) {
      try {
        const raw = await decryptSecret(userRow.totpRecoveryEnc, appSecret);
        const list = JSON.parse(raw) as string[];
        const normalized = normalizeRecoveryCode(clean);
        if (normalized.length === 8) {
          const hitIdx = list.findIndex((c) => timingSafeEqual(normalizeRecoveryCode(c), normalized));
          if (hitIdx !== -1) {
            list.splice(hitIdx, 1);
            const updatedEnc = await encryptSecret(JSON.stringify(list), appSecret);
            await db
              .update(users)
              .set({ totpRecoveryEnc: updatedEnc, updatedAt: Math.floor(Date.now() / 1000) })
              .where(eq(users.id, userRow.id));
            return { ok: true };
          }
        }
      } catch {
        // 解密异常按校验失败处理
      }
    }

    return { ok: false, error: '动态验证码或恢复码无效，请核对后重试' };
  }

  async function getStatus(userId: number): Promise<{ enabled: boolean; recoveryCount: number }> {
    const rows = await db
      .select({ totpEnabled: users.totpEnabled, totpRecoveryEnc: users.totpRecoveryEnc })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const row = rows[0];
    if (!row || row.totpEnabled !== 1) return { enabled: false, recoveryCount: 0 };
    let recoveryCount = 0;
    if (row.totpRecoveryEnc) {
      try {
        const list = JSON.parse(await decryptSecret(row.totpRecoveryEnc, appSecret)) as unknown;
        if (Array.isArray(list)) recoveryCount = list.length;
      } catch {
        recoveryCount = 0;
      }
    }
    return { enabled: true, recoveryCount };
  }

  async function startSetup(
    userId: number,
    username: string,
  ): Promise<{ secret: string; qrDataUri: string }> {
    const site = await settingsService.load();
    const secret = generateTotpSecret(20);
    const enc = await encryptSecret(secret, appSecret);
    await db
      .update(users)
      .set({ totpSecretEnc: enc, totpEnabled: 0, updatedAt: Math.floor(Date.now() / 1000) })
      .where(eq(users.id, userId));
    const uri = buildOtpAuthUri(site.blogTitle, username, secret);
    return { secret, qrDataUri: renderQrDataUri(uri) };
  }

  async function enable(
    userId: number,
    password: string,
    code: string,
  ): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; message: string }> {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { ok: false, message: '当前密码不正确' };
    }
    if (!user.totpSecretEnc) {
      return { ok: false, message: '请先生成绑定二维码' };
    }
    const secret = await decryptSecret(user.totpSecretEnc, appSecret);
    const res = await verifyTotpCode(secret, code, 0);
    if (!res.valid) {
      return { ok: false, message: '6 位动态码校验失败，请检查设备时间是否准确' };
    }
    const recoveryCodes = generateRecoveryCodes(8);
    const recoveryEnc = await encryptSecret(JSON.stringify(recoveryCodes), appSecret);
    await db
      .update(users)
      .set({
        totpEnabled: 1,
        totpLastStep: res.step,
        totpRecoveryEnc: recoveryEnc,
        updatedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(users.id, userId));
    return { ok: true, recoveryCodes };
  }

  async function disable(
    userId: number,
    password: string,
    code: string,
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { ok: false, message: '当前密码不正确' };
    }
    if (user.totpEnabled !== 1) return { ok: true };
    const second = await verifySecondFactor(user, code);
    if (!second.ok) {
      return { ok: false, message: second.error ?? '动态验证码无效' };
    }
    await db
      .update(users)
      .set({
        totpEnabled: 0,
        totpSecretEnc: null,
        totpRecoveryEnc: null,
        totpLastStep: 0,
        updatedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(users.id, userId));
    return { ok: true };
  }

  async function regenerateRecoveryCodes(
    userId: number,
    password: string,
    code: string,
  ): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; message: string }> {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { ok: false, message: '当前密码不正确' };
    }
    if (user.totpEnabled !== 1) {
      return { ok: false, message: '尚未启用双因素认证' };
    }
    const second = await verifySecondFactor(user, code);
    if (!second.ok) {
      return { ok: false, message: second.error ?? '动态验证码无效' };
    }
    const recoveryCodes = generateRecoveryCodes(8);
    const recoveryEnc = await encryptSecret(JSON.stringify(recoveryCodes), appSecret);
    await db
      .update(users)
      .set({ totpRecoveryEnc: recoveryEnc, updatedAt: Math.floor(Date.now() / 1000) })
      .where(eq(users.id, userId));
    return { ok: true, recoveryCodes };
  }

  return { verifySecondFactor, getStatus, startSetup, enable, disable, regenerateRecoveryCodes };
}

export type TotpService = ReturnType<typeof createTotpService>;
