/**
 * 书脊侧栏与移动端顶栏（1:1 对齐原版 front-chrome.php / admin-chrome.php，桌面 240px 静态不 sticky）
 */
import type { FC } from 'hono/jsx';
import type { SiteSettings } from '../../services/settings.service.js';

export interface SpineItem {
  key: string;
  href: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
  dividerBefore?: boolean;
  badge?: number;
}

export interface SpineSidebarProps {
  mode: 'front' | 'admin';
  active: string;
  site: SiteSettings;
  unreadCount?: number;
}

function buildFrontItems(site: SiteSettings): SpineItem[] {
  const n = site.channelNames;
  const items: SpineItem[] = [
    { key: 'home', href: '/', label: n.home ?? '博客首页', icon: 'ph-house' },
    { key: 'posts', href: '/posts', label: n.posts ?? '岁月日志', icon: 'ph-pen-nib' },
  ];
  if (site.enableAlbums) items.push({ key: 'albums', href: '/albums', label: n.albums ?? '生活相册', icon: 'ph-image' });
  if (site.enableDrive) items.push({ key: 'drive', href: '/drive', label: n.drive ?? '个人网盘', icon: 'ph-hard-drives' });
  if (site.enableNav) items.push({ key: 'nav', href: '/nav', label: n.nav ?? '常用导航', icon: 'ph-compass' });
  items.push({ key: 'archive', href: '/archive', label: n.archive ?? '文章归档', icon: 'ph-archive' });
  if (site.enableGuestbook) items.push({ key: 'guestbook', href: '/guestbook', label: n.guestbook ?? '访客留言', icon: 'ph-envelope-simple' });
  if (site.enableTodo) {
    items.push({ key: 'todo', href: '/todo', label: n.todo ?? '我的待办', icon: 'ph-check-square-offset', adminOnly: true, dividerBefore: true });
  }
  items.push({
    key: 'admin/dashboard',
    href: '/admin/dashboard',
    label: '后台管理',
    icon: 'ph-gear',
    adminOnly: true,
    dividerBefore: !site.enableTodo,
  });
  return items;
}

function buildAdminItems(unreadCount: number): SpineItem[] {
  return [
    { key: 'admin/dashboard', href: '/admin/dashboard', label: '管理仪表盘', icon: 'ph-gauge' },
    { key: 'admin/posts', href: '/admin/posts', label: '文章管理', icon: 'ph-pen-nib' },
    { key: 'admin/albums', href: '/admin/albums', label: '相册管理', icon: 'ph-image' },
    { key: 'admin/drive', href: '/admin/drive', label: '网盘管理', icon: 'ph-hard-drives' },
    { key: 'admin/nav', href: '/admin/nav', label: '导航管理', icon: 'ph-compass' },
    { key: 'admin/comments', href: '/admin/comments', label: '留言管理', icon: 'ph-envelope-simple', badge: unreadCount },
    { key: 'admin/settings', href: '/admin/settings', label: '系统设置', icon: 'ph-gear' },
  ];
}

export const SpineSidebar: FC<SpineSidebarProps> = ({ mode, active, site, unreadCount = 0 }) => {
  const isAdminMode = mode === 'admin';
  const items = isAdminMode ? buildAdminItems(unreadCount) : buildFrontItems(site);
  const titleText = isAdminMode ? '后台管理' : site.blogTitle;
  const subText = isAdminMode ? '内容管理 · 系统配置' : site.subtitle;
  const enText = isAdminMode ? 'Admin Panel' : site.spineEn;

  return (
    <>
      <header class="mobile-header">
        <button type="button" class="mobile-menu-btn" data-action="toggle-drawer" aria-label="菜单">
          <i class="ph ph-list"></i>
        </button>
        <a href={isAdminMode ? '/admin/dashboard' : '/'} class="mobile-title">
          {titleText}
        </a>
        {isAdminMode ? (
          <a href="/" class="seal-btn seal-btn-return" title="返回前台" aria-label="返回前台" data-no-pjax="1">
            <span class="seal-glyph">返</span>
          </a>
        ) : (
          <button type="button" class="seal-btn" data-action="open-login" title="主人印信" aria-label="主人印信">
            <span class="seal-glyph">主</span>
          </button>
        )}
      </header>

      <div id="mobile-backdrop" class="mobile-backdrop" data-action="toggle-drawer" aria-hidden="true"></div>

      <aside id="sidebar" class="spine" aria-label="主导航">
        <button type="button" class="spine-close" data-action="toggle-drawer" aria-label="关闭">
          <i class="ph ph-x"></i>
        </button>

        <div class="spine-head">
          <div class="spine-brand-row">
            <a href={isAdminMode ? '/admin/dashboard' : '/'} class="spine-title">
              {titleText}
            </a>
            {isAdminMode ? (
              <a href="/" class="seal-btn seal-btn-return" title="返回前台" aria-label="返回前台" data-no-pjax="1">
                返
              </a>
            ) : (
              <button type="button" class="seal-btn" data-action="open-login" title="主人印信" aria-label="主人印信">
                主
              </button>
            )}
          </div>
          <div class="spine-subtitle-wrap">
            <p class="spine-subtitle">{subText}</p>
          </div>
          <p class="spine-en">{enText}</p>
        </div>

        <nav class="spine-nav">
          <ul class="spine-list">
            {items.map((item) => {
              const linkCls = [
                'spine-link',
                item.adminOnly ? 'spine-link-admin' : '',
                active === item.key ? 'active' : '',
              ].filter(Boolean).join(' ');
              return (
                <>
                  {item.dividerBefore ? (
                    <li class={item.adminOnly ? 'spine-divider admin-only-item' : 'spine-divider'} aria-hidden="true"></li>
                  ) : null}
                  <li class={item.adminOnly ? 'admin-only-item' : undefined}>
                    <a
                      href={item.href}
                      class={linkCls}
                      data-nav={item.key}
                      data-no-pjax={item.key === 'admin/dashboard' && !isAdminMode ? '1' : undefined}
                    >
                      <i class={`ph ${item.icon}`}></i>
                      <span>{item.label}</span>
                      {item.badge && item.badge > 0 ? (
                        <span class="spine-badge">{item.badge > 99 ? '99+' : item.badge}</span>
                      ) : null}
                    </a>
                  </li>
                </>
              );
            })}
            {isAdminMode ? (
              <>
                <li class="spine-divider" aria-hidden="true"></li>
                <li>
                  <button type="button" class="spine-link spine-link-admin" data-action="logout-admin">
                    <i class="ph ph-sign-out"></i>
                    <span>收起私印</span>
                  </button>
                </li>
              </>
            ) : null}
          </ul>
        </nav>

        <div class="spine-foot">
          <p>{site.copyright}</p>
          <p class="spine-foot-text">{site.footerText}</p>
        </div>
      </aside>
    </>
  );
};
