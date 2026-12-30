/**
 * 岁月书斋 L1 极简客户端内核（零第三方依赖）
 * - 全局 data-action / data-submit 事件委托
 * - 移动端抽屉、印泥登录弹窗、Toast、回到顶部
 * - 挂载 Fragment PJAX 引擎（pjax.ts 打包入同一个 core.js）
 */
import { createPjaxEngine } from './pjax.js';

export interface SyClientContext {
  toast: (message: string, ok?: boolean) => void;
  api: <T = Record<string, unknown>>(url: string, body?: unknown) => Promise<{ ok: boolean; status: number; data: T }>;
  navigate: (url: string, push?: boolean) => Promise<void>;
  csrf: () => string;
}

function csrfToken(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

function toast(message: string, ok = false): void {
  let wrap = document.querySelector<HTMLDivElement>('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');
    document.body.appendChild(wrap);
  }
  const el = document.createElement('div');
  el.className = ok ? 'toast is-ok' : 'toast';
  el.textContent = message;
  wrap.appendChild(el);
  window.setTimeout(() => el.remove(), 3200);
}

async function api<T = Record<string, unknown>>(
  url: string,
  body?: unknown,
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = { 'X-CSRF-Token': csrfToken() };
  const init: RequestInit = {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(url, init);
  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data: data as T };
}

function setDrawerOpen(open: boolean): void {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('mobile-backdrop');
  if (!sidebar || !backdrop) return;
  sidebar.classList.toggle('is-open', open);
  backdrop.classList.toggle('is-open', open);
  document.body.style.overflow = open ? 'hidden' : '';
}

function openLoginModal(): void {
  const modal = document.getElementById('password-modal');
  if (!modal) {
    window.location.href = '/admin/login';
    return;
  }
  modal.classList.remove('hidden');
  document.getElementById('login-error')?.classList.add('hidden');
  window.setTimeout(() => document.getElementById('login-username')?.focus(), 30);
}

function closeLoginModal(): void {
  document.getElementById('password-modal')?.classList.add('hidden');
}

const pjax = createPjaxEngine(() => ctx, () => setDrawerOpen(false));
const ctx: SyClientContext = { toast, api, navigate: pjax.navigate, csrf: csrfToken };

async function submitModalLogin(form: HTMLFormElement): Promise<void> {
  const username = (form.querySelector('#login-username') as HTMLInputElement | null)?.value.trim() ?? '';
  const password = (form.querySelector('#login-password') as HTMLInputElement | null)?.value ?? '';
  const totpInput = form.querySelector('#login-totp') as HTMLInputElement | null;
  const totpWrap = form.querySelector('#login-totp-wrap');
  const errEl = form.querySelector('#login-error');
  const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');

  if (btn) btn.disabled = true;
  errEl?.classList.add('hidden');

  const res = await api<{ status?: string; message?: string; redirect?: string }>('/api/auth/login', {
    username,
    password,
    totpCode: totpInput?.value.trim() ?? '',
  });
  if (btn) btn.disabled = false;

  if (res.data.status === 'need_totp') {
    totpWrap?.classList.remove('hidden');
    totpInput?.focus();
    toast(res.data.message ?? '请输入 6 位动态验证码');
    return;
  }
  if (!res.ok) {
    if (errEl) {
      errEl.textContent = res.data.message ?? '登录失败，请检查输入';
      errEl.classList.remove('hidden');
    }
    return;
  }

  toast('私印已加盖，正在进入书斋后台', true);
  pjax.clearCache();
  window.location.href = res.data.redirect ?? '/admin/dashboard';
}

async function logoutAdmin(): Promise<void> {
  await api('/api/auth/logout', {});
  pjax.clearCache();
  toast('已收起私印', true);
  window.location.href = '/';
}

function bindEvents(): void {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const actionEl = target.closest<HTMLElement>('[data-action]');
    if (actionEl) {
      const action = actionEl.dataset.action;
      if (action === 'toggle-drawer') return setDrawerOpen(!document.getElementById('sidebar')?.classList.contains('is-open'));
      if (action === 'open-login') return openLoginModal();
      if (action === 'close-login') return closeLoginModal();
      if (action === 'logout-admin') return void logoutAdmin();
      if (action === 'back-to-top') return window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (target.id === 'password-modal') return closeLoginModal();

    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download') || link.dataset.noPjax !== undefined) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

    const url = pjax.parseSameOriginUrl(link.href);
    if (!url || !document.getElementById('main-content')) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;

    const currentLayout = document.body.dataset.layout ?? 'front';
    if ((currentLayout === 'admin') !== url.pathname.startsWith('/admin')) return;

    e.preventDefault();
    void pjax.navigate(url.href, true);
  });

  document.addEventListener('submit', (e) => {
    const form = e.target as HTMLFormElement | null;
    if (form?.dataset.submit === 'modal-login') {
      e.preventDefault();
      void submitModalLogin(form);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setDrawerOpen(false);
      closeLoginModal();
    }
  });

  document.addEventListener('pointerenter', (e) => pjax.schedulePrefetch(e.target as HTMLElement | null), true);
  document.addEventListener('touchstart', (e) => pjax.schedulePrefetch(e.target as HTMLElement | null, 0), { passive: true, capture: true });

  window.addEventListener('popstate', () => {
    if (document.getElementById('main-content')) void pjax.navigate(window.location.href, false);
  });

  const topBtn = document.getElementById('back-to-top');
  if (topBtn) {
    window.addEventListener('scroll', () => topBtn.classList.toggle('is-visible', window.scrollY > 360), { passive: true });
  }
}

function init(): void {
  bindEvents();
  const main = document.getElementById('main-content');
  const initialModule = document.body.dataset.module ?? '';
  if (main && initialModule) void pjax.mountModule(initialModule, main);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
