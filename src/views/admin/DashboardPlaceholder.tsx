/**
 * M1 后台板块占位片段（抬头与印章 1:1 对齐原版 admin/dashboard.php）
 */
import type { FC } from 'hono/jsx';
import { PageHeader } from '../components/PageHeader.js';

export interface AdminPlaceholderProps {
  title: string;
  subtitle: string;
  sealBg: string;
  sealChar: string;
  milestone: string;
  username: string;
  totpEnabled: boolean;
}

export const AdminPlaceholder: FC<AdminPlaceholderProps> = ({
  title,
  subtitle,
  sealBg,
  sealChar,
  milestone,
  username,
  totpEnabled,
}) => (
  <>
    <PageHeader title={title} subtitle={subtitle} sealBg={sealBg} sealChar={sealChar} />

    <section class="paper-card">
      <div class="card-title">当前登录会话</div>
      <div class="meta-grid">
        <div class="meta-item">
          <div class="meta-label">管理员名号</div>
          <div class="meta-val">{username}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">双因素认证（TOTP）</div>
          <div class="meta-val">
            {totpEnabled ? <span class="tag tag-ok">已启用</span> : <span class="tag tag-warn">未启用</span>}
          </div>
        </div>
        <div class="meta-item">
          <div class="meta-label">本板块功能排期</div>
          <div class="meta-val">{milestone}</div>
        </div>
      </div>
    </section>

    <section class="paper-card">
      <div class="card-title">M1 阶段边界说明</div>
      <p class="text-muted font-hand" style="margin-bottom: 14px;">
        为严守里程碑施工纪律，本阶段已完成宣纸书壳、零闪烁 PJAX、首次初始化 /setup、登录登出、CSRF 防护、多端在线会话管理与 TOTP 2FA。文章编辑器、相册、网盘、留言、待办与完整设置项将按 M2–M5 依次交付。
      </p>
      <a href="/admin/settings" class="btn btn-primary btn-sm">
        <i class="ph ph-shield-check"></i> 前往安全与会话管理
      </a>
    </section>
  </>
);
