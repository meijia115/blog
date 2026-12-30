/**
 * L2 · /admin/login 独立登录页模块
 */
import type { SyClientContext } from '../core.js';

export function mount(root: HTMLElement, ctx: SyClientContext): () => void {
  const form = root.querySelector<HTMLFormElement>('#login-page-form');
  if (!form) return () => undefined;

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    const errEl = form.querySelector<HTMLElement>('#login-page-error');
    const totpWrap = form.querySelector<HTMLElement>('#login-page-totp-wrap');
    const totpInput = form.querySelector<HTMLInputElement>('#login-page-totp');
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const username = form.querySelector<HTMLInputElement>('#login-page-username')?.value.trim() ?? '';
    const password = form.querySelector<HTMLInputElement>('#login-page-password')?.value ?? '';

    if (btn) btn.disabled = true;
    errEl?.classList.add('hidden');

    const res = await ctx.api<{ status?: string; message?: string; redirect?: string }>('/api/auth/login', {
      username,
      password,
      totpCode: totpInput?.value.trim() ?? '',
    });
    if (btn) btn.disabled = false;

    if (res.data.status === 'need_totp') {
      totpWrap?.classList.remove('hidden');
      totpInput?.focus();
      ctx.toast(res.data.message ?? '请输入 6 位动态验证码');
      return;
    }

    if (!res.ok) {
      if (errEl) {
        errEl.textContent = res.data.message ?? '登录失败，请重试';
        errEl.classList.remove('hidden');
      }
      return;
    }

    ctx.toast('私印已加盖，正在进入后台', true);
    window.location.href = res.data.redirect ?? '/admin/dashboard';
  };

  form.addEventListener('submit', handleSubmit);
  return () => form.removeEventListener('submit', handleSubmit);
}
