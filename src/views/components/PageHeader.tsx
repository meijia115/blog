/**
 * 统一宣纸页面抬头组件（1:1 对齐原版 .page-header、右侧英文衬字+印章与对角双水印）
 */
import type { FC, Child } from 'hono/jsx';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  sealBg?: string;
  sealChar?: string;
  sealLarge?: boolean;
  sealRotatePos?: boolean;
  watermarkTl?: string;
  watermarkBr?: string;
  isHome?: boolean;
  actions?: Child;
}

export const PageHeader: FC<PageHeaderProps> = ({
  title,
  subtitle,
  sealBg,
  sealChar,
  sealLarge = false,
  sealRotatePos = false,
  watermarkTl,
  watermarkBr,
  isHome = false,
  actions,
}) => {
  const sealClasses = ['seal-icon'];
  if (sealLarge) sealClasses.push('hero-seal-lg');
  else if (sealRotatePos) sealClasses.push('rot-pos');

  return (
    <>
      {watermarkTl ? (
        <span class="watermark watermark-tl" aria-hidden="true">{watermarkTl}</span>
      ) : null}
      {watermarkBr ? (
        <span class="watermark watermark-br" aria-hidden="true">{watermarkBr}</span>
      ) : null}
      <header class={isHome ? 'page-header page-header-home' : 'page-header'}>
        <div class="page-header-title">
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {actions ? (
          <div>{actions}</div>
        ) : sealChar ? (
          <div class="page-header-seal">
            {sealBg ? <span class="seal-bg-text" aria-hidden="true">{sealBg}</span> : null}
            <div class={sealClasses.join(' ')} aria-hidden="true">{sealChar}</div>
          </div>
        ) : null}
      </header>
    </>
  );
};
