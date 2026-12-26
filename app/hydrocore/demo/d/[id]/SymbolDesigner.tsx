'use client'

// Editor for the user's own symbols: line work and nozzles on a small grid.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SYM, SYMBOLS, SYM_CATS, dId, type CustomSym, type Pt, type Shape, type SymCat } from '@/lib/hydrocore/drawingModel'
import { ptsBox } from '@/lib/hydrocore/drawingOps'
import { INK, OwnShape, PAPER, SymbolShape } from './Symbols'
import { shapesFrom, shapesFromFile } from './domGeom'
import { Btn, Field, ToolBtn, inputCls } from './ui'

type Port = Pt & { name: string }
type Work = { shapes: Shape[]; ports: Port[] }
type Tool = 'select' | 'line' | 'curve' | 'rect' | 'ellipse' | 'polygon' | 'text' | 'nozzle'
type Pick = { k: 's' | 'p'; i: number } | null
type Drag = { k: 'move' | 'handle' | 'new'; at: Pt; orig: Work; h?: number; moved?: boolean } | null

const VW = 260, VH = 190
const TOOLS: [Tool, string, string][] = [
  ['select', 'Select', 'Move shapes, or drag the blue handles'], ['line', 'Line', 'Click for each point. Double-click or Enter ends the line'], ['curve', 'Curve', 'Drag a line, then drag its middle handle to bend it'],
  ['rect', 'Rectangle', 'Drag from corner to corner'], ['ellipse', 'Ellipse', 'Drag from corner to corner. Hold Shift for a circle'], ['polygon', 'Polygon', 'Click for each corner. Double-click or Enter closes it'],
  ['text', 'Text', 'Click where the letters go'], ['nozzle', 'Nozzle', 'Click where a line can connect'],
]
const ptsOf = (s: Shape): Pt[] => {
  if (s.t === 'poly') return s.pts
  if (s.t === 'curve') { const [a, c, b] = s.pts; return Array.from({ length: 9 }, (_, i) => { const t = i / 8, u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y } }) }
  if (s.t === 'text') { const w = s.text.length * s.size * 0.32; return [{ x: s.x - w, y: s.y - s.size * 0.75 }, { x: s.x + w, y: s.y }] }
  return [{ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y + s.h }]
}
const map = (s: Shape, f: (p: Pt) => Pt): Shape => {
  if (s.t === 'poly') return { ...s, pts: s.pts.map(f) }
  if (s.t === 'curve') return { ...s, pts: [f(s.pts[0]), f(s.pts[1]), f(s.pts[2])] }
  const a = f({ x: s.x, y: s.y })
  if (s.t === 'text') return { ...s, ...a }
  const b = f({ x: s.x + s.w, y: s.y + s.h })
  return { ...s, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) }
}
const r1 = (v: number) => Math.round(v * 10) / 10
const boxOf = (w: Work) => { const p = [...w.shapes.flatMap(ptsOf), ...w.ports]; return p.length ? ptsBox(p) : null }
const middle = (w: Work): Work => {
  const b = boxOf(w)
  if (!b) return w
  const dx = Math.round((VW / 2 - (b.x0 + b.x1) / 2) / 5) * 5, dy = Math.round((VH / 2 - (b.y0 + b.y1) / 2) / 5) * 5, f = (p: Pt) => ({ x: p.x + dx, y: p.y + dy })
  return { shapes: w.shapes.map((s) => map(s, f)), ports: w.ports.map((p) => ({ ...p, ...f(p) })) }
}
const load = (c?: CustomSym): Work => (c ? middle({ shapes: c.shapes, ports: c.ports.map((p, i) => ({ x: p[0], y: p[1], name: c.portNames[i] ?? '' })) }) : { shapes: [], ports: [] })

export default function SymbolDesigner({ edit, onClose, onSave }: { edit?: CustomSym; onClose: () => void; onSave: (c: CustomSym) => Promise<string | null> }) {
  const [work, setWork] = useState<Work>(() => load(edit))
  const [label, setLabel] = useState(edit?.label ?? '')
  const [cat, setCat] = useState<SymCat>(edit?.cat ?? 'Vessels & tanks')
  const [prefix, setPrefix] = useState(edit?.prefix ?? '')
  const [tool, setTool] = useState<Tool>(edit ? 'select' : 'line')
  const [pick, setPick] = useState<Pick>(null)
  const [draft, setDraft] = useState<Pt[] | null>(null)
  const [cursor, setCursor] = useState<Pt | null>(null)
  const [drag, setDrag] = useState<Drag>(null)
  const [snapOn, setSnapOn] = useState(true)
  const [from, setFrom] = useState('')
  const [msg, setMsg] = useState('')
  const [leave, setLeave] = useState(false)
  const past = useRef<Work[]>([]), future = useRef<Work[]>([])
  const svg = useRef<SVGSVGElement>(null), source = useRef<SVGSVGElement>(null), file = useRef<HTMLInputElement>(null), panel = useRef<HTMLDivElement>(null)

  const commit = (w: Work, before = work) => { past.current = [...past.current.slice(-80), before]; future.current = []; setWork(w); setMsg('') }
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(work); setWork(p); setPick(null) } }
  const redo = () => { const p = future.current.pop(); if (p) { past.current.push(work); setWork(p); setPick(null) } }
  const dirty = past.current.length > 0
  const close = useCallback(() => { if (dirty && !leave) setLeave(true); else onClose() }, [dirty, leave, onClose])

  // A ready symbol is rendered out of sight, read back as shapes and then replaces the drawing
  useLayoutEffect(() => {
    if (!from || !source.current) return
    const def = SYM[from], w: Work = { shapes: shapesFrom(source.current), ports: def.ports.map((p) => ({ x: p[0], y: p[1], name: '' })) }
    commit(middle(w)); setPick(null); setTool('select'); setDraft(null)
    setCat(def.cat === 'Annotation' ? 'Vessels & tanks' : def.cat); if (def.prefix) setPrefix(def.prefix)
    setFrom('')
  }, [from]) // eslint-disable-line react-hooks/exhaustive-deps

  const at = (e: { clientX: number; clientY: number }): Pt => {
    const m = svg.current!.getScreenCTM()!.inverse(), x = m.a * e.clientX + m.e, y = m.d * e.clientY + m.f, k = snapOn ? 5 : 1
    return { x: Math.max(0, Math.min(VW, Math.round(x / k) * k)), y: Math.max(0, Math.min(VH, Math.round(y / k) * k)) }
  }
  const endDraft = () => {
    if (!draft) return
    const pts = draft.filter((p, i) => !i || p.x !== draft[i - 1].x || p.y !== draft[i - 1].y)
    if (pts.length > (tool === 'polygon' ? 2 : 1)) { commit({ ...work, shapes: [...work.shapes, { t: 'poly', pts, ...(tool === 'polygon' ? { closed: true as const, fill: 'paper' as const } : {}) }] }); setPick({ k: 's', i: work.shapes.length }) }
    setDraft(null)
  }
  const remove = () => { if (!pick) return; commit(pick.k === 's' ? { ...work, shapes: work.shapes.filter((_, i) => i !== pick.i) } : { ...work, ports: work.ports.filter((_, i) => i !== pick.i) }); setPick(null) }

  const down = (e: React.PointerEvent) => {
    if (e.button) return
    const p = at(e), t = e.target as Element
    if (tool === 'line' || tool === 'polygon') { setDraft([...(draft ?? []), p]); return }
    if (tool === 'nozzle') { if (work.ports.length < 20) { commit({ ...work, ports: [...work.ports, { ...p, name: '' }] }); setPick({ k: 'p', i: work.ports.length }) } return }
    if (tool === 'text') { commit({ ...work, shapes: [...work.shapes, { t: 'text', ...p, text: 'M', size: 14 }] }); setPick({ k: 's', i: work.shapes.length }); setTool('select'); return }
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    if (tool !== 'select') {
      const s: Shape = tool === 'curve' ? { t: 'curve', pts: [p, p, p] } : { t: tool, ...p, w: 0, h: 0, fill: 'paper' }
      setDrag({ k: 'new', at: p, orig: work }); setWork({ ...work, shapes: [...work.shapes, s] }); setPick({ k: 's', i: work.shapes.length }); return
    }
    const h = t.closest('[data-h]')?.getAttribute('data-h'), s = t.closest('[data-s]')?.getAttribute('data-s'), q = t.closest('[data-p]')?.getAttribute('data-p')
    if (h) { setDrag({ k: 'handle', at: p, orig: work, h: Number(h) }); return }
    const next: Pick = q ? { k: 'p', i: Number(q) } : s ? { k: 's', i: Number(s) } : null
    setPick(next)
    if (next) setDrag({ k: 'move', at: p, orig: work })
  }
  const move = (e: React.PointerEvent) => {
    const p = at(e)
    setCursor(p)
    if (!drag || !pick) return
    const o = drag.orig, dx = p.x - drag.at.x, dy = p.y - drag.at.y
    if (!drag.moved && !dx && !dy) return
    if (!drag.moved) setDrag({ ...drag, moved: true })
    if (pick.k === 'p') { setWork({ ...o, ports: o.ports.map((q, i) => (i === pick.i ? { ...q, x: q.x + dx, y: q.y + dy } : q)) }); return }
    const put = (s: Shape) => setWork({ ...o, shapes: drag.k === 'new' ? [...o.shapes, s] : o.shapes.map((x, i) => (i === pick.i ? s : x)) })
    const box = (a: Pt, b: Pt, s: Shape & { t: 'rect' | 'ellipse' }): Shape => { let w = b.x - a.x, h = b.y - a.y; if (e.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = m * (w < 0 ? -1 : 1); h = m * (h < 0 ? -1 : 1) } return { ...s, x: Math.min(a.x, a.x + w), y: Math.min(a.y, a.y + h), w: Math.abs(w), h: Math.abs(h) } }
    if (drag.k === 'new') { put(tool === 'curve' ? { t: 'curve', pts: [drag.at, { x: (drag.at.x + p.x) / 2, y: (drag.at.y + p.y) / 2 }, p] } : box(drag.at, p, { t: tool as 'rect', x: 0, y: 0, w: 0, h: 0, fill: 'paper' })); return }
    const s = o.shapes[pick.i]
    if (drag.k === 'move') { put(map(s, (q) => ({ x: q.x + dx, y: q.y + dy }))); return }
    if (s.t === 'poly') put({ ...s, pts: s.pts.map((q, i) => (i === drag.h ? p : q)) })
    else if (s.t === 'curve') { const c = [...s.pts] as [Pt, Pt, Pt]; if (drag.h === 1) c[1] = { x: 2 * p.x - (c[0].x + c[2].x) / 2, y: 2 * p.y - (c[0].y + c[2].y) / 2 }; else c[drag.h!] = p; put({ ...s, pts: c }) }
    else if (s.t === 'rect' || s.t === 'ellipse') { const c = [{ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y }, { x: s.x + s.w, y: s.y + s.h }, { x: s.x, y: s.y + s.h }]; put(box(c[(drag.h! + 2) % 4], p, s)) }
  }
  const up = () => {
    if (drag?.moved) { past.current = [...past.current.slice(-80), drag.orig]; future.current = [] } else if (drag?.k === 'new') { setWork(drag.orig); setPick(null) }
    if (drag?.k === 'new' && drag.moved && tool === 'curve') setTool('select') // the middle handle is the next step
    setDrag(null)
  }

  useEffect(() => { panel.current?.focus() }, [])
  useEffect(() => {
    // In the capture phase, so the sheet behind does not react to the same keys
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName), mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase()
      e.stopPropagation()
      if (e.key === 'Escape') { if (draft) setDraft(null); else if (leave) setLeave(false); else if (pick) setPick(null); else close(); return }
      if (typing) { if (e.key === 'Enter' && el.tagName === 'INPUT') el.blur(); return }
      if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() } else if (mod && key === 'y') { e.preventDefault(); redo() }
      else if (e.key === 'Enter' && draft) { e.preventDefault(); endDraft() }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && pick) { e.preventDefault(); remove() }
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  })

  const box = boxOf(work), wMm = box ? r1((box.x1 - box.x0) / 4) : 0, hMm = box ? r1((box.y1 - box.y0) / 4) : 0
  const resize = (mm: number) => { if (!box || !(mm >= 1) || mm > 60 || box.x1 - box.x0 < 1) return; const k = (mm * 4) / (box.x1 - box.x0), f = (p: Pt) => ({ x: r1(box.x0 + (p.x - box.x0) * k), y: r1(box.y0 + (p.y - box.y0) * k) }); commit(middle({ shapes: work.shapes.map((s) => { const q = map(s, f); return q.t === 'text' ? { ...q, size: r1(Math.max(5, Math.min(40, q.size * k))) } : q }), ports: work.ports.map((p) => ({ ...p, ...f(p) })) })) }
  const flip = () => { if (box) commit({ shapes: work.shapes.map((s) => map(s, (p) => ({ x: box.x0 + box.x1 - p.x, y: p.y }))), ports: work.ports.map((p) => ({ ...p, x: box.x0 + box.x1 - p.x })) }) }
  const ss = pick?.k === 's' ? work.shapes[pick.i] : undefined
  const style = (f: (s: Shape) => Shape) => { if (ss && pick) commit({ ...work, shapes: work.shapes.map((s, i) => (i === pick.i ? f(s) : s)) }) }
  const without = (s: Shape, k: 'dash' | 'fill' | 'thin') => { const c = { ...s }; delete c[k]; return c as Shape }
  const handles = !ss ? [] : ss.t === 'poly' ? (ss.pts.length <= 40 ? ss.pts : []) : ss.t === 'curve' ? [ss.pts[0], ptsOf(ss)[4], ss.pts[2]] : ss.t === 'text' ? [] : [{ x: ss.x, y: ss.y }, { x: ss.x + ss.w, y: ss.y }, { x: ss.x + ss.w, y: ss.y + ss.h }, { x: ss.x, y: ss.y + ss.h }]

  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!box || !work.shapes.length) { setMsg('Draw something first.'); return }
    if (!label.trim()) { setMsg('Give the symbol a name.'); return }
    const o = { x: box.x0, y: box.y0 }, f = (p: Pt) => ({ x: r1(p.x - o.x), y: r1(p.y - o.y) })
    const w = Math.max(4, r1(box.x1 - box.x0)), h = Math.max(4, r1(box.y1 - box.y0)), pre = prefix.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 6)
    setBusy(true)
    const err = await onSave({ id: edit?.id ?? dId('c').replace(/[^a-z0-9_]/g, ''), label: label.trim().slice(0, 50), cat, w, h, ports: work.ports.map((p): [number, number] => { const q = f(p); return [q.x, q.y] }), portNames: work.ports.map((p) => p.name.trim()), shapes: work.shapes.map((s) => map(s, f)), ...(pre ? { prefix: pre } : {}) })
    if (err) { setBusy(false); setMsg(err) }
  }
  const readFile = async (list: FileList | null) => {
    const x = list?.[0]
    if (!x) return
    if (x.size > 2_000_000) { setMsg('This file is too large. Use an SVG under 2 MB.'); return }
    const shapes = shapesFromFile(await x.text(), 100)
    if (!shapes.length) { setMsg('No line work was found in this SVG. Text and pictures are not read.'); return }
    commit(middle({ shapes, ports: [] })); setPick(null); setTool('nozzle')
    if (!label) setLabel(x.name.replace(/\.svg$/i, '').slice(0, 50))
    setMsg(shapes.length >= 200 ? 'Only the first 200 shapes were read. Now click to add nozzles.' : 'File read. Now click to add nozzles.')
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={edit ? 'Edit symbol' : 'Draw a symbol'} className="flex max-h-full w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl border border-[#2a3a5c] bg-[#111c33] text-slate-200 shadow-2xl focus:outline-none">
        <div className="flex items-center gap-3 border-b border-[#1f2b45] px-5 py-3">
          <h2 className="text-base font-bold text-white">{edit ? 'Edit symbol' : 'Draw a symbol'}</h2>
          {leave && <span role="alert" className="ml-auto flex items-center gap-2 text-sm text-amber-300">Close without saving?<button type="button" onClick={onClose} className="rounded-md border border-red-400/40 px-2 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/10">Discard</button><button type="button" onClick={() => setLeave(false)} className="rounded-md px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-white/5">Keep drawing</button></span>}
          <button type="button" onClick={close} aria-label="Close" className={`${leave ? '' : 'ml-auto '}h-9 w-9 rounded-lg text-lg text-slate-300 hover:bg-white/5`}>×</button>
        </div>
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-[1fr_250px]">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-1 text-xs">
              {TOOLS.map(([t, l, h]) => <ToolBtn key={t} on={tool === t} title={h} onClick={() => { setTool(t); setDraft(null); if (t !== 'select') setPick(null) }}>{l}</ToolBtn>)}
              <span className="mx-1 h-5 w-px bg-[#1f2b45]" />
              <ToolBtn onClick={undo} disabled={!past.current.length} title="Undo (Ctrl+Z)">Undo</ToolBtn><ToolBtn onClick={redo} disabled={!future.current.length} title="Redo (Ctrl+Shift+Z)">Redo</ToolBtn>
              <ToolBtn onClick={flip} disabled={!box} title="Mirror left to right">Mirror</ToolBtn>
              <label className="ml-auto flex items-center gap-1.5 text-slate-300"><input type="checkbox" checked={snapOn} onChange={(e) => setSnapOn(e.target.checked)} className="accent-[#93D419]" />Snap to grid</label>
            </div>
            <svg ref={svg} viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="Symbol drawing area" className={`w-full touch-none select-none rounded-lg ${tool === 'select' ? 'cursor-default' : 'cursor-crosshair'}`} style={{ background: PAPER }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setCursor(null)} onDoubleClick={endDraft}>
              <path d={Array.from({ length: VW / 10 + 1 }, (_, i) => `M${i * 10} 0V${VH}`).join('') + Array.from({ length: VH / 10 + 1 }, (_, i) => `M0 ${i * 10}H${VW}`).join('')} stroke="#dfe5ee" strokeWidth={0.4} />
              {work.shapes.map((s, i) => <g key={i} data-s={i} className={tool === 'select' ? 'cursor-move' : ''}><OwnShape s={s} />{tool === 'select' && s.t !== 'text' && <g opacity={0} strokeWidth={8}><path d={ptsOf(s).length > 2 || s.t === 'poly' ? ptsOf(s).map((p, k) => `${k ? 'L' : 'M'}${p.x} ${p.y}`).join('') : `M${ptsOf(s)[0].x} ${ptsOf(s)[0].y}H${ptsOf(s)[1].x}V${ptsOf(s)[1].y}H${ptsOf(s)[0].x}Z`} fill="none" stroke={INK} /></g>}</g>)}
              {draft && <path d={[...draft, ...(cursor ? [cursor] : [])].map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')} fill="none" stroke="#2563eb" strokeWidth={1.5} strokeDasharray="4 3" />}
              {ss && (() => { const b = ptsBox(ptsOf(ss)); return <rect x={b.x0 - 3} y={b.y0 - 3} width={b.x1 - b.x0 + 6} height={b.y1 - b.y0 + 6} fill="none" stroke="#2563eb" strokeWidth={0.7} strokeDasharray="3 2" pointerEvents="none" /> })()}
              {tool === 'select' && handles.map((p, i) => <rect key={i} data-h={i} x={p.x - 2.6} y={p.y - 2.6} width={5.2} height={5.2} fill="#2563eb" stroke={PAPER} strokeWidth={0.8} className="cursor-pointer" />)}
              {work.ports.map((p, i) => <g key={i} data-p={i} className={tool === 'select' ? 'cursor-move' : ''}><circle cx={p.x} cy={p.y} r={pick?.k === 'p' && pick.i === i ? 4.2 : 3.2} fill="#0284c7" stroke={PAPER} strokeWidth={1} /><text x={p.x + 5} y={p.y - 4} fontSize={6.5} fontWeight={700} fill="#0369a1">{p.name || i + 1}</text></g>)}
              {!work.shapes.length && !draft && <text x={VW / 2} y={VH / 2} textAnchor="middle" fontSize={8} fill="#6b7280">Draw here, start from a ready symbol, or import an SVG</text>}
            </svg>
            <p className="mt-2 min-h-[18px] text-xs text-slate-400" role="status">{msg || TOOLS.find((t) => t[0] === tool)![2]}</p>
            {/* Always takes its space, so the drawing area does not move under the pointer */}
            <div className="mt-2 flex min-h-[50px] flex-wrap items-center gap-2 rounded-lg border border-[#1f2b45] bg-[#0b1220] p-2 text-xs">
              {!ss ? <span className="text-slate-400">Select a shape to change its line, fill or order.</span> : <>
                <span className="font-semibold text-white">Selected shape</span>
                {ss.t === 'text' ? <>
                  <input aria-label="Text" value={ss.text} onChange={(e) => style((s) => ({ ...s, text: e.target.value.slice(0, 20) || ' ' } as Shape))} className={`${inputCls} !w-28`} />
                  <label className="flex items-center gap-1.5">Size<input aria-label="Text size" type="number" min={5} max={40} value={ss.size} onChange={(e) => { const v = Number(e.target.value); if (v >= 5 && v <= 40) style((s) => ({ ...s, size: v } as Shape)) }} className={`${inputCls} !w-16`} /></label>
                </> : <>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!ss.dash} onChange={(e) => style((s) => (e.target.checked ? { ...s, dash: true } : without(s, 'dash')))} className="accent-[#93D419]" />Dashed</label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!ss.thin} onChange={(e) => style((s) => (e.target.checked ? { ...s, thin: true } : without(s, 'thin')))} className="accent-[#93D419]" />Thin</label>
                  <label className="flex items-center gap-1.5">Fill<select value={ss.fill ?? ''} onChange={(e) => style((s) => (e.target.value ? { ...s, fill: e.target.value as 'paper' | 'ink' } : without(s, 'fill')))} className={`${inputCls} !w-24`}><option value="">None</option><option value="paper">White</option><option value="ink">Black</option></select></label>
                  <button type="button" onClick={() => { if (pick) { commit({ ...work, shapes: [ss, ...work.shapes.filter((_, i) => i !== pick.i)] }); setPick({ k: 's', i: 0 }) } }} className="rounded-md border border-[#1f2b45] px-2 py-1.5 font-semibold hover:bg-white/5">Send to back</button>
                </>}
                <button type="button" onClick={() => { commit({ ...work, shapes: [...work.shapes, map(ss, (p) => ({ x: p.x + 10, y: p.y + 10 }))] }); setPick({ k: 's', i: work.shapes.length }) }} className="rounded-md border border-[#1f2b45] px-2 py-1.5 font-semibold hover:bg-white/5">Duplicate</button>
                <button type="button" onClick={remove} className="rounded-md border border-red-400/40 px-2 py-1.5 font-semibold text-red-300 hover:bg-red-500/10">Delete</button>
              </>}
            </div>
          </div>
          <div className="space-y-3">
            <Field label="Name"><input value={label} onChange={(e) => setLabel(e.target.value.slice(0, 50))} placeholder="e.g. Pulsed column" className={inputCls} /></Field>
            <Field label="Group, used in the lists"><select value={cat} onChange={(e) => setCat(e.target.value as SymCat)} className={inputCls}>{SYM_CATS.filter((c) => c !== 'Annotation').map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Tag prefix"><input value={prefix} onChange={(e) => setPrefix(e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 6))} placeholder="e.g. C for C-101" className={inputCls} /></Field>
            <Field label={`Width on the sheet, mm${box ? ` (height ${hMm} mm)` : ''}`}><input key={wMm} type="number" min={1} max={60} defaultValue={wMm} disabled={!box} onBlur={(e) => { const v = Number(e.target.value); if (v !== wMm) resize(v) }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} className={inputCls} /></Field>
            <div className="border-t border-[#1f2b45] pt-3">
              <Field label="Start from a ready symbol"><select value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls}><option value="">Choose…</option>{SYM_CATS.filter((c) => c !== 'Annotation').map((c) => <optgroup key={c} label={c}>{SYMBOLS.filter((s) => s.cat === c).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>)}</select></Field>
              <div className="mt-2"><Btn wide onClick={() => file.current?.click()}>Import SVG file</Btn></div>
              <input ref={file} type="file" accept=".svg,image/svg+xml" aria-label="SVG file" className="hidden" onChange={(e) => { void readFile(e.target.files); e.target.value = '' }} />
              <p className="mt-1.5 text-[11px] text-slate-400">Both replace what is on the drawing area. Undo brings it back.</p>
            </div>
            <div className="border-t border-[#1f2b45] pt-3">
              <div className="mb-1 text-[11px] font-semibold text-slate-400">Nozzles</div>
              {work.ports.map((p, i) => <div key={i} className="mb-1 flex items-center gap-1.5 text-xs"><span className="w-4 text-right font-mono text-slate-400">{i + 1}</span><input aria-label={`Name of nozzle ${i + 1}`} value={p.name} onFocus={() => setPick({ k: 'p', i })} onChange={(e) => setWork({ ...work, ports: work.ports.map((q, j) => (j === i ? { ...q, name: e.target.value.slice(0, 24) } : q)) })} placeholder="Name, e.g. Feed" className={inputCls} /><button type="button" aria-label={`Remove nozzle ${i + 1}`} onClick={() => { commit({ ...work, ports: work.ports.filter((_, j) => j !== i) }); setPick(null) }} className="px-1 text-slate-400 hover:text-red-300">×</button></div>)}
              {!work.ports.length && <p className="text-[11px] text-slate-400">None yet. Choose Nozzle and click where lines connect.</p>}
            </div>
            <Btn wide accent disabled={busy} onClick={() => { void save() }}>{busy ? 'Saving…' : edit ? 'Save changes' : 'Save to My symbols'}</Btn>
          </div>
        </div>
        {from && <svg ref={source} aria-hidden="true" width={200} height={200} viewBox="0 0 200 200" style={{ position: 'fixed', left: -3000, top: 0 }}><SymbolShape id={from} /></svg>}
      </div>
    </div>,
    document.querySelector('[data-hc-root]') ?? document.body,
  )
}
