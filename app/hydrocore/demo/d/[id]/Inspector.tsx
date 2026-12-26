'use client'

import { useRef, useState } from 'react'
import { LINE_KINDS, MAX_REVS, PAPERS, SYM, lineNoText, type DItem, type DLine, type DMark, type Drawing, type DrawingKind, type LineKind, type LineNo, type MarkColor, type PaperSize, type PropKey, type Revision, type TitleBlock } from '@/lib/hydrocore/drawingModel'
import { DN, FLUIDS, INS, MATS, type AlignTo, type Sel } from '@/lib/hydrocore/drawingOps'
import { INK, PAPER } from './Symbols'
import { LINE_STYLE, lineMarks, pathOf } from './SheetParts'
import { Btn, Field, H, inputCls, thinScroll } from './ui'

export type SheetInfo = { id: string; name: string; offpage: { tag: string; toSheet?: string }[] }
const PROPS: Record<'equipment' | 'valve' | 'instrument', [PropKey, string, string][]> = {
  equipment: [['size', 'Size', 'e.g. 5.0 m dia × 6 m'], ['capacity', 'Capacity', 'e.g. 120 m³'], ['material', 'Material', 'e.g. 316L'], ['conditions', 'Design conditions', 'e.g. 2 bar g, 95 °C'], ['remark', 'Remark', '']],
  valve: [['size', 'Size', 'e.g. DN 100'], ['material', 'Body material', 'e.g. PTFE lined'], ['service', 'Service', 'e.g. Leach slurry'], ['remark', 'Remark', '']],
  instrument: [['capacity', 'Range', 'e.g. 0 to 120 m³/h'], ['service', 'Service', 'e.g. Feed to leach'], ['remark', 'Remark', '']],
}

type P = {
  kind: DrawingKind; d: Drawing; sel: Sel; count: number; item?: DItem; line?: DLine; mark?: DMark; grouped: boolean
  sheets: SheetInfo[]; flowIn: boolean; onGoSheet?: (id: string, tag: string) => void; onPair?: (item: DItem) => void
  onItem: (p: Partial<DItem>) => void; onLine: (p: Partial<DLine>) => void; onMark: (p: Partial<DMark>) => void; onTitle: (t: TitleBlock) => void
  onRotate: () => void; onMirror: () => void; onStraighten: () => void; onRerouteAll: () => void; onDelete: () => void
  onDuplicate: () => void; onAlign: (a: AlignTo) => void; onGroup: (on: boolean) => void; onSaveBlock: (name: string) => Promise<string | null>
  onSize: (s: PaperSize) => void; onRevs: (r: Revision[], t?: TitleBlock) => void; freeSeq: () => string
  logo?: string; savedLogo?: string; onLogo: (l?: string) => void; author: string
}

export default function Inspector(p: P) {
  const { item, line, mark } = p
  return (
    <aside className="hidden min-h-0 overflow-y-auto border-l border-[#1f2b45] bg-[#0b1220] p-4 lg:block" style={thinScroll}>
      {p.count > 1 ? <Many {...p} /> : item ? <ItemPane {...p} item={item} /> : line ? <LinePane {...p} line={line} /> : mark ? <MarkPane {...p} mark={mark} /> : <SheetPane {...p} />}
    </aside>
  )
}

function Many(p: P) {
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const n = p.sel.items.length
  const A = ({ to, t, need = 2 }: { to: AlignTo; t: string; need?: number }) => <Btn disabled={n < need} onClick={() => p.onAlign(to)}>{t}</Btn>
  return (
    <div className="space-y-3">
      <H>{p.count} objects selected</H>
      <div className="space-y-1.5"><div className="text-[11px] font-semibold text-slate-400">Align symbols</div>
        <div className="flex gap-1.5"><A to="left" t="Left" /><A to="centre" t="Centre" /><A to="right" t="Right" /></div>
        <div className="flex gap-1.5"><A to="top" t="Top" /><A to="middle" t="Middle" /><A to="bottom" t="Bottom" /></div>
        <div className="flex gap-1.5"><A to="spreadH" t="Space across" need={3} /><A to="spreadV" t="Space down" need={3} /></div>
      </div>
      <div className="flex gap-1.5"><Btn onClick={() => p.onGroup(true)} title="Ctrl+G">Group</Btn><Btn onClick={() => p.onGroup(false)} disabled={!p.grouped} title="Ctrl+Shift+G">Ungroup</Btn></div>
      <div className="flex gap-1.5"><Btn onClick={p.onDuplicate} title="Ctrl+D">Duplicate</Btn><Btn danger onClick={p.onDelete}>Delete</Btn></div>
      <form className="space-y-1.5 border-t border-[#1f2b45] pt-3" onSubmit={async (e) => { e.preventDefault(); if (!name.trim()) { setMsg('Give the block a name.'); return } const err = await p.onSaveBlock(name.trim()); setMsg(err ?? 'Saved. Find it under Blocks.'); if (!err) setName('') }}>
        <Field label="Save as block"><input value={name} onChange={(e) => setName(e.target.value.slice(0, 50))} placeholder="Block name" className={inputCls} /></Field>
        <button type="submit" className="h-8 w-full rounded-md border border-[#1f2b45] text-xs font-semibold text-slate-200 hover:bg-white/5">Save block</button>
        {msg && <p role="status" className="text-[11px] text-slate-300">{msg}</p>}
      </form>
    </div>
  )
}

function ItemPane(p: P & { item: DItem }) {
  const { item } = p, def = SYM[item.sym]
  const set = def.cat === 'Valves' ? PROPS.valve : def.cat === 'Instruments' ? PROPS.instrument : def.cat === 'Fittings' || def.cat === 'Annotation' ? [] : PROPS.equipment
  const prop = (k: PropKey, v: string) => { const n = { ...item.props, [k]: v.slice(0, 80) }; if (!v) delete n[k]; p.onItem({ props: Object.keys(n).length ? n : undefined }) }
  return (
    <div className="space-y-3">
      <div><div className="text-[11px] text-slate-400">{def.cat}</div><H>{def.label}</H></div>
      {item.sym === 'text' ? <Field label="Text"><textarea value={item.text || ''} onChange={(e) => p.onItem({ text: e.target.value.slice(0, 300) })} rows={4} className={`${inputCls} h-auto py-1.5`} /></Field> : (
        <>
          <Field label={def.cat === 'Instruments' && def.inside ? 'Tag (e.g. FIC-101)' : item.sym === 'stream_no' ? 'Stream number' : item.sym === 'offpage' ? 'Connector text' : 'Tag'}><input value={item.tag} onChange={(e) => p.onItem({ tag: e.target.value.slice(0, 40) })} className={inputCls} /></Field>
          {!def.inside && item.sym !== 'node' && def.cat !== 'Valves' && <Field label="Description"><input value={item.text || ''} onChange={(e) => p.onItem({ text: e.target.value.slice(0, 120) })} placeholder="e.g. Leach tank 1" className={inputCls} /></Field>}
        </>
      )}
      {set.length > 0 && <div className="space-y-2 border-t border-[#1f2b45] pt-3"><div className="text-[11px] text-slate-400">Data for the lists</div>{set.map(([k, l, ph]) => <Field key={k} label={l}><input value={item.props?.[k] ?? ''} onChange={(e) => prop(k, e.target.value)} placeholder={ph} className={inputCls} /></Field>)}</div>}
      {item.sym === 'offpage' && <OffPage {...p} />}
      {item.link && <p className="text-[11px] text-slate-500">Linked to the flowsheet project{item.sym === 'stream_no' ? ': the stream table reads this stream from the mass balance.' : '.'}</p>}
      <div className="flex gap-1.5 pt-1"><Btn onClick={p.onRotate} title="R">Rotate 90°</Btn><Btn onClick={p.onMirror} disabled={def.inside} title="M">Mirror</Btn></div>
      <div className="flex gap-1.5"><Btn onClick={p.onDuplicate} title="Ctrl+D">Duplicate</Btn><Btn danger onClick={p.onDelete}>Delete</Btn></div>
    </div>
  )
}

function OffPage({ item, sheets, flowIn, onItem, onGoSheet, onPair }: P & { item: DItem }) {
  const t = sheets.find((x) => x.id === item.toSheet), paired = t?.offpage.some((o) => o.tag === item.tag)
  return (
    <div className="space-y-2 rounded-lg border border-[#1f2b45] p-3">
      <Field label={flowIn ? 'Flow continues on sheet' : 'Flow comes from sheet'}><select value={item.toSheet || ''} onChange={(e) => onItem({ toSheet: e.target.value || undefined })} className={inputCls}><option value="">Not linked</option>{sheets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
      {!sheets.length && <p className="text-[11px] text-slate-500">Add another sheet with the + tab below to link process areas.</p>}
      {t && <>
        <p className="text-[11px] text-slate-500">{paired ? <>Paired with connector <b className="text-slate-300">{item.tag}</b> on {t.name}.</> : <>No connector tagged <b className="text-slate-300">{item.tag}</b> on {t.name} yet.</>}</p>
        <div className="flex gap-1.5">{!paired && <Btn accent onClick={() => onPair?.(item)}>Create matching connector</Btn>}<Btn onClick={() => onGoSheet?.(t.id, item.tag)}>Go to {t.name.slice(0, 16)}</Btn></div>
        <p className="text-[11px] text-slate-500">Tip: double-click a linked connector on the sheet to jump to its pair.</p>
      </>}
    </div>
  )
}

function LinePane(p: P & { line: DLine }) {
  const { line } = p, kinds = LINE_KINDS.filter((k) => p.kind === 'pid' || !k.pid), pipe = line.kind === 'process' || line.kind === 'secondary' || line.kind === 'utility'
  const no: LineNo = line.no ?? { dn: '', fluid: '', seq: '', mat: '', ins: '' }
  const put = (c: Partial<LineNo>) => { const n = { ...no, ...c }; if (!n.seq) n.seq = p.freeSeq(); p.onLine({ no: n, label: lineNoText(n) }) }
  const opts = (v: string, list: [string, string][]) => <>{v && !list.some((x) => x[0] === v) && <option value={v}>{v}</option>}{list.map(([a, b]) => <option key={a || '-'} value={a}>{a ? `${a} · ${b}` : b}</option>)}</>
  return (
    <div className="space-y-3">
      <H>Line</H>
      <Field label="Line type"><select value={line.kind} onChange={(e) => p.onLine({ kind: e.target.value as LineKind })} className={inputCls}>{kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></Field>
      <Field label={p.kind === 'pid' && pipe ? 'Line number' : 'Label'}><input value={line.label || ''} onChange={(e) => p.onLine({ label: e.target.value.slice(0, 60) || undefined, no: undefined })} className={inputCls} /></Field>
      {p.kind === 'pid' && pipe && (
        <div className="space-y-2 rounded-lg border border-[#1f2b45] p-3">
          <div className="text-[11px] text-slate-400">Build the number: size, fluid, sequence, material, insulation</div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Size, DN"><select value={no.dn} onChange={(e) => put({ dn: e.target.value })} className={inputCls}><option value="">–</option>{DN.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Sequence"><input value={no.seq} onChange={(e) => put({ seq: e.target.value.replace(/[^\w]/g, '').slice(0, 8) })} placeholder={p.freeSeq()} className={inputCls} /></Field>
          </div>
          <Field label="Fluid"><select value={no.fluid} onChange={(e) => put({ fluid: e.target.value })} className={inputCls}><option value="">–</option>{opts(no.fluid, FLUIDS)}</select></Field>
          <Field label="Material"><select value={no.mat} onChange={(e) => put({ mat: e.target.value })} className={inputCls}><option value="">–</option>{opts(no.mat, MATS)}</select></Field>
          <Field label="Insulation"><select value={no.ins} onChange={(e) => put({ ins: e.target.value })} className={inputCls}>{opts(no.ins, INS)}</select></Field>
          {line.no && <Btn wide onClick={() => put({ seq: p.freeSeq() })}>Use next free number</Btn>}
        </div>
      )}
      <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!line.arrow} onChange={(e) => p.onLine({ arrow: e.target.checked || undefined })} className="accent-[#93D419]" /> Flow arrow at the end</label>
      <p className={`text-[11px] ${line.from && line.to ? 'text-slate-500' : 'text-amber-300'}`}>{line.from ? 'Start is connected.' : 'Start is not connected.'} {line.to ? 'End is connected.' : 'End is not connected.'}</p>
      <div className="flex gap-1.5"><Btn onClick={p.onStraighten}>Re-route</Btn><Btn danger onClick={p.onDelete}>Delete</Btn></div>
    </div>
  )
}

function MarkPane({ mark, onMark, onDuplicate, onDelete }: P & { mark: DMark }) {
  const name = { line: 'Line', arrow: 'Arrow', rect: 'Box', ellipse: 'Ellipse', cloud: 'Revision cloud', pen: 'Freehand', delta: 'Revision triangle' }[mark.t]
  return (
    <div className="space-y-3">
      <H>{name}</H>
      {mark.t === 'delta' && <Field label="Revision"><input value={mark.text ?? ''} onChange={(e) => onMark({ text: e.target.value.slice(0, 2).toUpperCase() })} className={inputCls} /></Field>}
      <Field label="Colour"><select value={mark.color} onChange={(e) => onMark({ color: e.target.value as MarkColor })} className={inputCls}><option value="red">Red</option><option value="blue">Blue</option><option value="ink">Black</option></select></Field>
      {mark.t !== 'delta' && mark.t !== 'cloud' && <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!mark.dash} onChange={(e) => onMark({ dash: e.target.checked || undefined })} className="accent-[#93D419]" /> Dashed</label>}
      <div className="flex gap-1.5"><Btn onClick={onDuplicate}>Duplicate</Btn><Btn danger onClick={onDelete}>Delete</Btn></div>
    </div>
  )
}

const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
const initials = (s: string) => s.split(/\s+/).map((x) => x[0] ?? '').join('').slice(0, 3).toUpperCase()
export const nextRev = (r: string) => { const m = r.trim().match(/^(.*?)(\d+)$/); if (m) return `${m[1]}${Number(m[2]) + 1}`; return /^[A-Y]$/i.test(r.trim()) ? String.fromCharCode(r.trim().toUpperCase().charCodeAt(0) + 1) : 'A' }

function SheetPane(p: P) {
  const { d, kind } = p, t = d.title, revs = d.revs ?? [], file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const kinds = LINE_KINDS.filter((k) => kind === 'pid' || !k.pid), txt = (k: keyof TitleBlock, n: number) => ({ value: t[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => p.onTitle({ ...t, [k]: e.target.value.slice(0, n) }), className: inputCls })
  const addRev = () => { const rev = revs.length ? nextRev(revs[revs.length - 1].rev) : t.rev || 'A', date = today(); p.onRevs([...revs, { rev, date, text: revs.length ? '' : 'Issued for review', by: initials(t.drawn || p.author), chk: initials(t.checked), app: '' }], { ...t, rev, date }) }
  const edit = (i: number, c: Partial<Revision>) => { const n = revs.map((r, k) => (k === i ? { ...r, ...c } : r)); p.onRevs(n, i === revs.length - 1 && (c.rev !== undefined || c.date !== undefined) ? { ...t, rev: n[i].rev, date: n[i].date || t.date } : undefined) }
  const logo = async (list: FileList | null) => {
    const f = list?.[0]
    if (!f) return
    const url = URL.createObjectURL(f), img = new Image()
    img.onload = () => {
      const k = Math.min(1, 400 / (img.width || 400), 260 / (img.height || 260)), c = document.createElement('canvas')
      c.width = Math.max(1, Math.round((img.width || 400) * k)); c.height = Math.max(1, Math.round((img.height || 260) * k))
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0, c.width, c.height)
      let out = c.toDataURL('image/png')
      if (out.length > 85_000) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', 0.8) }
      URL.revokeObjectURL(url)
      if (out.length > 85_000) setMsg('This picture has too much detail for a logo. Try a simpler or smaller file.'); else { p.onLogo(out); setMsg('') }
    }
    img.onerror = () => { URL.revokeObjectURL(url); setMsg('This file could not be read as a picture.') }
    img.src = url
  }
  return (
    <div className="space-y-3">
      <H>Sheet and title block</H>
      <Field label="Title"><input {...txt('title', 80)} /></Field>
      <div className="grid grid-cols-[1fr_70px] gap-2"><Field label="Drawing no."><input {...txt('number', 30)} /></Field><Field label="Rev"><input {...txt('rev', 6)} /></Field></div>
      <Field label="Date"><input type="date" {...txt('date', 20)} /></Field>
      <Field label="Client"><input {...txt('client', 60)} /></Field>
      <div className="grid grid-cols-2 gap-2"><Field label="Drawn"><input {...txt('drawn', 40)} /></Field><Field label="Checked"><input {...txt('checked', 40)} /></Field></div>
      <Field label="Paper size"><select value={d.size ?? 'A3'} onChange={(e) => p.onSize(e.target.value as PaperSize)} className={inputCls}>{(Object.keys(PAPERS) as PaperSize[]).map((k) => <option key={k} value={k}>{k} landscape, {PAPERS[k].mm[0]} × {PAPERS[k].mm[1]} mm</option>)}</select></Field>
      <div className="space-y-1.5 border-t border-[#1f2b45] pt-3">
        <div className="text-[11px] font-semibold text-slate-400">Logo in the title block, on every sheet</div>
        {p.logo && <div className="flex h-16 items-center justify-center rounded-md bg-white p-2">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={p.logo} alt="Logo" className="max-h-full max-w-full object-contain" /></div>}
        <div className="flex gap-1.5"><Btn onClick={() => file.current?.click()}>{p.logo ? 'Change' : 'Add logo'}</Btn>{p.logo ? <Btn onClick={() => p.onLogo(undefined)}>Remove</Btn> : p.savedLogo ? <Btn onClick={() => p.onLogo(p.savedLogo)}>Use last logo</Btn> : null}</div>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" aria-label="Logo file" className="hidden" onChange={(e) => { void logo(e.target.files); e.target.value = '' }} />
        {msg && <p role="alert" className="text-[11px] text-amber-300">{msg}</p>}
      </div>
      <div className="space-y-2 border-t border-[#1f2b45] pt-3">
        <div className="text-[11px] font-semibold text-slate-400">Revisions</div>
        {revs.map((r, i) => (
          <div key={i} className="space-y-1.5 rounded-lg border border-[#1f2b45] p-2">
            <div className="grid grid-cols-[44px_1fr_20px] items-center gap-1.5"><input aria-label="Revision" value={r.rev} onChange={(e) => edit(i, { rev: e.target.value.slice(0, 6) })} className={inputCls} /><input aria-label="Revision date" type="date" value={r.date} onChange={(e) => edit(i, { date: e.target.value })} className={inputCls} /><button type="button" aria-label={`Remove revision ${r.rev}`} onClick={() => p.onRevs(revs.filter((_, k) => k !== i))} className="text-slate-400 hover:text-red-300">×</button></div>
            <input aria-label="Revision description" value={r.text} onChange={(e) => edit(i, { text: e.target.value.slice(0, 60) })} placeholder="What changed" className={inputCls} />
            <div className="grid grid-cols-3 gap-1.5">{(['by', 'chk', 'app'] as const).map((k) => <input key={k} aria-label={{ by: 'By', chk: 'Checked', app: 'Approved' }[k]} title={{ by: 'By', chk: 'Checked', app: 'Approved' }[k]} placeholder={{ by: 'By', chk: 'Chk', app: 'App' }[k]} value={r[k]} onChange={(e) => edit(i, { [k]: e.target.value.slice(0, 12) })} className={inputCls} />)}</div>
          </div>
        ))}
        <Btn wide disabled={revs.length >= MAX_REVS} onClick={addRev}>+ Add revision</Btn>
        {revs.length >= MAX_REVS && <p className="text-[11px] text-slate-400">Eight revisions fit on a sheet. Remove the oldest to add another.</p>}
      </div>
      <p className="pt-1 text-[11px] text-slate-500">{d.items.length} symbols · {d.lines.length} lines</p>
      {d.lines.length > 0 && <Btn wide onClick={p.onRerouteAll} title="Re-route every line that ends on a symbol so it meets the nozzle square to the symbol side">Re-route all lines</Btn>}
      <div className="rounded-lg border border-[#1f2b45] p-3">
        <div className="mb-2 text-[11px] font-semibold text-slate-400">Line legend</div>
        <svg width="100%" viewBox={`0 0 220 ${kinds.length * 20}`} aria-hidden="true" style={{ background: PAPER, borderRadius: 6 }}>
          {kinds.map((k, i) => { const st = LINE_STYLE[k.id], pts = [{ x: 8, y: 10 + i * 20 }, { x: 78, y: 10 + i * 20 }]; return <g key={k.id}><path d={pathOf(pts)} stroke={INK} strokeWidth={st.w} strokeDasharray={st.dash} />{st.mark && lineMarks(pts, st.mark)}<text x={86} y={14 + i * 20} fontSize={9.5} fill={INK}>{k.label}</text></g> })}
        </svg>
      </div>
      <p className="text-[11px] leading-relaxed text-slate-500">Symbols follow ISO 10628 and ISA-5.1 in simplified form. Instrument bubbles read their letters and loop number from the tag.</p>
    </div>
  )
}
