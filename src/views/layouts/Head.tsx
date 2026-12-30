/**
 * 公共 <head> 组件（10 片字体本机直出 + Preload 高优字形 + 零内联脚本）
 */
import type { FC } from 'hono/jsx';
import type { AssetManifest } from '../../lib/assets.js';
import { resolveAsset, resolveAssets } from '../../lib/assets.js';

export interface HeadProps {
  title: string;
  csrfToken: string;
  manifest: AssetManifest;
  pageCss?: string[];
  noindex?: boolean;
}

export const Head: FC<HeadProps> = ({ title, csrfToken, manifest, pageCss = [], noindex = false }) => {
  const shellCss = resolveAsset(manifest, 'shell.css');
  const extraCss = resolveAssets(manifest, pageCss);
  const coreJs = resolveAsset(manifest, 'core.js');

  return (
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      <title>{title}</title>
      <link rel="icon" type="image/svg+xml" href="/assets/static/favicon.svg" />
      {noindex ? <meta name="robots" content="noindex, nofollow" /> : null}
      <meta name="csrf-token" content={csrfToken} />
      <meta name="theme-color" content="#2c2a29" />
      <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/ma-shan-zheng-400.woff2" crossorigin="anonymous" />
      <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/noto-serif-sc-400-p1.woff2" crossorigin="anonymous" />
      <link rel="preload" as="font" type="font/woff2" href="/assets/icons/Phosphor.woff2" crossorigin="anonymous" />
      <link rel="stylesheet" href={shellCss} />
      <link rel="stylesheet" href="/assets/icons/phosphor.css" />
      <link rel="stylesheet" href="/assets/fonts/fonts.css" />
      {extraCss.map((href) => (
        <link rel="stylesheet" href={href} key={href} />
      ))}
      <script type="module" src={coreJs}></script>
    </head>
  );
};
