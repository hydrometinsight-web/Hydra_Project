'use client'

// PFD and P&ID drawing area: a sheet with a symbol library, orthogonal process and signal lines, free marks,
// a title block and (on the PFD) a stream table that reads the live mass balance.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { BalanceResult, Flowsheet } from '@/lib/hydrocore/flowsheet'
import { lineNoText, type LineNo, type Sheet, type TableSrc, type Tbl,
  SYMBOLS, SYM, FRAME, canSize, canStretch, dId, emptyDrawing, TABLE_BOX, isCustomId, itemBox, nextTag, portXY, relAt, registerCustom, routeLine, sheetDims, sized,
  type Block, type Clip, type CustomSym, type DItem, type DLine, type DMark, type Drawing, type DrawingDoc, type DrawingKind, type Library, type LineEnd, type LineKind, type MarkColor, type MarkType, type Pt,
} from '@/lib/hydrocore/drawingModel'
import {
  NONE, alignItems, copySel, groupOf, insertInline, isInline, handlesFor, inBox, linePaths, markBox, mirrored, moveSel, nextSeq, oneItem, pasteClip, sizeItems, tagSpots, removeSel, rerouteAll, resizeItem, rotated, scaleSel, selBox, selCount, seqsOf, setGroup, tagsOf, toggle, turnItems, usualSpot, withGroups, type Handle, type Sel, flowKind,
} from '@/lib/hydrocore/drawingOps'
import { checkAll, labelSpots, allLists, isLegendSheet, listFor } from '@/lib/hydrocore/drawingPlus'
import { pfdFromFlowsheet, pidFromPfd } from '@/lib/hydrocore/drawingAuto'
import { thinOut } from '@/lib/hydrocore/svgGeom'
import { toDxf } from '@/lib/hydrocore/dxf'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { INK, PAPER } from './Symbols'
import { Defs, ItemInk, LineInk, PrintSheet, tableSize, useTables } from './SheetBody'
import { Frame, LINE_STYLE, MarkView, RevTable, StreamTable, TitleBlockView, labelPos, pathOf, type Fmt } from './SheetParts'
import { sheetEntities } from './domGeom'
import Palette from './Palette'
import Inspector, { type SheetInfo } from './Inspector'
import ListsPanel, { type PanelTab } from './ListsPanel'
import SymbolDesigner from './SymbolDesigner'
import Toolbar, { RIBBON_SYMBOLS, type Tool } from './Toolbar'
import ContextCard, { type Act } from './ContextCard'

export type { SheetInfo }
type End = LineEnd
const endOf = (h: End): End => ({ item: h.item, port: h.port, ...(h.u !== undefined ? { u: h.u, v: h.v } : {}) })
type Drag =
  | { kind: 'move'; start: Pt; orig: Drawing; moved: boolean; sel: Sel; only: Sel }
  | { kind: 'box'; a: Pt; b: Pt; add: Sel }
  | { kind: 'vertex'; line: string; idx: number; orig: Drawing; moved: boolean }
  | { kind: 'corner'; mark: string; idx: number; orig: Drawing; moved: boolean }
  | { kind: 'size'; h: Handle; start: Pt; at: Pt; orig: Drawing; moved: boolean; sel: Sel }
  | { kind: 'tag'; item: string; start: Pt; tx: number; ty: number; orig: Drawing; moved: boolean; only: Sel }
  | { kind: 'label'; line: string; start: Pt; lx: number; ly: number; orig: Drawing; moved: boolean }
  | { kind: 'mark'; m: DMark }
  | { kind: 'pan'; sx: number; sy: number; sl: number; st: number }
  | null
type Draft = { pts: Pt[]; from?: End; cursor: Pt } | null

const GRID = 10
const SNAP = 14
const snap = (v: number, k = GRID) => Math.round(v / k) * k
const SEL = '#2563eb'
const PAD = 16
/** Small choices of this browser, such as panel sizes. They are a convenience, so a blocked storage is fine. */
const recall = (k: string) => { try { return localStorage.getItem(`hc-draw-${k}`) } catch { return null } }
const remember = (k: string, v: string) => { try { localStorage.setItem(`hc-draw-${k}`, v) } catch { /* not kept */ } }
// Kept while the tab is open, so a copy can be pasted on another sheet or in another drawing
let clipboard: Clip | null = null

export type Linked = { fs: Flowsheet; result: BalanceResult } | null
type Ref = { id: string; name: string }

export default function DrawingEditor({ kind, drawing, onChange, linked, projectId, projects, onLinkProject, pfds, loadPfd, fmt, author, sheets, sheetId, sheetNo, onGoSheet, onPair, focus, others, loadDoc, doc, library, onLibrary, onSymbol, onPatchItem, onShow, onLogo, onLegend, everywhere, onEverywhere, onTotal, onVersions, panel, onPanel, tabs }: {
  onVersions: () => void
  kind: DrawingKind
  /** The sheet tabs, shown under the drawing. */
  tabs?: React.ReactNode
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
  /** Drawings of the other kind, to compare with. */
  others: Ref[]
  loadDoc: (id: string) => Promise<DrawingDoc | null>
  /** Select and show these objects when the sheet opens. */
  focus?: { sel: Sel; n: number }
  doc: DrawingDoc
  library: Library
  /** Saves the user's symbols and blocks. Resolves to an error text, or null. */
  onLibrary: (l: Library) => Promise<string | null>
  onSymbol: (c: CustomSym) => Promise<string | null>
  onPatchItem: (sheet: string, id: string, p: Partial<DItem>) => void
  onShow: (sheet: string, sel: Sel) => void
  onLegend: () => void; everywhere: boolean; onEverywhere: () => void; onTotal: () => void; onLogo: (l?: string) => void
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
  const [hoverPort, setHoverPort] = useState<{ x: number; y: number; name: string } | null>(null)
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)
  const [pal, setPal] = useState({ open: false, pinned: false })
  const [panelH, setPanelH] = useState(240)
  const [dataOpen, setDataOpen] = useState(false)
  useEffect(() => {
    const pin = recall('pin'), on = pin ? pin === '1' : window.innerWidth >= 1700
    if (on) setPal({ open: true, pinned: true })
    const h = Number(recall('lists')); if (h >= 120) setPanelH(h)
    setDataOpen(recall('data') === '1')
  }, [])
  const [design, setDesign] = useState<{ edit?: CustomSym } | null>(null)
  const [note, setNote] = useState('')
  // A message makes room for the tip again after a while
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 7000); return () => clearTimeout(t) }, [note])
  useEffect(() => { if (tool === 'line' || tool === 'mark' || tool === 'text') setNote('') }, [tool])
  const [side, setSide] = useState(() => { try { return localStorage.getItem('hc-draw-side') !== '0' } catch { return true } })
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

  // Typing in one field, or one pull on a slider, is a single undo step
  const last = useRef({ key: '', t: 0 })
  const set = useCallback((next: Drawing, key = '') => {
    const now = Date.now(), same = !!key && last.current.key === key && now - last.current.t < 1500
    last.current = { key, t: now }
    if (!same) past.current = [...past.current.slice(-60), dRef.current]
    future.current = []; onChange(next)
  }, [onChange])
  const keep = (orig: Drawing) => { last.current.key = ''; past.current = [...past.current.slice(-60), orig]; future.current = [] }
  const undo = () => { last.current.key = ''; const p = past.current.pop(); if (p) { future.current.push(dRef.current); onChange(p) } }
  const redo = () => { const f = future.current.pop(); if (f) { past.current.push(dRef.current); onChange(f) } }

  // ----- view. The sheet sits in the middle of the area when it is smaller than it.
  const view = useRef<'sheet' | 'drawing' | ''>('sheet')
  const origin = useCallback((z: number) => { const el = boxRef.current; return el ? { x: Math.max(PAD, (el.clientWidth - W * z) / 2), y: Math.max(PAD, (el.clientHeight - H * z) / 2) } : { x: PAD, y: PAD } }, [W, H])
  const centreOn = useCallback((b: { x0: number; y0: number; x1: number; y1: number }, z: number) => {
    const go = () => { const el = boxRef.current, o = origin(z); el?.scrollTo({ left: ((b.x0 + b.x1) / 2) * z + o.x - el.clientWidth / 2, top: ((b.y0 + b.y1) / 2) * z + o.y - el.clientHeight / 2 }) }
    setZoom(z); setTimeout(go, 30)
  }, [origin])
  const fit = useCallback(() => {
    const el = boxRef.current
    view.current = 'sheet'
    if (el) setZoom(Math.max(0.15, Math.min(1.4, (el.clientWidth - 2 * PAD) / W, (el.clientHeight - 2 * PAD) / H)))
  }, [W, H])
  const fitWidth = () => { const el = boxRef.current; if (el) { view.current = ''; centreOn({ x0: 0, x1: W, y0: 0, y1: 0 }, Math.max(0.15, Math.min(1.4, (el.offsetWidth - 2 * PAD - 12) / W))) } }
  const fitDrawing = useCallback(() => {
    const x = dRef.current, el = boxRef.current, b = selBox(x, { items: x.items.map((i) => i.id), lines: x.lines.map((l) => l.id), marks: (x.marks ?? []).map((m) => m.id) })
    if (!b || !el) { fit(); return }
    view.current = 'drawing'
    // Room for the tags around the symbols
    centreOn(b, Math.max(0.15, Math.min(2, el.clientWidth / (b.x1 - b.x0 + 120), el.clientHeight / (b.y1 - b.y0 + 90))))
  }, [fit, centreOn])
  useEffect(() => { fit() }, [fit])

  /** Scrolls the sheet so that the objects are in the middle, zooming in when they would be too small to read. */
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const reveal = useCallback((s: Sel) => {
    const b = selBox(dRef.current, s), el = boxRef.current
    if (!b || !el) return
    view.current = ''
    centreOn(b, Math.min(Math.max(zoomRef.current, 0.8), Math.max(0.3, Math.min(el.clientWidth / (b.x1 - b.x0 + 160), el.clientHeight / (b.y1 - b.y0 + 160)))))
  }, [centreOn])
  // When a panel opens or the window changes: a fitted sheet stays fitted, and a selected object stays in view
  const selRef = useRef(sel)
  selRef.current = sel
  useEffect(() => {
    const el = boxRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let w = el.offsetWidth, h = el.offsetHeight
    const ro = new ResizeObserver(() => {
      const nw = el.offsetWidth, nh = el.offsetHeight, less = nh < h && nw === w
      if (nw === w && nh === h) return
      w = nw; h = nh
      if (!less && view.current === 'sheet') { fit(); return }
      if (!less && view.current === 'drawing') { fitDrawing(); return }
      const b = selBox(dRef.current, selRef.current), z = zoomRef.current, o = origin(z)
      if (b && (b.y1 * z + o.y > el.scrollTop + nh || b.y0 * z + o.y < el.scrollTop || b.x1 * z + o.x > el.scrollLeft + nw || b.x0 * z + o.x < el.scrollLeft)) centreOn(b, Math.min(z, Math.max(0.3, (nh - 40) / (b.y1 - b.y0 + 40))))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [fit, fitDrawing, origin, centreOn])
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
      view.current = ''; setCtx(null)
      setZoom((z) => {
        const nz = Math.max(0.15, Math.min(3, z * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0012)))
        // keep the first anchor until the scroll has been applied, so fast wheel bursts stay on the same point
        const a = anchor.current
        anchor.current = a ? { ...a, cx, cy } : { px: (el.scrollLeft + cx - origin(z).x) / z, py: (el.scrollTop + cy - origin(z).y) / z, cx, cy }
        return +nz.toFixed(3)
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [origin])
  const zoomBy = (f: number) => {
    const el = boxRef.current, z = zoomRef.current, o = origin(z)
    if (!el) return
    view.current = ''
    const cx = el.clientWidth / 2, cy = el.clientHeight / 2
    anchor.current = { px: (el.scrollLeft + cx - o.x) / z, py: (el.scrollTop + cy - o.y) / z, cx, cy }
    setZoom(+Math.max(0.15, Math.min(3, z * f)).toFixed(3))
  }
  useLayoutEffect(() => {
    const a = anchor.current, el = boxRef.current
    if (!a || !el) return
    const o = origin(zoom)
    el.scrollLeft = a.px * zoom + o.x - a.cx
    el.scrollTop = a.py * zoom + o.y - a.cy
    anchor.current = null
  }, [zoom, origin])

  const toSvg = (e: { clientX: number; clientY: number }): Pt => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgRef.current!.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }
  const ports = useMemo(() => d.items.flatMap((it) => SYM[it.sym].ports.map((_, i) => ({ item: it.id, port: i, p: portXY(it, i) }))), [d.items])
  const portNear = (p: Pt): (End & { p: Pt }) | undefined => {
    let best: (typeof ports)[number] | undefined, dist = SNAP
    for (const o of ports) { const k = Math.hypot(o.p.x - p.x, o.p.y - p.y); if (k < dist) { dist = k; best = o } }
    return best ?? wallNear(p)
  }
  /** A free place on the outside of equipment, for lines and instruments that do not end on a nozzle. */
  function wallNear(p: Pt): (End & { p: Pt }) | undefined {
    const svg = svgRef.current, q = { x: snap(p.x), y: snap(p.y) }
    if (!svg) return undefined
    for (const it of [...d.items].reverse()) {
      const s = SYM[it.sym], b = itemBox(it)
      if (!(groupOf(s.cat) === 'equipment' || (s.cat === 'Instruments' && !s.inside)) || p.x < b.x - SNAP || p.x > b.x + b.w + SNAP || p.y < b.y - SNAP || p.y > b.y + b.h + SNAP) continue
      const g = svg.querySelector(`[data-item="${it.id}"] > g`), inv = svg.getScreenCTM()?.inverse()
      if (!g || !inv) continue
      const at: Pt[] = []
      g.querySelectorAll('path,rect,circle,ellipse,line').forEach((n) => {
        const el = n as SVGGeometryElement, m = el.getScreenCTM(), len = el.getTotalLength?.() ?? 0
        if (!m || !len) return
        const t = inv.multiply(m), k = Math.min(2, len / 8)
        for (let x = 0; x <= len; x += k) { const r = el.getPointAtLength(x), c = new DOMPoint(r.x, r.y).matrixTransform(t); at.push({ x: c.x, y: c.y }) }
      })
      let best: Pt | undefined, dist = Infinity
      for (const c of at) { const k = Math.hypot(c.x - q.x, c.y - q.y); if (k < dist) { dist = k; best = c } }
      if (!best) continue
      // Lines end on the outside, not on something drawn inside the vessel
      const flat = Math.min(best.x - b.x, b.x + b.w - best.x) < Math.min(best.y - b.y, b.y + b.h - best.y), sign = flat ? (best.x > b.cx ? 1 : -1) : best.y > b.cy ? 1 : -1
      for (const c of at) if (flat ? Math.abs(c.y - best.y) < 1.5 && (c.x - best.x) * sign > 0 : Math.abs(c.x - best.x) < 1.5 && (c.y - best.y) * sign > 0) best = c
      if (Math.hypot(best.x - p.x, best.y - p.y) > SNAP + 4) continue
      const w = { x: flat ? Math.round(best.x) : q.x, y: flat ? q.y : Math.round(best.y) }
      return { item: it.id, port: 0, ...relAt(it, w), p: w }
    }
    return undefined
  }

  const portName = (o: End) => { if (o.u !== undefined) return 'Free connection'; const it = d.items.find((i) => i.id === o.item); return (it && SYM[it.sym].portNames?.[o.port]) || '' }

  // ----- placing
  function visibleSpot(): Pt {
    const el = boxRef.current
    if (!el) return { x: 200, y: 200 }
    const o = origin(zoom)
    return { x: (el.scrollLeft + el.clientWidth / 2 - o.x) / zoom, y: (el.scrollTop + el.clientHeight / 2 - o.y) / zoom }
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
  // The quick row keeps its order. A symbol that is not in it yet takes the first place, the last one leaves
  const [quick, setQuick] = useState<string[]>(() => { const std = kind === 'pid' ? ['v_ball', 'v_gate', 'v_check', 'v_control', 'i_field', 'i_dcs', 'pump'] : ['tank_agitated', 'tank', 'pump', 'filter_press', 'hx', 'stream_no', 'offpage']; try { const got: string[] = JSON.parse(localStorage.getItem(`hc-draw-quick-${kind}`) ?? '[]'); return [...got, ...std].filter((x, n, z) => SYM[x] && z.indexOf(x) === n).slice(0, 7) } catch { return std } })
  const used = (sym: string) => { if (sym === 'text' || sym === 'node' || RIBBON_SYMBOLS(kind).includes(sym) || quick.includes(sym) || SYM[sym]?.shapes) return; const n = [sym, ...quick].slice(0, 7); setQuick(n); remember(`quick-${kind}`, JSON.stringify(n)) }
  function place(sym: string, at?: Pt) {
    used(sym)
    const s = SYM[sym]
    const p = at ? { x: snap(at.x - s.w / 2), y: snap(at.y - s.h / 2) } : freeSpot(s.w, s.h)
    const n = d.items.filter((i) => i.sym === 'stream_no').length + 1
    // Tags run through all sheets, so the same number is not given twice
    const tag = sym === 'stream_no' ? String(n) : sym === 'offpage' ? 'TO ...' : s.prefix ? nextTag(doc.sheets.flatMap((x) => x.items), s.prefix) : ''
    const it: DItem = { id: dId('i'), sym, rot: 0, x: p.x, y: p.y, tag, ...(sym === 'text' ? { text: 'Note' } : {}), ...(sym === 'autotable' ? { tbl: { src: kind === 'pfd' ? 'streams' : 'equipment' } } : {}) }
    // Dropped on a pipe, or picked while a pipe is selected: the symbol goes into that pipe
    const pipe = !at && sel.lines.length === 1 && !sel.items.length ? d.lines.find((l) => l.id === sel.lines[0]) : undefined
    const mid = pipe && pipe.pts.slice(1).map((q, i) => ({ a: pipe.pts[i], b: q, n: Math.abs(q.x - pipe.pts[i].x) + Math.abs(q.y - pipe.pts[i].y) })).sort((x, y) => y.n - x.n)[0]
    const cut = at ? insertInline(d, it, at) : mid ? insertInline(d, it, { x: (mid.a.x + mid.b.x) / 2, y: (mid.a.y + mid.b.y) / 2 }, 12, pipe!.id) : null
    if (cut) { set(cut); setSel(oneItem(it.id)); setTool('select'); setNote('Placed in the pipe. Delete it and the pipe closes again.'); return }
    set({ ...d, items: [...d.items, it] })
    setSel(oneItem(it.id)); setTool('select'); setNote('')
  }
  const inserts = useMemo(() => {
    const count = (l: Sheet[]) => new Map(allLists(l).map((x) => [x.id, x.rows.length])), here = count(doc.sheets.filter((x) => x.id === sheetId)), all = count(doc.sheets)
    const names: [TableSrc, string][] = kind === 'pfd' ? [['equipment', 'Equipment'], ['streams', 'Streams'], ['holds', 'Holds']] : [['equipment', 'Equipment'], ['valves', 'Valves'], ['instruments', 'Instruments'], ['interlocks', 'Interlocks'], ['holds', 'Holds']]
    return names.map(([id, name]) => ({ id, name, here: here.get(id as 'equipment') ?? 0, all: all.get(id as 'equipment') ?? 0 }))
  }, [doc.sheets, sheetId, kind])
  /** A list that follows the drawing, where there is room for it. */
  function addTable(src: TableSrc, all: boolean) {
    const { item, full } = listFor(doc.sheets, { ...d, id: sheetId, name: '' }, src, all)
    set({ ...d, items: [...d.items, item] }); setSel(oneItem(item.id)); setTool('select'); setNote(full ? 'No free room for the list. Drag it to its place.' : 'Added. It follows the drawing.')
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
  const patchItem = (id: string, patch: Partial<DItem>, key?: string) => set({ ...d, items: d.items.map((i) => { if (i.id !== id) return i; const n = { ...i, ...patch }; if (n.tx === undefined) delete n.tx; if (n.ty === undefined) delete n.ty; return n }) }, key && `${id}:${key}`)
  const patchLine = (id: string, patch: Partial<DLine>, key?: string) => set({ ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }, key && `${id}:${key}`)
  const patchMark = (id: string, patch: Partial<DMark>, key?: string) => set({ ...d, marks: d.marks?.map((m) => (m.id === id ? { ...m, ...patch } : m)) }, key && `${id}:${key}`)
  const turn = (f: (i: DItem) => DItem) => { if (sel.items.length) set(turnItems(d, sel.items, f)) }
  /** Gives the selected symbols a size around their own centres. */
  const resize = (sx: number, sy: number, key?: string) => { if (sel.items.length) set(sizeItems(d, sel.items, sx, sy), key && `${sel.items.join()}:${key}`) }
  /** One step larger or smaller; a stretched symbol keeps its proportions. */
  const scaleBy = (step: number) => turn((i) => { const sx = i.sx ?? 1, sy = i.sy ?? 1, big = Math.max(sx, sy), f = (Math.round((big + step) * 20) / 20) / big; return Math.min(sx, sy) * f < 0.499 || big * f > 4.001 ? i : sized(i, sx * f, sy * f) })
  const sameType = (it: DItem) => d.items.filter((i) => i.sym === it.sym)
  const resizeSame = () => { const it = d.items.find((i) => i.id === sel.items[0]); if (it) set(sizeItems(d, sameType(it).map((i) => i.id), it.sx ?? 1, it.sy ?? 1)) }
  const straighten = () => { const l = d.lines.find((x) => x.id === sel.lines[0]); if (l) patchLine(l.id, { pts: routeLine(d.items, l.pts[0], l.from, l.pts[l.pts.length - 1], l.to) }) }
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
    if (!draft) { setDraft({ pts: [p], from: hit ? endOf(hit) : undefined, cursor: p }); return }
    const last = draft.pts[draft.pts.length - 1]
    if (hit && !(draft.from && hit.item === draft.from.item && hit.port === draft.from.port && hit.u === draft.from.u && hit.v === draft.from.v && draft.pts.length === 1)) { finishLine(endOf(hit), p); return }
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
    setCtx(null)
    if (pal.open && !pal.pinned) setPal({ open: false, pinned: false })
    const p = toSvg(e)
    if (tool === 'line') { lineClick(p, e.shiftKey); return }
    if (tool === 'text') { place('text', { x: p.x + 60, y: p.y + 10 }); return }
    if (tool === 'mark') {
      if (markType === 'delta') { const m: DMark = { id: dId('m'), t: 'delta', pts: [{ x: snap(p.x, 5), y: snap(p.y, 5) }], color: markColor, text: (d.title.rev || 'A').slice(0, 2) }; set({ ...d, marks: [...(d.marks ?? []), m] }); setSel({ ...NONE, marks: [m.id] }); setTool('select'); return }
      const q = markType === 'pen' ? { x: Math.round(p.x), y: Math.round(p.y) } : { x: snap(p.x, 5), y: snap(p.y, 5) }
      setDrag({ kind: 'mark', m: { id: dId('m'), t: markType, pts: [q, q], color: markColor } }); hold(); return
    }
    const t = e.target as Element, attr = (k: string) => t.closest(`[data-${k}]`)?.getAttribute(`data-${k}`)
    const siz = attr('size'), tg = attr('tag'), vtx = attr('vertex'), cor = attr('corner'), it = attr('item'), ln = attr('line'), mk = attr('mark')
    hold()
    if (siz) {
      const [u, v] = siz.split(':').map(Number) as [Handle['u'], Handle['v']], b = selBox(d, sel)
      if (b) setDrag({ kind: 'size', h: { u, v }, start: p, at: { x: b.x0 + (b.x1 - b.x0) * u, y: b.y0 + (b.y1 - b.y0) * v }, orig: d, moved: false, sel })
      return
    }
    if (tg && !e.shiftKey && !(count > 1 && sel.items.includes(tg))) {
      const i = d.items.find((x) => x.id === tg), s = spots.get(tg)
      if (i && s) {
        // A tag that found its own place starts from there. Moved tags are centred, so half the text width is added.
        const t = usualSpot(i), half = s.anchor === 'middle' ? 0 : ((e.target as Element).closest('[data-tag]') as SVGGElement).getBBox().width / 2 * (s.anchor === 'end' ? -1 : 1)
        setSel(oneItem(tg)); setDrag({ kind: 'tag', item: tg, start: p, tx: i.tx ?? s.x + half - t.x, ty: i.ty ?? s.y - t.y, orig: d, moved: false, only: oneItem(tg) }); return
      }
    }
    const lb = attr('label'), ll = lb ? d.lines.find((x) => x.id === lb) : undefined
    if (ll && !e.shiftKey && count <= 1) {
      // A label that found its own place starts from there
      const s0 = labels.get(ll.id)!, b0 = labelPos(ll.pts), wide = ((e.target as Element).closest('[data-label]') as SVGTextElement).getBBox().width, x = (s: { x: number; anchor: string }) => (s.anchor === 'middle' ? s.x : s.anchor === 'end' ? s.x - wide / 2 : s.x + wide / 2)
      setSel({ ...NONE, lines: [ll.id] }); setDrag({ kind: 'label', line: ll.id, start: p, lx: Math.round(x(s0) - x(b0)), ly: Math.round(s0.y - b0.y), orig: d, moved: false }); return
    }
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
      setHoverPort(hit ? { ...hit.p, name: portName(hit) } : null)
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
    if ((drag.kind === 'size' || drag.kind === 'tag' || drag.kind === 'label') && !drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) * zoom < 3) return
    if (!drag.moved) { keep(drag.orig); setDrag({ ...drag, moved: true }) }
    if (drag.kind === 'label') { onChange({ ...drag.orig, lines: drag.orig.lines.map((l) => (l.id === drag.line ? { ...l, lx: Math.round(drag.lx + p.x - drag.start.x), ly: Math.round(drag.ly + p.y - drag.start.y) } : l)) }); return }
    if (drag.kind === 'tag') { onChange({ ...drag.orig, items: drag.orig.items.map((i) => (i.id === drag.item ? { ...i, tx: Math.round(drag.tx + p.x - drag.start.x), ty: Math.round(drag.ty + p.y - drag.start.y) } : i)) }); return }
    if (drag.kind === 'size') {
      const q = { x: drag.at.x + p.x - drag.start.x, y: drag.at.y + p.y - drag.start.y }, ids = drag.sel.items
      if (selCount(drag.sel) === 1) { onChange(turnItems(drag.orig, ids, (i) => resizeItem(i, drag.h, q, e.shiftKey))); return }
      // Several objects: everything grows from the opposite corner, in steps of 5 %, while each symbol stays inside its limits
      const b = selBox(drag.orig, drag.sel)!, a = { x: drag.h.u ? b.x0 : b.x1, y: drag.h.v ? b.y0 : b.y1 }, ks = drag.orig.items.filter((i) => ids.includes(i.id) && canSize(i.sym)).flatMap((i) => [i.sx ?? 1, i.sy ?? 1])
      const f = Math.max(Math.max(0, drag.h.u ? q.x - a.x : a.x - q.x) / Math.max(1, b.x1 - b.x0), Math.max(0, drag.h.v ? q.y - a.y : a.y - q.y) / Math.max(1, b.y1 - b.y0)), lo = ks.length ? 0.5 / Math.min(...ks) : 0.2, hi = ks.length ? 4 / Math.max(...ks) : 5
      onChange(scaleSel(drag.orig, drag.sel, a, Math.max(lo, Math.min(hi, Math.round(f * 20) / 20))))
      return
    }
    if (drag.kind === 'corner') { const q = { x: snap(p.x, 5), y: snap(p.y, 5) }; onChange({ ...drag.orig, marks: drag.orig.marks?.map((m) => (m.id === drag.mark ? { ...m, pts: m.pts.map((x, i) => (i === drag.idx ? q : x)) } : m)) }); return }
    const hit = portNear(p), np = hit ? hit.p : { x: snap(p.x), y: snap(p.y) }
    onChange({ ...drag.orig, lines: drag.orig.lines.map((l) => (l.id === drag.line ? { ...l, pts: l.pts.map((q, i) => (i === drag.idx ? np : q)) } : l)) })
  }
  function onUp(e: React.PointerEvent) {
    if (drag?.kind === 'vertex' && drag.moved) {
      const hit = portNear(toSvg(e)), l = dRef.current.lines.find((x) => x.id === drag.line)
      if (l && (drag.idx === 0 || drag.idx === l.pts.length - 1)) {
        const key = drag.idx === 0 ? 'from' : 'to', x: DLine = { ...l }
        if (hit) x[key] = endOf(hit)
        else delete x[key]
        onChange({ ...dRef.current, lines: dRef.current.lines.map((q) => (q.id === l.id ? x : q)) })
      }
    }
    // A valve that is not connected yet goes into the pipe it is dropped on
    if (drag?.kind === 'move' && drag.moved && drag.sel.items.length === 1 && !drag.sel.lines.length) {
      const cur = dRef.current, i = cur.items.find((x) => x.id === drag.sel.items[0])
      if (i && i.sym !== 'node' && isInline(i.sym) && !cur.lines.some((l) => l.from?.item === i.id || l.to?.item === i.id)) { const b = itemBox(i), cut = insertInline(cur, i, { x: b.cx, y: b.cy }); if (cut) { onChange(cut); setNote('Placed in the pipe. Delete it and the pipe closes again.') } }
    }
    // A click on one object of a larger selection picks that object
    if ((drag?.kind === 'move' || drag?.kind === 'tag') && !drag.moved) setSel(drag.only)
    if (drag?.kind === 'box' && Math.hypot(drag.b.x - drag.a.x, drag.b.y - drag.a.y) > 5) { const s = withGroups(d, inBox(d, drag.a, drag.b)), a = drag.add; setSel({ items: Array.from(new Set([...a.items, ...s.items])), lines: Array.from(new Set([...a.lines, ...s.lines])), marks: Array.from(new Set([...a.marks, ...s.marks])) }) }
    if (drag?.kind === 'mark') {
      const pen = drag.m.t === 'pen', m = pen ? { ...drag.m, pts: thinOut(drag.m.pts, 0.8).slice(0, 400).map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })) } : drag.m, b = markBox(m)
      if (b.x1 - b.x0 + b.y1 - b.y0 >= 8) { set({ ...d, marks: [...(d.marks ?? []), m] }); if (!pen) { setSel({ ...NONE, marks: [m.id] }); setTool('select') } }
    }
    setDrag(null)
  }

  /** Right-click: selects what is under the pointer and opens its properties and actions. */
  function onMenu(e: React.MouseEvent) {
    e.preventDefault()
    if (draft) return
    setDrag(null); setTool('select')
    if (pal.open && !pal.pinned) setPal({ open: false, pinned: false })
    const t = document.elementFromPoint(e.clientX, e.clientY) ?? (e.target as Element), at = (k: string) => t.closest(`[data-${k}]`)?.getAttribute(`data-${k}`)
    const it = at('item'), ln = at('line'), mk = at('mark')
    if (it || ln || mk) {
      const hit: Sel = { items: it ? [it] : [], lines: !it && ln ? [ln] : [], marks: !it && !ln && mk ? [mk] : [] }
      // One object of a group opens its own properties, unless the whole selection was right-clicked
      if (!(count > 1 && (['items', 'lines', 'marks'] as const).every((k) => hit[k].every((x) => sel[k].includes(x))))) setSel(hit)
    } else if (!at('size') && !at('vertex') && !at('corner')) setSel(NONE)
    setCtx({ x: e.clientX, y: e.clientY })
  }
  useEffect(() => {
    if (!ctx) return
    const off = (e: PointerEvent) => { if (!(e.target as Element).closest?.('[data-ctx]')) setCtx(null) }
    window.addEventListener('pointerdown', off, true)
    return () => window.removeEventListener('pointerdown', off, true)
  }, [ctx])

  // ----- keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (design || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'))) return
      const key = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey) {
        const run: Record<string, () => void> = { z: () => (e.shiftKey ? redo() : undo()), y: redo, c: copy, x: () => { if (copy()) remove() }, v: paste, d: duplicate, g: () => group(!e.shiftKey), a: () => all() }
        // Leave Ctrl+C to the browser when text on the page is selected
        if (run[key] && !(key === 'c' && !count)) { e.preventDefault(); run[key]() }
        return
      }
      if (e.key === ' ' && t.tagName !== 'BUTTON') { e.preventDefault(); setSpace(true) }
      else if (e.key === 'Escape') { if (draft) setDraft(null); else if (tool !== 'select') setTool('select'); else if (ctx) setCtx(null); else if (pal.open && !pal.pinned) setPal({ open: false, pinned: false }); else setSel(NONE) }
      else if (e.key === 'Enter' && draft) finishLine()
      else if ((e.key === 'Delete' || e.key === 'Backspace') && count) { e.preventDefault(); remove() }
      else if (key === 'v') { setTool('select'); setDraft(null) }
      else if (key === 'h') setTool('hand')
      else if (key === 'l') setTool('line')
      else if (key === 't') setTool('text')
      else if (key === 'd') setTool('mark')
      else if (key === 'r') turn(rotated)
      else if (key === 'm') turn(mirrored)
      else if (key === '+' || key === '-') scaleBy(key === '+' ? 0.1 : -0.1)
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
  function exportSvg() { download(new Blob([sheetSvg()], { type: 'image/svg+xml' }), `${fileBase()}.svg`) }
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
  }
  function exportDxf() { if (svgRef.current) download(new Blob([toDxf(sheetEntities(svgRef.current), { w: W, h: H })], { type: 'application/dxf' }), `${fileBase()}.dxf`) }
  /** Every sheet of the drawing in one document, each on its own paper size. */
  function printAll() {
    const w = window.open('', '_blank')
    if (!w) { setNote('The browser blocked the print window. Allow pop-ups for this site.'); return }
    const box = document.createElement('div'), root = createRoot(box), n = doc.sheets.length
    flushSync(() => root.render(<>{doc.sheets.map((s, i) => <div key={s.id} className={`p p${i}`}><PrintSheet doc={doc} sheet={s} kind={kind} no={`${i + 1} of ${n}`} client={linked?.fs.info?.client} extra={kind === 'pfd' && s.table ? <StreamTable w={sheetDims(s).w} h={sheetDims(s).h} cols={colsOf(s)} fs={linked?.fs} result={linked?.result} fmt={fmt} /> : null} /></div>)}</>))
    const html = box.innerHTML, css = doc.sheets.map((s, i) => { const [a, b] = sheetDims(s).mm; return `@page s${i}{size:${a}mm ${b}mm;margin:0}.p${i}{page:s${i};width:${a}mm;height:${b - 0.5}mm}` }).join('')
    root.unmount()
    w.document.write(`<!doctype html><html><head><title>${fileBase()}</title><style>${css}html,body{margin:0}.p{overflow:hidden;break-after:page}.p:last-child{break-after:auto}svg{width:100%;height:100%;display:block}</style></head><body>${html}</body></html>`)
    w.document.close()
    setTimeout(() => { w.focus(); w.print() }, 400)
  }
  function printPdf() {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<!doctype html><html><head><title>${fileBase()}</title><style>@page{size:${mm[0]}mm ${mm[1]}mm;margin:0}html,body{margin:0}svg{width:${mm[0]}mm;height:${mm[1]}mm;display:block}</style></head><body>${sheetSvg()}</body></html>`)
    w.document.close()
    setTimeout(() => { w.focus(); w.print() }, 300)
  }

  // ----- derived
  const one = count === 1
  const selItem = one ? d.items.find((i) => i.id === sel.items[0]) : undefined
  const selLine = one ? d.lines.find((l) => l.id === sel.lines[0]) : undefined
  const selMark = one ? d.marks?.find((m) => m.id === sel.marks[0]) : undefined
  const grouped = [...d.items.filter((i) => sel.items.includes(i.id)), ...d.lines.filter((l) => sel.lines.includes(l.id)), ...(d.marks ?? []).filter((m) => sel.marks.includes(m.id))].some((x) => x.g)
  const colsOf = (x: Drawing) => x.items
    .filter((i) => i.sym === 'stream_no' && i.link && linked?.fs.streams.some((s) => s.id === i.link))
    .map((i) => ({ no: i.tag, s: linked!.fs.streams.find((s) => s.id === i.link)! }))
    .sort((a, b) => (Number(a.no) || 0) - (Number(b.no) || 0) || a.no.localeCompare(b.no))
  const streamCols = kind === 'pfd' && d.table ? colsOf(d) : []
  const findings = useMemo(() => checkAll(doc, kind).filter((i) => i.level !== 'info').length, [doc, kind])
  const tables = useTables(doc.sheets, d, sheetId)
  tables.forEach((t, id) => TABLE_BOX.set(id, tableSize(t)))
  const spots = useMemo(() => tagSpots(d), [d])
  const labels = useMemo(() => labelSpots(d, spots), [d, spots])
  const paths = useMemo(() => linePaths(d.lines), [d.lines])
  const shown = SYMBOLS.filter((s) => kind === 'pid' || !s.pid)
  const sb = tool === 'select' && count ? selBox(d, sel) : null
  const sizable = d.items.filter((i) => sel.items.includes(i.id) && canSize(i.sym))
  const handles = !sb || !sizable.length || (drag?.kind === 'move' && drag.moved) || drag?.kind === 'tag' ? [] : handlesFor(one && !!selItem && canStretch(selItem.sym) && Math.min(sb.x1 - sb.x0, sb.y1 - sb.y0) * zoom > 30)
  const badge = selItem && canSize(selItem.sym) && drag?.kind === 'size' ? ((a: number, b: number) => (a === b ? `${a}%` : `${a} × ${b}%`))(Math.round((selItem.sx ?? 1) * 100), Math.round((selItem.sy ?? 1) * 100)) : ''
  const px = 1 / zoom // one screen pixel on the sheet
  const markName = { line: 'Line', arrow: 'Arrow', rect: 'Box', ellipse: 'Ellipse', cloud: 'Revision cloud', pen: 'Freehand', delta: 'Revision triangle' }
  const title = selItem ? (selItem.tag && selItem.sym !== 'offpage' ? selItem.tag : SYM[selItem.sym].label) : selLine ? selLine.label || 'Line' : selMark ? markName[selMark.t] : `${count} selected`
  const all = () => { setTool('select'); setSel({ items: d.items.map((i) => i.id), lines: d.lines.map((l) => l.id), marks: (d.marks ?? []).map((m) => m.id) }) }
  const items = sel.items.length, canMirror = d.items.some((i) => sel.items.includes(i.id) && (!SYM[i.sym].inside || i.sym === 'offpage'))
  const acts: Act[] = !count
    ? [{ label: 'Paste', keys: 'Ctrl+V', run: paste, off: !clipboard }, { label: 'Select all', keys: 'Ctrl+A', run: all, off: !(d.items.length + d.lines.length) }, { label: 'Fit sheet', run: fit }, { label: 'Fit drawing', run: fitDrawing, off: !d.items.length }]
    : [
      ...(items ? [{ icon: 'rotate', label: 'Rotate', keys: 'R', run: () => turn(rotated), stay: true }, { icon: 'mirror', label: 'Mirror', keys: 'M', run: () => turn(mirrored), off: !canMirror, stay: true }] as Act[] : []),
      ...(selLine ? [{ icon: 'route', label: 'Re-route', run: straighten, stay: true }] as Act[] : []),
      { icon: 'copy', label: 'Duplicate', keys: 'Ctrl+D', run: duplicate }, { icon: 'bin', label: 'Delete', keys: 'Del', run: remove, danger: true },
      ...(count > 1 ? [{ label: 'Larger', keys: '+', run: () => scaleBy(0.1), off: !sizable.length, stay: true }, { label: 'Smaller', keys: '−', run: () => scaleBy(-0.1), off: !sizable.length, stay: true }, { label: 'Original size', run: () => resize(1, 1), off: !sizable.some((i) => i.sx || i.sy) }, { label: 'Align left', run: () => set(alignItems(d, sel.items, 'left')), off: items < 2 }, { label: 'Align middles', run: () => set(alignItems(d, sel.items, 'middle')), off: items < 2 }, { label: 'Copy', keys: 'Ctrl+C', run: () => { copy() } }] : []),
      ...(count > 1 && !grouped ? [{ label: 'Group', keys: 'Ctrl+G', run: () => group(true) }] : []), ...(grouped ? [{ label: 'Ungroup', keys: 'Ctrl+Shift+G', run: () => group(false) }] : []),
    ]
  const cursor = drag?.kind === 'pan' ? 'cursor-grabbing' : space || tool === 'hand' ? 'cursor-grab' : tool === 'line' || tool === 'mark' ? 'cursor-crosshair' : tool === 'text' ? 'cursor-text' : 'cursor-default'
  const pickable = tool === 'select' && !space
  const bare = !d.items.length && !d.lines.length
  const tip: string = (tool === 'line'
            ? draft ? 'Click to add a bend (Shift: straight segment). Click a blue port or press Enter / double-click to finish. Esc cancels.' : 'Click a blue port or anywhere on the sheet to start a line.'
            : tool === 'mark' ? (markType === 'delta' ? 'Click to place a revision triangle.' : 'Drag on the sheet to draw. Shift keeps lines straight. Esc returns to Select.')
            : tool === 'hand' ? 'Drag to move the sheet. The mouse wheel zooms.'
            : one && selItem?.sym === 'autotable' ? 'Drag it to its place.' : one && selItem ? (canStretch(selItem.sym) ? 'Drag a corner to resize, a side to stretch.' : 'Drag a corner to resize, or the tag to move it.') : count > 1 ? 'Drag a corner to resize everything together. Right-click for more actions.' : selLine ? 'Drag a blue corner to move the line.' : 'Right-click for properties. Space + drag moves the sheet.')
  const start = { sources: kind === 'pfd' ? projects : pfds, source: kind === 'pfd' ? srcProject : srcPfd, onSource: kind === 'pfd' ? setSrcProject : setSrcPfd, onStart: () => { void (kind === 'pfd' ? generatePfd() : startFromPfd()) }, busy }

  return (
    <div className={`grid min-h-0 flex-1 grid-cols-1 ${side ? 'lg:grid-cols-[auto_minmax(0,1fr)_260px]' : 'lg:grid-cols-[auto_minmax(0,1fr)_32px]'}`}>
      <Palette open={pal.open} pinned={pal.pinned} onOpen={(open) => { setPal({ open, pinned: open && pal.pinned }); if (!open && pal.pinned) remember('pin', '0') }} onPinned={(pinned) => { setPal({ open: true, pinned }); remember('pin', pinned ? '1' : '0') }} kind={kind} symbols={shown} mine={library.symbols} blocks={library.blocks} onPick={(id) => place(id)} onBlock={placeBlock} onDraw={() => setDesign({})} onEdit={(c) => setDesign({ edit: c })}
        onDelete={(id) => { void onLibrary({ ...library, symbols: library.symbols.filter((s) => s.id !== id) }).then((err) => setNote(err ?? 'Deleted. Drawings that use the symbol keep it.')) }}
        onDeleteBlock={(id) => { void onLibrary({ ...library, blocks: library.blocks.filter((b) => b.id !== id) }).then((err) => setNote(err ?? 'Block deleted.')) }} />
      <section className="flex min-h-0 min-w-0 flex-col">
        <Toolbar kind={kind} tool={tool} onTool={(t) => { setTool(t); if (t !== 'line') setDraft(null) }}
          lineKind={lineKind} onLineKind={setLineKind} markType={markType} onMarkType={setMarkType} markColor={markColor} onMarkColor={setMarkColor}
          canUndo={past.current.length > 0} canRedo={future.current.length > 0} onUndo={undo} onRedo={redo}
          panel={panel} onPanel={onPanel} findings={findings} onVersions={onVersions}
          symbolsOpen={pal.open} onSymbols={() => { const on = !pal.open; setPal({ open: on, pinned: on }); remember('pin', on ? '1' : '0') }} sideOpen={side} onSide={() => { setSide(!side); remember('side', side ? '0' : '1') }} onOwnSymbol={() => setDesign({})}
          zoom={zoom} onZoom={zoomBy} onFit={fit} onFitWidth={fitWidth} onFitDrawing={fitDrawing} empty={bare}
          paper={d.size ?? 'A3'} onPdf={printPdf} inserts={inserts} onInsert={addTable} legend={doc.sheets.some(isLegendSheet)} onLegend={onLegend} everywhere={everywhere} onEverywhere={onEverywhere} onTotal={onTotal} sheets={doc.sheets.length} onPdfAll={printAll} onDxf={exportDxf} onSvg={exportSvg} onPng={exportPng}
          count={count} items={items} line={selLine ? { kind: selLine.kind, pipe: flowKind(selLine.kind), no: selLine.no, label: selLine.label } : null} onSetLine={(k) => patchLine(selLine!.id, { kind: k })} onNo={(c) => { const n: LineNo = { dn: '', fluid: '', seq: '', mat: '', ins: '', ...selLine!.no, ...c }; if (!n.seq) n.seq = nextSeq(doc.sheets); patchLine(selLine!.id, { no: n, label: lineNoText(n) }) }} grouped={grouped} canMirror={canMirror} canSize={sizable.length > 0}
          onRotate={() => turn(rotated)} onMirror={() => turn(mirrored)} onScale={scaleBy} onAlign={(a) => set(alignItems(d, sel.items, a))} onGroup={group}
          onRoute={straighten} onDuplicate={duplicate} onDelete={remove}
          {...start} recent={quick.filter((x) => !RIBBON_SYMBOLS(kind).includes(x)).slice(0, 3)} onAdd={(id) => place(id)} tip={note || tip} said={!!note} />

        <div ref={boxRef} onContextMenu={onMenu} className="flex min-h-0 flex-1 overflow-auto bg-[#0b1220]" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }}
          onDragOver={(e) => { if (e.dataTransfer.types.includes('text/hc-sym')) e.preventDefault() }}
          onDrop={(e) => { const id = e.dataTransfer.getData('text/hc-sym'); if (id && SYM[id]) { e.preventDefault(); place(id, toSvg(e)) } }}
        >
          <div className="m-auto shrink-0 p-4"><svg
            ref={svgRef} width={W * zoom} height={H * zoom} viewBox={`0 0 ${W} ${H}`}
            className={`block select-none touch-none shadow-2xl ${cursor}`} style={{ background: PAPER, fontFamily: 'Arial, Helvetica, sans-serif' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
            onDoubleClick={(e) => {
              if (draft) { finishLine(); return }
              if (selItem?.sym === 'offpage' && selItem.toSheet && sheetName(selItem.toSheet)) onGoSheet(selItem.toSheet, selItem.tag)
              else if (selItem && tool === 'select') setCtx({ x: e.clientX, y: e.clientY })
            }}
            role="img" aria-label={kind === 'pfd' ? 'Process flow diagram sheet' : 'P&ID sheet'}
          >
            <defs>
              <Defs />
              <pattern id="dGrid" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9" fill="#d6dbe3" /></pattern>
            </defs>
            <rect width={W} height={H} fill={PAPER} />
            <rect data-ui="1" x={FRAME} y={FRAME} width={W - 2 * FRAME} height={H - 2 * FRAME} fill="url(#dGrid)" />
            <Frame w={W} h={H} />
            <TitleBlockView w={W} h={H} t={d.title} kind={kind} project={linked?.fs.info?.client} sheetNo={sheetNo} logo={doc.logo} size={d.size ?? 'A3'} />
            <RevTable w={W} h={H} revs={d.revs ?? []} />
            {kind === 'pfd' && d.table && <StreamTable w={W} h={H} cols={streamCols} fs={linked?.fs} result={linked?.result} fmt={fmt} />}

            {bare && !draft && <g data-ui="1" pointerEvents="none" textAnchor="middle" fill="#64748b"><text x={W / 2} y={H / 2 - 10} fontSize={24} fontWeight={700}>Click a symbol on the left, or drag it here</text><text x={W / 2} y={H / 2 + 20} fontSize={16}>Blocks has ready parts, such as a reactor with its instruments</text></g>}

            {d.lines.map((l) => {
              const st = LINE_STYLE[l.kind]
              return (
                <g key={l.id} data-line={l.id} data-layer={l.kind === 'process' || l.kind === 'secondary' ? 'PROCESS' : l.kind === 'utility' ? 'UTILITY' : 'SIGNAL'} className={pickable ? 'cursor-pointer' : ''}>
                  <path data-ui="1" d={pathOf(l.pts)} fill="none" stroke="transparent" strokeWidth={12} />
                  <LineInk l={l} path={paths.get(l.id)} spot={labels.get(l.id)} />
                  {sel.lines.includes(l.id) && <path data-ui="1" d={pathOf(l.pts)} fill="none" stroke={SEL} strokeWidth={st.w + 5} strokeOpacity={0.35} />}
                </g>
              )
            })}

            {d.items.map((it) => {
              const s = SYM[it.sym], b = itemBox(it)
              return (
                <g key={it.id} data-item={it.id} data-layer={s.cat === 'Valves' || s.cat === 'Fittings' ? 'VALVES' : s.cat === 'Instruments' ? 'INSTRUMENTS' : 'EQUIPMENT'} className={pickable ? 'cursor-move' : ''}>
                  <ItemInk it={it} spot={spots.get(it.id)} sheetName={it.toSheet ? sheetName(it.toSheet) : undefined} flowIn={it.sym === 'offpage' && d.lines.some((l) => l.to?.item === it.id)} table={tables.get(it.id)} />
                  <rect data-ui="1" x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} fill="transparent" />
                  {sel.items.includes(it.id) && <rect data-ui="1" x={b.x - 6} y={b.y - 6} width={b.w + 12} height={b.h + 12} fill={SEL} fillOpacity={0.06} stroke={SEL} strokeWidth={1.5 * px} pointerEvents="none" />}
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
            {sb && count > 1 && handles.length > 0 && <rect data-ui="1" x={sb.x0 - 6} y={sb.y0 - 6} width={sb.x1 - sb.x0 + 12} height={sb.y1 - sb.y0 + 12} fill="none" stroke={SEL} strokeWidth={px} strokeDasharray={`${5 * px} ${4 * px}`} pointerEvents="none" />}
            {sb && handles.map((h) => { const x = sb.x0 - 6 + (sb.x1 - sb.x0 + 12) * h.u, y = sb.y0 - 6 + (sb.y1 - sb.y0 + 12) * h.v; return (
              <g data-ui="1" key={`${h.u}:${h.v}`} data-size={`${h.u}:${h.v}`} style={{ cursor: h.u === 0.5 ? 'ns-resize' : h.v === 0.5 ? 'ew-resize' : h.u === h.v ? 'nwse-resize' : 'nesw-resize' }}>
                <rect x={x - 8 * px} y={y - 8 * px} width={16 * px} height={16 * px} fill="transparent" /><rect x={x - 4 * px} y={y - 4 * px} width={8 * px} height={8 * px} fill={PAPER} stroke={SEL} strokeWidth={1.5 * px} /></g>) })}
            {sb && badge && <g data-ui="1" pointerEvents="none" transform={`translate(${(sb.x0 + sb.x1) / 2} ${(spots.get(selItem!.id)?.y ?? sb.y1) < sb.y0 ? sb.y1 + 6 + 10 * px : sb.y0 - 6 - 28 * px}) scale(${px})`}><rect x={-badge.length * 3.6 - 7} y={0} width={badge.length * 7.2 + 14} height={18} rx={4} fill={SEL} /><text y={13} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={PAPER}>{badge}</text></g>}
            {selLine && tool === 'select' && selLine.pts.map((p, i) => <rect data-ui="1" key={i} data-vertex={`${selLine.id}:${i}`} x={p.x - 5} y={p.y - 5} width={10} height={10} fill={SEL} stroke={PAPER} strokeWidth={1.5} className="cursor-move" />)}
            {selMark && tool === 'select' && selMark.t !== 'pen' && selMark.t !== 'delta' && selMark.pts.map((p, i) => <rect data-ui="1" key={i} data-corner={`${selMark.id}:${i}`} x={p.x - 5} y={p.y - 5} width={10} height={10} fill={SEL} stroke={PAPER} strokeWidth={1.5} className="cursor-move" />)}
            {drag?.kind === 'box' && <rect data-ui="1" x={Math.min(drag.a.x, drag.b.x)} y={Math.min(drag.a.y, drag.b.y)} width={Math.abs(drag.b.x - drag.a.x)} height={Math.abs(drag.b.y - drag.a.y)} fill={SEL} fillOpacity={0.07} stroke={SEL} strokeWidth={1.2} strokeDasharray="5 4" />}

            {/* Ports while drawing lines */}
            {tool === 'line' && ports.map((o) => <circle data-ui="1" key={`${o.item}:${o.port}`} cx={o.p.x} cy={o.p.y} r={3.5} fill="#38bdf8" fillOpacity={0.8} />)}
            {tool === 'line' && hoverPort && <circle data-ui="1" cx={hoverPort.x} cy={hoverPort.y} r={8} fill="none" stroke="#38bdf8" strokeWidth={2} />}
            {tool === 'line' && hoverPort?.name && <g data-ui="1" pointerEvents="none" transform={`translate(${hoverPort.x} ${hoverPort.y - 14 * px}) scale(${px})`}><rect x={-hoverPort.name.length * 3.3 - 7} y={-17} width={hoverPort.name.length * 6.6 + 14} height={18} rx={4} fill={INK} /><text y={-4} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={PAPER}>{hoverPort.name}</text></g>}
            {draft && (() => {
              const last = draft.pts[draft.pts.length - 1], c = draft.cursor
              const tail = last.x === c.x || last.y === c.y ? [c] : [{ x: c.x, y: last.y }, c]
              return <path data-ui="1" d={pathOf([...draft.pts, ...tail])} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="6 4" />
            })()}
          </svg></div>
        </div>
        {panel && <ListsPanel sheetId={sheetId} height={panelH} onHeight={(h) => { const v = Math.max(120, Math.min(Math.round(window.innerHeight * 0.6), Math.round(h))); setPanelH(v); remember('lists', String(v)) }} doc={doc} kind={kind} tab={panel} onTab={onPanel} onClose={() => onPanel(null)} fileBase={fileBase()} download={download}
          onShow={(s, x) => { if (s !== sheetId) onShow(s, x); else { setTool('select'); setSel(x); reveal(x) } }}
          onItem={(s, id, p) => (s === sheetId ? patchItem(id, p) : onPatchItem(s, id, p))}
          others={others} loadDoc={loadDoc} onPlace={(i) => { const b = freeSpot(SYM[i.sym].w, SYM[i.sym].h), n: DItem = { id: dId('i'), sym: i.sym, rot: 0, x: b.x, y: b.y, tag: i.tag, ...(i.text ? { text: i.text } : {}) }; set({ ...d, items: [...d.items, n] }); setTool('select'); setSel(oneItem(n.id)); setTimeout(() => reveal(oneItem(n.id)), 0) }} />}
        <div className="flex h-9 shrink-0 border-t border-[#2a3a5c] bg-[#0b1220]">
        {tabs}
        </div>
      </section>

      <Inspector codes={selItem?.sym === 'autotable' ? tables.get(selItem.id)?.rows : undefined}
        open={side} onOpen={(on) => { setSide(on); remember('side', on ? '1' : '0') }} start={start} table={!!d.table} onTable={(table) => set({ ...d, table })}
        kind={kind} d={d} sel={sel} count={count} item={selItem} line={selLine} mark={selMark}
        onItem={(p, k) => selItem && patchItem(selItem.id, p, k)} onLine={(p, k) => selLine && patchLine(selLine.id, p, k)} onMark={(p, k) => selMark && patchMark(selMark.id, p, k)}
        same={selItem ? sameType(selItem).length : 0} onResize={resize} onSame={resizeSame} dataOpen={dataOpen} onDataOpen={(on) => { setDataOpen(on); remember('data', on ? '1' : '0') }}
        onTitle={(t, k) => set({ ...d, title: t }, k && `title:${k}`)}
        onRerouteAll={() => set(rerouteAll(d))} onSaveBlock={saveBlock}
        onSize={(size) => { const { size: _s, ...r } = d; set(size === 'A3' ? r : { ...r, size }) }}
        onRevs={(revs, t) => set({ ...d, revs, ...(t ? { title: t } : {}) })} freeSeq={() => nextSeq(doc.sheets)}
        logo={doc.logo} savedLogo={library.logo} onLogo={onLogo} author={author}
        sheets={sheets.filter((x) => x.id !== sheetId)} onGoSheet={onGoSheet} onPair={onPair}
        flowIn={!!selItem && d.lines.some((l) => l.to?.item === selItem.id)}
      />
      {ctx && !design && <ContextCard key={`${ctx.x}:${ctx.y}`} at={ctx} kind={kind} title={count ? title : 'Sheet'} sub={selItem ? SYM[selItem.sym].label : undefined} item={selItem} line={selLine} acts={acts}
        same={selItem ? sameType(selItem).length : 0} onItem={(p, k) => selItem && patchItem(selItem.id, p, k)} onLine={(p, k) => selLine && patchLine(selLine.id, p, k)} onSize={resize} onSame={resizeSame} onClose={() => setCtx(null)} />}
      {design && <SymbolDesigner edit={design.edit} onClose={() => setDesign(null)} onSave={async (c) => { const err = await onSymbol(c); if (!err) { setDesign(null); setNote(design.edit ? 'Symbol saved.' : 'Saved to My symbols. Click it in the library to place it.') } return err }} />}
    </div>
  )
}
