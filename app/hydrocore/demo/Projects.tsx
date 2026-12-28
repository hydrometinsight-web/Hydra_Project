'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { openDoc } from '@/lib/hydrocore/tabs'
import { NewProjectDialog } from './NewProjectModal'
import DetailsFields from './calc/DetailsFields'
import { StartScreen, primary } from './calc/StartScreen'
import { TEMPLATES } from '@/lib/hydrocore/templates'
import { COMMODITIES, emptyInfo } from '@/lib/hydrocore/projectInfo'
import type { CalcInfo, Details } from '@/lib/hydrocore/calcInfo'

type P = { id: string; name: string; updatedAt: string }

/** Opening screen of the mass balance: one flowsheet per project. */
export default function Projects({ projects, details, hours }: { projects: P[]; details: CalcInfo; hours: number }) {
  const router = useRouter()
  const [d, setD] = useState<Details>({ ...details, name: `Mass balance ${projects.length + 1}` })
  const [template, setTemplate] = useState('blank')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [big, setBig] = useState(false) // the full project form, for capacity and components

  async function submit(e: React.FormEvent, close: () => void) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr('')
    const info = { ...emptyInfo(), client: d.project, site: d.site, commodity: d.commodity, preparedBy: d.preparedBy, description: d.note, hoursPerYear: hours }
    const components = COMMODITIES.find((c) => c.id === d.commodity)?.components ?? ['Cu', 'H2SO4']
    const r = await fetch('/api/hydrocore/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: d.name, template, info, components }) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r || !r.ok || !j.id) { setErr(j.error || 'Could not create the flowsheet. Please try again.'); setBusy(false); return }
    openDoc('p', j.id)
    setBusy(false); close()
    router.refresh()
  }

  return (
    <>
    {big && createPortal(<NewProjectDialog onClose={() => setBig(false)} />, document.querySelector('[data-hc-root]') || document.body)}
    <StartScreen
      title="New flowsheet"
      newLabel="+ New flowsheet"
      listTitle="Saved flowsheets"
      empty="No flowsheets yet. Start with the copper example to see how a balance closes, then change the numbers."
      items={projects.map((p) => ({ id: p.id, name: p.name, href: `/hydrocore/demo/p/${p.id}`, api: `/api/hydrocore/projects/${p.id}`, at: p.updatedAt }))}
      form={(close) => (
        <>
          <form onSubmit={(e) => submit(e, close)} className="grid gap-5">
            <DetailsFields value={d} onChange={setD} placeholder="e.g. Cu SX circuit, option 2" />
            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-slate-300">Start from</legend>
              <div className="grid gap-2">
                {[['blank', 'Blank flowsheet'], ...TEMPLATES.map((t) => [t.id, `${t.title}, example`])].map(([v, t]) => (
                  <label key={v} className="flex items-center gap-2 text-sm text-slate-200">
                    <input type="radio" name="template" checked={template === v} onChange={() => setTemplate(v)} className="accent-[#93D419]" /> {t}
                  </label>
                ))}
              </div>
            </fieldset>
            {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
            <button type="submit" disabled={busy} className={primary}>{busy ? 'Opening…' : 'Create flowsheet'}</button>
          </form>
          <button type="button" onClick={() => { close(); setBig(true) }} className="mt-2 h-10 w-full rounded-lg text-sm font-semibold text-slate-300 hover:bg-white/5 hover:text-white">Set capacity, stage and components too</button>
        </>
      )}
    />
    </>
  )
}
