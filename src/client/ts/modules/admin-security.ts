/**
 * L2 · 后台安全设置按需模块（密码修改、TOTP 2FA、多端会话撤销）
 */
import type { SyClientContext } from '../core.js';

function showRecoveryCodes(root: HTMLElement, codes: string[]): void {
  const box = root.querySelector('#totp-recovery-box');
  const grid = root.querySelector('#totp-recovery-grid');
  if (!box || !grid) return;
  grid.innerHTML = '';
  for (const code of codes) {
    const item = document.createElement('div');
    item.className = 'recovery-code';
    item.textContent = code;
    grid.appendChild(item);
  }
  box.classList.remove('hidden');
}

export function mount(root: HTMLElement, ctx: SyClientContext): () => void {
  const handleClick = async (e: Event) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-sec-action]');
    if (!btn) return;
    const action = btn.dataset.secAction;

    if (action === 'totp-setup') {
      btn.disabled = true;
      const res = await ctx.api<{ secret?: string; qrDataUri?: string; message?: string }>('/api/auth/totp/setup', {});
      btn.disabled = false;
      if (!res.ok || !res.data.secret || !res.data.qrDataUri) {
        ctx.toast(res.data.message ?? '生成二维码失败');
        return;
      }
      const box = root.querySelector('#totp-setup-box');
      const img = root.querySelector<HTMLImageElement>('#totp-qr-img');
      const text = root.querySelector('#totp-secret-text');
      if (img) img.src = res.data.qrDataUri;
      if (text) text.textContent = res.data.secret;
      box?.classList.remove('hidden');
      ctx.toast('请使用验证器应用扫码并输入 6 位动态码', true);
      return;
    }

    if (action === 'totp-enable') {
      const password = root.querySelector<HTMLInputElement>('#totp-enable-pwd')?.value ?? '';
      const code = root.querySelector<HTMLInputElement>('#totp-enable-code')?.value.trim() ?? '';
      btn.disabled = true;
      const res = await ctx.api<{ recoveryCodes?: string[]; message?: string }>('/api/auth/totp/enable', {
        password,
        code,
      });
      btn.disabled = false;
      if (!res.ok) {
        ctx.toast(res.data.message ?? '启用失败');
        return;
      }
      ctx.toast('双因素认证已启用，请务必保存恢复码', true);
      if (Array.isArray(res.data.recoveryCodes)) {
        showRecoveryCodes(root, res.data.recoveryCodes);
      }
      root.querySelector('#totp-disabled-panel')?.classList.add('hidden');
      const badge = root.querySelector('#totp-status-badge');
      if (badge) {
        badge.textContent = '已启用';
        badge.className = 'tag tag-ok';
      }
      return;
    }

    if (action === 'totp-recovery') {
      const password = root.querySelector<HTMLInputElement>('#totp-manage-pwd')?.value ?? '';
      const code = root.querySelector<HTMLInputElement>('#totp-manage-code')?.value.trim() ?? '';
      btn.disabled = true;
      const res = await ctx.api<{ recoveryCodes?: string[]; message?: string }>('/api/auth/totp/recovery', {
        password,
        code,
      });
      btn.disabled = false;
      if (!res.ok || !Array.isArray(res.data.recoveryCodes)) {
        ctx.toast(res.data.message ?? '重新生成失败');
        return;
      }
      showRecoveryCodes(root, res.data.recoveryCodes);
      const countEl = root.querySelector('#totp-recovery-count');
      if (countEl) countEl.textContent = String(res.data.recoveryCodes.length);
      ctx.toast('已生成新的 8 组恢复码', true);
      return;
    }

    if (action === 'totp-disable') {
      const password = root.querySelector<HTMLInputElement>('#totp-manage-pwd')?.value ?? '';
      const code = root.querySelector<HTMLInputElement>('#totp-manage-code')?.value.trim() ?? '';
      btn.disabled = true;
      const res = await ctx.api<{ message?: string }>('/api/auth/totp/disable', { password, code });
      btn.disabled = false;
      if (!res.ok) {
        ctx.toast(res.data.message ?? '关闭失败');
        return;
      }
      ctx.toast('双因素认证已关闭', true);
      await ctx.navigate('/admin/settings', false);
      return;
    }

    if (action === 'session-revoke') {
      const sessionId = Number(btn.dataset.id ?? '0');
      if (!sessionId) return;
      btn.disabled = true;
      const res = await ctx.api<{ message?: string }>('/api/auth/sessions/revoke', { sessionId });
      if (!res.ok) {
        btn.disabled = false;
        ctx.toast(res.data.message ?? '下线失败');
        return;
      }
      btn.closest('tr')?.remove();
      ctx.toast('已将该终端下线', true);
      return;
    }

    if (action === 'session-revoke-others') {
      btn.disabled = true;
      const res = await ctx.api<{ message?: string }>('/api/auth/sessions/revoke-others', {});
      btn.disabled = false;
      if (!res.ok) {
        ctx.toast(res.data.message ?? '操作失败');
        return;
      }
      root.querySelectorAll('tbody tr:not(.is-current)').forEach((tr) => tr.remove());
      btn.remove();
      ctx.toast('其他终端已全部下线', true);
    }
  };

  const handleSubmit = async (e: Event) => {
    const form = e.target as HTMLFormElement | null;
    if (!form || form.id !== 'sec-password-form') return;
    e.preventDefault();
    const currentPassword = root.querySelector<HTMLInputElement>('#sec-cur-pwd')?.value ?? '';
    const newPassword = root.querySelector<HTMLInputElement>('#sec-new-pwd')?.value ?? '';
    const confirmPassword = root.querySelector<HTMLInputElement>('#sec-cfm-pwd')?.value ?? '';
    if (newPassword !== confirmPassword) {
      ctx.toast('两次输入的新密码不一致');
      return;
    }
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (btn) btn.disabled = true;
    const res = await ctx.api<{ message?: string }>('/api/auth/password', {
      currentPassword,
      newPassword,
    });
    if (btn) btn.disabled = false;
    if (!res.ok) {
      ctx.toast(res.data.message ?? '密码修改失败');
      return;
    }
    form.reset();
    ctx.toast('密码已更新，其他终端已自动下线', true);
  };

  root.addEventListener('click', handleClick);
  root.addEventListener('submit', handleSubmit);

  return () => {
    root.removeEventListener('click', handleClick);
    root.removeEventListener('submit', handleSubmit);
  };
}
