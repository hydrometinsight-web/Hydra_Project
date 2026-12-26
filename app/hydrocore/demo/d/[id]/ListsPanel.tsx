'use client'

import { useMemo, useState } from 'react'
import type { DItem, DrawingDoc, DrawingKind, PropKey } from '@/lib/hydrocore/drawingModel'
import { NONE, check, lists, type ListId, type Sel } from '@/lib/hydrocore/drawingOps'
import { toXlsx } from '@/lib/hydrocore/xlsx'
import { ToolBtn, thinScroll } from './ui'

export type PanelTab = ListId | 'check'
const DOT = { error: 'bg-red-400', warn: 'bg-amber-400', info: 'bg-sky-400' }
const WORD = { error: 'Error', warn: 'Warning', info: 'Note' }

/** Lists and drawing check, docked under the sheet so a row can be found on the drawing. */
export default function ListsPanel({ doc, kind, tab, onTab, onClose, onShow, onItem, fileBase, download, height, onHeight }: {
  height: number; onHeight: (h: number) => void
  doc: DrawingDoc; kind: DrawingKind; tab: PanelTab; onTab: (t: PanelTab) => void; onClose: () => void
  onShow: (sheet: string, sel: Sel) => void; onItem: (sheet: string, id: string, p: Partial<DItem>) => void
  fileBase: string; download: (b: Blob, name: string) => void
}) {
  const all = useMemo(() => lists(doc.sheets), [doc.sheets])
  const issues = useMemo(() => check(doc, kind), [doc, kind])
  const cur = all.find((l) => l.id === tab)
  const n = { error: 0, warn: 0, info: 0 }
  for (const i of issues) n[i.level]++
  const item = (sheet: string, id: string) => doc.sheets.find((s) => s.id === sheet)?.items.find((i) => i.id === id)
  const save = (sheet: string, id: string, key: PropKey | 'tag' | 'text', v: string) => {
    const it = item(sheet, id)
    if (!it) return
    const t = v.trim()
    if (key === 'tag') { if (t !== it.tag) onItem(sheet, id, { tag: t.slice(0, 40) }) }
    else if (key === 'text') { if (t !== (it.text ?? '')) onItem(sheet, id, { text: t.slice(0, 120) || undefined }) }
    else if (t !== (it.props?.[key] ?? '')) { const p = { ...it.props, [key]: t.slice(0, 80) }; if (!t) delete p[key]; onItem(sheet, id, { props: Object.keys(p).length ? p : undefined }) }
  }
  const excel = () => download(new Blob([toXlsx([...all.map((l) => ({ name: l.title, head: l.head, rows: l.rows.map((r) => r.cells) })), { name: 'Check', head: ['Level', 'Finding', 'Detail', 'Sheet'], rows: issues.map((i) => [WORD[i.level], i.text, i.note ?? '', doc.sheets.find((s) => s.id === i.sheet)?.name ?? '']) }]) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${fileBase}_lists.xlsx`)
  return (
    <div className="relative flex min-h-[120px] flex-col border-t border-[#2a3a5c] bg-[#111c33]" style={{ height, flexShrink: 0 }}>
      <div role="separator" aria-orientation="horizontal" aria-label="Height of the lists" aria-valuenow={height} tabIndex={0} title="Drag to change the height"
        className="absolute -top-1 left-0 right-0 z-10 flex h-2.5 cursor-row-resize touch-none justify-center focus:outline-none [&:focus-visible>span]:bg-[#93D419] [&:hover>span]:bg-[#93D419]"
        onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); onHeight(height + (e.key === 'ArrowUp' ? 20 : -20)) } }}
        onPointerDown={(e) => { const el = e.currentTarget, y0 = e.clientY; e.preventDefault(); el.setPointerCapture(e.pointerId); const mv = (q: PointerEvent) => onHeight(height + y0 - q.clientY), up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up) }}><span className="mt-0.5 h-1 w-10 rounded-full bg-slate-600" /></div>
      <div className="flex flex-wrap items-center gap-1 border-b border-[#1f2b45] px-2 py-1.5 text-xs">
        {all.map((l) => <ToolBtn key={l.id} on={tab === l.id} onClick={() => onTab(l.id)}>{l.title} {l.rows.length}</ToolBtn>)}
        <ToolBtn on={tab === 'check'} onClick={() => onTab('check')}>Check{issues.length ? ` ${issues.length}` : ''}</ToolBtn>
        <span className="ml-auto" /><ToolBtn accent onClick={excel} title="All lists and the check in one workbook">Export to Excel</ToolBtn>
        <button type="button" onClick={onClose} aria-label="Close the lists" className="h-7 w-7 rounded-md text-base text-slate-300 hover:bg-white/10">×</button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto" style={thinScroll}>
        {cur ? (
          <table className="w-full text-left text-xs">
            <thead><tr className="text-slate-400">{cur.head.map((h) => <th key={h} className="sticky top-0 whitespace-nowrap bg-[#111c33] px-2.5 py-2 font-semibold">{h}</th>)}<th className="sticky top-0 bg-[#111c33]" /></tr></thead>
            <tbody>
              {cur.rows.map((r) => (
                <tr key={r.id} className="border-t border-[#1f2b45] hover:bg-white/5">
                  {r.cells.map((c, i) => { const k = r.edit[i]; return <td key={i} className="px-1 py-0.5">{k ? <input aria-label={`${cur.head[i]} of ${r.cells[0] || 'untagged'}`} key={c} defaultValue={c} onBlur={(e) => save(r.sheet, r.id, k, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} className={`h-7 w-full min-w-[80px] rounded border border-transparent bg-transparent px-1.5 text-white hover:border-[#1f2b45] focus:border-[#93D419] focus:outline-none ${i === 0 ? 'font-bold' : ''}`} /> : <span className={`block whitespace-nowrap px-1.5 ${i === 0 ? 'font-bold text-white' : 'text-slate-300'}`}>{c || '–'}</span>}</td> })}
                  <td className="px-2 text-right"><button type="button" onClick={() => onShow(r.sheet, r.kind === 'item' ? { ...NONE, items: [r.id] } : { ...NONE, lines: [r.id] })} className="font-semibold text-[#93D419] hover:underline">Show</button></td>
                </tr>
              ))}
              {!cur.rows.length && <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-400">Nothing on the drawing for this list yet.</td></tr>}
            </tbody>
          </table>
        ) : (
          <ul className="divide-y divide-[#1f2b45]">
            {issues.map((i, k) => (
              <li key={k}><button type="button" onClick={() => onShow(i.sheet, i.sel)} className="flex w-full items-start gap-3 px-3 py-2 text-left hover:bg-white/5">
                <span aria-hidden="true" className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[i.level]}`} /><span className="w-14 shrink-0 text-xs text-slate-400">{WORD[i.level]}</span>
                <span className="min-w-0 flex-1 text-xs"><b className="font-semibold text-white">{i.text}</b>{i.note && <span className="ml-2 text-slate-400">{i.note}</span>}</span>
                <span className="shrink-0 text-xs text-slate-400">{doc.sheets.find((s) => s.id === i.sheet)?.name}</span>
              </button></li>
            ))}
            {!issues.length && <li className="px-3 py-6 text-center text-xs text-slate-300">No findings. Tags, line ends, control valves and sheet links are in order.</li>}
          </ul>
        )}
      </div>
      {tab === 'check' && <p className="border-t border-[#1f2b45] px-3 py-1.5 text-[11px] text-slate-400">The check looks at drawing rules only. It does not replace an engineering or safety review.</p>}
    </div>
  )
}
