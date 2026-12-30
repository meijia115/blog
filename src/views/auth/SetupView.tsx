/**
 * 首次开印初始化独立页面（/setup · 创建首个管理员后永久锁定返回 404）
 */
import type { FC } from 'hono/jsx';
import type { AssetManifest } from '../../lib/assets.js';
import { resolveAsset } from '../../lib/assets.js';
import { Head } from '../layouts/Head.js';

export interface SetupViewProps {
  csrfToken: string;
  manifest: AssetManifest;
  defaultTitle: string;
}

export const SetupView: FC<SetupViewProps> = ({ csrfToken, manifest, defaultTitle }) => {
  const moduleUrl = resolveAsset(manifest, 'modules/setup.js');
  return (
    <html lang="zh-CN">
      <Head title={`初始化 · ${defaultTitle}`} csrfToken={csrfToken} manifest={manifest} noindex />
      <body data-layout="solo" data-module={moduleUrl}>
        <main id="main-content" class="solo-page">
          <div class="solo-card">
            <span class="solo-seal" aria-hidden="true">印</span>
            <h1 class="solo-title">站点初始化</h1>
            <p class="solo-subtitle">
              创建唯一管理员账号。完成后此入口将永久锁定，无需手动删除任何文件。
            </p>
            <form id="setup-form" autocomplete="off">
              <p id="setup-error" class="form-error hidden" role="alert"></p>
              <div class="field">
                <label for="setup-title">站点书名</label>
                <input id="setup-title" type="text" class="input" maxlength={24} value={defaultTitle} />
              </div>
              <div class="field">
                <label for="setup-username">主人名号（用户名）</label>
                <input id="setup-username" type="text" class="input" minLength={2} maxLength={30} required placeholder="2–30 个字符" />
              </div>
              <div class="field">
                <label for="setup-password">印泥密码</label>
                <input id="setup-password" type="password" class="input" minLength={8} maxLength={128} required placeholder="至少 8 位" />
              </div>
              <div class="field">
                <label for="setup-confirm">确认印泥密码</label>
                <input id="setup-confirm" type="password" class="input" minLength={8} maxLength={128} required />
              </div>
              <button type="submit" class="btn btn-primary btn-block">开印并进入后台</button>
            </form>
          </div>
        </main>
      </body>
    </html>
  );
};
