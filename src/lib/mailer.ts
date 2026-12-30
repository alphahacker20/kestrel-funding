/**
 * Transactional mailer.
 *
 * The build ships without an SMTP provider so nothing can bounce or leak in a
 * demo environment. Every message is written to the server log and kept in
 * memory (`recent_mail`) so the dev UI can surface magic links. To go live,
 * set SMTP_URL and implement `deliver()` with your provider — the call sites
 * do not change.
 */

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SentMail extends MailMessage {
  id: string;
  sentAt: string;
}

const global_for_mail = globalThis as unknown as { kestrel_mail?: SentMail[] };
if (!global_for_mail.kestrel_mail) global_for_mail.kestrel_mail = [];

export function recent_mail(): SentMail[] {
  return global_for_mail.kestrel_mail ?? [];
}

export async function send_mail(message: MailMessage): Promise<SentMail> {
  const sent: SentMail = {
    ...message,
    id: `mail_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sentAt: new Date().toISOString(),
  };
  const list = global_for_mail.kestrel_mail!;
  list.push(sent);
  if (list.length > 50) list.shift();
  // delivery stub — swap for your SMTP / API provider here
  console.log(`[mail] to=${message.to} subject="${message.subject}"`);
  return sent;
}

function shell(brand: string, heading: string, body: string, cta?: { label: string; url: string }): string {
  return `<!doctype html><html><body style="margin:0;background:#050A12;color:#fff;font-family:Inter,Arial,sans-serif;padding:32px">
  <div style="max-width:560px;margin:0 auto;background:#0D1728;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:32px">
    <div style="font-weight:800;letter-spacing:.14em;font-size:13px;color:#D4FF00">${brand.toUpperCase()}</div>
    <h1 style="font-size:24px;margin:16px 0 12px;letter-spacing:-.02em">${heading}</h1>
    <div style="color:#B4BCC9;font-size:15px;line-height:1.6">${body}</div>
    ${
      cta
        ? `<a href="${cta.url}" style="display:inline-block;margin-top:24px;background:#D4FF00;color:#050A12;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px">${cta.label}</a>`
        : ""
    }
    <p style="margin-top:28px;font-size:12px;color:#7A8595;line-height:1.6">All accounts are simulated/demo accounts with fictitious funds. No real capital is traded or at risk.</p>
  </div></body></html>`;
}

export async function send_magic_link_email(to: string, brand: string, url: string): Promise<SentMail> {
  return send_mail({
    to,
    subject: `Your ${brand} sign-in link`,
    html: shell(
      brand,
      "Sign in to your dashboard",
      `<p>Click the button below to sign in. This link is single-use and expires in 20 minutes.</p><p style="word-break:break-all;color:#7A8595">${url}</p>`,
      { label: "Open my dashboard", url },
    ),
    text: `Sign in to ${brand}: ${url}`,
  });
}

export async function send_welcome_email(to: string, brand: string, details: { login: string; password: string; platform: string; server: string; program: string; size: string }, dashboardUrl: string): Promise<SentMail> {
  return send_mail({
    to,
    subject: `Your ${brand} account is live — ${details.program}`,
    html: shell(
      brand,
      "Your account has been provisioned",
      `<p>Your payment was verified and your simulated account is ready.</p>
       <table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:14px">
         <tr><td style="padding:6px 0;color:#7A8595">Program</td><td style="padding:6px 0;text-align:right;font-weight:700">${details.program} — ${details.size}</td></tr>
         <tr><td style="padding:6px 0;color:#7A8595">Platform</td><td style="padding:6px 0;text-align:right;font-weight:700">${details.platform}</td></tr>
         <tr><td style="padding:6px 0;color:#7A8595">Server</td><td style="padding:6px 0;text-align:right;font-weight:700">${details.server}</td></tr>
         <tr><td style="padding:6px 0;color:#7A8595">Login</td><td style="padding:6px 0;text-align:right;font-weight:700;font-family:monospace">${details.login}</td></tr>
         <tr><td style="padding:6px 0;color:#7A8595">Password</td><td style="padding:6px 0;text-align:right;font-weight:700;font-family:monospace">${details.password}</td></tr>
       </table>
       <p style="margin-top:14px">You can reveal your password at any time from the dashboard. All funds are simulated.</p>`,
      { label: "Open trader dashboard", url: dashboardUrl },
    ),
  });
}

export async function send_order_rejected_email(to: string, brand: string, orderCode: string, note: string): Promise<SentMail> {
  return send_mail({
    to,
    subject: `${brand} order ${orderCode} could not be verified`,
    html: shell(
      brand,
      "We could not verify your payment",
      `<p>Order <strong>${orderCode}</strong> was rejected after review.</p><p>Reason: ${note || "The transaction hash could not be matched to a confirmed USDT TRC20 transfer."}</p><p>Reply to this email or contact Telegram support and we will help you sort it out.</p>`,
    ),
  });
}
