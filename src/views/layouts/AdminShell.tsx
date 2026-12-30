/**
 * 后台宣纸书壳布局（AdminShell）
 */
import type { FC, Child } from 'hono/jsx';
import type { AssetManifest } from '../../lib/assets.js';
import { resolveAsset } from '../../lib/assets.js';
import type { SiteSettings } from '../../services/settings.service.js';
import { Head } from './Head.js';
import { SpineSidebar } from '../components/SpineSidebar.js';

export interface AdminShellProps {
  title: string;
  active: string;
  site: SiteSettings;
  csrfToken: string;
  manifest: AssetManifest;
  unreadCount?: number;
  pageCss?: string[];
  moduleKey?: string;
  children: Child;
}

export const AdminShell: FC<AdminShellProps> = ({
  title,
  active,
  site,
  csrfToken,
  manifest,
  unreadCount = 0,
  pageCss,
  moduleKey,
  children,
}) => {
  const moduleUrl = moduleKey ? resolveAsset(manifest, moduleKey) : '';
  return (
    <html lang="zh-CN">
      <Head title={title} csrfToken={csrfToken} manifest={manifest} pageCss={pageCss} noindex />
      <body class="is-admin" data-layout="admin" data-module={moduleUrl}>
        <a href="#main-content" class="skip-link">跳至正文</a>
        <div class="book-wrap">
          <div class="book-shell">
            <SpineSidebar mode="admin" active={active} site={site} unreadCount={unreadCount} />
            <main id="main-content" class="book-main">
              {children}
            </main>
          </div>
        </div>
        <button type="button" id="back-to-top" class="back-to-top" data-action="back-to-top" aria-label="回到顶部">
          <i class="ph ph-arrow-up"></i>
        </button>
      </body>
    </html>
  );
};
