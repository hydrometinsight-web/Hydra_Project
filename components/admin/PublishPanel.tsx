'use client'

// Publish mode (draft / now / scheduled) and the pre-publish checklist, shared by both news editors.

export type PublishMode = 'draft' | 'now' | 'schedule'

export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Body fields for the news API from the chosen mode. */
export function publishFields(mode: PublishMode, when: string) {
  if (mode === 'now') return { published: true, publishAt: null }
  if (mode === 'schedule' && when) return { published: false, publishAt: new Date(when).toISOString() }
  return { published: false, publishAt: null }
}

export function PublishControls({
  mode,
  setMode,
  when,
  setWhen,
}: {
  mode: PublishMode
  setMode: (m: PublishMode) => void
  when: string
  setWhen: (v: string) => void
}) {
  const opt = (m: PublishMode, label: string, hint: string) => (
    <label
      className={`flex-1 cursor-pointer rounded-lg border px-4 py-3 ${mode === m ? 'border-[#93D419] bg-lime-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
    >
      <input type="radio" name="publish-mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
      <span className="block text-sm font-semibold text-gray-900">{label}</span>
      <span className="block text-xs text-gray-500">{hint}</span>
    </label>
  )
  return (
    <fieldset>
      <legend className="block text-sm font-medium text-gray-700 mb-2">Publishing</legend>
      <div className="flex flex-col gap-2 sm:flex-row">
        {opt('draft', 'Save as draft', 'Not visible on the site')}
        {opt('now', 'Publish now', 'Goes live on save')}
        {opt('schedule', 'Schedule', 'Goes live at a set time')}
      </div>
      {mode === 'schedule' && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label htmlFor="publishAt" className="text-sm text-gray-700">Publish at</label>
          <input
            id="publishAt"
            type="datetime-local"
            value={when}
            min={toLocalInput(new Date())}
            onChange={(e) => setWhen(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            required
          />
          <span className="text-xs text-gray-500">Your local time ({Intl.DateTimeFormat().resolvedOptions().timeZone})</span>
        </div>
      )}
    </fieldset>
  )
}

type CheckInput = {
  title: string
  excerpt: string
  imageUrl: string
  content: string
  categoryId: string
  tagCount: number
  slug: string
}

export function runChecks(a: CheckInput) {
  const text = a.content || ''
  const internal = (text.match(/href="(https?:\/\/(www\.)?hydrometinsight\.com)?\/(haber|atlas|techinsight|events|conferences|hydrocore|category|tag)[^"]*"/g) || []).length
  const ex = a.excerpt.trim().length
  return [
    { ok: a.title.trim().length > 0 && a.title.trim().length <= 70, label: 'Title is 70 characters or fewer', detail: `${a.title.trim().length} characters` },
    { ok: ex >= 120 && ex <= 160, warn: ex > 0, label: 'Summary (meta description) is 120–160 characters', detail: `${ex} characters` },
    { ok: !!a.imageUrl.trim(), label: 'Cover image is set', detail: a.imageUrl ? 'set' : 'missing' },
    { ok: internal >= 2, label: 'At least 2 internal links', detail: `${internal} found` },
    { ok: /Sources?:/i.test(text), label: 'Sources listed at the end', detail: /Sources?:/i.test(text) ? 'found' : 'no "Sources:" line' },
    { ok: !!a.categoryId && a.tagCount > 0, label: 'Category and at least one tag', detail: `${a.categoryId ? 'category' : 'no category'} · ${a.tagCount} tag(s)` },
    { ok: a.slug.length > 0 && a.slug.length <= 80, label: 'Short, readable URL', detail: `${a.slug.length} characters` },
  ]
}

export function PrePublishCheck(props: CheckInput) {
  const checks = runChecks(props)
  const passed = checks.filter((c) => c.ok).length
  return (
    <section aria-label="Pre-publish check" className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">Pre-publish check</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${passed === checks.length ? 'bg-lime-100 text-lime-800' : 'bg-amber-100 text-amber-800'}`}>
          {passed}/{checks.length}
        </span>
      </div>
      <ul className="mt-2 space-y-1.5">
        {checks.map((c) => (
          <li key={c.label} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className={`flex h-4 w-4 flex-none items-center justify-center rounded-full text-[10px] font-bold text-white ${c.ok ? 'bg-lime-500' : 'bg-amber-400'}`}
            >
              {c.ok ? '✓' : '!'}
            </span>
            <span className={c.ok ? 'text-gray-700' : 'text-gray-900'}>{c.label}</span>
            <span className="ml-auto text-xs text-gray-500">{c.detail}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-gray-500">Warnings do not block publishing.</p>
    </section>
  )
}
