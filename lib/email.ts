// Email sending through Resend's REST API (no SDK dependency).
// Required env: RESEND_API_KEY. Optional: EMAIL_FROM, CONTACT_TO_EMAIL, NEXT_PUBLIC_SITE_URL.
// When RESEND_API_KEY is missing, nothing is sent and the call reports `skipped`.

import crypto from 'crypto'

const RESEND_URL = 'https://api.resend.com'

export const EMAIL_FROM = process.env.EMAIL_FROM || 'HydroMetInsight <newsletter@hydrometinsight.com>'
export const CONTACT_TO = process.env.CONTACT_TO_EMAIL || 'hello@hydrometinsight.com'
export const REPLY_TO = process.env.EMAIL_REPLY_TO || 'hello@hydrometinsight.com'
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.hydrometinsight.com').replace(/\/$/, '')

export interface EmailMessage {
  to: string
  subject: string
  html: string
  text?: string
  replyTo?: string
  from?: string
  headers?: Record<string, string>
}

export type SendResult = { ok: true; id?: string } | { ok: false; skipped?: boolean; error: string }

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY)
}

function toPayload(m: EmailMessage) {
  return {
    from: m.from || EMAIL_FROM,
    to: [m.to],
    subject: m.subject,
    html: m.html,
    text: m.text,
    reply_to: m.replyTo || REPLY_TO,
    headers: m.headers,
  }
}

async function post(path: string, body: unknown) {
  const res = await fetch(`${RESEND_URL}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

export async function sendEmail(m: EmailMessage): Promise<SendResult> {
  if (!emailConfigured()) {
    console.warn('[email] RESEND_API_KEY not set; email not sent:', m.subject, '->', m.to)
    return { ok: false, skipped: true, error: 'Email is not configured' }
  }
  try {
    const r = await post('/emails', toPayload(m))
    if (!r.ok) return { ok: false, error: `Resend ${r.status}: ${JSON.stringify(r.data)}` }
    return { ok: true, id: (r.data as { id?: string }).id }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

// Sends up to 100 messages per request (Resend batch limit). Returns how many were accepted.
export async function sendBatch(messages: EmailMessage[]): Promise<{ sent: number; failed: number; errors: string[] }> {
  if (!emailConfigured()) return { sent: 0, failed: messages.length, errors: ['Email is not configured'] }
  let sent = 0
  let failed = 0
  const errors: string[] = []
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100)
    try {
      const r = await post('/emails/batch', chunk.map(toPayload))
      if (r.ok) sent += chunk.length
      else {
        failed += chunk.length
        errors.push(`Resend ${r.status}: ${JSON.stringify(r.data)}`)
      }
    } catch (e) {
      failed += chunk.length
      errors.push(String(e))
    }
  }
  return { sent, failed, errors }
}

export function newToken() {
  return crypto.randomBytes(24).toString('hex')
}

export function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function textToHtml(s: string) {
  return escapeHtml(s)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('')
}

const SOCIAL = [
  { label: 'in', url: 'https://www.linkedin.com/company/hydrometinsight', title: 'LinkedIn' },
  { label: '&#9654;', url: 'https://www.youtube.com/@hydrometinsight', title: 'YouTube' },
  { label: 'X', url: 'https://x.com/hydrometinsight', title: 'X' },
]

// Shared layout for every outgoing email: dark header, element-colour bar, dark footer.
// `kicker` is the small line under the logo (e.g. "WEEKLY BRIEF · ISSUE #3 · 4 DEC 2026").
export function layout(inner: string, footer?: string, kicker?: string) {
  const social = SOCIAL.map(
    (x) =>
      `<a href="${x.url}" title="${x.title}" style="display:inline-block;width:30px;height:30px;line-height:30px;border-radius:15px;background:#1f2937;color:#e5e7eb;font-weight:bold;font-size:12px;text-decoration:none;margin:0 4px">${x.label}</a>`
  ).join('')
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="background:#0b0f14;padding:22px 28px 18px">
<div style="color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:-0.2px">HydroMet<span style="color:#a3e635">Insight</span></div>
${kicker ? `<div style="color:#9ca3af;font-size:12px;letter-spacing:0.5px;margin-top:6px">${kicker}</div>` : ''}
</td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:#84cc16;background-image:linear-gradient(90deg,#84cc16,#3b82f6,#c084fc,#d97706)">&nbsp;</td></tr>
<tr><td style="padding:26px 28px 14px;font-size:15px;line-height:1.6;color:#111827">${inner}</td></tr>
<tr><td style="background:#0b0f14;padding:20px 28px;text-align:center;font-size:12px;line-height:1.7;color:#9ca3af">
<div style="margin:0 0 10px">${social}</div>
${footer || ''}<a href="${SITE_URL}" style="color:#a3e635;text-decoration:none">hydrometinsight.com</a> · <a href="mailto:hello@hydrometinsight.com" style="color:#a3e635;text-decoration:none">hello@hydrometinsight.com</a>
</td></tr>
</table></td></tr></table></body></html>`
}

// Section header used inside newsletters ("TOP STORY", "MORE NEWS").
export function sectionHeader(label: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 14px"><tr>
<td style="font-size:12px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#4d7c0f;white-space:nowrap;padding-right:10px">${escapeHtml(label)}</td>
<td width="100%" style="border-bottom:2px solid #ecfccb;font-size:0;line-height:0">&nbsp;</td></tr></table>`
}

export function chip(label: string) {
  return `<span style="display:inline-block;font-size:10px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:#4d7c0f;background:#f7fee7;border:1px solid #d9f99d;padding:2px 8px;border-radius:999px">${escapeHtml(label)}</span>`
}

export function buttonHtml(label: string, url: string) {
  return `<a href="${url}" style="display:inline-block;background:#84cc16;color:#0b0f14;font-weight:bold;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px">${escapeHtml(label)}</a>`
}

export function unsubscribeUrl(token: string) {
  return `${SITE_URL}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`
}

export function unsubscribeHeaders(token: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${unsubscribeUrl(token)}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

export function confirmationEmail(token: string): Pick<EmailMessage, 'subject' | 'html' | 'text'> {
  const url = `${SITE_URL}/api/newsletter/confirm?token=${encodeURIComponent(token)}`
  return {
    subject: 'Confirm your HydroMetInsight newsletter subscription',
    html: layout(
      `<h1 style="font-size:22px;margin:0 0 12px">One click and you&rsquo;re in the solution &#9879;&#65039;</h1>
<p style="margin:0 0 18px">Thanks for signing up for the HydroMetInsight newsletter on hydrometallurgy, battery recycling, rare earths and critical minerals. Click the button to confirm your email address.</p>
<p style="margin:0 0 22px">${buttonHtml('Confirm subscription', url)}</p>
<p style="margin:0;font-size:13px;color:#6b7280">If you did not sign up, ignore this email and you will not be added to the list.</p>`
    ),
    text: `Please confirm your HydroMetInsight newsletter subscription:\n${url}\n\nIf you did not sign up, ignore this email.`,
  }
}

export function issueKicker(issue?: number, date = new Date()) {
  const d = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()
  return `WEEKLY BRIEF${issue ? ` · ISSUE #${issue}` : ''} · ${d}`
}

// Link in every campaign footer for readers who got the email forwarded; the newsletter page
// records signups from it as source "forwarded-email".
export const FORWARD_URL = `${SITE_URL}/newsletter?utm_source=newsletter&utm_medium=email&utm_campaign=forward`

// Builds the exact email a subscriber receives for a campaign.
export function renderCampaign(
  c: { subject: string; content: string; htmlContent?: string | null },
  token: string,
  opts: { issue?: number; date?: Date } = {}
) {
  const inner = c.htmlContent?.trim() ? c.htmlContent : textToHtml(c.content)
  return {
    subject: c.subject,
    html: layout(
      inner,
      `<div style="margin:0 0 10px;padding:10px 12px;border:1px solid #1f2937;border-radius:8px;color:#e5e7eb">Forwarded this email? <a href="${FORWARD_URL}" style="color:#a3e635;font-weight:bold;text-decoration:none">Get your own copy every Monday</a>${opts.issue ? ` &middot; <a href="${SITE_URL}/newsletter/${opts.issue}" style="color:#a3e635;text-decoration:none">View online</a>` : ''}</div>` +
        `You get this because you subscribed at hydrometinsight.com. <a href="${unsubscribeUrl(token)}" style="color:#a3e635;text-decoration:none">Unsubscribe</a><br>`,
      issueKicker(opts.issue, opts.date)
    ),
    text: `${c.content}\n\n--\nForwarded this email? Subscribe: ${FORWARD_URL}\nUnsubscribe: ${unsubscribeUrl(token)}`,
    headers: unsubscribeHeaders(token),
  }
}
