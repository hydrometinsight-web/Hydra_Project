'use client'

import { TEMPLATES } from '@/lib/hydrocore/templates'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { openDoc } from '@/lib/hydrocore/tabs'
import { COMMODITIES, STAGES, CAPACITY_UNITS, emptyInfo, type ProjectInfo } from '@/lib/hydrocore/projectInfo'

const field =
  'h-10 w-full rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none'
const label = 'mb-1.5 block text-xs font-semibold text-slate-300'

/** "+ New project" button that opens the project details dialog. */
export default function NewProjectButton({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    // Old links to #new open the dialog directly
    if (window.location.hash === '#new') setOpen(true)
  }, [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children || '+ New project'}
      </button>
      {open &&
        createPortal(
          <NewProjectDialog onClose={() => setOpen(false)} />,
          // Outside the sticky sidebar so it is not clipped under the page; inside the themed root
          document.querySelector('[data-hc-root]') || document.body,
        )}
    </>
  )
}

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [info, setInfo] = useState<ProjectInfo>(emptyInfo())
  const [components, setComponents] = useState<string[]>(['Cu', 'H2SO4'])
  const [add, setAdd] = useState('')
  const [template, setTemplate] = useState('blank')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const first = useRef<HTMLInputElement>(null)

  // Pre-fill from the user's settings: default commodity, hours and "Prepared by"
  useEffect(() => {
    let off = false
    fetch('/api/hydrocore/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const st = d?.settings
        if (off || !st) return
        setInfo((i) => ({
          ...i,
          preparedBy: i.preparedBy || st.name || '',
          hoursPerYear: st.defaultHours || i.hoursPerYear,
          commodity: i.commodity || st.defaultCommodity || '',
        }))
        const c = COMMODITIES.find((x) => x.id === st.defaultCommodity)
        if (c) setComponents((cur) => (cur.join() === 'Cu,H2SO4' ? c.components : cur))
      })
      .catch(() => {})
    return () => { off = true }
  }, [])

  useEffect(() => {
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [busy, onClose])

  const set = <K extends keyof ProjectInfo>(k: K, v: ProjectInfo[K]) => setInfo((i) => ({ ...i, [k]: v }))

  function pickCommodity(id: string) {
    set('commodity', id)
    const c = COMMODITIES.find((x) => x.id === id)
    if (c) setComponents(c.components)
  }

  function addComponent() {
    const v = add.trim().slice(0, 24)
    if (v && !components.includes(v) && components.length < 16) setComponents([...components, v])
    setAdd('')
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Give the project a name.')
      first.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    const res = await fetch('/api/hydrocore/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, template, info, components }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(data.error || 'Could not create the project.')
      setBusy(false)
      return
    }
    openDoc('p', data.id)
    onClose()
    router.refresh()
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm">
      <div
        className="flex min-h-full items-center justify-center p-4"
        onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
      >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="np-title"
        onSubmit={submit}
        className="relative w-full max-w-3xl rounded-2xl border border-[#1f2b45] bg-[#111c33] text-left shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-[#1f2b45] px-6 py-4">
          <div>
            <h2 id="np-title" className="text-lg font-bold text-white">New project</h2>
            <p className="mt-0.5 text-sm text-slate-400">Project details appear on the flowsheet and can be changed later under Project settings.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="ml-auto flex h-8 w-8 items-center justify-center rounded-md text-xl text-slate-400 hover:bg-white/10 hover:text-white">×</button>
        </div>

        <div className="grid gap-5 px-6 py-5">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-[11px] font-bold tracking-widest text-[#93D419]">PROJECT</legend>
            <div className="sm:col-span-2">
              <label htmlFor="np-name" className={label}>Project name <span className="text-[#93D419]">*</span></label>
              <input id="np-name" ref={first} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cu SX circuit, option 2" className={field} />
            </div>
            <div>
              <label htmlFor="np-client" className={label}>Client / company</label>
              <input id="np-client" value={info.client} maxLength={80} onChange={(e) => set('client', e.target.value)} placeholder="Owner or client" className={field} />
            </div>
            <div>
              <label htmlFor="np-prep" className={label}>Prepared by</label>
              <input id="np-prep" value={info.preparedBy} maxLength={60} onChange={(e) => set('preparedBy', e.target.value)} placeholder="Engineer" className={field} />
            </div>
            <div>
              <label htmlFor="np-site" className={label}>Site / plant</label>
              <input id="np-site" value={info.site} maxLength={80} onChange={(e) => set('site', e.target.value)} placeholder="Mine or plant name" className={field} />
            </div>
            <div className="grid grid-cols-[1fr_90px] gap-3">
              <div>
                <label htmlFor="np-country" className={label}>Country</label>
                <input id="np-country" value={info.country} maxLength={60} onChange={(e) => set('country', e.target.value)} className={field} />
              </div>
              <div>
                <label htmlFor="np-rev" className={label}>Revision</label>
                <input id="np-rev" value={info.revision} maxLength={12} onChange={(e) => set('revision', e.target.value)} className={field} />
              </div>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-[11px] font-bold tracking-widest text-[#93D419]">PROCESS &amp; DESIGN BASIS</legend>
            <div>
              <label htmlFor="np-comm" className={label}>Commodity / process</label>
              <select id="np-comm" value={info.commodity} onChange={(e) => pickCommodity(e.target.value)} className={field}>
                <option value="">Select…</option>
                {COMMODITIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="np-stage" className={label}>Project stage</label>
              <select id="np-stage" value={info.stage} onChange={(e) => set('stage', e.target.value)} className={field}>
                <option value="">Select…</option>
                {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="np-cap" className={label}>Design capacity</label>
              <div className="flex gap-2">
                <input
                  id="np-cap"
                  type="number"
                  min={0}
                  step="any"
                  value={info.capacity ?? ''}
                  onChange={(e) => set('capacity', e.target.value === '' ? null : Number(e.target.value))}
                  placeholder="e.g. 25000"
                  className={field.replace('w-full', 'min-w-0 flex-1')}
                />
                <select aria-label="Capacity unit" value={info.capacityUnit} onChange={(e) => set('capacityUnit', e.target.value)} className={field.replace('w-full', 'w-36 shrink-0')}>
                  {CAPACITY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="np-hrs" className={label}>Operating hours per year</label>
              <input id="np-hrs" type="number" min={1} max={8784} value={info.hoursPerYear} onChange={(e) => set('hoursPerYear', Number(e.target.value))} className={field} />
              <p className="mt-1 text-[11px] text-slate-500">
                {Math.round((info.hoursPerYear / 8760) * 1000) / 10}% availability
              </p>
            </div>
            <div className="sm:col-span-2">
              <span className={label}>Components tracked</span>
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#1f2b45] bg-[#0b1220] p-2">
                {components.map((c) => (
                  <span key={c} className="flex items-center gap-1 rounded-full border border-[#1f2b45] bg-[#111c33] py-0.5 pl-3 pr-1 text-sm text-white">
                    {c}
                    <button type="button" aria-label={`Remove ${c}`} disabled={components.length <= 1} onClick={() => setComponents(components.filter((x) => x !== c))} className="rounded-full px-1.5 text-slate-500 hover:text-red-300 disabled:opacity-30">×</button>
                  </span>
                ))}
                <input
                  value={add}
                  onChange={(e) => setAdd(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addComponent() } }}
                  onBlur={addComponent}
                  placeholder={components.length < 16 ? 'Add, e.g. Fe' : 'Max 16'}
                  disabled={components.length >= 12}
                  aria-label="Add component"
                  className="h-7 min-w-[110px] flex-1 bg-transparent px-1 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">Species carried in every stream (g/L and kg/h). Picking a commodity suggests a set; edit it freely.</p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="np-desc" className={label}>Description / scope</label>
              <textarea
                id="np-desc"
                value={info.description}
                maxLength={1000}
                rows={3}
                onChange={(e) => set('description', e.target.value)}
                placeholder="Purpose of the balance, feed basis, key assumptions…"
                className="w-full rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none"
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-[11px] font-bold tracking-widest text-[#93D419]">START FROM</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ['blank', 'Blank flowsheet', 'Empty canvas with the components above.'],
                ...TEMPLATES.map((t) => [t.id, t.title, `${t.text} Brings its own components.`]),
              ]).map(([v, t, d]) => (
                <label key={v} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${template === v ? 'border-[#93D419] bg-[#93D419]/5' : 'border-[#1f2b45] hover:bg-white/5'}`}>
                  <input type="radio" name="np-template" value={v} checked={template === v} onChange={() => setTemplate(v)} className="mt-1 accent-[#93D419]" />
                  <span>
                    <span className="block text-sm font-semibold text-white">{t}</span>
                    <span className="block text-xs text-slate-400">{d}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="flex items-center gap-3 border-t border-[#1f2b45] px-6 py-4">
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          <button type="button" onClick={onClose} disabled={busy} className="ml-auto h-10 rounded-lg px-4 text-sm font-semibold text-slate-300 hover:bg-white/5">Cancel</button>
          <button type="submit" disabled={busy} className="h-10 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-50">
            {busy ? 'Creating…' : 'Create project'}
          </button>
        </div>
      </form>
      </div>
    </div>
  )
}
