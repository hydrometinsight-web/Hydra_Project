'use client'

// Shared client helpers for newsletter campaign buttons (list and detail pages).

function token() {
  return typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null
}

async function post(url: string, body: unknown) {
  const t = token()
  if (!t) return { ok: false, data: { error: 'Please log in again' } as Record<string, any> }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify(body),
  })
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as Record<string, any> }
}

export async function exportCampaignPdf(campaignId: string) {
  const { ok, data } = await post('/api/admin/newsletter/export-pdf', { campaignId })
  if (ok && data.success && data.pdf) {
    const link = document.createElement('a')
    link.href = data.pdf
    link.download = data.filename || 'newsletter.pdf'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    return null
  }
  return data.error || 'Failed to generate PDF'
}

export async function sendTest(campaignId: string, testEmail: string) {
  const { ok, data } = await post('/api/admin/newsletter/send', { campaignId, testEmail })
  return { ok, message: ok ? data.message : data.error || 'Test send failed' }
}

export async function sendCampaign(campaignId: string) {
  const { ok, data } = await post('/api/admin/newsletter/send', { campaignId })
  return { ok, message: ok ? data.message : data.error || 'Sending failed' }
}
