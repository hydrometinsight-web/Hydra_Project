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

// Shared layout for every outgoing email.
export function layout(inner: string, footer?: string) {
  return `<!DOCTYPE html><html><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:#0b0f14;padding:18px 28px;color:#ffffff;font-size:18px;font-weight:bold">HydroMet<span style="color:#a3e635">Insight</span></td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">${inner}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.5">${
    footer || ''
  }HydroMetInsight · <a href="${SITE_URL}" style="color:#4d7c0f">hydrometinsight.com</a></td></tr>
</table></td></tr></table></body></html>`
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
      `<h1 style="font-size:20px;margin:0 0 14px">Please confirm your subscription</h1>
<p style="margin:0 0 18px">Thanks for signing up for the HydroMetInsight newsletter on hydrometallurgy, battery recycling, rare earths and critical minerals. Click the button to confirm your email address.</p>
<p style="margin:0 0 22px"><a href="${url}" style="display:inline-block;background:#65a30d;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold">Confirm subscription</a></p>
<p style="margin:0;font-size:13px;color:#6b7280">If you did not sign up, ignore this email and you will not be added to the list.</p>`
    ),
    text: `Please confirm your HydroMetInsight newsletter subscription:\n${url}\n\nIf you did not sign up, ignore this email.`,
  }
}

// Builds the exact email a subscriber receives for a campaign.
export function renderCampaign(c: { subject: string; content: string; htmlContent?: string | null }, token: string) {
  const inner = c.htmlContent?.trim() ? c.htmlContent : textToHtml(c.content)
  return {
    subject: c.subject,
    html: layout(
      inner,
      `You receive this because you subscribed to the HydroMetInsight newsletter. <a href="${unsubscribeUrl(token)}" style="color:#4d7c0f">Unsubscribe</a>.<br>`
    ),
    text: `${c.content}\n\n--\nUnsubscribe: ${unsubscribeUrl(token)}`,
    headers: unsubscribeHeaders(token),
  }
}
