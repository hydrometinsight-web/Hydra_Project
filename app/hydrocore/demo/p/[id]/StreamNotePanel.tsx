'use client'

// Which figures of a stream stand next to its line.
import type { DENS } from '@/lib/hydrocore/balance'
import type { StreamResult } from '@/lib/hydrocore/flowsheet'
import { NOTE_ITEMS, NOTE_PARTS, noteValue, type NoteUnits, type StreamNote } from '@/lib/hydrocore/streamNote'

export function StreamNotePanel({ note, ph, components, dens, fmt, others, onChange, onAll, onNone }: {
  note?: StreamNote; ph?: StreamResult['ph']; components: string[]; dens: typeof DENS; fmt: NoteUnits; others: number
  onChange: (n: StreamNote | undefined) => void; onAll: () => void; onNone: () => void
}) {
  const n: StreamNote = note ?? { show: [] }, val = (k: string) => (ph ? noteValue(k, ph, components, dens, fmt) : undefined)
  const put = (q: StreamNote) => onChange(q.show.length || q.text ? q : undefined)
  const flip = (k: string) => put({ ...n, show: n.show.includes(k) ? n.show.filter((x) => x !== k) : [...n.show, k] })
  const items = NOTE_ITEMS.filter((q) => n.show.includes(q.k) || val(q.k) !== undefined), mine = components.filter((c) => NOTE_PARTS.some(([p]) => n.show.includes(`${p}:${c}`) || val(`${p}:${c}`) !== undefined))
  const cls = (on: boolean) => `rounded-md border px-2 py-1 text-left text-xs ${on ? 'border-[#93D419] bg-[#93D419]/10 text-white' : 'border-[#1f2b45] text-slate-300 hover:bg-white/5'}`
  const link = 'text-xs text-slate-400 underline hover:text-white'
  return (
    <section aria-label="Show on the line" className="flex flex-col gap-3 rounded-lg border border-[#1f2b45] p-3">
      <div><h3 className="text-xs font-semibold text-slate-200">Show on the line</h3><p className="mt-0.5 text-[11px] leading-snug text-slate-500">Click what the box next to this line shows. Drag the box on the drawing to move it.</p></div>
      {items.length > 0 && <div className="flex flex-wrap gap-1.5">{items.map((q) => <button key={q.k} type="button" aria-pressed={n.show.includes(q.k)} onClick={() => flip(q.k)} className={cls(n.show.includes(q.k))}>{q.label} <span className="font-mono text-slate-400">{val(q.k) ?? '–'}</span></button>)}</div>}
      {mine.length > 0 && (
        <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-center gap-1.5">
          <span />{NOTE_PARTS.map(([p, t]) => { const all = mine.filter((c) => val(`${p}:${c}`) !== undefined).map((c) => `${p}:${c}`), on = all.length > 0 && all.every((k) => n.show.includes(k)); return <button key={p} type="button" disabled={!all.length} title={on ? `Hide all ${t}` : `Show all ${t}`} onClick={() => put({ ...n, show: on ? n.show.filter((k) => !all.includes(k)) : Array.from(new Set([...n.show, ...all])) })} className="text-left text-[11px] text-slate-400 underline hover:text-white disabled:no-underline disabled:opacity-50">{p === 'kg' ? fmt.U.massUnit : t}</button> })}
          {mine.map((c) => [<span key={c} className="pr-1 text-xs font-semibold text-slate-200">{c}</span>, ...NOTE_PARTS.map(([p]) => { const k = `${p}:${c}`, v = val(k), on = n.show.includes(k); return v === undefined && !on ? <span key={k} className="px-2 text-xs text-slate-500">–</span> : <button key={k} type="button" aria-label={`${c} ${p === 'gl' ? 'g/L' : p === 'kg' ? 'mass flow' : '% in solids'}`} aria-pressed={on} onClick={() => flip(k)} className={`${cls(on)} truncate font-mono`}>{v?.replace(/ .*/, '') ?? '–'}</button> })])}
        </div>
      )}
      {!ph && <p className="text-[11px] text-slate-500">The figures appear when the balance closes.</p>}
      <label className="flex flex-col gap-1 text-xs text-slate-400">Your own text
        <textarea rows={2} maxLength={160} value={n.text ?? ''} placeholder="For example: DN50, 24 h/day" onChange={(e) => { const { text: _, ...rest } = n; put(e.target.value ? { ...rest, text: e.target.value } : rest) }} className="resize-y rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 py-1.5 text-xs text-white focus:border-[#93D419] focus:outline-none" />
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {n.show.length > 0 && <button type="button" onClick={onAll} className={link}>Show the same on every line</button>}
        {n.at && <button type="button" onClick={() => { const { at: _, ...rest } = n; onChange(rest) }} className={link}>Place it for me</button>}
        {note && <button type="button" onClick={() => onChange(undefined)} className={link}>Remove this box</button>}
        {others > 0 && <button type="button" onClick={onNone} className={link}>Remove all boxes</button>}
      </div>
    </section>
  )
}
