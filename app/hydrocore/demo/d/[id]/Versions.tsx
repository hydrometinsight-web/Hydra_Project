'use client'

// Earlier versions of the drawing. Going back is safe: the current state is kept as a version first.
import { useCallback, useEffect, useState } from 'react'
import { sanitizeDoc, type DrawingDoc, type DrawingKind } from '@/lib/hydrocore/drawingModel'
import { Btn, inputCls, thinScroll } from './ui'

type V = { id: string; name: string; label: string | null; createdAt: string; sheets: number; items: number; lines: number; revs: string }
const when = (s: string) => new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Versions({ id, kind, save, onOpen, onClose }: { id: string; kind: DrawingKind; save: () => Promise<boolean>; onOpen: (d: DrawingDoc, text: string) => void; onClose: () => void }) {
  const [list, setList] = useState<V[] | null>(null)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const api = `/api/hydrocore/drawings/${id}/versions`
  const load = useCallback(async () => {
    const r = await fetch(api).catch(() => null), j = r?.ok ? await r.json() : null
    if (j) setList(j.versions); else { setList([]); setMsg('The versions could not be loaded. Check your connection.') }
  }, [api])
  useEffect(() => { void load() }, [load])
  const keep = async (name: string) => {
    if (!(await save())) return 'Could not save the drawing. Check your connection.'
    const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label: name }) }).catch(() => null)
    return r?.ok ? '' : ((await r?.json().catch(() => null))?.error ?? 'Could not keep this version.')
  }
  const back = async (v: V) => {
    setBusy(v.id); setMsg('')
    const r = await fetch(`${api}?v=${v.id}`).catch(() => null), j = r?.ok ? await r.json() : null, d = sanitizeDoc(j?.version?.data, kind)
    const err = d ? await keep(`Before going back to ${when(v.createdAt)}`) : 'This version could not be opened.'
    setBusy('')
    if (err) { setMsg(err); return }
    onOpen(d!, `The version of ${when(v.createdAt)} is open. What you had before is in the version history.`)
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onPointerDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div role="dialog" aria-label="Version history" className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-xl border border-[#2a3a5c] bg-[#111c33] shadow-2xl" onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onClose(); e.stopPropagation() }}>
        <div className="flex items-center justify-between px-5 pb-1 pt-4"><div className="text-sm font-bold text-white">Version history</div><button type="button" aria-label="Close" onClick={onClose} className="h-7 w-7 rounded-md text-base text-slate-300 hover:bg-white/10">×</button></div>
        <p className="px-5 text-[11px] leading-relaxed text-slate-400">While you work, the drawing is kept about every ten minutes, 30 copies back. Versions you name yourself stay separately, up to 20.</p>
        <form className="flex gap-2 px-5 py-3" onSubmit={async (e) => { e.preventDefault(); if (!label.trim()) { setMsg('Give the version a name.'); return } setBusy('new'); const err = await keep(label.trim()); setBusy(''); setMsg(err || 'Kept.'); if (!err) { setLabel(''); void load() } }}>
          <input autoFocus aria-label="Name of this version" value={label} onChange={(e) => setLabel(e.target.value.slice(0, 60))} placeholder="Keep the drawing as it is now, e.g. Issued for review" className={inputCls} />
          <button type="submit" disabled={!!busy} className="h-8 shrink-0 rounded-md bg-[#93D419] px-4 text-xs font-semibold text-[#0b1220] hover:brightness-110 disabled:opacity-40">{busy === 'new' ? 'Keeping…' : 'Keep'}</button>
        </form>
        {msg && <p role="status" className="px-5 pb-2 text-xs text-slate-200">{msg}</p>}
        <ul className="min-h-0 flex-1 divide-y divide-[#1f2b45] overflow-y-auto border-t border-[#1f2b45]" style={thinScroll}>
          {list === null && <li className="px-5 py-6 text-center text-xs text-slate-400">Loading…</li>}
          {list?.length === 0 && !msg && <li className="px-5 py-6 text-center text-xs text-slate-400">No earlier versions yet. The first one is kept with your next change.</li>}
          {list?.map((v) => (
            <li key={v.id} className="flex items-center gap-3 px-5 py-2.5 text-xs">
              <div className="min-w-0 flex-1"><div className="truncate font-semibold text-white">{v.label ?? when(v.createdAt)}</div><div className="truncate text-[11px] text-slate-400">{v.label ? `${when(v.createdAt)} · ` : ''}{v.revs ? `Rev ${v.revs} · ` : ''}{v.sheets} {v.sheets === 1 ? 'sheet' : 'sheets'}, {v.items} symbols, {v.lines} lines</div></div>
              <div className="flex w-32 shrink-0"><Btn disabled={!!busy} onClick={() => { void back(v) }}>{busy === v.id ? 'Opening…' : 'Go back to this'}</Btn></div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
