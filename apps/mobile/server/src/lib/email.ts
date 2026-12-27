const RESEND_API_URL = 'https://api.resend.com/emails';
const DEFAULT_SITE_URL = 'https://top1.fit';
const DEFAULT_EMAIL_FROM = 'TOP1% <no-reply@auth.top1.fit>';
const EMAIL_REQUEST_TIMEOUT_MS = 10_000;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return char;
    }
  });
}

export function getResendApiKey(): string {
  return (process.env.RESEND_API_KEY || '').trim();
}

export function isEmailDeliveryConfigured(): boolean {
  return getResendApiKey().length > 0;
}

export function getEmailFrom(): string {
  const configured = (process.env.TOP1_EMAIL_FROM || '').trim();
  return configured || DEFAULT_EMAIL_FROM;
}

export function getPublicSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || process.env.TOP1_SITE_URL || DEFAULT_SITE_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical site URL if env var is malformed
  }
  return DEFAULT_SITE_URL;
}

export function buildPasswordResetUrl(token: string): string {
  return `${getPublicSiteUrl()}/new-password?token=${encodeURIComponent(token)}`;
}

export function buildInviteUrl(token: string): string {
  return `${getPublicSiteUrl()}/invite/${encodeURIComponent(token)}`;
}

export interface SendWaitlistInviteEmailParams {
  to: string;
  fullName: string;
  inviteUrl: string;
  eventDateLabel?: string;
}

export async function sendWaitlistInviteEmail(
  params: SendWaitlistInviteEmailParams
): Promise<{ id: string | null }> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured.');
  }

  const safeName = escapeHtml(params.fullName.trim() || 'Athlete');
  const safeUrl = escapeHtml(params.inviteUrl);
  const safeDate = escapeHtml(params.eventDateLabel || 'Sunday, Jan 3, 2027 · 08:00 · Ain Diab, Casablanca');
  const safeSite = escapeHtml(getPublicSiteUrl());

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>You&rsquo;re selected for TOP1 Challenge</title>
  </head>
  <body style="margin:0;background:#000000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#f5f7fa;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#000000;">
      <tr>
        <td style="padding:32px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#090c11;border:1px solid rgba(255,255,255,0.12);border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:32px;">
                <p style="font-size:22px;font-weight:900;font-style:italic;letter-spacing:-0.04em;margin:0 0 24px;color:#f5f7fa;">TOP<span style="color:#0A84FF;">1</span></p>
                <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;color:#f5f7fa;">You&rsquo;re selected for Edition 01.</h1>
                <p style="font-size:15px;line-height:1.6;margin:0 0 16px;color:#c8d1dc;">
                  ${safeName}, your spot in the TOP1 Challenge (50 athletes) has been approved.
                </p>
                <p style="font-size:13px;line-height:1.6;margin:0 0 24px;padding:12px 14px;background:#10151e;border:1px solid rgba(255,255,255,0.1);border-radius:10px;color:#f5f7fa;">
                  ${safeDate}
                </p>
                <p style="margin:24px 0;">
                  <a href="${safeUrl}" style="display:inline-block;background:#0A84FF;color:#ffffff;text-decoration:none;padding:14px 24px;border-radius:10px;font-size:15px;font-weight:700;">
                    Activate account &amp; enter TOP1
                  </a>
                </p>
                <p style="font-size:13px;line-height:1.6;margin:0 0 12px;color:#8e97a8;">
                  This personal invite link works once and expires in 14 days. Exact calisthenics park coordinates are shared before Sunday check-in.
                </p>
                <p style="font-size:12px;margin:16px 0 0;">
                  <a href="${safeSite}" style="color:#0A84FF;text-decoration:none;">top1.fit</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `${params.fullName.trim() || 'Athlete'},`,
    '',
    'Your spot in TOP1 Challenge Edition 01 (50 athletes) has been approved.',
    params.eventDateLabel || 'Sunday, Jan 3, 2027 · 08:00 · Ain Diab, Casablanca',
    '',
    `Activate your account and unlock the TOP1 app (single-use link, valid 14 days):`,
    params.inviteUrl,
    '',
    'top1.fit',
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), EMAIL_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getEmailFrom(),
        to: [params.to],
        subject: 'You’re in — TOP1 Challenge Edition 01 (Ain Diab)',
        html,
        text,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`Resend API error (${response.status}): ${errorText.slice(0, 300)}`);
    }

    const data = (await response.json().catch(() => ({}))) as { id?: string };
    return { id: typeof data.id === 'string' ? data.id : null };
  } finally {
    clearTimeout(timeout);
  }
}

export interface SendPasswordResetEmailParams {
  to: string;
  displayName?: string;
  token: string;
  resetUrl?: string;
}

export async function sendPasswordResetEmail(
  params: SendPasswordResetEmailParams
): Promise<{ id: string | null }> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured.');
  }

  const resetUrl = params.resetUrl || buildPasswordResetUrl(params.token);
  const greetingName = params.displayName?.trim() ? ` ${escapeHtml(params.displayName.trim())}` : '';
  const safeUrl = escapeHtml(resetUrl);
  const safeToken = escapeHtml(params.token);
  const safeSite = escapeHtml(getPublicSiteUrl());

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Reset your TOP1% password</title>
  </head>
  <body style="margin:0;background:#000000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#121826;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#000000;">
      <tr>
        <td style="padding:32px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:32px;">
                <p style="font-size:22px;font-weight:900;letter-spacing:1px;margin:0 0 24px;color:#000000;">TOP1%</p>
                <h1 style="font-size:24px;line-height:1.3;margin:0 0 12px;color:#121826;">Reset your password</h1>
                <p style="font-size:15px;line-height:1.6;margin:0 0 24px;color:#334155;">
                  Hi${greetingName}, we received a request to reset your TOP1% account password. Click the button below to choose a new password.
                </p>
                <p style="margin:24px 0;">
                  <a href="${safeUrl}" style="display:inline-block;background:#000000;color:#0A84FF;text-decoration:none;padding:14px 24px;border-radius:10px;font-size:15px;font-weight:700;">
                    Reset password
                  </a>
                </p>
                <p style="font-size:13px;line-height:1.6;margin:0 0 16px;color:#475569;">
                  Or copy and paste this reset code in the TOP1% app:
                </p>
                <p style="margin:0 0 20px;padding:12px 14px;background:#f1f5f9;border-radius:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;word-break:break-all;color:#0f172a;">
                  ${safeToken}
                </p>
                <p style="font-size:13px;line-height:1.6;margin:0 0 12px;color:#64748b;">
                  This link expires in 30 minutes and can only be used once. If you didn&rsquo;t request a password reset, you can safely ignore this email.
                </p>
                <p style="font-size:12px;line-height:1.5;margin:16px 0 0;color:#94a3b8;word-break:break-all;">
                  Link not working? Open: <a href="${safeUrl}" style="color:#0A84FF;">${safeUrl}</a>
                </p>
                <p style="font-size:12px;margin:16px 0 0;">
                  <a href="${safeSite}" style="color:#0A84FF;text-decoration:none;">top1.fit</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Hi${params.displayName?.trim() ? ` ${params.displayName.trim()}` : ''},`,
    '',
    'We received a request to reset your TOP1% password.',
    '',
    `Reset your password here (expires in 30 minutes):`,
    resetUrl,
    '',
    `Or enter this reset code manually in the app:`,
    params.token,
    '',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), EMAIL_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getEmailFrom(),
        to: [params.to],
        subject: 'Reset your TOP1% password',
        html,
        text,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`Resend API error (${response.status}): ${errorText.slice(0, 300)}`);
    }

    const data = (await response.json().catch(() => ({}))) as { id?: string };
    return { id: typeof data.id === 'string' ? data.id : null };
  } finally {
    clearTimeout(timeout);
  }
}
