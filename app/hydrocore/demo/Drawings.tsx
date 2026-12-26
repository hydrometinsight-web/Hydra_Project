'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import DetailsFields, { field } from './calc/DetailsFields'
import { StartScreen, primary } from './calc/StartScreen'
import { openDrawing } from '@/lib/hydrocore/tabs'
import type { CalcInfo, Details } from '@/lib/hydrocore/calcInfo'

type P = { id: string; name: string }
type D = { id: string; name: string; kind: string; projectId: string | null; updatedAt: string }

/** Opening screen for PFDs and P&IDs. */
export default function Drawings({ drawings, projects, details }: { drawings: D[]; projects: P[]; details: CalcInfo }) {
  const router = useRouter()
  const pfds = drawings.filter((d) => d.kind === 'pfd')
  const [kind, setKind] = useState<'pfd' | 'pid'>('pfd')
  const [from, setFrom] = useState<'blank' | 'project' | 'pfd'>(projects.length ? 'project' : 'blank')
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [pfdId, setPfdId] = useState(pfds[0]?.id ?? '')
  const [d, setD] = useState<Details>({ ...details, name: `Drawing ${drawings.length + 1}` })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  // Drawings are edited in other tabs, so names and times are read again when this one comes back
  useEffect(() => { window.name = 'hc-drawings'; const f = () => router.refresh(); window.addEventListener('focus', f); return () => window.removeEventListener('focus', f) }, [router])

  async function create(e: React.FormEvent, close: () => void) {
    e.preventDefault()
    if (busy) return
    setBusy(true); setErr('')
    const r = await fetch('/api/hydrocore/drawings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, name: d.name, client: d.project, drawn: d.preparedBy, from, projectId, pfdId }),
    }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r || !r.ok || !j.id) { setErr(j.error || 'Could not create the drawing.'); setBusy(false); return }
    openDrawing(j.id)
    setBusy(false); close()
    router.refresh()
  }
  const fromOptions: { id: 'blank' | 'project' | 'pfd'; label: string; off?: boolean }[] = [
    { id: 'blank', label: 'Blank sheet' },
    { id: 'project', label: 'From a flowsheet', off: projects.length === 0 },
    ...(kind === 'pid' ? [{ id: 'pfd' as const, label: 'From an existing PFD', off: pfds.length === 0 }] : []),
  ]

  return (
    <StartScreen
      title="New drawing"
      newLabel="+ New drawing"
      listTitle="Saved drawings"
      empty="No drawings yet. Create a PFD from one of your flowsheets, or start with a blank sheet."
      items={drawings.map((x) => {
        const linked = x.projectId && projects.find((p) => p.id === x.projectId)
        return { id: x.id, name: x.name, sub: linked ? `Linked to ${linked.name}` : undefined, href: `/hydrocore/demo/d/${x.id}`, api: `/api/hydrocore/drawings/${x.id}`, at: x.updatedAt, tag: { text: x.kind === 'pid' ? 'P&ID' : 'PFD', blue: x.kind === 'pid' } }
      })}
      form={(close) => (
        <form onSubmit={(e) => create(e, close)} className="grid gap-5">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Drawing type">
            {(['pfd', 'pid'] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); if (k === 'pfd' && from === 'pfd') setFrom(projects.length ? 'project' : 'blank') }}
                className={`rounded-lg border p-3 text-left ${kind === k ? 'border-[#93D419] bg-[#93D419]/10' : 'border-[#1f2b45] hover:border-slate-500'}`}>
                <span className="block text-sm font-bold text-white">{k === 'pfd' ? 'PFD' : 'P&ID'}</span>
                <span className="mt-0.5 block text-xs text-slate-400">{k === 'pfd' ? 'Equipment and streams' : 'Valves and instruments'}</span>
              </button>
            ))}
          </div>
          <DetailsFields value={d} onChange={setD} fields={['project', 'preparedBy']} placeholder="e.g. Leach and SX" />
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-slate-300">Start from</legend>
            <div className="grid gap-2">
              {fromOptions.map((o) => (
                <label key={o.id} className={`flex items-center gap-2 text-sm ${o.off ? 'text-slate-500' : 'text-slate-200'}`}>
                  <input type="radio" name="from" disabled={o.off} checked={from === o.id} onChange={() => setFrom(o.id)} className="accent-[#93D419]" /> {o.label}
                </label>
              ))}
            </div>
            {from === 'project' && (
              <select aria-label="Flowsheet" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`mt-3 ${field}`}>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
            {from === 'pfd' && (
              <select aria-label="PFD" value={pfdId} onChange={(e) => setPfdId(e.target.value)} className={`mt-3 ${field}`}>
                {pfds.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
          </fieldset>
          {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
          <button type="submit" disabled={busy} className={primary}>{busy ? 'Opening…' : kind === 'pfd' ? 'Create PFD' : 'Create P&ID'}</button>
          <p className="text-xs leading-relaxed text-slate-400">Symbols follow ISO 10628 and ISA-5.1 in simplified form. Export to SVG, PNG or an A3 PDF.</p>
        </form>
      )}
    />
  )
}
