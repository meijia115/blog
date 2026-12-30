/**
 * L2 · /setup 首次初始化页面模块
 */
import type { SyClientContext } from '../core.js';

export function mount(root: HTMLElement, ctx: SyClientContext): () => void {
  const form = root.querySelector<HTMLFormElement>('#setup-form');
  if (!form) return () => undefined;

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    const errEl = form.querySelector<HTMLElement>('#setup-error');
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const blogTitle = form.querySelector<HTMLInputElement>('#setup-title')?.value.trim() ?? '';
    const username = form.querySelector<HTMLInputElement>('#setup-username')?.value.trim() ?? '';
    const password = form.querySelector<HTMLInputElement>('#setup-password')?.value ?? '';
    const confirm = form.querySelector<HTMLInputElement>('#setup-confirm')?.value ?? '';

    if (password !== confirm) {
      if (errEl) {
        errEl.textContent = '两次输入的印泥密码不一致';
        errEl.classList.remove('hidden');
      }
      return;
    }

    if (btn) btn.disabled = true;
    errEl?.classList.add('hidden');
    const res = await ctx.api<{ message?: string; redirect?: string }>('/api/setup', {
      blogTitle,
      username,
      password,
    });
    if (btn) btn.disabled = false;

    if (!res.ok) {
      if (errEl) {
        errEl.textContent = res.data.message ?? '初始化失败，请重试';
        errEl.classList.remove('hidden');
      }
      return;
    }

    ctx.toast('书斋开印成功，正在进入后台', true);
    window.location.href = res.data.redirect ?? '/admin/dashboard';
  };

  form.addEventListener('submit', handleSubmit);
  return () => form.removeEventListener('submit', handleSubmit);
}
