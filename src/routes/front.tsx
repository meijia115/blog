/**
 * M1 前台频道占位路由（抬头、印章、双水印与英文副标 1:1 对齐原版 views/front/*.php）
 */
import { Hono } from 'hono';
import { resolveAssets } from '../lib/assets.js';
import { lunarHeading } from '../lib/lunar.js';
import { FrontShell } from '../views/layouts/FrontShell.js';
import { PlaceholderView } from '../views/front/PlaceholderView.js';
import type { AppContext, AppEnv, AppServices } from './types.js';

interface FrontPageSpec {
  path: string;
  active: string;
  titleKey: string;
  fallbackTitle: string;
  fallbackSub: string;
  sealBg: string;
  sealChar: string;
  sealLarge?: boolean;
  sealRotatePos?: boolean;
  watermarkTl: string;
  watermarkBr: string;
  isHome?: boolean;
  milestone: string;
  description: string;
  requireAdmin?: boolean;
}

const FRONT_PAGES: FrontPageSpec[] = [
  {
    path: '/',
    active: 'home',
    titleKey: 'home',
    fallbackTitle: '博客首页',
    fallbackSub: 'Home & Courtyard',
    sealBg: 'Home',
    sealChar: '阅',
    sealLarge: true,
    watermarkTl: '惑',
    watermarkBr: '印',
    isHome: true,
    milestone: 'M2 交付完整首页（农历抬头、题记、最近文字与运行天数）',
    description: '这里将呈现农历干支抬头、朱砂「阅」印、题记与最近发布的岁月日志。',
  },
  {
    path: '/posts',
    active: 'posts',
    titleKey: 'posts',
    fallbackTitle: '岁月日志',
    fallbackSub: 'Journal & Essays',
    sealBg: 'Journal',
    sealChar: '录',
    watermarkTl: '笔',
    watermarkBr: '墨',
    milestone: 'M2 交付日志列表、置顶、分类筛选与分页',
    description: '支持公开 / 私密 / 加密文章展示，以及按分类与页码流畅翻阅。',
  },
  {
    path: '/albums',
    active: 'albums',
    titleKey: 'albums',
    fallbackTitle: '生活相册',
    fallbackSub: 'Moments & Memories',
    sealBg: 'Album',
    sealChar: '影',
    sealRotatePos: true,
    watermarkTl: '光',
    watermarkBr: '画',
    milestone: 'M3 交付相册瀑布流、触摸灯箱与 EXIF 信息',
    description: '按册收纳生活影像，支持浏览器端压缩去 GPS 上传与手机端双指缩放灯箱。',
  },
  {
    path: '/drive',
    active: 'drive',
    titleKey: 'drive',
    fallbackTitle: '个人网盘',
    fallbackSub: 'Files & Archives',
    sealBg: 'Drive',
    sealChar: '藏',
    watermarkTl: '阁',
    watermarkBr: '存',
    milestone: 'M3 交付多存储网盘、音频歌词与文档按需预览',
    description: '支持 S3/R2 临时签名 302 直连下载，音频与 DOCX/XLSX 零件按需拉取。',
  },
  {
    path: '/nav',
    active: 'nav',
    titleKey: 'nav',
    fallbackTitle: '常用导航',
    fallbackSub: 'Links & Bookmarks',
    sealBg: 'Link',
    sealChar: '引',
    sealRotatePos: true,
    watermarkTl: '径',
    watermarkBr: '窗',
    milestone: 'M4 交付分组导航与私密书签',
    description: '收录常用书签与工具入口，支持公开 / 私密分组与拖拽排序。',
  },
  {
    path: '/archive',
    active: 'archive',
    titleKey: 'archive',
    fallbackTitle: '文章归档',
    fallbackSub: 'Chronicle & Timeline',
    sealBg: 'Archive',
    sealChar: '年',
    watermarkTl: '岁',
    watermarkBr: '历',
    milestone: 'M2 交付按年数据库索引归档与按需展开',
    description: '基于 published_year 复合索引毫秒级聚合目录，展开他年时按需加载轻量列表。',
  },
  {
    path: '/guestbook',
    active: 'guestbook',
    titleKey: 'guestbook',
    fallbackTitle: '访客留言',
    fallbackSub: 'Guestbook & Letters',
    sealBg: 'Letters',
    sealChar: '笺',
    sealRotatePos: true,
    watermarkTl: '客',
    watermarkBr: '语',
    milestone: 'M4 交付评论树、限速反垃圾与 HTTP 邮件通知',
    description: '访客可在此题词留念，管理员回复后将异步发送宣纸信笺邮件。',
  },
  {
    path: '/todo',
    active: 'todo',
    titleKey: 'todo',
    fallbackTitle: '我的待办',
    fallbackSub: 'Focus & Reflections',
    sealBg: 'Focus',
    sealChar: '策',
    watermarkTl: '策',
    watermarkBr: '心',
    milestone: 'M4 交付四象限看板、番茄钟与回收站',
    description: '四象限效率书斋看板，含 25 分钟番茄钟专注模式与移动端四标签切换。',
    requireAdmin: true,
  },
];

function renderFrontPage(c: AppContext, services: AppServices, spec: FrontPageSpec) {
  const site = c.get('site');
  const auth = c.get('auth');
  const initialized = c.get('initialized');
  const displayTitle = site.channelNames[spec.titleKey] ?? spec.fallbackTitle;
  const displaySub = site.channelSubs[spec.titleKey] ?? spec.fallbackSub;
  const [headerTitle, headerSub] = spec.isHome
    ? lunarHeading(site.timezone)
    : [displayTitle, displaySub];
  const pageTitle = spec.active === 'home' ? site.blogTitle : `${displayTitle} · ${site.blogTitle}`;

  const body = (
    <PlaceholderView
      title={headerTitle}
      cardName={displayTitle}
      subtitle={headerSub}
      sealBg={spec.sealBg}
      sealChar={spec.sealChar}
      sealLarge={spec.sealLarge}
      sealRotatePos={spec.sealRotatePos}
      watermarkTl={spec.watermarkTl}
      watermarkBr={spec.watermarkBr}
      isHome={spec.isHome}
      milestone={spec.milestone}
      description={spec.description}
      isAdmin={auth !== null}
      initialized={initialized}
    />
  );

  if (c.get('isFragment')) {
    c.header('X-Sy-Title', encodeURIComponent(pageTitle));
    c.header('X-Sy-Active', spec.active);
    c.header('X-Sy-Css', resolveAssets(services.manifest, []).join(','));
    c.header('X-Sy-Module', '');
    c.header('X-Sy-Layout', 'front');
    c.header('Vary', 'X-Sy-Fragment, Cookie');
    return c.html(body);
  }

  return c.html(
    <FrontShell
      title={pageTitle}
      active={spec.active}
      isAdmin={auth !== null}
      site={site}
      csrfToken={c.get('csrfToken')}
      manifest={services.manifest}
    >
      {body}
    </FrontShell>,
  );
}

export function createFrontRoutes(services: AppServices): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  for (const spec of FRONT_PAGES) {
    app.get(spec.path, (c) => {
      if (spec.requireAdmin && !c.get('auth')) {
        return c.redirect('/admin/login');
      }
      return renderFrontPage(c, services, spec);
    });
  }

  return app;
}
