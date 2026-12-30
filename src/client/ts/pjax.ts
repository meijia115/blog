/**
 * L1 · Fragment PJAX 引擎与按需 CSS/ESM 模块加载器（由 core.ts 引用并打包进同一个 core.js）
 */
import type { SyClientContext } from './core.js';

interface SyPageModule {
  mount?: (root: HTMLElement, ctx: SyClientContext) => (() => void) | void;
}

interface CachedFragment {
  html: string;
  title: string;
  active: string;
  css: string[];
  moduleUrl: string;
  layout: string;
  expiresAt: number;
}

const PREFETCH_TTL_MS = 60_000;
const HOVER_DELAY_MS = 65;

export function createPjaxEngine(getCtx: () => SyClientContext, closeDrawer: () => void) {
  const cache = new Map<string, CachedFragment>();
  let hoverTimer: number | null = null;
  let currentCleanup: (() => void) | null = null;
  let navSeq = 0;

  function ensureCss(hrefs: string[]): Promise<void> {
    const pending: Promise<void>[] = [];
    for (const href of hrefs) {
      if (!href || document.querySelector(`link[rel="stylesheet"][href="${CSS.escape(href)}"]`)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      pending.push(
        new Promise<void>((resolve) => {
          const done = () => resolve();
          link.addEventListener('load', done, { once: true });
          link.addEventListener('error', done, { once: true });
          window.setTimeout(done, 1500);
        }),
      );
      document.head.appendChild(link);
    }
    return pending.length ? Promise.all(pending).then(() => undefined) : Promise.resolve();
  }

  async function mountModule(moduleUrl: string, root: HTMLElement): Promise<void> {
    if (currentCleanup) {
      try {
        currentCleanup();
      } catch {
        // 忽略旧模块清理异常
      }
      currentCleanup = null;
    }
    if (!moduleUrl) return;
    try {
      const mod = (await import(/* @vite-ignore */ moduleUrl)) as SyPageModule;
      if (typeof mod.mount === 'function') {
        const cleanup = mod.mount(root, getCtx());
        if (typeof cleanup === 'function') currentCleanup = cleanup;
      }
    } catch {
      // 忽略网络抖动导致的按需模块加载失败
    }
  }

  function updateActiveNav(activeKey: string): void {
    document.querySelectorAll<HTMLAnchorElement>('.spine-link[data-nav]').forEach((a) => {
      a.classList.toggle('active', a.dataset.nav === activeKey);
    });
  }

  function parseSameOriginUrl(href: string): URL | null {
    try {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return null;
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/dist/') || url.pathname.startsWith('/assets/')) {
        return null;
      }
      if (url.pathname === '/setup' || url.pathname === '/admin/login') return null;
      return url;
    } catch {
      return null;
    }
  }

  async function fetchFragment(urlStr: string): Promise<CachedFragment | null> {
    const hit = cache.get(urlStr);
    if (hit && hit.expiresAt > Date.now()) return hit;

    const res = await fetch(urlStr, {
      credentials: 'same-origin',
      headers: { 'X-Sy-Fragment': 'main' },
    });
    if (res.redirected) {
      window.location.href = res.url;
      return null;
    }
    const layout = res.headers.get('X-Sy-Layout') ?? '';
    if (!res.ok || !layout) return null;

    const rawTitle = res.headers.get('X-Sy-Title') ?? '';
    const entry: CachedFragment = {
      html: await res.text(),
      title: rawTitle ? decodeURIComponent(rawTitle) : document.title,
      active: res.headers.get('X-Sy-Active') ?? '',
      css: (res.headers.get('X-Sy-Css') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      moduleUrl: res.headers.get('X-Sy-Module') ?? '',
      layout,
      expiresAt: Date.now() + PREFETCH_TTL_MS,
    };
    cache.set(urlStr, entry);
    return entry;
  }

  async function navigate(rawUrl: string, push = true): Promise<void> {
    const main = document.getElementById('main-content');
    const url = parseSameOriginUrl(rawUrl);
    if (!main || !url) {
      window.location.href = rawUrl;
      return;
    }
    const seq = ++navSeq;
    closeDrawer();
    main.classList.add('is-loading');

    try {
      const frag = await fetchFragment(url.href);
      if (seq !== navSeq) return;
      if (!frag || frag.layout !== (document.body.dataset.layout ?? 'front')) {
        window.location.href = url.href;
        return;
      }
      await ensureCss(frag.css);
      if (seq !== navSeq) return;

      main.innerHTML = frag.html;
      document.title = frag.title;
      updateActiveNav(frag.active);
      if (push) window.history.pushState({ syUrl: url.href }, '', url.href);
      window.scrollTo({ top: 0, behavior: 'auto' });
      await mountModule(frag.moduleUrl, main);
    } catch {
      window.location.href = url.href;
    } finally {
      if (seq === navSeq) main.classList.remove('is-loading');
    }
  }

  function schedulePrefetch(el: HTMLElement | null, delay = HOVER_DELAY_MS): void {
    const link = el?.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.dataset.noPjax !== undefined || !document.getElementById('main-content')) return;
    const url = parseSameOriginUrl(link.href);
    if (!url) return;
    const currentLayout = document.body.dataset.layout ?? 'front';
    if ((currentLayout === 'admin') !== url.pathname.startsWith('/admin')) return;
    if (hoverTimer !== null) window.clearTimeout(hoverTimer);
    hoverTimer = window.setTimeout(() => void fetchFragment(url.href), delay);
  }

  function clearCache(): void {
    cache.clear();
  }

  return { navigate, mountModule, parseSameOriginUrl, schedulePrefetch, clearCache };
}
