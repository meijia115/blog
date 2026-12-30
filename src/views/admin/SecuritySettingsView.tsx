/**
 * M1 后台安全设置视图：修改密码、TOTP 2FA（本地 SVG 二维码 + 8 组恢复码）、多端在线会话管理
 */
import type { FC } from 'hono/jsx';
import type { SessionListItem } from '../../services/auth.service.js';
import { formatUnixDate, summarizeUserAgent } from '../../lib/format.js';
import { PageHeader } from '../components/PageHeader.js';

export interface SecuritySettingsViewProps {
  username: string;
  timezone: string;
  totp: { enabled: boolean; recoveryCount: number };
  sessions: SessionListItem[];
}

export const SecuritySettingsView: FC<SecuritySettingsViewProps> = ({
  username,
  timezone,
  totp,
  sessions,
}) => (
  <>
    <PageHeader
      title="系统设置"
      subtitle="安全设置 · 双因素认证与会话管理"
      sealBg="Settings"
      sealChar="印"
    />

    <section class="paper-card">
      <div class="sec-head-row">
        <div class="card-title">双因素认证（TOTP 2FA）</div>
        <span id="totp-status-badge" class={totp.enabled ? 'tag tag-ok' : 'tag'}>
          {totp.enabled ? '已启用' : '未启用'}
        </span>
      </div>
      <p class="text-muted font-hand">
        基于 RFC 6238 标准，零外部依赖在本地生成 SVG 二维码，兼容 Google Authenticator、1Password、Bitwarden，并提供 8 组一次性恢复码。
      </p>

      {!totp.enabled ? (
        <div id="totp-disabled-panel" style="margin-top: 14px;">
          <button type="button" class="btn btn-primary" data-sec-action="totp-setup">
            <i class="ph ph-key"></i> 生成绑定二维码
          </button>
          <div id="totp-setup-box" class="totp-setup-box hidden">
            <div class="totp-qr-frame">
              <img id="totp-qr-img" alt="TOTP 绑定二维码" width={168} height={168} decoding="async" />
            </div>
            <div class="totp-fields">
              <div class="field">
                <label>手动录入密钥</label>
                <code id="totp-secret-text" class="code-badge"></code>
              </div>
              <div class="sec-grid">
                <div class="field">
                  <label for="totp-enable-pwd">当前密码</label>
                  <input id="totp-enable-pwd" type="password" class="input" autocomplete="current-password" />
                </div>
                <div class="field">
                  <label for="totp-enable-code">6 位动态码</label>
                  <input id="totp-enable-code" type="text" class="input" inputmode="numeric" maxlength={6} placeholder="如 123456" />
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-sec-action="totp-enable">
                <i class="ph ph-check"></i> 确认启用 2FA
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div id="totp-enabled-panel" style="margin-top: 14px;">
          <p class="font-hand text-muted" style="margin-bottom: 12px;">
            当前剩余可用恢复码：<strong id="totp-recovery-count">{totp.recoveryCount}</strong> / 8
          </p>
          <div class="sec-grid">
            <div class="field">
              <label for="totp-manage-pwd">当前密码</label>
              <input id="totp-manage-pwd" type="password" class="input" autocomplete="current-password" />
            </div>
            <div class="field">
              <label for="totp-manage-code">6 位动态码 / 恢复码</label>
              <input id="totp-manage-code" type="text" class="input" maxlength={12} placeholder="动态码或恢复码" />
            </div>
          </div>
          <div class="sec-actions">
            <button type="button" class="btn btn-outline btn-sm" data-sec-action="totp-recovery">
              <i class="ph ph-arrows-clockwise"></i> 重新生成 8 组恢复码
            </button>
            <button type="button" class="btn btn-danger btn-sm" data-sec-action="totp-disable">
              <i class="ph ph-prohibit"></i> 关闭双因素认证
            </button>
          </div>
        </div>
      )}

      <div id="totp-recovery-box" class="recovery-box hidden">
        <div class="recovery-title">请立即离线保存这 8 组一次性恢复码（关闭页面后不再显示）：</div>
        <div id="totp-recovery-grid" class="recovery-grid"></div>
      </div>
    </section>

    <section class="paper-card">
      <div class="sec-head-row">
        <div class="card-title">多端活跃会话（{sessions.length} 个终端）</div>
        {sessions.length > 1 ? (
          <button type="button" class="btn btn-outline btn-sm" data-sec-action="session-revoke-others">
            <i class="ph ph-sign-out"></i> 下线其他全部终端
          </button>
        ) : null}
      </div>
      <table class="session-table">
        <thead>
          <tr>
            <th>IP 地址</th>
            <th>客户端</th>
            <th>最近活跃</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.id} class={s.isCurrent ? 'is-current' : undefined}>
              <td data-label="IP 地址">
                <span>{s.ip || '—'}</span>
                {s.isCurrent ? <span class="tag tag-ok" style="margin-left: 6px;">当前</span> : null}
              </td>
              <td data-label="客户端" class="font-hand text-muted">{summarizeUserAgent(s.ua)}</td>
              <td data-label="最近活跃" class="text-hint">{formatUnixDate(s.lastSeenAt, timezone, true)}</td>
              <td data-label="操作">
                {s.isCurrent ? (
                  <span class="text-hint font-hand">本机</span>
                ) : (
                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    data-sec-action="session-revoke"
                    data-id={String(s.id)}
                  >
                    下线
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>

    <section class="paper-card">
      <div class="card-title">修改管理员密码</div>
      <p class="text-muted font-hand" style="margin-bottom: 14px;">修改成功后将自动下线其他所有已登录终端。</p>
      <form id="sec-password-form" autocomplete="off">
        <div class="sec-grid">
          <div class="field">
            <label>名号</label>
            <input type="text" class="input" value={username} readonly />
          </div>
          <div class="field">
            <label for="sec-cur-pwd">当前密码</label>
            <input id="sec-cur-pwd" type="password" class="input" autocomplete="current-password" required />
          </div>
          <div class="field">
            <label for="sec-new-pwd">新密码</label>
            <input id="sec-new-pwd" type="password" class="input" autocomplete="new-password" minLength={8} placeholder="至少 8 位" required />
          </div>
          <div class="field">
            <label for="sec-cfm-pwd">确认新密码</label>
            <input id="sec-cfm-pwd" type="password" class="input" autocomplete="new-password" minLength={8} required />
          </div>
        </div>
        <button type="submit" class="btn btn-danger">
          <i class="ph ph-key"></i> 修改密码
        </button>
      </form>
    </section>
  </>
);
