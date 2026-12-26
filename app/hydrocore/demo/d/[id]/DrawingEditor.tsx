'use client'

// PFD and P&ID drawing area: a sheet with a symbol library, orthogonal process and signal lines, free marks,
// a title block and (on the PFD) a stream table that reads the live mass balance.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { BalanceResult, Flowsheet } from '@/lib/hydrocore/flowsheet'
import {
  SYMBOLS, SYM, LINE_KINDS, FRAME, dId, emptyDrawing, isCustomId, itemBox, nextTag, portXY, registerCustom, routeLine, sheetDims,
  type Block, type Clip, type CustomSym, type DItem, type DLine, type DMark, type Drawing, type DrawingDoc, type DrawingKind, type Library, type LineKind, type MarkColor, type MarkType, type Pt,
} from '@/lib/hydrocore/drawingModel'
import {
  NONE, alignItems, check, copySel, inBox, markBox, mirrored, moveSel, nextSeq, oneItem, pasteClip, reattach, removeSel, rerouteAll, rotated, selBox, selCount, seqsOf, setGroup, tagsOf, toggle, turnItems, withGroups, type Sel,
} from '@/lib/hydrocore/drawingOps'
import { pfdFromFlowsheet, pidFromPfd } from '@/lib/hydrocore/drawingAuto'
import { thinOut } from '@/lib/hydrocore/svgGeom'
import { toDxf } from '@/lib/hydrocore/dxf'
import { SymbolShape, INK, PAPER } from './Symbols'
import { Frame, LINE_STYLE, MarkView, RevTable, StreamTable, TitleBlockView, labelPos, lineMarks, pathOf, type Fmt } from './SheetParts'
import { sheetEntities } from './domGeom'
import Palette from './Palette'
import Inspector, { type SheetInfo } from './Inspector'
import ListsPanel, { type PanelTab } from './ListsPanel'
import SymbolDesigner from './SymbolDesigner'
import { ToolBtn } from './ui'

export type { SheetInfo }
type Tool = 'select' | 'hand' | 'line' | 'text' | 'mark'
type End = { item: string; port: number }
type Drag =
  | { kind: 'move'; start: Pt; orig: Drawing; moved: boolean; sel: Sel; only: Sel }
  | { kind: 'box'; a: Pt; b: Pt; add: Sel }
  | { kind: 'vertex'; line: string; idx: number; orig: Drawing; moved: boolean }
  | { kind: 'corner'; mark: string; idx: number; orig: Drawing; moved: boolean }
  | { kind: 'mark'; m: DMark }
  | { kind: 'pan'; sx: number; sy: number; sl: number; st: number }
  | null
type Draft = { pts: Pt[]; from?: End; cursor: Pt } | null

const GRID = 10
const SNAP = 14
const snap = (v: number, k = GRID) => Math.round(v / k) * k
const SEL = '#2563eb'
const MARKS: [MarkType, string][] = [['arrow', 'Arrow'], ['line', 'Line'], ['rect', 'Box'], ['ellipse', 'Ellipse'], ['pen', 'Freehand'], ['cloud', 'Revision cloud'], ['delta', 'Revision triangle']]
// Kept while the tab is open, so a copy can be pasted on another sheet or in another drawing
let clipboard: Clip | null = null

export type Linked = { fs: Flowsheet; result: BalanceResult } | null
type Ref = { id: string; name: string }

export default function DrawingEditor({ kind, drawing, onChange, linked, projectId, projects, onLinkProject, pfds, loadPfd, fmt, author, sheets, sheetId, sheetNo, onGoSheet, onPair, focus, doc, library, onLibrary, onSymbol, onPatchItem, onShow, onLogo, panel, onPanel }: {
  kind: DrawingKind
  drawing: Drawing
  onChange: (d: Drawing) => void
  /** Flowsheet the PFD is linked to (stream table and generation), or null. */
  linked: Linked
  projectId: string | null
  projects: Ref[]
  onLinkProject: (id: string | null) => Promise<Flowsheet | null>
  pfds: Ref[]
  loadPfd: (id: string) => Promise<Drawing | null>
  fmt: Fmt
  author: string
  /** All sheets of this drawing, for off-page connector links. */
  sheets: SheetInfo[]
  sheetId: string
  sheetNo?: string
  onGoSheet: (sheetId: string, tag: string) => void
  onPair: (item: DItem) => void
  /** Select and show these objects when the sheet opens. */
  focus?: { sel: Sel; n: number }
  doc: DrawingDoc
  library: Library
  /** Saves the user's symbols and blocks. Resolves to an error text, or null. */
  onLibrary: (l: Library) => Promise<string | null>
  onSymbol: (c: CustomSym) => Promise<string | null>
  onPatchItem: (sheet: string, id: string, p: Partial<DItem>) => void
  onShow: (sheet: string, sel: Sel) => void
  onLogo: (l?: string) => void
  panel: PanelTab | null
  onPanel: (p: PanelTab | null) => void
}) {
  const d = drawing ?? emptyDrawing(kind)
  const { w: W, h: H, mm } = sheetDims(d)
  const [tool, setTool] = useState<Tool>('select')
  const [lineKind, setLineKind] = useState<LineKind>('process')
  const [markType, setMarkType] = useState<MarkType>('arrow')
  const [markColor, setMarkColor] = useState<MarkColor>('red')
  const [sel0, setSel] = useState<Sel>(NONE)
  const [drag, setDrag] = useState<Drag>(null)
  const [draft, setDraft] = useState<Draft>(null)
  const [zoom, setZoom] = useState(0.7)
  const [hoverPort, setHoverPort] = useState<Pt | null>(null)
  const [menu, setMenu] = useState(false)
  const [design, setDesign] = useState<{ edit?: CustomSym } | null>(null)
  const [note, setNote] = useState('')
  const [space, setSpace] = useState(false)
  const past = useRef<Drawing[]>([])
  const future = useRef<Drawing[]>([])
  const svgRef = useRef<SVGSVGElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const pasted = useRef(0)
  const dRef = useRef(d)
  dRef.current = d
  const sheetName = (id?: string) => sheets.find((x) => x.id === id)?.name
  // After undo or a change from the lists, the selection may name objects that are gone
  const sel = useMemo<Sel>(() => ({ items: sel0.items.filter((x) => d.items.some((i) => i.id === x)), lines: sel0.lines.filter((x) => d.lines.some((l) => l.id === x)), marks: sel0.marks.filter((x) => d.marks?.some((m) => m.id === x)) }), [sel0, d])
  const count = selCount(sel)
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 5000); return () => clearTimeout(t) }, [note])

  const set = useCallback((next: Drawing) => { past.current = [...past.current.slice(-60), dRef.current]; future.current = []; onChange(next) }, [onChange])
  const keep = (orig: Drawing) => { past.current = [...past.current.slice(-60), orig]; future.current = [] }
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(dRef.current); onChange(p) } }
  const redo = () => { const f = future.current.pop(); if (f) { past.current.push(dRef.current); onChange(f) } }

  const fit = useCallback(() => {
    const el = boxRef.current
    if (el) setZoom(Math.max(0.15, Math.min(1.4, (el.clientWidth - 32) / W, (el.clientHeight - 32) / H)))
  }, [W, H])
  useEffect(() => { fit() }, [fit])

  /** Scrolls the sheet so that the objects are in the middle, zooming in when they would be too small to read. */
  const reveal = useCallback((s: Sel) => {
    const b = selBox(dRef.current, s), el = boxRef.current
    if (!b || !el) return
    setZoom((z0) => {
      const z = Math.min(Math.max(z0, 0.8), Math.max(0.3, Math.min(el.clientWidth / (b.x1 - b.x0 + 160), el.clientHeight / (b.y1 - b.y0 + 160))))
      setTimeout(() => { el.scrollTo({ left: ((b.x0 + b.x1) / 2) * z + 16 - el.clientWidth / 2, top: ((b.y0 + b.y1) / 2) * z + 16 - el.clientHeight / 2 }) }, 30)
      return z
    })
  }, [])
  useEffect(() => {
    if (!focus) return
    const t = setTimeout(() => { setTool('select'); setSel(focus.sel); reveal(focus.sel) }, 60) // after the sheet has been fitted
    return () => clearTimeout(t)
  }, [focus, reveal])

  // Mouse wheel / trackpad pinch zooms around the cursor
  const anchor = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top
      setZoom((z) => {
        const nz = Math.max(0.15, Math.min(3, z * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0012)))
        // keep the first anchor until the scroll has been applied, so fast wheel bursts stay on the same point
        const a = anchor.current
        anchor.current = a ? { ...a, cx, cy } : { px: (el.scrollLeft + cx - 16) / z, py: (el.scrollTop + cy - 16) / z, cx, cy }
        return +nz.toFixed(3)
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  useLayoutEffect(() => {
    const a = anchor.current, el = boxRef.current
    if (!a || !el) return
    el.scrollLeft = a.px * zoom + 16 - a.cx
    el.scrollTop = a.py * zoom + 16 - a.cy
    anchor.current = null
  }, [zoom])

  const toSvg = (e: { clientX: number; clientY: number }): Pt => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgRef.current!.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }
  const ports = useMemo(() => d.items.flatMap((it) => SYM[it.sym].ports.map((_, i) => ({ item: it.id, port: i, p: portXY(it, i) }))), [d.items])
  const portNear = (p: Pt) => {
    let best: (typeof ports)[number] | undefined, dist = SNAP
    for (const o of ports) { const k = Math.hypot(o.p.x - p.x, o.p.y - p.y); if (k < dist) { dist = k; best = o } }
    return best
  }

  // ----- placing
  function visibleSpot(): Pt {
    const el = boxRef.current
    if (!el) return { x: 200, y: 200 }
    return { x: (el.scrollLeft + el.clientWidth / 2) / zoom - 16, y: (el.scrollTop + el.clientHeight / 2) / zoom - 16 }
  }
  /** A free place for something of this size, as near as possible to the middle of what is on the screen. */
  function freeSpot(w: number, h: number): Pt {
    const c = visibleSpot(), x1 = Math.max(FRAME + 20, W - FRAME - w - 20), y1 = Math.max(FRAME + 20, H - FRAME - h - 20)
    const mid = { x: snap(Math.max(FRAME + 20, Math.min(x1, c.x - w / 2))), y: snap(Math.max(FRAME + 20, Math.min(y1, c.y - h / 2))) }
    const boxes = [...d.items.map(itemBox), ...d.lines.flatMap((l) => l.pts.slice(1).map((p, i) => ({ x: Math.min(p.x, l.pts[i].x), y: Math.min(p.y, l.pts[i].y), w: Math.abs(p.x - l.pts[i].x), h: Math.abs(p.y - l.pts[i].y) })))]
    const free = (q: Pt) => !boxes.some((b) => b.x < q.x + w + 20 && b.x + b.w > q.x - 20 && b.y < q.y + h + 34 && b.y + b.h > q.y - 34) && !(q.x + w > W - 440 && q.y + h > H - 180)
    if (free(mid)) return mid
    let best = mid, far = Infinity
    for (let y = FRAME + 26; y <= y1; y += 40) for (let x = FRAME + 26; x <= x1; x += 40) { const k = Math.hypot(x - mid.x, y - mid.y); if (k < far && free({ x, y })) { best = { x: snap(x), y: snap(y) }; far = k } }
    return best
  }
  function place(sym: string, at?: Pt) {
    const s = SYM[sym]
    const p = at ? { x: snap(at.x - s.w / 2), y: snap(at.y - s.h / 2) } : freeSpot(s.w, s.h)
    const n = d.items.filter((i) => i.sym === 'stream_no').length + 1
    // Tags run through all sheets, so the same number is not given twice
    const tag = sym === 'stream_no' ? String(n) : sym === 'offpage' ? 'TO ...' : s.prefix ? nextTag(doc.sheets.flatMap((x) => x.items), s.prefix) : ''
    const it: DItem = { id: dId('i'), sym, rot: 0, x: p.x, y: p.y, tag, ...(sym === 'text' ? { text: 'Note' } : {}) }
    set({ ...d, items: [...d.items, it] })
    setSel(oneItem(it.id)); setTool('select')
  }
  function addClip(c: Clip, at: Pt) {
    registerCustom((c.customs ?? []).filter((x) => !SYM[x.id]))
    const r = pasteClip(d, c, at, tagsOf(doc.sheets), seqsOf(doc.sheets))
    if (!r) { setNote('This sheet is full. Put the block on a new sheet.'); return }
    set(r.d); setSel(r.sel); setTool('select')
  }
  function placeBlock(c: Clip) {
    registerCustom((c.customs ?? []).filter((x) => !SYM[x.id]))
    const b = selBox({ ...d, items: c.items, lines: c.lines, marks: c.marks }, { items: c.items.map((i) => i.id), lines: c.lines.map((l) => l.id), marks: c.marks.map((m) => m.id) })
    if (!b) return
    const p = freeSpot(b.x1 - b.x0, b.y1 - b.y0)
    addClip(c, { x: snap(p.x - b.x0), y: snap(p.y - b.y0) })
  }
  const copy = () => { const c = copySel(d, sel); if (c) { clipboard = c; pasted.current = 0; setNote('Copied. Paste with Ctrl+V, also on another sheet.') } return !!c }
  const paste = () => {
    if (!clipboard) return
    const b = selBox({ ...d, items: clipboard.items, lines: clipboard.lines, marks: clipboard.marks }, { items: clipboard.items.map((i) => i.id), lines: clipboard.lines.map((l) => l.id), marks: clipboard.marks.map((m) => m.id) })
    const p = visibleSpot(), k = pasted.current++ % 8
    addClip(clipboard, { x: snap(p.x - (b ? (b.x0 + b.x1) / 2 : 0)) + k * 20, y: snap(p.y - (b ? (b.y0 + b.y1) / 2 : 0)) + k * 20 })
  }
  const duplicate = () => { const c = copySel(d, sel), b = selBox(d, sel); if (c && b) addClip(c, { x: Math.floor(b.x0 / 10) * 10 + 40, y: Math.floor(b.y0 / 10) * 10 + 40 }) }
  const remove = () => { if (count) { set(removeSel(d, sel)); setSel(NONE) } }
  const patchItem = (id: string, patch: Partial<DItem>) => set({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })
  const patchLine = (id: string, patch: Partial<DLine>) => set({ ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) })
  const patchMark = (id: string, patch: Partial<DMark>) => set({ ...d, marks: d.marks?.map((m) => (m.id === id ? { ...m, ...patch } : m)) })
  const turn = (f: (i: DItem) => DItem) => { if (sel.items.length) set(turnItems(d, sel.items, f)) }
  const group = (on: boolean) => { if (count > (on ? 1 : 0)) { set(setGroup(d, sel, on)); setNote(on ? 'Grouped. Alt+click picks one object of a group.' : 'Ungrouped.') } }
  async function saveBlock(name: string) {
    const c = copySel(d, sel)
    if (!c || !(c.items.length + c.lines.length)) return 'Select symbols or lines first.'
    if (library.blocks.length >= 40) return 'You can keep up to 40 blocks. Delete one first.'
    const b: Block = { id: dId('b'), name, kind, clip: c }
    return onLibrary({ ...library, blocks: [...library.blocks, b] })
  }

  // ----- lines
  function finishLine(end?: End, endPt?: Pt) {
    if (!draft) return
    let pts = [...draft.pts]
    if (endPt) {
      const last = pts[pts.length - 1]
      // route the final leg so it enters the end port square to the symbol side (and leaves the start port the same way)
      const route = pts.length === 1 ? routeLine(d.items, last, draft.from, endPt, end) : routeLine(d.items, last, undefined, endPt, end)
      pts = [...pts.slice(0, -1), ...route]
    }
    pts = pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y)
    if (pts.length >= 2) {
      const l: DLine = { id: dId('l'), kind: lineKind, pts, ...(draft.from ? { from: draft.from } : {}), ...(end ? { to: end } : {}), ...(lineKind === 'process' || lineKind === 'secondary' ? { arrow: true } : {}) }
      set({ ...d, lines: [...d.lines, l] })
      setSel({ ...NONE, lines: [l.id] })
    }
    setDraft(null)
  }
  function lineClick(p0: Pt, shift: boolean) {
    const hit = portNear(p0)
    const p = hit ? hit.p : { x: snap(p0.x), y: snap(p0.y) }
    if (!draft) { setDraft({ pts: [p], from: hit ? { item: hit.item, port: hit.port } : undefined, cursor: p }); return }
    const last = draft.pts[draft.pts.length - 1]
    if (hit && !(draft.from && hit.item === draft.from.item && hit.port === draft.from.port && draft.pts.length === 1)) { finishLine({ item: hit.item, port: hit.port }, p); return }
    const add: Pt[] = shift || last.x === p.x || last.y === p.y ? [p] : [{ x: p.x, y: last.y }, p]
    setDraft({ ...draft, pts: [...draft.pts, ...add], cursor: p })
  }

  // ----- pointer handlers
  function onDown(e: React.PointerEvent) {
    const hold = () => (e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    if (e.button === 1 || (e.button === 0 && (space || tool === 'hand'))) {
      const el = boxRef.current
      e.preventDefault()
      if (el) { setDrag({ kind: 'pan', sx: e.clientX, sy: e.clientY, sl: el.scrollLeft, st: el.scrollTop }); hold() }
      return
    }
    if (e.button !== 0) return
    ;(document.activeElement as HTMLElement | null)?.blur?.() // so typing in a field is saved and shortcuts work again
    setMenu(false)
    const p = toSvg(e)
    if (tool === 'line') { lineClick(p, e.shiftKey); return }
    if (tool === 'text') { place('text', { x: p.x + 60, y: p.y + 10 }); return }
    if (tool === 'mark') {
      if (markType === 'delta') { const m: DMark = { id: dId('m'), t: 'delta', pts: [{ x: snap(p.x, 5), y: snap(p.y, 5) }], color: markColor, text: (d.title.rev || 'A').slice(0, 2) }; set({ ...d, marks: [...(d.marks ?? []), m] }); setSel({ ...NONE, marks: [m.id] }); setTool('select'); return }
      const q = markType === 'pen' ? { x: Math.round(p.x), y: Math.round(p.y) } : { x: snap(p.x, 5), y: snap(p.y, 5) }
      setDrag({ kind: 'mark', m: { id: dId('m'), t: markType, pts: [q, q], color: markColor } }); hold(); return
    }
    const t = e.target as Element, attr = (k: string) => t.closest(`[data-${k}]`)?.getAttribute(`data-${k}`)
    const vtx = attr('vertex'), cor = attr('corner'), it = attr('item'), ln = attr('line'), mk = attr('mark')
    hold()
    if (vtx) { const [lid, idx] = vtx.split(':'); setDrag({ kind: 'vertex', line: lid, idx: Number(idx), orig: d, moved: false }); return }
    if (cor) { const [mid, idx] = cor.split(':'); setDrag({ kind: 'corner', mark: mid, idx: Number(idx), orig: d, moved: false }); return }
    if (it || ln || mk) {
      const one: Sel = { items: it ? [it] : [], lines: !it && ln ? [ln] : [], marks: !it && !ln && mk ? [mk] : [] }
      const hit = e.altKey ? one : withGroups(d, one)
      if (e.shiftKey) { setSel(toggle(sel, hit)); return }
      const inside = (['items', 'lines', 'marks'] as const).every((k) => hit[k].every((x) => sel[k].includes(x)))
      const next = inside && !e.altKey ? sel : hit
      setSel(next)
      setDrag({ kind: 'move', start: p, orig: d, moved: false, sel: next, only: hit })
      return
    }
    if (!e.shiftKey) setSel(NONE)
    setDrag({ kind: 'box', a: p, b: p, add: e.shiftKey ? sel : NONE })
  }
  function onMove(e: React.PointerEvent) {
    if (drag?.kind === 'pan') {
      const el = boxRef.current
      if (el) { el.scrollLeft = drag.sl - (e.clientX - drag.sx); el.scrollTop = drag.st - (e.clientY - drag.sy) }
      return
    }
    const p = toSvg(e)
    if (tool === 'line') {
      const hit = portNear(p)
      setHoverPort(hit ? hit.p : null)
      if (draft) setDraft({ ...draft, cursor: hit ? hit.p : { x: snap(p.x), y: snap(p.y) } })
      return
    }
    if (!drag) return
    if (drag.kind === 'box') { setDrag({ ...drag, b: p }); return }
    if (drag.kind === 'mark') {
      const m = drag.m
      if (m.t === 'pen') { const q = { x: Math.round(p.x), y: Math.round(p.y) }, l = m.pts[m.pts.length - 1]; if (Math.hypot(q.x - l.x, q.y - l.y) > 3) setDrag({ ...drag, m: { ...m, pts: [...m.pts, q] } }); return }
      let q = { x: snap(p.x, 5), y: snap(p.y, 5) }
      const a = m.pts[0]
      if (e.shiftKey && (m.t === 'line' || m.t === 'arrow')) q = Math.abs(q.x - a.x) > Math.abs(q.y - a.y) ? { x: q.x, y: a.y } : { x: a.x, y: q.y }
      setDrag({ ...drag, m: { ...m, pts: [a, q] } })
      return
    }
    if (drag.kind === 'move') {
      const free = !drag.sel.items.length && !drag.sel.lines.length
      const dx = snap(p.x - drag.start.x, free ? 5 : GRID), dy = snap(p.y - drag.start.y, free ? 5 : GRID)
      if (!drag.moved && dx === 0 && dy === 0) return
      if (!drag.moved) { keep(drag.orig); setDrag({ ...drag, moved: true }) }
      onChange(moveSel(drag.orig, drag.sel, dx, dy))
      return
    }
    if (!drag.moved) { keep(drag.orig); setDrag({ ...drag, moved: true }) }
    if (drag.kind === 'corner') { const q = { x: snap(p.x, 5), y: snap(p.y, 5) }; onChange({ ...drag.orig, marks: drag.orig.marks?.map((m) => (m.id === drag.mark ? { ...m, pts: m.pts.map((x, i) => (i === drag.idx ? q : x)) } : m)) }); return }
    const hit = portNear(p), np = hit ? hit.p : { x: snap(p.x), y: snap(p.y) }
    onChange({ ...drag.orig, lines: drag.orig.lines.map((l) => (l.id === drag.line ? { ...l, pts: l.pts.map((q, i) => (i === drag.idx ? np : q)) } : l)) })
  }
  function onUp(e: React.PointerEvent) {
    if (drag?.kind === 'vertex' && drag.moved) {
      const hit = portNear(toSvg(e)), l = dRef.current.lines.find((x) => x.id === drag.line)
      if (l && (drag.idx === 0 || drag.idx === l.pts.length - 1)) {
        const key = drag.idx === 0 ? 'from' : 'to', x: DLine = { ...l }
        if (hit) x[key] = { item: hit.item, port: hit.port }
        else delete x[key]
        onChange({ ...dRef.current, lines: dRef.current.lines.map((q) => (q.id === l.id ? x : q)) })
      }
    }
    // A click on one object of a larger selection picks that object
    if (drag?.kind === 'move' && !drag.moved) setSel(drag.only)
    if (drag?.kind === 'box' && Math.hypot(drag.b.x - drag.a.x, drag.b.y - drag.a.y) > 5) { const s = withGroups(d, inBox(d, drag.a, drag.b)), a = drag.add; setSel({ items: Array.from(new Set([...a.items, ...s.items])), lines: Array.from(new Set([...a.lines, ...s.lines])), marks: Array.from(new Set([...a.marks, ...s.marks])) }) }
    if (drag?.kind === 'mark') {
      const pen = drag.m.t === 'pen', m = pen ? { ...drag.m, pts: thinOut(drag.m.pts, 0.8).slice(0, 400).map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })) } : drag.m, b = markBox(m)
      if (b.x1 - b.x0 + b.y1 - b.y0 >= 8) { set({ ...d, marks: [...(d.marks ?? []), m] }); if (!pen) { setSel({ ...NONE, marks: [m.id] }); setTool('select') } }
    }
    setDrag(null)
  }

  // ----- keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (design || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'))) return
      const key = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey) {
        const run: Record<string, () => void> = { z: () => (e.shiftKey ? redo() : undo()), y: redo, c: copy, x: () => { if (copy()) remove() }, v: paste, d: duplicate, g: () => group(!e.shiftKey), a: () => { setTool('select'); setSel({ items: d.items.map((i) => i.id), lines: d.lines.map((l) => l.id), marks: (d.marks ?? []).map((m) => m.id) }) } }
        // Leave Ctrl+C to the browser when text on the page is selected
        if (run[key] && !(key === 'c' && !count)) { e.preventDefault(); run[key]() }
        return
      }
      if (e.key === ' ' && t.tagName !== 'BUTTON') { e.preventDefault(); setSpace(true) }
      else if (e.key === 'Escape') { if (draft) setDraft(null); else if (tool !== 'select') setTool('select'); else setSel(NONE); setMenu(false) }
      else if (e.key === 'Enter' && draft) finishLine()
      else if ((e.key === 'Delete' || e.key === 'Backspace') && count) { e.preventDefault(); remove() }
      else if (key === 'v') { setTool('select'); setDraft(null) }
      else if (key === 'h') setTool('hand')
      else if (key === 'l') setTool('line')
      else if (key === 't') setTool('text')
      else if (key === 'd') setTool('mark')
      else if (key === 'r') turn(rotated)
      else if (key === 'm') turn(mirrored)
      else if (e.key.startsWith('Arrow') && count) {
        e.preventDefault()
        const g = e.shiftKey ? GRID * 5 : GRID
        set(moveSel(d, sel, e.key === 'ArrowLeft' ? -g : e.key === 'ArrowRight' ? g : 0, e.key === 'ArrowUp' ? -g : e.key === 'ArrowDown' ? g : 0))
      }
    }
    const u = (e: KeyboardEvent) => { if (e.key === ' ') setSpace(false) }
    window.addEventListener('keydown', k); window.addEventListener('keyup', u)
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('keyup', u) }
  })

  // ----- generators and export
  const [srcProject, setSrcProject] = useState(projectId || '')
  const [srcPfd, setSrcPfd] = useState('')
  const [busy, setBusy] = useState(false)
  async function generatePfd() {
    if (!srcProject) { window.alert('Pick the flowsheet project to build the PFD from.'); return }
    if (d.items.length > 0 && !window.confirm('Replace this PFD with one generated from the flowsheet? Your title block is kept; you can undo with Ctrl+Z.')) return
    setBusy(true)
    const fs = srcProject === projectId && linked ? linked.fs : await onLinkProject(srcProject)
    setBusy(false)
    if (!fs) { window.alert('Could not load that project.'); return }
    if (fs.units.length === 0) { window.alert('That flowsheet is empty. Add units and streams to the project first.'); return }
    set(withAuthor(pfdFromFlowsheet(fs, d), fs))
    setSel(NONE); setTimeout(fit, 0)
  }
  async function startFromPfd() {
    if (!srcPfd) { window.alert('Pick the PFD to start from.'); return }
    if (d.items.length > 0 && !window.confirm('Replace this P&ID with the equipment and lines from the PFD? You can undo with Ctrl+Z.')) return
    setBusy(true)
    const pfd = await loadPfd(srcPfd)
    setBusy(false)
    if (!pfd || pfd.items.length === 0) { window.alert('That PFD is empty.'); return }
    set(withAuthor(pidFromPfd(pfd, d)))
    setSel(NONE)
  }
  function withAuthor(x: Drawing, fs?: Flowsheet): Drawing {
    const t = { ...x.title }
    if (!t.drawn && author) t.drawn = author
    if (!t.date) t.date = new Date().toISOString().slice(0, 10)
    if (!t.client && fs?.info?.client) t.client = fs.info.client
    return { ...x, title: t }
  }
  function sheetSvg() {
    const svg = svgRef.current!.cloneNode(true) as SVGSVGElement
    svg.querySelectorAll('[data-ui]').forEach((n) => n.remove())
    svg.setAttribute('width', String(W)); svg.setAttribute('height', String(H))
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    return new XMLSerializer().serializeToString(svg)
  }
  const fileBase = () => (d.title.number || kind.toUpperCase()).replace(/[^\w.-]+/g, '_')
  function download(blob: Blob, name: string) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = name
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  function exportSvg() { download(new Blob([sheetSvg()], { type: 'image/svg+xml' }), `${fileBase()}.svg`); setMenu(false) }
  function exportPng() {
    const img = new Image()
    const url = URL.createObjectURL(new Blob([sheetSvg()], { type: 'image/svg+xml' }))
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = W * 2; c.height = H * 2
      const ctx = c.getContext('2d')!
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((b) => b && download(b, `${fileBase()}.png`), 'image/png')
    }
    img.src = url
    setMenu(false)
  }
  function exportDxf() { if (svgRef.current) download(new Blob([toDxf(sheetEntities(svgRef.current), { w: W, h: H })], { type: 'application/dxf' }), `${fileBase()}.dxf`); setMenu(false) }
  function printPdf() {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<!doctype html><html><head><title>${fileBase()}</title><style>@page{size:${mm[0]}mm ${mm[1]}mm;margin:0}html,body{margin:0}svg{width:${mm[0]}mm;height:${mm[1]}mm;display:block}</style></head><body>${sheetSvg()}</body></html>`)
    w.document.close()
    setTimeout(() => { w.focus(); w.print() }, 300)
    setMenu(false)
  }

  // ----- derived
  const one = count === 1
  const selItem = one ? d.items.find((i) => i.id === sel.items[0]) : undefined
  const selLine = one ? d.lines.find((l) => l.id === sel.lines[0]) : undefined
  const selMark = one ? d.marks?.find((m) => m.id === sel.marks[0]) : undefined
  const grouped = [...d.items.filter((i) => sel.items.includes(i.id)), ...d.lines.filter((l) => sel.lines.includes(l.id)), ...(d.marks ?? []).filter((m) => sel.marks.includes(m.id))].some((x) => x.g)
  const streamCols = useMemo(() => {
    if (kind !== 'pfd' || !d.table) return []
    return d.items
      .filter((i) => i.sym === 'stream_no' && i.link && linked?.fs.streams.some((s) => s.id === i.link))
      .map((i) => ({ no: i.tag, s: linked!.fs.streams.find((s) => s.id === i.link)! }))
      .sort((a, b) => (Number(a.no) || 0) - (Number(b.no) || 0) || a.no.localeCompare(b.no))
  }, [kind, d.table, d.items, linked])
  const findings = useMemo(() => check(doc, kind).filter((i) => i.level !== 'info').length, [doc, kind])
  const palette = SYMBOLS.filter((s) => kind === 'pid' || !s.pid)
  const kinds = LINE_KINDS.filter((k) => kind === 'pid' || !k.pid)
  const selCls = 'h-7 rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-slate-200'
  const cursor = drag?.kind === 'pan' ? 'cursor-grabbing' : space || tool === 'hand' ? 'cursor-grab' : tool === 'line' || tool === 'mark' ? 'cursor-crosshair' : tool === 'text' ? 'cursor-text' : 'cursor-default'
  const pickable = tool === 'select' && !space

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[230px_1fr_260px]">
      <Palette kind={kind} symbols={palette} mine={library.symbols} blocks={library.blocks} onPick={(id) => place(id)} onBlock={placeBlock} onDraw={() => setDesign({})} onEdit={(c) => setDesign({ edit: c })}
        onDelete={(id) => { void onLibrary({ ...library, symbols: library.symbols.filter((s) => s.id !== id) }).then((err) => setNote(err ?? 'Deleted. Drawings that use the symbol keep it.')) }}
        onDeleteBlock={(id) => { void onLibrary({ ...library, blocks: library.blocks.filter((b) => b.id !== id) }).then((err) => setNote(err ?? 'Block deleted.')) }} />
      <section className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-1 border-b border-[#1f2b45] bg-[#111c33] px-2 py-1.5 text-xs">
          <ToolBtn on={tool === 'select'} onClick={() => { setTool('select'); setDraft(null) }} title="Select and move (V). Drag a box to select several, Shift+click to add">Select</ToolBtn>
          <ToolBtn on={tool === 'hand'} onClick={() => { setTool('hand'); setDraft(null) }} title="Move the sheet (H), or hold Space and drag">Hand</ToolBtn>
          <ToolBtn on={tool === 'line'} onClick={() => setTool('line')} title="Draw a line (L). Click to add bends, click a port or press Enter to finish.">Line</ToolBtn>
          <select aria-label="Line type" value={lineKind} onChange={(e) => { setLineKind(e.target.value as LineKind); setTool('line') }} className={`${selCls} max-w-[124px]`}>{kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
          <ToolBtn on={tool === 'text'} onClick={() => setTool('text')} title="Add a text note (T)">Text</ToolBtn>
          <ToolBtn on={tool === 'mark'} onClick={() => { setTool('mark'); setDraft(null) }} title="Draw freely on the sheet (D)">Draw</ToolBtn>
          <select aria-label="What to draw" value={markType} onChange={(e) => { setMarkType(e.target.value as MarkType); setTool('mark'); setDraft(null) }} className={`${selCls} max-w-[104px]`}>{MARKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select aria-label="Colour" value={markColor} onChange={(e) => setMarkColor(e.target.value as MarkColor)} className={selCls}><option value="red">Red</option><option value="blue">Blue</option><option value="ink">Black</option></select>
          <span className="mx-1 h-5 w-px bg-[#1f2b45]" />
          <ToolBtn onClick={undo} title="Undo (Ctrl+Z)" disabled={past.current.length === 0}>Undo</ToolBtn>
          <ToolBtn onClick={redo} title="Redo (Ctrl+Shift+Z)" disabled={future.current.length === 0}>Redo</ToolBtn>
          <span className="mx-1 h-5 w-px bg-[#1f2b45]" />
          <ToolBtn on={!!panel && panel !== 'check'} onClick={() => onPanel(panel && panel !== 'check' ? null : 'equipment')} title="Equipment, line, valve and instrument lists">Lists</ToolBtn>
          <ToolBtn on={panel === 'check'} onClick={() => onPanel(panel === 'check' ? null : 'check')} title="Find duplicate tags, open line ends and other mistakes">Check{findings ? ` ${findings}` : ''}</ToolBtn>
          <span className="mx-1 h-5 w-px bg-[#1f2b45]" />
          {kind === 'pfd' ? (
            <span className="inline-flex items-center gap-1">
              <select aria-label="Flowsheet project" value={srcProject} onChange={(e) => setSrcProject(e.target.value)} className={`${selCls} max-w-[150px]`}><option value="">Flowsheet project…</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <ToolBtn onClick={generatePfd} disabled={busy} title="Build the PFD from the units and streams of the chosen HydroCore project, and link the stream table to its mass balance" accent>Generate PFD</ToolBtn>
              <label className="ml-1 flex items-center gap-1 text-slate-300"><input type="checkbox" checked={!!d.table} onChange={(e) => set({ ...d, table: e.target.checked })} className="accent-[#93D419]" /> Stream table</label>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <select aria-label="PFD to start from" value={srcPfd} onChange={(e) => setSrcPfd(e.target.value)} className={`${selCls} max-w-[150px]`}><option value="">PFD…</option>{pfds.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <ToolBtn onClick={startFromPfd} disabled={busy} title="Copy the equipment and process lines from the chosen PFD" accent>Start from PFD</ToolBtn>
            </span>
          )}
          <div className="ml-auto flex items-center gap-1">
            <ToolBtn onClick={() => setZoom((z) => Math.max(0.15, +(z - 0.1).toFixed(2)))} title="Zoom out">−</ToolBtn>
            <span className="w-10 text-center font-mono text-slate-400">{Math.round(zoom * 100)}%</span>
            <ToolBtn onClick={() => setZoom((z) => Math.min(3, +(z + 0.1).toFixed(2)))} title="Zoom in">+</ToolBtn>
            <ToolBtn onClick={fit} title="Fit sheet">Fit</ToolBtn>
            <div className="relative">
              <ToolBtn onClick={() => setMenu((m) => !m)} title="Export the sheet">Export ▾</ToolBtn>
              {menu && (
                <div className="absolute right-0 top-8 z-20 w-56 rounded-lg border border-[#1f2b45] bg-[#111c33] p-1 shadow-xl">
                  <MenuBtn onClick={printPdf}>Print / PDF ({d.size ?? 'A3'})</MenuBtn>
                  <MenuBtn onClick={exportDxf}>DXF for AutoCAD and other CAD</MenuBtn>
                  <MenuBtn onClick={exportSvg}>SVG (vector)</MenuBtn>
                  <MenuBtn onClick={exportPng}>PNG image</MenuBtn>
                </div>
              )}
            </div>
          </div>
        </div>

        <div ref={boxRef} className="min-h-0 flex-1 overflow-auto bg-[#0b1220] p-4" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }}
          onDragOver={(e) => { if (e.dataTransfer.types.includes('text/hc-sym')) e.preventDefault() }}
          onDrop={(e) => { const id = e.dataTransfer.getData('text/hc-sym'); if (id && SYM[id]) { e.preventDefault(); place(id, toSvg(e)) } }}
        >
          <svg
            ref={svgRef} width={W * zoom} height={H * zoom} viewBox={`0 0 ${W} ${H}`}
            className={`select-none touch-none shadow-2xl ${cursor}`} style={{ background: PAPER, fontFamily: 'Arial, Helvetica, sans-serif' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
            onDoubleClick={() => {
              if (draft) { finishLine(); return }
              if (selItem?.sym === 'offpage' && selItem.toSheet && sheetName(selItem.toSheet)) onGoSheet(selItem.toSheet, selItem.tag)
            }}
            role="img" aria-label={kind === 'pfd' ? 'Process flow diagram sheet' : 'P&ID sheet'}
          >
            <defs>
              <marker id="dArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill={INK} /></marker>
              <pattern id="dGrid" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9" fill="#d6dbe3" /></pattern>
            </defs>
            <rect width={W} height={H} fill={PAPER} />
            <rect data-ui="1" x={FRAME} y={FRAME} width={W - 2 * FRAME} height={H - 2 * FRAME} fill="url(#dGrid)" />
            <Frame w={W} h={H} />
            <TitleBlockView w={W} h={H} t={d.title} kind={kind} project={linked?.fs.info?.client} sheetNo={sheetNo} logo={doc.logo} size={d.size ?? 'A3'} />
            <RevTable w={W} h={H} revs={d.revs ?? []} />
            {kind === 'pfd' && d.table && <StreamTable w={W} h={H} cols={streamCols} fs={linked?.fs} result={linked?.result} fmt={fmt} />}

            {d.lines.map((l) => {
              const st = LINE_STYLE[l.kind], lp = l.label ? labelPos(l.pts) : null
              return (
                <g key={l.id} data-line={l.id} data-layer={l.kind === 'process' || l.kind === 'secondary' ? 'PROCESS' : l.kind === 'utility' ? 'UTILITY' : 'SIGNAL'} className={pickable ? 'cursor-pointer' : ''}>
                  <path data-ui="1" d={pathOf(l.pts)} fill="none" stroke="transparent" strokeWidth={12} />
                  <path d={pathOf(l.pts)} fill="none" stroke={INK} strokeWidth={st.w} strokeDasharray={st.dash} strokeLinejoin="round" markerEnd={l.arrow ? 'url(#dArr)' : undefined} />
                  {st.mark && lineMarks(l.pts, st.mark)}
                  {lp && <text x={lp.x} y={lp.y} textAnchor={lp.anchor} fontSize={10} fill={INK}>{l.label}</text>}
                  {sel.lines.includes(l.id) && <path data-ui="1" d={pathOf(l.pts)} fill="none" stroke={SEL} strokeWidth={st.w + 5} strokeOpacity={0.35} />}
                </g>
              )
            })}

            {d.items.map((it) => {
              const s = SYM[it.sym], b = itemBox(it), valve = s.cat === 'Valves' || s.cat === 'Fittings', flip = it.mirror && !s.inside
              return (
                <g key={it.id} data-item={it.id} data-layer={s.cat === 'Valves' || s.cat === 'Fittings' ? 'VALVES' : s.cat === 'Instruments' ? 'INSTRUMENTS' : 'EQUIPMENT'} className={pickable ? 'cursor-move' : ''}>
                  <g transform={`translate(${it.x} ${it.y})${it.rot ? ` rotate(${it.rot} ${s.w / 2} ${s.h / 2})` : ''}${flip ? ` matrix(-1 0 0 1 ${s.w} 0)` : ''}`}>
                    {s.inside ? <SymbolShape id={it.sym} tag={it.tag} /> : <SymbolShape id={it.sym} mirror={flip} />}
                  </g>
                  {it.sym === 'text'
                    ? (it.text || '').split('\n').map((ln, i) => <text key={i} x={it.x} y={it.y + 14 + i * 15} fontSize={12} fill={INK}>{ln}</text>)
                    : !s.inside && it.sym !== 'node' && (it.tag || it.text) && (
                      <g>
                        {it.tag && <text stroke="#fff" strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: 'stroke' }} x={b.cx} y={valve ? b.y - 5 : b.y + b.h + 15} textAnchor="middle" fontSize={valve ? 9.5 : 11.5} fontWeight={700} fill={INK}>{it.tag}</text>}
                        {it.text && !valve && <text stroke="#fff" strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: 'stroke' }} x={b.cx} y={b.y + b.h + (it.tag ? 28 : 15)} textAnchor="middle" fontSize={10} fill="#374151">{it.text.slice(0, 40)}</text>}
                      </g>
                    )}
                  {it.sym === 'offpage' && it.toSheet && sheetName(it.toSheet) && (
                    <text stroke="#fff" strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: 'stroke' }} x={b.cx} y={b.y + b.h + 13} textAnchor="middle" fontSize={9.5} fontStyle="italic" fill="#374151">{d.lines.some((l) => l.to?.item === it.id) ? 'to ' : 'from '}{sheetName(it.toSheet)!.slice(0, 26)}</text>
                  )}
                  <rect data-ui="1" x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} fill="transparent" />
                  {sel.items.includes(it.id) && <rect data-ui="1" x={b.x - 6} y={b.y - 6} width={b.w + 12} height={b.h + 12} fill={SEL} fillOpacity={0.08} stroke={SEL} strokeWidth={2} rx={4} />}
                </g>
              )
            })}

            {[...(d.marks ?? []), ...(drag?.kind === 'mark' ? [drag.m] : [])].map((m) => {
              const b = markBox(m)
              return (
                <g key={m.id} data-mark={m.id} data-layer="MARKUP" className={pickable ? 'cursor-move' : ''}>
                  <MarkView m={m} />
                  <path data-ui="1" d={m.t === 'pen' || m.t === 'line' || m.t === 'arrow' ? pathOf(m.pts) : `M${b.x0} ${b.y0}H${b.x1}V${b.y1}H${b.x0}Z`} fill={m.t === 'delta' ? 'transparent' : 'none'} stroke="transparent" strokeWidth={14} />
                  {sel.marks.includes(m.id) && <rect data-ui="1" x={b.x0 - 6} y={b.y0 - 6} width={b.x1 - b.x0 + 12} height={b.y1 - b.y0 + 12} fill="none" stroke={SEL} strokeWidth={1.5} strokeDasharray="5 4" pointerEvents="none" />}
                </g>
              )
            })}

            {/* Handles */}
            {selLine && tool === 'select' && selLine.pts.map((p, i) => <rect data-ui="1" key={i} data-vertex={`${selLine.id}:${i}`} x={p.x - 5} y={p.y - 5} width={10} height={10} fill={SEL} stroke={PAPER} strokeWidth={1.5} className="cursor-move" />)}
            {selMark && tool === 'select' && selMark.t !== 'pen' && selMark.t !== 'delta' && selMark.pts.map((p, i) => <rect data-ui="1" key={i} data-corner={`${selMark.id}:${i}`} x={p.x - 5} y={p.y - 5} width={10} height={10} fill={SEL} stroke={PAPER} strokeWidth={1.5} className="cursor-move" />)}
            {drag?.kind === 'box' && <rect data-ui="1" x={Math.min(drag.a.x, drag.b.x)} y={Math.min(drag.a.y, drag.b.y)} width={Math.abs(drag.b.x - drag.a.x)} height={Math.abs(drag.b.y - drag.a.y)} fill={SEL} fillOpacity={0.07} stroke={SEL} strokeWidth={1.2} strokeDasharray="5 4" />}

            {/* Ports while drawing lines */}
            {tool === 'line' && ports.map((o) => <circle data-ui="1" key={`${o.item}:${o.port}`} cx={o.p.x} cy={o.p.y} r={3.5} fill="#38bdf8" fillOpacity={0.8} />)}
            {tool === 'line' && hoverPort && <circle data-ui="1" cx={hoverPort.x} cy={hoverPort.y} r={8} fill="none" stroke="#38bdf8" strokeWidth={2} />}
            {draft && (() => {
              const last = draft.pts[draft.pts.length - 1], c = draft.cursor
              const tail = last.x === c.x || last.y === c.y ? [c] : [{ x: c.x, y: last.y }, c]
              return <path data-ui="1" d={pathOf([...draft.pts, ...tail])} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="6 4" />
            })()}
          </svg>
        </div>
        {panel && <ListsPanel doc={doc} kind={kind} tab={panel} onTab={onPanel} onClose={() => onPanel(null)} fileBase={fileBase()} download={download}
          onShow={(s, x) => { if (s !== sheetId) onShow(s, x); else { setTool('select'); setSel(x); reveal(x) } }}
          onItem={(s, id, p) => (s === sheetId ? patchItem(id, p) : onPatchItem(s, id, p))} />}
        <p role="status" className="border-t border-[#1f2b45] bg-[#111c33] px-3 py-1.5 text-[11px] text-slate-400">
          {note || (tool === 'line'
            ? draft ? 'Click to add a bend (Shift: straight segment). Click a blue port or press Enter / double-click to finish. Esc cancels.' : 'Click a blue port or anywhere on the sheet to start a line.'
            : tool === 'mark' ? (markType === 'delta' ? 'Click to place a revision triangle.' : 'Drag on the sheet to draw. Shift keeps lines straight. Esc returns to Select.')
            : tool === 'hand' ? 'Drag to move the sheet. The mouse wheel zooms.'
            : 'Drag a box to select, Shift+click adds. Ctrl+C, V, D copies; Ctrl+G groups; R rotates, M mirrors. Hold Space to move the sheet, wheel to zoom.')}
        </p>
      </section>

      <Inspector
        kind={kind} d={d} sel={sel} count={count} item={selItem} line={selLine} mark={selMark} grouped={grouped}
        onItem={(p) => selItem && patchItem(selItem.id, p)} onLine={(p) => selLine && patchLine(selLine.id, p)} onMark={(p) => selMark && patchMark(selMark.id, p)}
        onTitle={(t) => set({ ...d, title: t })}
        onRotate={() => turn(rotated)} onMirror={() => turn(mirrored)}
        onStraighten={() => selLine && patchLine(selLine.id, { pts: routeLine(d.items, selLine.pts[0], selLine.from, selLine.pts[selLine.pts.length - 1], selLine.to) })}
        onRerouteAll={() => set(rerouteAll(d))} onDelete={remove} onDuplicate={duplicate}
        onAlign={(a) => set(alignItems(d, sel.items, a))} onGroup={group} onSaveBlock={saveBlock}
        onSize={(size) => { const { size: _s, ...r } = d; set(size === 'A3' ? r : { ...r, size }) }}
        onRevs={(revs, t) => set({ ...d, revs, ...(t ? { title: t } : {}) })} freeSeq={() => nextSeq(doc.sheets)}
        logo={doc.logo} savedLogo={library.logo} onLogo={onLogo} author={author}
        sheets={sheets.filter((x) => x.id !== sheetId)} onGoSheet={onGoSheet} onPair={onPair}
        flowIn={!!selItem && d.lines.some((l) => l.to?.item === selItem.id)}
      />
      {design && <SymbolDesigner edit={design.edit} onClose={() => setDesign(null)} onSave={async (c) => { const err = await onSymbol(c); if (!err) { setDesign(null); setNote(design.edit ? 'Symbol saved.' : 'Saved to My symbols. Click it in the library to place it.') } return err }} />}
    </div>
  )
}

function MenuBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="block w-full rounded-md px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10">{children}</button>
}
