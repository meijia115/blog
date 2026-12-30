/**
 * 认证与多端会话服务（纯 async/await + Web Crypto，零 node:* 依赖）
 * - /setup 首次管理员创建（创建后永久锁定）
 * - PBKDF2-SHA256 密码校验 + 数据库限速防爆破
 * - 多端在线 Session 会话（HttpOnly Cookie + SHA-256 入库）
 */
import { and, count, desc, eq, lt, ne } from 'drizzle-orm';
import type { IDbAdapter } from '../adapters/types.js';
import { rateLimits, sessions, users } from '../db/schema.js';
import { hashPassword, randomToken, sha256Hex, verifyPassword } from '../lib/crypto.js';
import type { SettingsService } from './settings.service.js';
import type { TotpService } from './totp.service.js';

export interface AuthSession {
  sessionId: number;
  userId: number;
  username: string;
  totpEnabled: boolean;
}

export interface SessionListItem {
  id: number;
  ip: string;
  ua: string;
  lastSeenAt: number;
  expiresAt: number;
  createdAt: number;
  isCurrent: boolean;
}

export type LoginResult =
  | { status: 'ok'; token: string; maxAgeSec: number; session: AuthSession }
  | { status: 'need_totp'; message: string }
  | { status: 'error'; message: string; httpStatus: 400 | 401 | 429 };

const LOGIN_WINDOW_SEC = 15 * 60;
const LOGIN_MAX_HITS = 10;
const SESSION_TOUCH_INTERVAL_SEC = 300;
const NEVER_EXPIRE_SEC = 365 * 24 * 3600;

export function createAuthService(
  dbAdapter: IDbAdapter,
  settingsService: SettingsService,
  totpService: TotpService,
) {
  const { db } = dbAdapter;

  async function isInitialized(): Promise<boolean> {
    const rows = await db.select({ total: count() }).from(users);
    return (rows[0]?.total ?? 0) > 0;
  }

  async function checkAndBumpRateLimit(scope: 'login', rawKey: string): Promise<boolean> {
    const nowSec = Math.floor(Date.now() / 1000);
    const keyHash = await sha256Hex(`${scope}:${rawKey}`);
    const existing = await db
      .select()
      .from(rateLimits)
      .where(and(eq(rateLimits.scope, scope), eq(rateLimits.keyHash, keyHash)))
      .limit(1);

    const row = existing[0];
    if (!row || nowSec - row.windowStart >= LOGIN_WINDOW_SEC) {
      await db
        .insert(rateLimits)
        .values({ scope, keyHash, hits: 1, windowStart: nowSec })
        .onConflictDoUpdate({
          target: [rateLimits.scope, rateLimits.keyHash],
          set: { hits: 1, windowStart: nowSec },
        });
      return true;
    }

    if (row.hits >= LOGIN_MAX_HITS) return false;
    await db.update(rateLimits).set({ hits: row.hits + 1 }).where(eq(rateLimits.id, row.id));
    return true;
  }

  async function clearRateLimit(scope: 'login', rawKey: string): Promise<void> {
    const keyHash = await sha256Hex(`${scope}:${rawKey}`);
    await db
      .delete(rateLimits)
      .where(and(eq(rateLimits.scope, scope), eq(rateLimits.keyHash, keyHash)));
  }

  async function createSessionRow(
    userId: number,
    ip: string,
    ua: string,
  ): Promise<{ id: number; token: string; maxAgeSec: number }> {
    const site = await settingsService.load();
    const nowSec = Math.floor(Date.now() / 1000);
    const maxAgeSec = site.sessionDays === 0 ? NEVER_EXPIRE_SEC : site.sessionDays * 86400;
    const token = randomToken(32);
    const tokenHash = await sha256Hex(token);

    await db.delete(sessions).where(lt(sessions.expiresAt, nowSec));
    const inserted = await db
      .insert(sessions)
      .values({
        userId,
        tokenHash,
        ip: ip.slice(0, 64),
        ua: ua.slice(0, 300),
        lastSeenAt: nowSec,
        expiresAt: nowSec + maxAgeSec,
        createdAt: nowSec,
      })
      .returning({ id: sessions.id });

    return { id: inserted[0]!.id, token, maxAgeSec };
  }

  async function setupFirstAdmin(
    username: string,
    password: string,
    blogTitle: string | undefined,
    ip: string,
    ua: string,
  ): Promise<{ ok: true; token: string; maxAgeSec: number } | { ok: false; message: string; locked?: boolean }> {
    const cleanUser = username.trim();
    if (cleanUser.length < 2 || cleanUser.length > 30) {
      return { ok: false, message: '名号长度需在 2–30 个字符之间' };
    }
    if (password.length < 8 || password.length > 128) {
      return { ok: false, message: '印泥密码长度至少为 8 位' };
    }
    if (await isInitialized()) {
      return { ok: false, message: '站点已完成初始化，此入口已永久锁定', locked: true };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const passwordHash = await hashPassword(password);
    const createdUserId = await dbAdapter.transaction(async (tx) => {
      const check = await tx.select({ total: count() }).from(users);
      if ((check[0]?.total ?? 0) > 0) return null;
      const inserted = await tx
        .insert(users)
        .values({
          username: cleanUser,
          passwordHash,
          createdAt: nowSec,
          updatedAt: nowSec,
          lastLoginAt: nowSec,
        })
        .returning({ id: users.id });
      return inserted[0]?.id ?? null;
    });

    if (!createdUserId) {
      return { ok: false, message: '站点已完成初始化，此入口已永久锁定', locked: true };
    }

    if (blogTitle && blogTitle.trim() !== '') {
      const cleanTitle = blogTitle.trim().slice(0, 24);
      await settingsService.setMany({
        blog_title: cleanTitle,
      });
    }

    const sess = await createSessionRow(createdUserId, ip, ua);
    return { ok: true, token: sess.token, maxAgeSec: sess.maxAgeSec };
  }

  async function login(
    username: string,
    password: string,
    totpCode: string | undefined,
    ip: string,
    ua: string,
  ): Promise<LoginResult> {
    if (!(await checkAndBumpRateLimit('login', ip))) {
      return { status: 'error', message: '尝试次数过多，请 15 分钟后再试', httpStatus: 429 };
    }

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.username, username.trim()))
      .limit(1);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { status: 'error', message: '名号或印泥密码不正确', httpStatus: 401 };
    }

    if (user.totpEnabled === 1) {
      if (!totpCode || totpCode.trim() === '') {
        return { status: 'need_totp', message: '已开启双因素认证，请输入 6 位动态验证码或恢复码' };
      }
      const second = await totpService.verifySecondFactor(user, totpCode);
      if (!second.ok) {
        return { status: 'error', message: second.error ?? '验证码无效', httpStatus: 401 };
      }
    }

    await clearRateLimit('login', ip);
    const nowSec = Math.floor(Date.now() / 1000);
    await db
      .update(users)
      .set({ lastLoginAt: nowSec, updatedAt: nowSec })
      .where(eq(users.id, user.id));

    const sess = await createSessionRow(user.id, ip, ua);
    return {
      status: 'ok',
      token: sess.token,
      maxAgeSec: sess.maxAgeSec,
      session: {
        sessionId: sess.id,
        userId: user.id,
        username: user.username,
        totpEnabled: user.totpEnabled === 1,
      },
    };
  }

  async function resolveSession(rawToken: string | undefined): Promise<AuthSession | null> {
    if (!rawToken || rawToken.length < 16) return null;
    const tokenHash = await sha256Hex(rawToken);
    const nowSec = Math.floor(Date.now() / 1000);

    const rows = await db
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        lastSeenAt: sessions.lastSeenAt,
        userId: users.id,
        username: users.username,
        totpEnabled: users.totpEnabled,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    if (row.expiresAt <= nowSec) {
      await db.delete(sessions).where(eq(sessions.id, row.sessionId));
      return null;
    }

    if (nowSec - row.lastSeenAt >= SESSION_TOUCH_INTERVAL_SEC) {
      await db.update(sessions).set({ lastSeenAt: nowSec }).where(eq(sessions.id, row.sessionId));
    }

    return {
      sessionId: row.sessionId,
      userId: row.userId,
      username: row.username,
      totpEnabled: row.totpEnabled === 1,
    };
  }

  async function logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const tokenHash = await sha256Hex(rawToken);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  async function listSessions(userId: number, currentSessionId: number): Promise<SessionListItem[]> {
    const nowSec = Math.floor(Date.now() / 1000);
    await db.delete(sessions).where(lt(sessions.expiresAt, nowSec));
    const rows = await db
      .select({
        id: sessions.id,
        ip: sessions.ip,
        ua: sessions.ua,
        lastSeenAt: sessions.lastSeenAt,
        expiresAt: sessions.expiresAt,
        createdAt: sessions.createdAt,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId))
      .orderBy(desc(sessions.lastSeenAt));
    return rows.map((r) => ({ ...r, isCurrent: r.id === currentSessionId }));
  }

  async function revokeSession(userId: number, sessionId: number, currentSessionId: number): Promise<boolean> {
    if (sessionId === currentSessionId) return false;
    await db.delete(sessions).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
    return true;
  }

  async function revokeOtherSessions(userId: number, currentSessionId: number): Promise<void> {
    await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, currentSessionId)));
  }

  async function changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    currentSessionId: number,
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    if (newPassword.length < 8 || newPassword.length > 128) {
      return { ok: false, message: '新密码长度需在 8–128 位之间' };
    }
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const user = rows[0];
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      return { ok: false, message: '当前密码不正确' };
    }
    const passwordHash = await hashPassword(newPassword);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: Math.floor(Date.now() / 1000) })
      .where(eq(users.id, userId));
    await revokeOtherSessions(userId, currentSessionId);
    return { ok: true };
  }

  return {
    isInitialized,
    setupFirstAdmin,
    login,
    resolveSession,
    logout,
    listSessions,
    revokeSession,
    revokeOtherSessions,
    changePassword,
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
