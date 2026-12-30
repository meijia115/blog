/**
 * 印泥登录弹窗组件（加盖私印 · 名号 / 印泥 / 可选动态验证码）
 */
import type { FC } from 'hono/jsx';

export const LoginModal: FC = () => (
  <div id="password-modal" class="modal-overlay hidden" role="dialog" aria-modal="true" aria-labelledby="login-modal-title">
    <div class="modal-box">
      <h3 id="login-modal-title" class="modal-title">加盖私印</h3>
      <p class="modal-subtitle">请输入主人名号与印泥密码</p>
      <form data-submit="modal-login" autocomplete="on">
        <p id="login-error" class="form-error hidden" role="alert"></p>
        <div class="field">
          <label for="login-username">名号（用户名）</label>
          <input id="login-username" name="username" type="text" class="input" autocomplete="username" maxlength={30} required />
        </div>
        <div class="field">
          <label for="login-password">印泥（密码）</label>
          <input id="login-password" name="password" type="password" class="input" autocomplete="current-password" required />
        </div>
        <div id="login-totp-wrap" class="field hidden">
          <label for="login-totp">双因素验证码 / 恢复码</label>
          <input id="login-totp" name="totpCode" type="text" class="input" autocomplete="one-time-code" maxlength={12} placeholder="6 位动态码或恢复码" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline" data-action="close-login">取消</button>
          <button type="submit" class="btn btn-primary">盖印</button>
        </div>
      </form>
    </div>
  </div>
);
