'use client'

import { useEffect, useMemo, useState } from 'react'
import type { DItem, DrawingDoc, DrawingKind, PropKey } from '@/lib/hydrocore/drawingModel'
import { NONE, type Issue, type Sel } from '@/lib/hydrocore/drawingOps'
import { allLists, balance, checkAll, compareDocs, type Balance, type Diff, type MoreId } from '@/lib/hydrocore/drawingPlus'
import { toXlsx } from '@/lib/hydrocore/xlsx'
import { ToolBtn, inputCls, thinScroll } from './ui'

export type PanelTab = MoreId | 'check' | 'balance' | 'compare'
const DOT = { error: 'bg-red-400', warn: 'bg-amber-400', info: 'bg-sky-400' }
const WORD = { error: 'Error', warn: 'Warning', info: 'Note' }

// The same note about several places is shown once and opens into its places.
type Group = { text: string; note?: string; level: Issue['level']; list: Issue[] }
const SAME: [RegExp, (n: number, sum: number) => string][] = [
  [/^Connector .* is not linked to a sheet$/, (n) => `${n} connectors are not linked to a sheet`],
  [/^\d+ process lines? (has|have) no line number$/, (_, s) => `${s} process lines have no line number`],
  [/^\d+ interlocks? (has|have) no action written$/, (_, s) => `${s} interlocks have no action written`],
  [/ is fed straight from /, (n) => `${n} filter presses have no buffer tank in front`],
  [/^Title block: /, (n) => `Title block is not complete on ${n} sheets`],
]
function grouped(issues: Issue[]): Group[] {
  const out: Group[] = [], at = new Map<number, Group>()
  for (const i of issues) {
    const k = i.level === 'info' ? SAME.findIndex(([re]) => re.test(i.text)) : -1, g = at.get(k)
    if (k >= 0 && g) { g.list.push(i); continue }
    const n: Group = { text: i.text, note: i.note, level: i.level, list: [i] }
    out.push(n)
    if (k >= 0) at.set(k, n)
  }
  at.forEach((g, k) => { if (g.list.length > 1) g.text = SAME[k][1](g.list.length, g.list.reduce((s, x) => s + (parseInt(x.text) || 0), 0)) })
  return out
}

// Going to another sheet mounts the panel again: search and open note stay as they were
let left: { tab: PanelTab | ''; q: string; openAt: number; mine: boolean } = { tab: '', q: '', openAt: -1, mine: false }

/** Lists and drawing check, docked under the sheet so a row can be found on the drawing. */
export default function ListsPanel({ sheetId, doc, kind, tab, onTab, onClose, onShow, onItem, fileBase, download, height, onHeight, others, loadDoc, onPlace }: {
  others: { id: string; name: string }[]; loadDoc: (id: string) => Promise<DrawingDoc | null>; onPlace: (i: DItem) => void
  sheetId: string; height: number; onHeight: (h: number) => void
  doc: DrawingDoc; kind: DrawingKind; tab: PanelTab; onTab: (t: PanelTab) => void; onClose: () => void
  onShow: (sheet: string, sel: Sel) => void; onItem: (sheet: string, id: string, p: Partial<DItem>) => void
  fileBase: string; download: (b: Blob, name: string) => void
}) {
  const all = useMemo(() => allLists(doc.sheets).filter((l) => (kind === 'pfd' ? !['valves', 'instruments', 'interlocks'].includes(l.id) || l.rows.length > 0 : l.id !== 'streams' || l.rows.length > 0)), [doc.sheets, kind])
  const issues = useMemo(() => checkAll(doc, kind), [doc, kind])
  const bal = useMemo(() => (kind === 'pfd' ? doc.sheets.flatMap(balance) : []), [doc.sheets, kind])
  const sname = (id: string) => doc.sheets.find((s) => s.id === id)?.name ?? ''
  const cur = all.find((l) => l.id === tab), groups = useMemo(() => grouped(issues), [issues])
  const [mine, setMine] = useState(() => left.mine)
  const [q, setQ] = useState(() => (left.tab === tab ? left.q : '')), [openAt, setOpenAt] = useState(() => (left.tab === tab ? left.openAt : -1))
  useEffect(() => { if (left.tab !== tab) { setQ(''); setOpenAt(-1) } }, [tab])
  useEffect(() => { left = { tab, q, openAt, mine } }, [tab, q, openAt, mine])
  const ql = q.trim().toLowerCase(), scoped = cur ? (mine ? cur.rows.filter((r) => r.sheet === sheetId) : cur.rows) : [], rows = ql ? scoped.filter((r) => r.cells.some((c) => c.toLowerCase().includes(ql))) : scoped
  const item = (sheet: string, id: string) => doc.sheets.find((s) => s.id === sheet)?.items.find((i) => i.id === id)
  const save = (sheet: string, id: string, key: PropKey | 'tag' | 'text', v: string) => {
    const it = item(sheet, id)
    if (!it) return
    const t = v.trim()
    if (key === 'tag') { if (t !== it.tag) onItem(sheet, id, { tag: t.slice(0, 40) }) }
    else if (key === 'text') { if (t !== (it.text ?? '')) onItem(sheet, id, { text: t.slice(0, 120) || undefined }) }
    else if (t !== (it.props?.[key] ?? '')) { const p = { ...it.props, [key]: t.slice(0, 160) }; if (!t) delete p[key]; onItem(sheet, id, { props: Object.keys(p).length ? p : undefined }) }
  }
  const excel = () => download(new Blob([toXlsx([...all.map((l) => ({ name: l.title, head: l.head, rows: l.rows.map((r) => r.cells) })), ...(bal.length ? [{ name: 'Balance', head: ['Around', 'In, kg/h', 'Out, kg/h', 'Difference, %', 'Result', 'Components in → out', 'Sheet'], rows: bal.map((b) => [b.name, b.in ? String(b.in) : '', b.out ? String(b.out) : '', b.state === 'wait' ? '' : b.diff.toFixed(2), b.note, b.comps, sname(b.sheet)]) }] : []), { name: 'Check', head: ['Level', 'Finding', 'Detail', 'Sheet'], rows: issues.map((i) => [WORD[i.level], i.text, i.note ?? '', doc.sheets.find((s) => s.id === i.sheet)?.name ?? '']) }]) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${fileBase}_lists.xlsx`)
  return (
    <div className="relative flex min-h-[120px] flex-col border-t border-[#2a3a5c] bg-[#111c33]" style={{ height, flexShrink: 0 }}>
      <div role="separator" aria-orientation="horizontal" aria-label="Height of the lists" aria-valuenow={height} tabIndex={0} title="Drag to change the height"
        className="absolute -top-1 left-0 right-0 z-10 flex h-2.5 cursor-row-resize touch-none justify-center focus:outline-none [&:focus-visible>span]:bg-[#93D419] [&:hover>span]:bg-[#93D419]"
        onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); onHeight(height + (e.key === 'ArrowUp' ? 20 : -20)) } }}
        onPointerDown={(e) => { const el = e.currentTarget, y0 = e.clientY; e.preventDefault(); el.setPointerCapture(e.pointerId); const mv = (q: PointerEvent) => onHeight(height + y0 - q.clientY), up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up) }}><span className="mt-0.5 h-1 w-10 rounded-full bg-slate-600" /></div>
      <div className="flex flex-wrap items-center gap-1 border-b border-[#1f2b45] px-2 py-1.5 text-xs">
        {all.map((l) => <ToolBtn key={l.id} on={tab === l.id} onClick={() => onTab(l.id)}>{l.title} {l.rows.length}</ToolBtn>)}
        <span aria-hidden="true" className="mx-1 h-5 w-px bg-[#1f2b45]" />
        {kind === 'pfd' && <ToolBtn on={tab === 'balance'} onClick={() => onTab('balance')} title="Mass in and out of each unit, from the stream data">Balance</ToolBtn>}
        <ToolBtn on={tab === 'compare'} onClick={() => onTab('compare')} title={`Compare the equipment with a ${kind === 'pfd' ? 'P&ID' : 'PFD'}`}>Compare with {kind === 'pfd' ? 'P&ID' : 'PFD'}</ToolBtn>
        <ToolBtn on={tab === 'check'} onClick={() => onTab('check')}>Check{groups.length ? ` ${groups.length}` : ''}</ToolBtn>
        <span className="ml-auto" />{cur && cur.rows.length > 8 && <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQ(''); e.stopPropagation() }} placeholder={`Search ${cur.title.toLowerCase()}…`} aria-label="Search this list" className={`${inputCls} !h-7 !w-36`} />}<ToolBtn accent onClick={excel} title="Export all lists and the check to one Excel workbook">Excel</ToolBtn>
        <button type="button" onClick={() => { left = { tab: '', q: '', openAt: -1, mine: false }; onClose() }} aria-label="Close the lists" className="h-7 w-7 rounded-md text-base text-slate-300 hover:bg-white/10">×</button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto" style={thinScroll}>
        {cur ? (
          <table className="w-full text-left text-xs">
            <thead><tr className="text-slate-400">{cur.head.map((h) => <th key={h} className="sticky top-0 whitespace-nowrap bg-[#111c33] px-2.5 py-2 font-semibold">{h}</th>)}<th className="sticky top-0 bg-[#111c33]" /></tr></thead>
            <tbody>
              {rows.map((r, k0) => (
                <tr key={`${r.sheet}:${r.id}:${k0}`} className="border-t border-[#1f2b45] hover:bg-white/5">
                  {r.cells.map((c, i) => { const k = r.edit[i]; return <td key={i} className="px-1 py-0.5">{k ? <input aria-label={`${cur.head[i]} of ${r.cells[0] || 'untagged'}`} key={c} defaultValue={c} onBlur={(e) => save(r.sheet, r.id, k, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} className={`h-7 w-full min-w-[80px] rounded border border-transparent bg-transparent px-1.5 text-white hover:border-[#1f2b45] focus:border-[#93D419] focus:outline-none ${i === 0 ? 'font-bold' : ''}`} /> : <span className={`block whitespace-nowrap px-1.5 ${i === 0 ? 'font-bold text-white' : 'text-slate-300'}`}>{c || '–'}</span>}</td> })}
                  <td className="px-2 text-right"><button type="button" onClick={() => onShow(r.sheet, r.kind === 'item' ? { ...NONE, items: [r.id] } : { ...NONE, lines: [r.id] })} className="font-semibold text-[#93D419] hover:underline">Show</button></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={10} className="px-3 py-6 text-center text-slate-400">{ql ? `Nothing found for “${q.trim()}”.` : 'Nothing on the drawing for this list yet.'}</td></tr>}
            </tbody>
          </table>
        ) : tab === 'balance' ? <BalanceTable rows={bal} sname={sname} onShow={onShow} /> : tab === 'compare' ? <Compare doc={doc} kind={kind} others={others} loadDoc={loadDoc} onShow={onShow} onPlace={onPlace} sname={sname} /> : (
          <ul className="divide-y divide-[#1f2b45]">
            {groups.map((g, k) => { const many = g.list.length > 1, on = openAt === k; return (
              <li key={k}><button type="button" aria-expanded={many ? on : undefined} onClick={() => (many ? setOpenAt(on ? -1 : k) : onShow(g.list[0].sheet, g.list[0].sel))} className="flex w-full items-start gap-3 px-3 py-2 text-left text-xs hover:bg-white/5">
                <span aria-hidden="true" className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[g.level]}`} /><span className="w-14 shrink-0 text-slate-400">{WORD[g.level]}</span>
                <span className="min-w-0 flex-1"><b className="font-semibold text-white">{g.text}</b>{g.note && <span className="ml-2 text-slate-400">{g.note}</span>}</span>
                {many ? <span className="shrink-0 font-semibold text-[#93D419]">{on ? 'Close' : `Show all ${g.list.length}`}</span> : <span className="shrink-0 text-slate-400">{sname(g.list[0].sheet)}</span>}
              </button>
              {many && on && <ul className="pb-2">{g.list.map((i, j) => <li key={j}><button type="button" onClick={() => onShow(i.sheet, i.sel)} className="flex w-full items-center gap-3 py-1.5 pl-[106px] pr-3 text-left text-xs text-slate-300 hover:bg-white/5 hover:text-white"><span className="min-w-0 flex-1">{i.text}</span><span className="shrink-0 text-slate-400">{sname(i.sheet)}</span></button></li>)}</ul>}</li>
            ) })}
            {!issues.length && <li className="px-3 py-6 text-center text-xs text-slate-300">No findings. Tags, line ends, control valves and sheet links are in order.</li>}
          </ul>
        )}
      </div>
      {cur && (doc.sheets.length > 1 || cur.hint) && <div className="flex items-center gap-3 border-t border-[#1f2b45] px-3 py-1 text-[11px] text-slate-400">
        {doc.sheets.length > 1 && <span role="group" aria-label="Which sheets" className="flex shrink-0 rounded-md border border-[#1f2b45] p-0.5">{([[false, `All sheets ${cur.rows.length}`], [true, `This sheet ${cur.rows.filter((r) => r.sheet === sheetId).length}`]] as [boolean, string][]).map(([v, t]) => <button key={t} type="button" aria-pressed={mine === v} onClick={() => setMine(v)} className={`rounded px-2 py-0.5 font-semibold ${mine === v ? 'bg-[#1a2744] text-[#93D419]' : 'text-slate-300 hover:text-white'}`}>{t}</button>)}</span>}
        {cur.hint && <span className="min-w-0 truncate">{cur.hint}</span>}
      </div>}
      {tab === 'balance' && <p className="border-t border-[#1f2b45] px-3 py-1.5 text-[11px] text-slate-400">Total mass has to match. Single metals may differ, because reactions move them between streams. Units joined without a stream number are taken together. Utilities are left out.</p>}
      {tab === 'check' && <p className="border-t border-[#1f2b45] px-3 py-1.5 text-[11px] text-slate-400">The check looks at drawing rules only. It does not replace an engineering or safety review.</p>}
    </div>
  )
}

const n2 = (v: number) => v.toLocaleString('en-GB', { maximumFractionDigits: 2 })
function BalanceTable({ rows, sname, onShow }: { rows: Balance[]; sname: (id: string) => string; onShow: (sheet: string, sel: Sel) => void }) {
  const dot = { ok: 'bg-[#93D419]', off: 'bg-amber-400', wait: 'bg-slate-500' }, th = 'sticky top-0 whitespace-nowrap bg-[#111c33] px-2.5 py-2 font-semibold'
  return (
    <table className="w-full text-left text-xs">
      <thead><tr className="text-slate-400"><th className={th}>Around</th><th className={`${th} text-right`}>In, kg/h</th><th className={`${th} text-right`}>Out, kg/h</th><th className={`${th} text-right`}>Difference</th><th className={th}>Result</th><th className={th}>Components, in → out</th><th className={th}>Sheet</th><th className={th} /></tr></thead>
      <tbody>
        {rows.map((b, i) => (
          <tr key={i} className="border-t border-[#1f2b45] hover:bg-white/5">
            <td className="px-2.5 py-1.5 font-semibold text-white">{b.name}</td><td className="px-2.5 text-right font-mono">{b.in ? n2(b.in) : '–'}</td><td className="px-2.5 text-right font-mono">{b.out ? n2(b.out) : '–'}</td><td className="px-2.5 text-right font-mono">{b.state === 'wait' ? '–' : `${n2(b.diff)} %`}</td>
            <td className="px-2.5"><span className="flex items-center gap-2"><span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot[b.state]}`} />{b.note}</span></td><td className="px-2.5 text-slate-300">{b.comps || '–'}</td><td className="whitespace-nowrap px-2.5 text-slate-400">{sname(b.sheet)}</td>
            <td className="px-2 text-right"><button type="button" onClick={() => onShow(b.sheet, b.sel)} className="font-semibold text-[#93D419] hover:underline">Show</button></td>
          </tr>
        ))}
        {!rows.length && <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Connect units with lines and put a stream number on each line. Then enter the flows under Streams.</td></tr>}
      </tbody>
    </table>
  )
}

const DIFF: Record<Diff['kind'], string> = { missing: 'Missing here', extra: 'Only here', link: 'Connection', type: 'Other symbol', text: 'Other name' }
function Compare({ doc, kind, others, loadDoc, onShow, onPlace, sname }: { doc: DrawingDoc; kind: DrawingKind; others: { id: string; name: string }[]; loadDoc: (id: string) => Promise<DrawingDoc | null>; onShow: (sheet: string, sel: Sel) => void; onPlace: (i: DItem) => void; sname: (id: string) => string }) {
  const [id, setId] = useState('')
  const [other, setOther] = useState<DrawingDoc | null>(null)
  const [state, setState] = useState<'' | 'busy' | 'error'>('')
  const word = kind === 'pfd' ? 'P&ID' : 'PFD', rows = useMemo(() => (other ? compareDocs(doc, other) : []), [doc, other])
  const pick = async (v: string) => { setId(v); setOther(null); setState(v ? 'busy' : ''); if (!v) return; const d = await loadDoc(v); setOther(d); setState(d ? '' : 'error') }
  return (
    <div className="text-xs">
      <div className="flex items-center gap-2 border-b border-[#1f2b45] px-3 py-2"><label className="flex items-center gap-2 text-slate-300">Compare with the {word}<select value={id} onChange={(e) => { void pick(e.target.value) }} className={`${inputCls} !w-72`}><option value="">Choose a drawing…</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        {other && <span className="text-slate-400">{rows.length ? `${rows.length} ${rows.length === 1 ? 'difference' : 'differences'}` : ''}</span>}</div>
      {!others.length && <p className="px-3 py-6 text-center text-slate-400">There is no {word} in your work yet.</p>}
      {state === 'busy' && <p className="px-3 py-6 text-center text-slate-400">Loading…</p>}
      {state === 'error' && <p role="alert" className="px-3 py-6 text-center text-red-300">The drawing could not be loaded. Check your connection.</p>}
      {other && !rows.length && <p className="px-3 py-6 text-center text-slate-300">Both drawings have the same equipment, names and connections.</p>}
      <ul className="divide-y divide-[#1f2b45]">{rows.map((r, i) => (
        <li key={i} className="flex items-center gap-3 px-3 py-1.5 hover:bg-white/5"><span className="w-24 shrink-0 text-slate-400">{DIFF[r.kind]}</span><b className="w-40 shrink-0 truncate text-white">{r.tag}</b><span className="min-w-0 flex-1 text-slate-300">{r.text}</span>
          {r.here && <span className="shrink-0 text-slate-400">{sname(r.here.sheet)}</span>}
          {r.here ? <button type="button" onClick={() => onShow(r.here!.sheet, r.here!.sel)} className="font-semibold text-[#93D419] hover:underline">Show</button> : <button type="button" onClick={() => onPlace(r.item!)} title="Places the same symbol with its tag on the open sheet" className="font-semibold text-[#93D419] hover:underline">Place here</button>}
        </li>))}</ul>
    </div>
  )
}
