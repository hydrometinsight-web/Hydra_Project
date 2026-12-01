'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

export interface CampaignDraft {
  subject: string
  content: string
  htmlContent: string
}

const htmlToText = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(br|\/p|\/div|\/h\d|\/tr|\/li)>/gi, '\n')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

// Shared editor for new and existing campaigns, with a live preview of the real email.
export default function CampaignEditor({
  initial,
  campaignId,
}: {
  initial?: CampaignDraft
  campaignId?: string
}) {
  const router = useRouter()
  const [form, setForm] = useState<CampaignDraft>(initial || { subject: '', content: '', htmlContent: '' })
  const [mode, setMode] = useState<'text' | 'html'>(initial?.htmlContent ? 'html' : 'text')
  const [preview, setPreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [dirty, setDirty] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const token = () => localStorage.getItem('adminToken') || ''

  useEffect(() => {
    if (initial) setForm(initial)
  }, [initial])

  // Debounced live preview
  useEffect(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const res = await fetch('/api/admin/newsletter/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ ...form, htmlContent: mode === 'html' ? form.htmlContent : '' }),
      }).catch(() => null)
      if (res?.ok) setPreview((await res.json()).html)
    }, 400)
    return () => clearTimeout(timer.current)
  }, [form, mode])

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const set = (k: keyof CampaignDraft, v: string) => {
    setForm((f) => ({ ...f, [k]: v }))
    setDirty(true)
  }

  async function insertLatest() {
    const n = Number(prompt('How many of the latest published articles?', '5') || 0)
    if (!n) return
    const res = await fetch(`/api/admin/newsletter/latest-news?limit=${n}`, { headers: { Authorization: `Bearer ${token()}` } })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.count) return setNotice({ ok: false, text: data.error || 'No published articles found' })
    setMode('html')
    setForm((f) => ({
      ...f,
      htmlContent: `${f.htmlContent ? f.htmlContent + '\n' : '<h1 style="font-size:22px;margin:0 0 16px">This week in hydrometallurgy</h1>\n<p style="margin:0 0 20px">Hello! Here are the latest stories from HydroMetInsight.</p>\n'}${data.html}`,
      content: f.content ? `${f.content}\n\n${data.text}` : `This week in hydrometallurgy\n\n${data.text}`,
    }))
    setDirty(true)
    setNotice({ ok: true, text: `Inserted ${data.count} articles` })
  }

  async function save(e: React.FormEvent, thenView = false) {
    e.preventDefault()
    const body = {
      subject: form.subject,
      htmlContent: mode === 'html' ? form.htmlContent : '',
      content: form.content.trim() || (mode === 'html' ? htmlToText(form.htmlContent) : ''),
    }
    if (!body.subject.trim() || !body.content) return setNotice({ ok: false, text: 'Subject and content are required' })
    setSaving(true)
    setNotice(null)
    const res = await fetch(campaignId ? `/api/admin/newsletter/campaigns/${campaignId}` : '/api/admin/newsletter/campaigns', {
      method: campaignId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) return setNotice({ ok: false, text: data.error || 'Save failed' })
    setDirty(false)
    const id = campaignId || data.id
    if (thenView && id) router.push(`/admin/newsletter/${id}`)
    else if (!campaignId && id) router.replace(`/admin/newsletter/${id}/edit`)
    else setNotice({ ok: true, text: 'Saved' })
  }

  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#93D419] focus:border-transparent'
  const subjLen = form.subject.length

  return (
    <form onSubmit={(e) => save(e)} className="grid gap-6 xl:grid-cols-2">
      <div className="bg-white rounded-lg shadow-md p-6 space-y-5">
        <div>
          <label htmlFor="subject" className="block text-sm font-medium text-gray-700 mb-1">Subject *</label>
          <input id="subject" value={form.subject} onChange={(e) => set('subject', e.target.value)} maxLength={200} className={input} placeholder="e.g. Black mass prices, Africa's rare earth mines and more" />
          <p className={`mt-1 text-xs ${subjLen > 70 ? 'text-amber-600' : 'text-gray-500'}`}>
            {subjLen}/70 characters{subjLen > 70 ? ': long subjects get cut off on phones' : ''}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="block text-sm font-medium text-gray-700">Body</span>
            <div className="flex rounded-md border border-gray-300 overflow-hidden text-xs">
              {(['text', 'html'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={`px-3 py-1 ${mode === m ? 'bg-[#93D419] font-semibold' : 'bg-white text-gray-600'}`}>
                  {m === 'text' ? 'Simple text' : 'HTML'}
                </button>
              ))}
            </div>
          </div>
          {mode === 'html' ? (
            <textarea rows={18} value={form.htmlContent} onChange={(e) => set('htmlContent', e.target.value)} className={`${input} font-mono text-xs`} placeholder="<h1>…</h1><p>…</p>" />
          ) : (
            <textarea rows={14} value={form.content} onChange={(e) => set('content', e.target.value)} className={input} placeholder={'Write your newsletter here.\n\nBlank lines start a new paragraph.'} />
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={insertLatest} className="px-3 py-1.5 rounded-md text-sm border border-[#93D419] hover:bg-[#93D419]/20">
              + Insert latest articles
            </button>
          </div>
        </div>

        {mode === 'html' && (
          <div>
            <label htmlFor="content" className="block text-sm font-medium text-gray-700 mb-1">Plain-text version</label>
            <textarea id="content" rows={5} value={form.content} onChange={(e) => set('content', e.target.value)} className={`${input} text-sm`} placeholder="Leave empty to generate it from the HTML" />
            <p className="mt-1 text-xs text-gray-500">Used by email apps that do not show HTML. Left empty, it is generated automatically.</p>
          </div>
        )}

        {notice && (
          <div className={`px-4 py-2 rounded-md text-sm ${notice.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>{notice.text}</div>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={saving} className="bg-[#93D419] text-gray-900 px-5 py-2 rounded-lg hover:bg-[#7fb315] font-semibold disabled:opacity-50">
            {saving ? 'Saving…' : campaignId ? 'Save changes' : 'Save draft'}
          </button>
          <button type="button" disabled={saving} onClick={(e) => save(e as unknown as React.FormEvent, true)} className="border border-gray-300 px-5 py-2 rounded-lg hover:bg-gray-50 font-semibold disabled:opacity-50">
            Save &amp; review
          </button>
          <button
            type="button"
            onClick={() => {
              if (!dirty || confirm('Leave without saving your changes?')) router.push(campaignId ? `/admin/newsletter/${campaignId}` : '/admin/newsletter')
            }}
            className="px-5 py-2 rounded-lg text-gray-600 hover:bg-gray-100"
          >
            Cancel
          </button>
          {dirty && <span className="self-center text-xs text-amber-600">Unsaved changes</span>}
        </div>
      </div>

      <div className="xl:sticky xl:top-4 self-start">
        <p className="text-xs text-gray-500 mb-2">Live preview: what subscribers will receive</p>
        <iframe title="Live preview" srcDoc={preview} sandbox="" className="w-full h-[80vh] border border-gray-200 rounded-lg bg-white" />
      </div>
    </form>
  )
}
