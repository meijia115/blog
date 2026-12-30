/**
 * 后台独立登录页面（/admin/login）
 */
import type { FC } from 'hono/jsx';
import type { AssetManifest } from '../../lib/assets.js';
import { resolveAsset } from '../../lib/assets.js';
import { Head } from '../layouts/Head.js';

export interface LoginViewProps {
  blogTitle: string;
  csrfToken: string;
  manifest: AssetManifest;
}

export const LoginView: FC<LoginViewProps> = ({ blogTitle, csrfToken, manifest }) => {
  const moduleUrl = resolveAsset(manifest, 'modules/login-page.js');
  return (
    <html lang="zh-CN">
      <Head title={`加盖私印 · ${blogTitle}`} csrfToken={csrfToken} manifest={manifest} noindex />
      <body data-layout="solo" data-module={moduleUrl}>
        <main id="main-content" class="solo-page">
          <div class="solo-card">
            <span class="solo-seal" aria-hidden="true">主</span>
            <h1 class="solo-title">加盖私印</h1>
            <p class="solo-subtitle">
              请输入主人名号与印泥密码，方可进入「{blogTitle}」后台。
            </p>
            <form id="login-page-form" autocomplete="on">
              <p id="login-page-error" class="form-error hidden" role="alert"></p>
              <div class="field">
                <label for="login-page-username">名号（用户名）</label>
                <input id="login-page-username" type="text" class="input" autocomplete="username" maxLength={30} required />
              </div>
              <div class="field">
                <label for="login-page-password">印泥（密码）</label>
                <input id="login-page-password" type="password" class="input" autocomplete="current-password" required />
              </div>
              <div id="login-page-totp-wrap" class="field hidden">
                <label for="login-page-totp">双因素验证码 / 恢复码</label>
                <input id="login-page-totp" type="text" class="input" autocomplete="one-time-code" maxLength={12} placeholder="6 位动态码或恢复码" />
              </div>
              <button type="submit" class="btn btn-primary btn-block">盖印进入</button>
            </form>
            <div style="margin-top: 16px; text-align: center;">
              <a href="/" class="text-hint font-hand" data-no-pjax="1">← 返回书斋首页</a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
};
