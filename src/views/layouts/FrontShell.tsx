/**
 * 前台宣纸书壳布局（FrontShell）
 */
import type { FC, Child } from 'hono/jsx';
import type { AssetManifest } from '../../lib/assets.js';
import { resolveAsset } from '../../lib/assets.js';
import type { SiteSettings } from '../../services/settings.service.js';
import { Head } from './Head.js';
import { SpineSidebar } from '../components/SpineSidebar.js';
import { LoginModal } from '../components/LoginModal.js';

export interface FrontShellProps {
  title: string;
  active: string;
  isAdmin: boolean;
  site: SiteSettings;
  csrfToken: string;
  manifest: AssetManifest;
  pageCss?: string[];
  moduleKey?: string;
  children: Child;
}

export const FrontShell: FC<FrontShellProps> = ({
  title,
  active,
  isAdmin,
  site,
  csrfToken,
  manifest,
  pageCss,
  moduleKey,
  children,
}) => {
  const moduleUrl = moduleKey ? resolveAsset(manifest, moduleKey) : '';
  return (
    <html lang="zh-CN">
      <Head title={title} csrfToken={csrfToken} manifest={manifest} pageCss={pageCss} />
      <body class={isAdmin ? 'is-admin' : undefined} data-layout="front" data-module={moduleUrl}>
        <a href="#main-content" class="skip-link">跳至正文</a>
        <div class="book-wrap">
          <div class="book-shell">
            <SpineSidebar mode="front" active={active} site={site} />
            <main id="main-content" class="book-main">
              {children}
            </main>
          </div>
        </div>
        {isAdmin ? null : <LoginModal />}
        <button type="button" id="back-to-top" class="back-to-top" data-action="back-to-top" aria-label="回到顶部">
          <i class="ph ph-arrow-up"></i>
        </button>
      </body>
    </html>
  );
};
