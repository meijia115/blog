/**
 * M1 前台频道占位片段（用于验收宣纸书壳与零闪烁 Fragment PJAX 切换）
 * 具体业务内容将在 M2–M4 按里程碑填入。
 */
import type { FC } from 'hono/jsx';
import { PageHeader } from '../components/PageHeader.js';

export interface PlaceholderViewProps {
  title: string;
  cardName?: string;
  subtitle: string;
  sealBg: string;
  sealChar: string;
  sealLarge?: boolean;
  sealRotatePos?: boolean;
  watermarkTl: string;
  watermarkBr: string;
  isHome?: boolean;
  milestone: string;
  description: string;
  isAdmin: boolean;
  initialized: boolean;
}

export const PlaceholderView: FC<PlaceholderViewProps> = ({
  title,
  cardName,
  subtitle,
  sealBg,
  sealChar,
  sealLarge,
  sealRotatePos,
  watermarkTl,
  watermarkBr,
  isHome,
  milestone,
  description,
  isAdmin,
  initialized,
}) => (
  <>
    <PageHeader
      title={title}
      subtitle={subtitle}
      sealBg={sealBg}
      sealChar={sealChar}
      sealLarge={sealLarge}
      sealRotatePos={sealRotatePos}
      watermarkTl={watermarkTl}
      watermarkBr={watermarkBr}
      isHome={isHome}
    />

    {!initialized ? (
      <div class="notice-strip">
        <span>站点尚未初始化，请先创建首个管理员账号（创建完成后该入口将永久锁定）。</span>
        <a href="/setup" class="btn btn-primary btn-sm" data-no-pjax="1">前往初始化</a>
      </div>
    ) : null}

    <section class="paper-card">
      <div class="card-title">{cardName ?? title} · 书壳已就绪</div>
      <p class="text-muted font-hand">{description}</p>
      <div class="meta-grid">
        <div class="meta-item">
          <div class="meta-label">当前状态</div>
          <div class="meta-val"><span class="tag tag-ok">M1 书壳验收中</span></div>
        </div>
        <div class="meta-item">
          <div class="meta-label">功能排期</div>
          <div class="meta-val">{milestone}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">身份状态</div>
          <div class="meta-val">
            {isAdmin ? <span class="tag tag-accent">主人已加盖私印</span> : <span class="tag">访客浏览中</span>}
          </div>
        </div>
      </div>
    </section>

    <section class="paper-card">
      <div class="card-title">M1 零闪烁切换体验提示</div>
      <p class="text-muted font-hand">
        点击左侧书脊任意频道，右侧宣纸工作区将通过 Fragment PJAX 协议局部刷新；书脊与 10 片中文字体永不重载。鼠标悬停 65ms 或手机轻触链接即会后台预取片段。
      </p>
    </section>
  </>
);
