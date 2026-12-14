'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

type P = { id: string; name: string }
type D = { id: string; name: string; kind: string; projectId: string | null; updatedAt: string }

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function KindBadge({ kind }: { kind: string }) {
  return <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${kind === 'pid' ? 'bg-[#0c2a3a] text-sky-300' : 'bg-[#1d3a12] text-[#93D419]'}`}>{kind === 'pid' ? 'P&ID' : 'PFD'}</span>
}

export default function Drawings({ drawings, projects }: { drawings: D[]; projects: P[] }) {
  const router = useRouter()
  const pfds = drawings.filter((d) => d.kind === 'pfd')
  const [kind, setKind] = useState<'pfd' | 'pid'>('pfd')
  const [from, setFrom] = useState<'blank' | 'project' | 'pfd'>(projects.length ? 'project' : 'blank')
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [pfdId, setPfdId] = useState(pfds[0]?.id ?? '')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function create() {
    setBusy(true); setErr('')
    const r = await fetch('/api/hydrocore/drawings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, name, from, projectId, pfdId }),
    }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r || !r.ok || !j.id) { setErr(j.error || 'Could not create the drawing.'); setBusy(false); return }
    router.push(`/hydrocore/demo/d/${j.id}`)
  }
  async function remove(d: D) {
    if (!window.confirm(`Delete "${d.name}"? This cannot be undone.`)) return
    await fetch(`/api/hydrocore/drawings/${d.id}`, { method: 'DELETE' })
    router.refresh()
  }

  const fromOptions: { id: 'blank' | 'project' | 'pfd'; label: string; off?: boolean }[] = [
    { id: 'blank', label: 'Blank sheet' },
    { id: 'project', label: 'From a flowsheet project', off: projects.length === 0 },
    ...(kind === 'pid' ? [{ id: 'pfd' as const, label: 'From an existing PFD', off: pfds.length === 0 }] : []),
  ]
  const field = 'h-10 w-full rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm text-white focus:border-[#93D419] focus:outline-none'

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
        <h2 className="text-lg font-bold text-white">Your drawings</h2>
        <p className="mt-1 text-sm text-slate-400">Process flow diagrams and P&amp;IDs on A3 sheets. A PFD can be linked to a flowsheet project so its stream table reads the mass balance.</p>
        {drawings.length === 0 ? (
          <p className="mt-5 text-sm text-slate-400">No drawings yet. Create a PFD from one of your flowsheet projects, or start a blank sheet.</p>
        ) : (
          <ul className="mt-5 divide-y divide-[#1f2b45]">
            {drawings.map((d) => (
              <li key={d.id} className="flex items-center gap-3 py-3">
                <KindBadge kind={d.kind} />
                <Link href={`/hydrocore/demo/d/${d.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-100 hover:text-white">{d.name}</span>
                  <span className="block text-xs text-slate-500">
                    Edited {fmt(d.updatedAt)}
                    {d.projectId && projects.find((p) => p.id === d.projectId) ? ` · linked to ${projects.find((p) => p.id === d.projectId)!.name}` : ''}
                  </span>
                </Link>
                <Link href={`/hydrocore/demo/d/${d.id}`} className="h-8 rounded-md border border-[#1f2b45] px-3 text-xs font-semibold leading-8 text-slate-200 hover:bg-white/5">Open</Link>
                <button type="button" onClick={() => remove(d)} className="h-8 rounded-md px-2 text-xs text-slate-500 hover:text-red-300" aria-label={`Delete ${d.name}`}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="h-fit rounded-2xl border border-[#2c4a1c] bg-[#111c33] p-5 sm:p-6">
        <h2 className="text-lg font-bold text-white">New drawing</h2>
        <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Drawing type">
          {(['pfd', 'pid'] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); if (k === 'pfd' && from === 'pfd') setFrom('project') }}
              className={`rounded-lg border p-3 text-left ${kind === k ? 'border-[#93D419] bg-[#93D419]/10' : 'border-[#1f2b45] hover:border-slate-500'}`}>
              <div className="text-sm font-bold text-white">{k === 'pfd' ? 'PFD' : 'P&ID'}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">{k === 'pfd' ? 'Equipment, streams, stream table' : 'Valves, instruments, line numbers'}</div>
            </button>
          ))}
        </div>
        <label className="mt-4 block text-xs font-semibold text-slate-400">Name
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} placeholder={kind === 'pfd' ? 'e.g. Leach and SX – PFD' : 'e.g. SX area – P&ID'} className={`mt-1 ${field}`} />
        </label>
        <fieldset className="mt-4">
          <legend className="text-xs font-semibold text-slate-400">Start from</legend>
          <div className="mt-1 space-y-1.5">
            {fromOptions.map((o) => (
              <label key={o.id} className={`flex items-center gap-2 text-sm ${o.off ? 'text-slate-600' : 'text-slate-200'}`}>
                <input type="radio" name="from" disabled={o.off} checked={from === o.id} onChange={() => setFrom(o.id)} className="accent-[#93D419]" /> {o.label}
              </label>
            ))}
          </div>
        </fieldset>
        {from === 'project' && (
          <select aria-label="Flowsheet project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`mt-3 ${field}`}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {from === 'pfd' && (
          <select aria-label="PFD" value={pfdId} onChange={(e) => setPfdId(e.target.value)} className={`mt-3 ${field}`}>
            {pfds.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
        <button type="button" onClick={create} disabled={busy} className="mt-5 h-11 w-full rounded-lg bg-[#93D419] text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-60">
          {busy ? 'Creating…' : kind === 'pfd' ? 'Create PFD' : 'Create P&ID'}
        </button>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">Symbols follow ISO 10628 and ISA-5.1 in simplified form. Export to SVG, PNG or an A3 PDF.</p>
      </section>
    </div>
  )
}
