'use client'

// PFD and P&ID drawing area for a HydroCore project: an A3 sheet with a symbol library,
// orthogonal process and signal lines, a title block and (on the PFD) a stream table that
// reads the live mass balance. Saved inside the project's flowsheet data.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { concOf, type BalanceResult, type Flowsheet } from '@/lib/hydrocore/flowsheet'
import {
  SYMBOLS, SYM, SYM_CATS, LINE_KINDS, SHEET_W, SHEET_H, FRAME, TB_W, TB_H,
  CAT_TAB, dId, emptyDrawing, itemBox, nextTag, portDir, portXY, routeLine,
  type DItem, type DLine, type Drawing, type DrawingKind, type LineKind, type Pt, type Rot, type SymCat, type TitleBlock,
} from '@/lib/hydrocore/drawingModel'
import { pfdFromFlowsheet, pidFromPfd } from '@/lib/hydrocore/drawingAuto'
import { SymbolShape, INK, PAPER } from './Symbols'

type Fmt = { num: (v: number) => string; flowOut: (v: number) => number; massOut: (v: number) => number; flowUnit: string; massUnit: string }
type Sel = { kind: 'item' | 'line'; id: string } | null
type Tool = 'select' | 'line' | 'text'
type End = { item: string; port: number }
type Drag =
  | { kind: 'item'; id: string; start: Pt; orig: Drawing; moved: boolean }
  | { kind: 'vertex'; line: string; idx: number; orig: Drawing }
  | { kind: 'pan'; sx: number; sy: number; sl: number; st: number; moved: boolean }
  | null
type Draft = { pts: Pt[]; from?: End; cursor: Pt } | null

const GRID = 10
const SNAP = 14
const snap = (v: number) => Math.round(v / GRID) * GRID
const C = { line: '#1f2b45', lime: '#93D419', sel: '#2563eb' }

const LINE_STYLE: Record<LineKind, { w: number; dash?: string; mark?: 'pneu' | 'data' | 'cap' }> = {
  process: { w: 2.4 },
  secondary: { w: 1.5 },
  utility: { w: 1.4, dash: '14 4 3 4' },
  signal: { w: 1.1, dash: '7 4' },
  pneumatic: { w: 1.1, mark: 'pneu' },
  data: { w: 1.1, mark: 'data' },
  capillary: { w: 1.1, mark: 'cap' },
}

/** Re-attach line ends to the ports of items that moved or rotated, keeping the first and last runs orthogonal. */
function reattach(lines: DLine[], items: DItem[], touched: Set<string>, orig: DLine[]): DLine[] {
  const byId = Object.fromEntries(items.map((i) => [i.id, i]))
  return lines.map((l) => {
    const o = orig.find((x) => x.id === l.id) || l
    const hitFrom = l.from && touched.has(l.from.item) && byId[l.from.item]
    const hitTo = l.to && touched.has(l.to.item) && byId[l.to.item]
    if (!hitFrom && !hitTo) return l
    let pts = o.pts.map((p) => ({ ...p }))
    const fix = (i: number, j: number, np: Pt) => {
      const a = o.pts[i], b = o.pts[j]
      pts[i] = np
      if (pts.length > 2 && j !== (i === 0 ? pts.length - 1 : 0)) {
        if (a.y === b.y) pts[j] = { ...pts[j], y: np.y }
        else if (a.x === b.x) pts[j] = { ...pts[j], x: np.x }
      }
    }
    if (hitFrom) fix(0, 1, portXY(byId[l.from!.item], l.from!.port))
    if (hitTo) fix(pts.length - 1, pts.length - 2, portXY(byId[l.to!.item], l.to!.port))
    const ortho = pts.every((p, i) => i === 0 || p.x === pts[i - 1].x || p.y === pts[i - 1].y)
    if (!ortho || !squareToPorts(pts, l, byId)) pts = routeLine(items, pts[0], l.from, pts[pts.length - 1], l.to)
    return { ...l, pts }
  })
}

/** True when the line leaves its start port and enters its end port square to the symbol side. */
function squareToPorts(pts: Pt[], l: DLine, byId: Record<string, DItem>) {
  const sd = (a: Pt, b: Pt) => ({ x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) })
  if (pts.length < 2) return true
  if (l.from && byId[l.from.item]) {
    const d = portDir(byId[l.from.item], l.from.port), s = sd(pts[0], pts[1])
    if ((d.x || d.y) && (s.x !== d.x || s.y !== d.y)) return false
  }
  if (l.to && byId[l.to.item]) {
    const d = portDir(byId[l.to.item], l.to.port), s = sd(pts[pts.length - 2], pts[pts.length - 1])
    if ((d.x || d.y) && (s.x !== -d.x || s.y !== -d.y)) return false
  }
  return true
}

/** Re-route every line that ends on a symbol, so it meets each port square to the symbol side. */
export function rerouteAll(d: Drawing): Drawing {
  return { ...d, lines: d.lines.map((l) => (l.from || l.to ? { ...l, pts: routeLine(d.items, l.pts[0], l.from, l.pts[l.pts.length - 1], l.to) } : l)) }
}

function pathOf(pts: Pt[]) {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')
}

/** Small marks along a polyline for pneumatic (//), data link (o) and capillary (x) signal lines. */
function marks(pts: Pt[], mark: 'pneu' | 'data' | 'cap') {
  const out: JSX.Element[] = []
  let key = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / (len || 1), uy = (b.y - a.y) / (len || 1)
    for (let s = 18; s < len - 10; s += 30) {
      const x = a.x + ux * s, y = a.y + uy * s
      if (mark === 'data') out.push(<circle key={key++} cx={x} cy={y} r={3} fill={PAPER} stroke={INK} strokeWidth={1} />)
      else if (mark === 'cap') out.push(<path key={key++} d={`M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x - 4} ${y + 4}L${x + 4} ${y - 4}`} stroke={INK} strokeWidth={1} />)
      else {
        const nx = -uy, ny = ux
        for (const o of [-3, 3]) {
          const cx = x + ux * o, cy = y + uy * o
          out.push(<path key={key++} d={`M${cx - nx * 5 - ux * 3} ${cy - ny * 5 - uy * 3}L${cx + nx * 5 + ux * 3} ${cy + ny * 5 + uy * 3}`} stroke={INK} strokeWidth={1} />)
        }
      }
    }
  }
  return out
}

function labelPos(pts: Pt[]) {
  let best = 0, len = -1
  for (let i = 1; i < pts.length; i++) {
    const l = Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y)
    if (l > len) { len = l; best = i }
  }
  const a = pts[best - 1], b = pts[best]
  const horiz = a.y === b.y
  return { x: (a.x + b.x) / 2 + (horiz ? 0 : 6), y: (a.y + b.y) / 2 + (horiz ? -6 : 4), anchor: horiz ? 'middle' : 'start' }
}

export type Linked = { fs: Flowsheet; result: BalanceResult } | null
type Ref = { id: string; name: string }
export type SheetInfo = { id: string; name: string; offpage: { tag: string; toSheet?: string }[] }

export default function DrawingEditor({ kind, drawing, onChange, linked, projectId, projects, onLinkProject, pfds, loadPfd, fmt, author, sheets = [], sheetId, sheetNo, onGoSheet, onPair, focusTag }: {
  kind: DrawingKind
  drawing?: Drawing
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
  sheets?: SheetInfo[]
  sheetId?: string
  sheetNo?: string
  onGoSheet?: (sheetId: string, tag: string) => void
  onPair?: (item: DItem) => void
  /** Select the off-page connector with this tag when the sheet opens. */
  focusTag?: string
}) {
  const d = drawing ?? emptyDrawing(kind)
  const [tool, setTool] = useState<Tool>('select')
  const [lineKind, setLineKind] = useState<LineKind>('process')
  const [sel, setSel] = useState<Sel>(null)
  const [drag, setDrag] = useState<Drag>(null)
  const [draft, setDraft] = useState<Draft>(null)
  const [zoom, setZoom] = useState(0.7)
  const [hoverPort, setHoverPort] = useState<Pt | null>(null)
  const [menu, setMenu] = useState(false)
  const past = useRef<Drawing[]>([])
  const future = useRef<Drawing[]>([])
  const svgRef = useRef<SVGSVGElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const dRef = useRef(d)
  dRef.current = d
  const sheetName = (id?: string) => sheets.find((x) => x.id === id)?.name

  useEffect(() => {
    if (!focusTag) return
    const it = d.items.find((i) => i.sym === 'offpage' && i.tag === focusTag)
    // after the mount-time reset below has run
    if (it) { const t = setTimeout(() => setSel({ kind: 'item', id: it.id }), 0); return () => clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTag])

  const set = useCallback((next: Drawing, commit = true) => {
    if (commit) { past.current = [...past.current.slice(-60), dRef.current]; future.current = [] }
    onChange(next)
  }, [onChange])
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(dRef.current); onChange(p); setSel(null) } }
  const redo = () => { const f = future.current.pop(); if (f) { past.current.push(dRef.current); onChange(f); setSel(null) } }

  const fit = useCallback(() => {
    const el = boxRef.current
    if (!el) return
    setZoom(Math.max(0.3, Math.min(1.4, (el.clientWidth - 32) / SHEET_W, (el.clientHeight - 32) / SHEET_H)))
  }, [])
  useEffect(() => { fit() }, [fit])

  // Mouse wheel / trackpad pinch zooms around the cursor
  const anchor = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const cx = e.clientX - r.left, cy = e.clientY - r.top
      setZoom((z) => {
        const nz = Math.max(0.25, Math.min(3, z * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0012)))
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

  // reset transient state when switching between PFD and P&ID
  useEffect(() => { setSel(null); setDraft(null); setTool('select'); past.current = []; future.current = [] }, [kind])

  const toSvg = (e: { clientX: number; clientY: number }): Pt => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }

  const ports = useMemo(() => d.items.flatMap((it) => SYM[it.sym].ports.map((_, i) => ({ item: it.id, port: i, p: portXY(it, i) }))), [d.items])
  const portNear = (p: Pt) => {
    let best: (typeof ports)[number] | undefined, dist = SNAP
    for (const o of ports) { const k = Math.hypot(o.p.x - p.x, o.p.y - p.y); if (k < dist) { dist = k; best = o } }
    return best
  }

  // ----- items
  function visibleSpot(): Pt {
    const el = boxRef.current
    if (!el) return { x: 200, y: 200 }
    const x = (el.scrollLeft + el.clientWidth / 2) / zoom - 16
    const y = (el.scrollTop + el.clientHeight / 2) / zoom - 16
    const p = { x: snap(Math.max(FRAME + 20, Math.min(SHEET_W - 200, x))), y: snap(Math.max(FRAME + 20, Math.min(SHEET_H - 200, y))) }
    while (d.items.some((i) => Math.abs(i.x - p.x) < 30 && Math.abs(i.y - p.y) < 30)) { p.x += 40; p.y += 20 }
    return p
  }
  function place(sym: string, at?: Pt) {
    const s = SYM[sym]
    const p = at ? { x: snap(at.x - s.w / 2), y: snap(at.y - s.h / 2) } : visibleSpot()
    const n = d.items.filter((i) => i.sym === 'stream_no').length + 1
    const tag = sym === 'stream_no' ? String(n) : sym === 'offpage' ? 'TO ...' : s.prefix ? nextTag(d.items, s.prefix) : ''
    const it: DItem = { id: dId('i'), sym, rot: 0, x: p.x, y: p.y, tag, ...(sym === 'text' ? { text: 'Note' } : {}) }
    set({ ...d, items: [...d.items, it] })
    setSel({ kind: 'item', id: it.id })
    setTool('select')
  }
  const patchItem = (id: string, patch: Partial<DItem>) => set({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })
  const patchLine = (id: string, patch: Partial<DLine>) => set({ ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) })
  function rotate(id: string) {
    const items = d.items.map((i) => (i.id === id ? { ...i, rot: (((i.rot + 90) % 360) as Rot) } : i))
    set({ ...d, items, lines: reattach(d.lines, items, new Set([id]), d.lines) })
  }
  function removeSel() {
    if (!sel) return
    if (sel.kind === 'item') {
      set({
        ...d, items: d.items.filter((i) => i.id !== sel.id),
        lines: d.lines.map((l) => {
          const x = { ...l }
          if (x.from?.item === sel.id) delete x.from
          if (x.to?.item === sel.id) delete x.to
          return x
        }),
      })
    } else set({ ...d, lines: d.lines.filter((l) => l.id !== sel.id) })
    setSel(null)
  }
  function nudge(dx: number, dy: number) {
    if (sel?.kind !== 'item') return
    const items = d.items.map((i) => (i.id === sel.id ? { ...i, x: i.x + dx, y: i.y + dy } : i))
    set({ ...d, items, lines: reattach(d.lines, items, new Set([sel.id]), d.lines) })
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
      setSel({ kind: 'line', id: l.id })
    }
    setDraft(null)
  }
  function lineClick(p0: Pt, shift: boolean) {
    const hit = portNear(p0)
    const p = hit ? hit.p : { x: snap(p0.x), y: snap(p0.y) }
    if (!draft) { setDraft({ pts: [p], from: hit ? { item: hit.item, port: hit.port } : undefined, cursor: p }); return }
    const last = draft.pts[draft.pts.length - 1]
    if (hit && !(draft.from && hit.item === draft.from.item && hit.port === draft.from.port && draft.pts.length === 1)) {
      finishLine({ item: hit.item, port: hit.port }, p)
      return
    }
    const add: Pt[] = shift || last.x === p.x || last.y === p.y ? [p] : [{ x: p.x, y: last.y }, p]
    setDraft({ ...draft, pts: [...draft.pts, ...add], cursor: p })
  }

  // ----- pointer handlers
  function startPan(e: React.PointerEvent) {
    const el = boxRef.current
    if (!el) return
    setDrag({ kind: 'pan', sx: e.clientX, sy: e.clientY, sl: el.scrollLeft, st: el.scrollTop, moved: false })
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  }
  function onDown(e: React.PointerEvent) {
    if (e.button === 1) { e.preventDefault(); startPan(e); return }
    if (e.button !== 0) return
    const p = toSvg(e)
    if (tool === 'line') { lineClick(p, e.shiftKey); return }
    if (tool === 'text') { place('text', { x: p.x + 60, y: p.y + 10 }); return }
    const t = e.target as Element
    const itemId = t.closest('[data-item]')?.getAttribute('data-item')
    const lineId = t.closest('[data-line]')?.getAttribute('data-line')
    const vtx = t.closest('[data-vertex]')?.getAttribute('data-vertex')
    if (vtx) {
      const [lid, idx] = vtx.split(':')
      past.current = [...past.current.slice(-60), d]; future.current = []
      setDrag({ kind: 'vertex', line: lid, idx: Number(idx), orig: d })
      ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
      return
    }
    if (itemId) {
      setSel({ kind: 'item', id: itemId })
      setDrag({ kind: 'item', id: itemId, start: p, orig: d, moved: false })
      ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
      return
    }
    if (lineId) { setSel({ kind: 'line', id: lineId }); return }
    setSel(null)
    startPan(e)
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
    if (drag.kind === 'item') {
      const dx = snap(p.x - drag.start.x), dy = snap(p.y - drag.start.y)
      if (!drag.moved && dx === 0 && dy === 0) return
      if (!drag.moved) { past.current = [...past.current.slice(-60), drag.orig]; future.current = []; setDrag({ ...drag, moved: true }) }
      const items = drag.orig.items.map((i) => (i.id === drag.id ? { ...i, x: i.x + dx, y: i.y + dy } : i))
      onChange({ ...drag.orig, items, lines: reattach(drag.orig.lines, items, new Set([drag.id]), drag.orig.lines) })
    } else {
      const hit = portNear(p)
      const np = hit ? hit.p : { x: snap(p.x), y: snap(p.y) }
      onChange({ ...drag.orig, lines: drag.orig.lines.map((l) => (l.id === drag.line ? { ...l, pts: l.pts.map((q, i) => (i === drag.idx ? np : q)) } : l)) })
    }
  }
  function onUp(e: React.PointerEvent) {
    if (drag?.kind === 'vertex') {
      const p = toSvg(e)
      const hit = portNear(p)
      const l = dRef.current.lines.find((x) => x.id === drag.line)
      if (l && (drag.idx === 0 || drag.idx === l.pts.length - 1)) {
        const key = drag.idx === 0 ? 'from' : 'to'
        const x: DLine = { ...l }
        if (hit) x[key] = { item: hit.item, port: hit.port }
        else delete x[key]
        onChange({ ...dRef.current, lines: dRef.current.lines.map((q) => (q.id === l.id ? x : q)) })
      }
    }
    setDrag(null)
  }

  // ----- keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return }
      if (mod) return
      if (e.key === 'Escape') { if (draft) setDraft(null); else if (tool !== 'select') setTool('select'); else setSel(null); setMenu(false) }
      else if (e.key === 'Enter' && draft) finishLine()
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); removeSel() }
      else if (e.key === 'v' || e.key === 'V') { setTool('select'); setDraft(null) }
      else if (e.key === 'l' || e.key === 'L') setTool('line')
      else if (e.key === 't' || e.key === 'T') setTool('text')
      else if ((e.key === 'r' || e.key === 'R') && sel?.kind === 'item') rotate(sel.id)
      else if (e.key.startsWith('Arrow') && sel?.kind === 'item') {
        e.preventDefault()
        nudge(e.key === 'ArrowLeft' ? -GRID : e.key === 'ArrowRight' ? GRID : 0, e.key === 'ArrowUp' ? -GRID : e.key === 'ArrowDown' ? GRID : 0)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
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
    setSel(null); setTimeout(fit, 0)
  }
  async function startFromPfd() {
    if (!srcPfd) { window.alert('Pick the PFD to start from.'); return }
    if (d.items.length > 0 && !window.confirm('Replace this P&ID with the equipment and lines from the PFD? You can undo with Ctrl+Z.')) return
    setBusy(true)
    const pfd = await loadPfd(srcPfd)
    setBusy(false)
    if (!pfd || pfd.items.length === 0) { window.alert('That PFD is empty.'); return }
    set(withAuthor(pidFromPfd(pfd, d)))
    setSel(null)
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
    svg.setAttribute('width', String(SHEET_W)); svg.setAttribute('height', String(SHEET_H))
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
      c.width = SHEET_W * 2; c.height = SHEET_H * 2
      const ctx = c.getContext('2d')!
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((b) => b && download(b, `${fileBase()}.png`), 'image/png')
    }
    img.src = url
    setMenu(false)
  }
  function printPdf() {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<!doctype html><html><head><title>${fileBase()}</title><style>@page{size:A3 landscape;margin:0}html,body{margin:0}svg{width:420mm;height:297mm;display:block}</style></head><body>${sheetSvg()}</body></html>`)
    w.document.close()
    setTimeout(() => { w.focus(); w.print() }, 300)
    setMenu(false)
  }

  // ----- derived
  const selItem = sel?.kind === 'item' ? d.items.find((i) => i.id === sel.id) : undefined
  const selLine = sel?.kind === 'line' ? d.lines.find((l) => l.id === sel.id) : undefined
  const streamCols = useMemo(() => {
    if (kind !== 'pfd' || !d.table) return []
    return d.items
      .filter((i) => i.sym === 'stream_no' && i.link && linked?.fs.streams.some((s) => s.id === i.link))
      .map((i) => ({ no: i.tag, s: linked!.fs.streams.find((s) => s.id === i.link)! }))
      .sort((a, b) => (Number(a.no) || 0) - (Number(b.no) || 0) || a.no.localeCompare(b.no))
  }, [kind, d.table, d.items, linked])

  const palette = SYMBOLS.filter((s) => kind === 'pid' || !s.pid)
  const kinds = LINE_KINDS.filter((k) => kind === 'pid' || !k.pid)

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[230px_1fr_260px]">
      <Palette symbols={palette} onPick={(id) => place(id)} />

      <section className="flex min-h-0 min-w-0 flex-col">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[#1f2b45] bg-[#111c33] px-2 py-1.5 text-xs">
          <ToolBtn on={tool === 'select'} onClick={() => { setTool('select'); setDraft(null) }} title="Select and move (V)">Select</ToolBtn>
          <ToolBtn on={tool === 'line'} onClick={() => setTool('line')} title="Draw a line (L). Click to add bends, click a port or press Enter to finish.">Line</ToolBtn>
          <select aria-label="Line type" value={lineKind} onChange={(e) => { setLineKind(e.target.value as LineKind); setTool('line') }} className="h-7 rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-slate-200">
            {kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
          <ToolBtn on={tool === 'text'} onClick={() => setTool('text')} title="Add a text note (T)">Text</ToolBtn>
          <span className="mx-1 h-5 w-px bg-[#1f2b45]" />
          <ToolBtn onClick={undo} title="Undo (Ctrl+Z)" disabled={past.current.length === 0}>Undo</ToolBtn>
          <ToolBtn onClick={redo} title="Redo (Ctrl+Shift+Z)" disabled={future.current.length === 0}>Redo</ToolBtn>
          <span className="mx-1 h-5 w-px bg-[#1f2b45]" />
          {kind === 'pfd' ? (
            <>
              <select aria-label="Flowsheet project" value={srcProject} onChange={(e) => setSrcProject(e.target.value)} className="h-7 max-w-[180px] rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-slate-200">
                <option value="">Flowsheet project…</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <ToolBtn onClick={generatePfd} disabled={busy} title="Build the PFD from the units and streams of the chosen HydroCore project, and link the stream table to its mass balance" accent>Generate PFD</ToolBtn>
              <label className="ml-1 flex items-center gap-1 text-slate-300"><input type="checkbox" checked={!!d.table} onChange={(e) => set({ ...d, table: e.target.checked })} className="accent-[#93D419]" /> Stream table</label>
            </>
          ) : (
            <>
              <select aria-label="PFD to start from" value={srcPfd} onChange={(e) => setSrcPfd(e.target.value)} className="h-7 max-w-[180px] rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-slate-200">
                <option value="">PFD…</option>
                {pfds.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <ToolBtn onClick={startFromPfd} disabled={busy} title="Copy the equipment and process lines from the chosen PFD" accent>Start from PFD</ToolBtn>
            </>
          )}
          <div className="ml-auto flex items-center gap-1">
            <ToolBtn onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.1).toFixed(2)))} title="Zoom out">−</ToolBtn>
            <span className="w-10 text-center font-mono text-slate-400">{Math.round(zoom * 100)}%</span>
            <ToolBtn onClick={() => setZoom((z) => Math.min(3, +(z + 0.1).toFixed(2)))} title="Zoom in">+</ToolBtn>
            <ToolBtn onClick={fit} title="Fit sheet">Fit</ToolBtn>
            <div className="relative">
              <ToolBtn onClick={() => setMenu((m) => !m)} title="Export the sheet">Export ▾</ToolBtn>
              {menu && (
                <div className="absolute right-0 top-8 z-20 w-44 rounded-lg border border-[#1f2b45] bg-[#111c33] p-1 shadow-xl">
                  <MenuBtn onClick={exportSvg}>SVG (vector)</MenuBtn>
                  <MenuBtn onClick={exportPng}>PNG image</MenuBtn>
                  <MenuBtn onClick={printPdf}>Print / PDF (A3)</MenuBtn>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sheet */}
        <div ref={boxRef} className="min-h-0 flex-1 overflow-auto bg-[#0b1220] p-4" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }}
          onDragOver={(e) => { if (e.dataTransfer.types.includes('text/hc-sym')) e.preventDefault() }}
          onDrop={(e) => { const id = e.dataTransfer.getData('text/hc-sym'); if (id && SYM[id]) { e.preventDefault(); place(id, toSvg(e)) } }}
        >
          <svg
            ref={svgRef}
            width={SHEET_W * zoom}
            height={SHEET_H * zoom}
            viewBox={`0 0 ${SHEET_W} ${SHEET_H}`}
            className={`select-none touch-none shadow-2xl ${tool === 'line' ? 'cursor-crosshair' : tool === 'text' ? 'cursor-text' : drag?.kind === 'pan' ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{ background: PAPER, fontFamily: 'Arial, Helvetica, sans-serif' }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onDoubleClick={(e) => {
              if (draft) { finishLine(); return }
              // the pointer is captured by the sheet while dragging, so use the selection as well as the target
              const id = (e.target as Element).closest('[data-item]')?.getAttribute('data-item') || (sel?.kind === 'item' ? sel.id : undefined)
              const it = d.items.find((i) => i.id === id)
              if (it?.sym === 'offpage' && it.toSheet && sheetName(it.toSheet)) onGoSheet?.(it.toSheet, it.tag)
            }}
            role="img"
            aria-label={kind === 'pfd' ? 'Process flow diagram sheet' : 'P&ID sheet'}
          >
            <defs>
              <marker id="dArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill={INK} /></marker>
              <pattern id="dGrid" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9" fill="#d6dbe3" /></pattern>
            </defs>
            <rect width={SHEET_W} height={SHEET_H} fill={PAPER} />
            <rect data-ui="1" x={FRAME} y={FRAME} width={SHEET_W - 2 * FRAME} height={SHEET_H - 2 * FRAME} fill="url(#dGrid)" />
            <Frame />
            <TitleBlockView t={d.title} kind={kind} project={linked?.fs.info?.client} sheetNo={sheetNo} />
            {kind === 'pfd' && d.table && <StreamTable cols={streamCols} fs={linked?.fs} result={linked?.result} fmt={fmt} />}

            {/* Lines */}
            {d.lines.map((l) => {
              const st = LINE_STYLE[l.kind]
              const on = sel?.kind === 'line' && sel.id === l.id
              const lp = l.label ? labelPos(l.pts) : null
              return (
                <g key={l.id} data-line={l.id} className={tool === 'select' ? 'cursor-pointer' : ''}>
                  <path d={pathOf(l.pts)} fill="none" stroke="transparent" strokeWidth={12} />
                  <path d={pathOf(l.pts)} fill="none" stroke={INK} strokeWidth={st.w} strokeDasharray={st.dash} strokeLinejoin="round" markerEnd={l.arrow ? 'url(#dArr)' : undefined} />
                  {st.mark && marks(l.pts, st.mark)}
                  {lp && <text x={lp.x} y={lp.y} textAnchor={lp.anchor as 'middle' | 'start'} fontSize={10} fill={INK}>{l.label}</text>}
                  {on && <path data-ui="1" d={pathOf(l.pts)} fill="none" stroke={C.sel} strokeWidth={st.w + 5} strokeOpacity={0.35} />}
                </g>
              )
            })}

            {/* Items */}
            {d.items.map((it) => {
              const s = SYM[it.sym]
              const b = itemBox(it)
              const on = sel?.kind === 'item' && sel.id === it.id
              const valve = s.cat === 'Valves' || s.cat === 'Fittings'
              return (
                <g key={it.id} data-item={it.id} className={tool === 'select' ? 'cursor-move' : ''}>
                  <g transform={`translate(${it.x} ${it.y})${it.rot ? ` rotate(${it.rot} ${s.w / 2} ${s.h / 2})` : ''}`}>
                    {s.inside ? <SymbolShape id={it.sym} tag={it.tag} /> : <SymbolShape id={it.sym} />}
                  </g>
                  {it.sym === 'text'
                    ? (it.text || '').split('\n').map((ln, i) => <text key={i} x={it.x} y={it.y + 14 + i * 15} fontSize={12} fill={INK}>{ln}</text>)
                    : !s.inside && it.sym !== 'node' && (it.tag || it.text) && (
                      <g>
                        {it.tag && <text x={b.cx} y={valve ? b.y - 5 : b.y + b.h + 15} textAnchor="middle" fontSize={valve ? 9.5 : 11.5} fontWeight={700} fill={INK}>{it.tag}</text>}
                        {it.text && !valve && <text x={b.cx} y={b.y + b.h + (it.tag ? 28 : 15)} textAnchor="middle" fontSize={10} fill="#374151">{it.text.slice(0, 40)}</text>}
                      </g>
                    )}
                  {it.sym === 'offpage' && it.toSheet && sheetName(it.toSheet) && (
                    <text x={b.cx} y={b.y + b.h + 13} textAnchor="middle" fontSize={9.5} fontStyle="italic" fill="#374151">
                      {d.lines.some((l) => l.to?.item === it.id) ? 'to ' : 'from '}{sheetName(it.toSheet)!.slice(0, 26)}
                    </text>
                  )}
                  <rect x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} fill="transparent" />
                  {on && <rect data-ui="1" x={b.x - 6} y={b.y - 6} width={b.w + 12} height={b.h + 12} fill="#2563eb" fillOpacity={0.08} stroke={C.sel} strokeWidth={2} rx={4} />}
                </g>
              )
            })}

            {/* Vertex handles for the selected line */}
            {selLine && tool === 'select' && selLine.pts.map((p, i) => (
              <rect data-ui="1" key={i} data-vertex={`${selLine.id}:${i}`} x={p.x - 5} y={p.y - 5} width={10} height={10} fill={C.sel} stroke={PAPER} strokeWidth={1.5} className="cursor-move" />
            ))}

            {/* Ports while drawing lines */}
            {tool === 'line' && ports.map((o) => <circle data-ui="1" key={`${o.item}:${o.port}`} cx={o.p.x} cy={o.p.y} r={3.5} fill="#38bdf8" fillOpacity={0.8} />)}
            {tool === 'line' && hoverPort && <circle data-ui="1" cx={hoverPort.x} cy={hoverPort.y} r={8} fill="none" stroke="#38bdf8" strokeWidth={2} />}

            {/* Line being drawn */}
            {draft && (() => {
              const last = draft.pts[draft.pts.length - 1]
              const c = draft.cursor
              const tail = last.x === c.x || last.y === c.y ? [c] : [{ x: c.x, y: last.y }, c]
              return <path data-ui="1" d={pathOf([...draft.pts, ...tail])} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="6 4" />
            })()}
          </svg>
        </div>
        <p className="border-t border-[#1f2b45] bg-[#111c33] px-3 py-1.5 text-[11px] text-slate-500">
          {tool === 'line'
            ? draft ? 'Click to add a bend (Shift: straight segment). Click a blue port or press Enter / double-click to finish. Esc cancels.' : 'Click a blue port or anywhere on the sheet to start a line.'
            : 'Drag symbols from the left or click to place. Mouse wheel zooms; drag empty space to pan. R rotates, arrow keys nudge, Delete removes. Drag the blue handles to reshape a line.'}
        </p>
      </section>

      <Inspector
        kind={kind}
        item={selItem}
        line={selLine}
        title={d.title}
        kinds={kinds}
        onItem={(p) => selItem && patchItem(selItem.id, p)}
        onLine={(p) => selLine && patchLine(selLine.id, p)}
        onTitle={(t) => set({ ...d, title: t })}
        onRotate={() => selItem && rotate(selItem.id)}
        onStraighten={() => selLine && patchLine(selLine.id, { pts: routeLine(d.items, selLine.pts[0], selLine.from, selLine.pts[selLine.pts.length - 1], selLine.to) })}
        onRerouteAll={() => set(rerouteAll(d))}
        onDelete={removeSel}
        sheets={sheets.filter((x) => x.id !== sheetId)}
        onGoSheet={onGoSheet}
        onPair={onPair}
        flowIn={!!selItem && d.lines.some((l) => l.to?.item === selItem.id)}
        counts={{ items: d.items.length, lines: d.lines.length }}
      />
    </div>
  )
}

// ---------- sheet furniture ----------

function Frame() {
  const zones = 8
  const zw = (SHEET_W - 2 * FRAME) / zones
  return (
    <g>
      <rect x={FRAME} y={FRAME} width={SHEET_W - 2 * FRAME} height={SHEET_H - 2 * FRAME} fill="none" stroke={INK} strokeWidth={2} />
      <rect x={6} y={6} width={SHEET_W - 12} height={SHEET_H - 12} fill="none" stroke={INK} strokeWidth={0.8} />
      {Array.from({ length: zones }, (_, i) => (
        <g key={i}>
          <text x={FRAME + zw * (i + 0.5)} y={18} textAnchor="middle" fontSize={10} fill={INK}>{i + 1}</text>
          <text x={FRAME + zw * (i + 0.5)} y={SHEET_H - 9} textAnchor="middle" fontSize={10} fill={INK}>{i + 1}</text>
          {i > 0 && <path d={`M${FRAME + zw * i} 6V${FRAME}M${FRAME + zw * i} ${SHEET_H - FRAME}V${SHEET_H - 6}`} stroke={INK} strokeWidth={0.8} />}
        </g>
      ))}
      {['A', 'B', 'C', 'D', 'E', 'F'].map((L, i) => {
        const zh = (SHEET_H - 2 * FRAME) / 6
        return (
          <g key={L}>
            <text x={15} y={FRAME + zh * (i + 0.5) + 4} textAnchor="middle" fontSize={10} fill={INK}>{L}</text>
            <text x={SHEET_W - 15} y={FRAME + zh * (i + 0.5) + 4} textAnchor="middle" fontSize={10} fill={INK}>{L}</text>
            {i > 0 && <path d={`M6 ${FRAME + zh * i}H${FRAME}M${SHEET_W - FRAME} ${FRAME + zh * i}H${SHEET_W - 6}`} stroke={INK} strokeWidth={0.8} />}
          </g>
        )
      })}
    </g>
  )
}

function TitleBlockView({ t, kind, project, sheetNo }: { t: TitleBlock; kind: DrawingKind; project?: string; sheetNo?: string }) {
  const x = SHEET_W - FRAME - TB_W, y = SHEET_H - FRAME - TB_H
  const cell = (cx: number, cy: number, w: number, h: number, label: string, value: string, big = false) => (
    <g>
      <rect x={cx} y={cy} width={w} height={h} fill={PAPER} stroke={INK} strokeWidth={1} />
      <text x={cx + 5} y={cy + 10} fontSize={7.5} fill="#6b7280">{label}</text>
      <text x={cx + 5} y={cy + h - 7} fontSize={big ? 15 : 11} fontWeight={big ? 700 : 400} fill={INK}>{value}</text>
    </g>
  )
  return (
    <g>
      {cell(x, y, TB_W * 0.55, 26, 'PREPARED WITH', 'HydroMetInsight · HydroCore')}
      {cell(x + TB_W * 0.55, y, TB_W * 0.45, 26, 'CLIENT', (t.client || project || '').slice(0, 28))}
      {cell(x, y + 26, TB_W, 38, kind === 'pfd' ? 'TITLE · PROCESS FLOW DIAGRAM' : 'TITLE · PIPING AND INSTRUMENTATION DIAGRAM', t.title.slice(0, 40), true)}
      {cell(x, y + 64, TB_W * 0.5, 28, 'DRAWING NO.', t.number)}
      {cell(x + TB_W * 0.5, y + 64, TB_W * 0.15, 28, 'REV', t.rev)}
      {cell(x + TB_W * 0.65, y + 64, TB_W * 0.35, 28, 'DATE', t.date)}
      {cell(x, y + 92, TB_W * 0.4, 28, 'DRAWN', t.drawn.slice(0, 22))}
      {cell(x + TB_W * 0.4, y + 92, TB_W * 0.4, 28, 'CHECKED', t.checked.slice(0, 22))}
      {cell(x + TB_W * 0.8, y + 92, TB_W * 0.2, 28, 'SHEET', sheetNo || '1 of 1')}
    </g>
  )
}

function StreamTable({ cols, fs, result, fmt }: { cols: { no: string; s: Flowsheet['streams'][number] }[]; fs?: Flowsheet; result?: BalanceResult; fmt: Fmt }) {
  if (!fs || !result || cols.length === 0) {
    return <text x={FRAME + 12} y={SHEET_H - FRAME - 16} fontSize={11} fill="#6b7280">Stream table: pick a flowsheet project and press Generate PFD to number the streams and read them from the mass balance.</text>
  }
  const fsx: Flowsheet = fs, res: BalanceResult = result
  const left = FRAME + 12
  const right = SHEET_W - FRAME - TB_W - 16
  const LW = 128, CW = 74, RH = 15
  const perRow = Math.max(1, Math.floor((right - left - LW) / CW))
  const rows: { label: string; val: (s: Flowsheet['streams'][number]) => string }[] = [
    { label: 'Stream name', val: (s) => s.name.slice(0, 11) },
    { label: `Flow, ${fmt.flowUnit}`, val: (s) => fmt.num(fmt.flowOut(res.streams[s.id]?.flow ?? 0)) },
    ...fsx.components.map((c) => ({ label: `${c}, ${fmt.massUnit}`, val: (s: Flowsheet['streams'][number]) => fmt.num(fmt.massOut(res.streams[s.id]?.mass[c] ?? 0)) })),
    ...fsx.components.map((c) => ({ label: `${c}, g/L`, val: (s: Flowsheet['streams'][number]) => { const r = res.streams[s.id]; return r && r.flow > 0 ? fmt.num(concOf(r, c)) : '–' } })),
  ]
  const blocks: (typeof cols)[] = []
  for (let i = 0; i < cols.length; i += perRow) blocks.push(cols.slice(i, i + perRow))
  const bh = (rows.length + 1) * RH
  const bottom = SHEET_H - FRAME - 12
  return (
    <g>
      {blocks.map((blk, bi) => {
        const top = bottom - (blocks.length - bi) * (bh + 10) + 10
        return (
          <g key={bi}>
            <rect x={left} y={top} width={LW + blk.length * CW} height={bh} fill={PAPER} stroke={INK} strokeWidth={1} />
            <rect x={left} y={top} width={LW + blk.length * CW} height={RH} fill="#eef2f7" stroke={INK} strokeWidth={1} />
            <text x={left + 5} y={top + 11} fontSize={9.5} fontWeight={700} fill={INK}>Stream no.</text>
            {blk.map((c, ci) => (
              <g key={c.s.id}>
                <path d={`M${left + LW + ci * CW} ${top}V${top + bh}`} stroke={INK} strokeWidth={0.8} />
                <text x={left + LW + ci * CW + CW / 2} y={top + 11} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={INK}>{c.no}</text>
              </g>
            ))}
            {rows.map((r, ri) => (
              <g key={r.label}>
                <path d={`M${left} ${top + RH * (ri + 1)}H${left + LW + blk.length * CW}`} stroke="#9ca3af" strokeWidth={0.6} />
                <text x={left + 5} y={top + RH * (ri + 2) - 4} fontSize={9} fill={INK}>{r.label.slice(0, 22)}</text>
                {blk.map((c, ci) => <text key={c.s.id} x={left + LW + (ci + 1) * CW - 5} y={top + RH * (ri + 2) - 4} textAnchor="end" fontSize={9} fill={INK}>{r.val(c.s)}</text>)}
              </g>
            ))}
          </g>
        )
      })}
    </g>
  )
}

// ---------- side panels ----------

function ToolBtn({ on, accent, disabled, onClick, title, children }: { on?: boolean; accent?: boolean; disabled?: boolean; onClick: () => void; title?: string; children: React.ReactNode }) {
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick}
      className={`h-7 rounded-md px-2.5 font-semibold disabled:opacity-40 ${on ? 'bg-[#93D419] text-[#0b1220]' : accent ? 'border border-[#93D419]/60 text-[#93D419] hover:bg-[#93D419]/10' : 'text-slate-300 hover:bg-white/10'}`}>
      {children}
    </button>
  )
}
function MenuBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="block w-full rounded-md px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10">{children}</button>
}

function Palette({ symbols, onPick }: { symbols: typeof SYMBOLS; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const cats = SYM_CATS.filter((c) => symbols.some((s) => s.cat === c))
  const [tab, setTab] = useState<SymCat>(cats[0])
  const cur = cats.includes(tab) ? tab : cats[0]
  const ql = q.trim().toLowerCase()
  const list = ql ? symbols.filter((s) => s.label.toLowerCase().includes(ql) || s.cat.toLowerCase().includes(ql) || (s.prefix || '').toLowerCase() === ql) : symbols.filter((s) => s.cat === cur)
  return (
    <aside className="hidden min-h-0 flex-col border-r border-[#1f2b45] bg-[#0b1220] lg:flex">
      <div className="space-y-2 p-3 pb-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all symbols…" aria-label="Search symbols"
          className="h-8 w-full rounded-md border border-[#1f2b45] bg-[#111c33] px-2 text-xs text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none" />
        <div role="tablist" aria-label="Symbol groups" className="grid grid-cols-3 gap-1">
          {cats.map((c) => {
            const on = !ql && c === cur
            return (
              <button key={c} type="button" role="tab" aria-selected={on} title={`${c} (${symbols.filter((s) => s.cat === c).length})`}
                onClick={() => { setTab(c); setQ('') }}
                className={`h-7 truncate rounded-md px-1 text-[10.5px] font-semibold ${on ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-400 hover:border-slate-500 hover:text-white'}`}>
                {CAT_TAB[c].short}
              </button>
            )
          })}
        </div>
      </div>
      <div className="mx-3 mb-2 rounded-md bg-[#1a2744] px-2 py-1.5 text-[10px] leading-snug text-slate-400">
        {ql ? `${list.length} result${list.length === 1 ? '' : 's'} across all groups` : <><b className="text-slate-300">{cur}</b> · {CAT_TAB[cur].std}</>}
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }}>
        <div className="grid grid-cols-3 gap-1.5">
          {list.map((s) => {
            const k = Math.min(36 / s.w, 36 / s.h, 1)
            return (
              <button key={s.id} type="button" title={`${s.label} · ${CAT_TAB[s.cat].std.split(' · ')[0]}`} draggable
                onDragStart={(e) => { e.dataTransfer.setData('text/hc-sym', s.id); e.dataTransfer.effectAllowed = 'copy' }}
                onClick={() => onPick(s.id)}
                className="flex flex-col items-center gap-1 rounded-lg border border-[#1f2b45] bg-white p-1.5 hover:border-[#93D419]">
                <svg width={44} height={40} viewBox={`${-(44 / k - s.w) / 2} ${-(40 / k - s.h) / 2} ${44 / k} ${40 / k}`} aria-hidden="true">
                  {s.id === 'text' ? <text x={10} y={15} fontSize={14} fill={INK}>Aa</text> : <SymbolShape id={s.id} tag={s.prefix ? `${s.prefix}-101` : s.id === 'stream_no' ? '1' : 'TO'} />}
                </svg>
                <span className="line-clamp-2 text-center text-[9.5px] leading-tight text-slate-700">{s.label}</span>
              </button>
            )
          })}
          {!list.length && <p className="col-span-3 px-1 py-4 text-center text-xs text-slate-500">No symbols match.</p>}
        </div>
      </div>
    </aside>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-[11px] font-semibold text-slate-400">{label}<div className="mt-1">{children}</div></label>
}
const inputCls = 'h-8 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-xs font-normal text-white focus:border-[#93D419] focus:outline-none'

function Inspector({ kind, item, line, title, kinds, onItem, onLine, onTitle, onRotate, onStraighten, onRerouteAll, onDelete, counts, sheets, onGoSheet, onPair, flowIn }: {
  kind: DrawingKind; item?: DItem; line?: DLine; title: TitleBlock; kinds: typeof LINE_KINDS
  sheets: SheetInfo[]; onGoSheet?: (id: string, tag: string) => void; onPair?: (item: DItem) => void; flowIn: boolean
  onItem: (p: Partial<DItem>) => void; onLine: (p: Partial<DLine>) => void; onTitle: (t: TitleBlock) => void
  onRotate: () => void; onStraighten: () => void; onRerouteAll: () => void; onDelete: () => void; counts: { items: number; lines: number }
}) {
  return (
    <aside className="hidden min-h-0 overflow-y-auto border-l border-[#1f2b45] bg-[#0b1220] p-4 lg:block" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }}>
      {item ? (
        <div className="space-y-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{SYM[item.sym].cat}</div>
          <div className="text-sm font-bold text-white">{SYM[item.sym].label}</div>
          {item.sym === 'text' ? (
            <Field label="Text"><textarea value={item.text || ''} onChange={(e) => onItem({ text: e.target.value.slice(0, 300) })} rows={4} className={`${inputCls} h-auto py-1.5`} /></Field>
          ) : (
            <>
              <Field label={SYM[item.sym].cat === 'Instruments' && SYM[item.sym].inside ? 'Tag (e.g. FIC-101)' : item.sym === 'stream_no' ? 'Stream number' : item.sym === 'offpage' ? 'Connector text' : 'Tag'}>
                <input value={item.tag} onChange={(e) => onItem({ tag: e.target.value.slice(0, 40) })} className={inputCls} />
              </Field>
              {!SYM[item.sym].inside && item.sym !== 'node' && (
                <Field label="Description"><input value={item.text || ''} onChange={(e) => onItem({ text: e.target.value.slice(0, 120) })} placeholder="e.g. Leach tank 1" className={inputCls} /></Field>
              )}
            </>
          )}
          {item.sym === 'offpage' && (
            <div className="space-y-2 rounded-lg border border-[#1f2b45] p-3">
              <Field label={flowIn ? 'Flow continues on sheet' : 'Flow comes from sheet'}>
                <select value={item.toSheet || ''} onChange={(e) => onItem({ toSheet: e.target.value || undefined })} className={inputCls}>
                  <option value="">Not linked</option>
                  {sheets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </Field>
              {!sheets.length && <p className="text-[11px] text-slate-500">Add another sheet with the + tab below to link process areas.</p>}
              {item.toSheet && (() => {
                const t = sheets.find((x) => x.id === item.toSheet)
                if (!t) return null
                const paired = t.offpage.some((o) => o.tag === item.tag)
                return (
                  <>
                    <p className="text-[11px] text-slate-500">{paired
                      ? <>Paired with connector <b className="text-slate-300">{item.tag}</b> on {t.name}.</>
                      : <>No connector tagged <b className="text-slate-300">{item.tag}</b> on {t.name} yet.</>}</p>
                    <div className="flex gap-2">
                      {!paired && <button type="button" onClick={() => onPair?.(item)} className="h-8 flex-1 rounded-md bg-[#93D419] px-2 text-xs font-bold text-[#0b1220] hover:brightness-110">Create matching connector</button>}
                      <button type="button" onClick={() => onGoSheet?.(t.id, item.tag)} className="h-8 flex-1 rounded-md border border-[#1f2b45] px-2 text-xs font-semibold text-slate-200 hover:bg-white/5">Go to {t.name.slice(0, 16)}</button>
                    </div>
                    <p className="text-[11px] text-slate-500">Tip: double-click a linked connector on the sheet to jump to its pair.</p>
                  </>
                )
              })()}
            </div>
          )}
          {item.link && <p className="text-[11px] text-slate-500">Linked to the flowsheet project{item.sym === 'stream_no' ? ': the stream table reads this stream from the mass balance.' : '.'}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onRotate} className="h-8 flex-1 rounded-md border border-[#1f2b45] text-xs font-semibold text-slate-200 hover:bg-white/5">Rotate 90° (R)</button>
            <button type="button" onClick={onDelete} className="h-8 rounded-md border border-red-400/40 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/10">Delete</button>
          </div>
        </div>
      ) : line ? (
        <div className="space-y-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Line</div>
          <Field label="Line type">
            <select value={line.kind} onChange={(e) => onLine({ kind: e.target.value as LineKind })} className={inputCls}>
              {kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </Field>
          <Field label={kind === 'pid' ? 'Line number (e.g. 100-PL-001-CS)' : 'Label'}>
            <input value={line.label || ''} onChange={(e) => onLine({ label: e.target.value.slice(0, 60) || undefined })} className={inputCls} />
          </Field>
          <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!line.arrow} onChange={(e) => onLine({ arrow: e.target.checked || undefined })} className="accent-[#93D419]" /> Flow arrow at the end</label>
          <p className="text-[11px] text-slate-500">{line.from ? 'Start is connected to a symbol. ' : ''}{line.to ? 'End is connected to a symbol.' : ''}</p>
          <div className="flex gap-2">
            <button type="button" onClick={onStraighten} className="h-8 flex-1 rounded-md border border-[#1f2b45] text-xs font-semibold text-slate-200 hover:bg-white/5">Re-route</button>
            <button type="button" onClick={onDelete} className="h-8 rounded-md border border-red-400/40 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/10">Delete</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Title block</div>
          <Field label="Title"><input value={title.title} onChange={(e) => onTitle({ ...title, title: e.target.value.slice(0, 80) })} className={inputCls} /></Field>
          <div className="grid grid-cols-[1fr_70px] gap-2">
            <Field label="Drawing no."><input value={title.number} onChange={(e) => onTitle({ ...title, number: e.target.value.slice(0, 30) })} className={inputCls} /></Field>
            <Field label="Rev"><input value={title.rev} onChange={(e) => onTitle({ ...title, rev: e.target.value.slice(0, 6) })} className={inputCls} /></Field>
          </div>
          <Field label="Date"><input type="date" value={title.date} onChange={(e) => onTitle({ ...title, date: e.target.value })} className={inputCls} /></Field>
          <Field label="Client"><input value={title.client} onChange={(e) => onTitle({ ...title, client: e.target.value.slice(0, 60) })} className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Drawn"><input value={title.drawn} onChange={(e) => onTitle({ ...title, drawn: e.target.value.slice(0, 40) })} className={inputCls} /></Field>
            <Field label="Checked"><input value={title.checked} onChange={(e) => onTitle({ ...title, checked: e.target.value.slice(0, 40) })} className={inputCls} /></Field>
          </div>
          <p className="pt-1 text-[11px] text-slate-500">{counts.items} symbols · {counts.lines} lines</p>
          {counts.lines > 0 && <button type="button" onClick={onRerouteAll} title="Re-route every line that ends on a symbol so it meets the nozzle square to the symbol side" className="h-8 w-full rounded-md border border-[#1f2b45] text-xs font-semibold text-slate-200 hover:bg-white/5">Re-route all connections</button>}
          <div className="rounded-lg border border-[#1f2b45] p-3">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Line legend</div>
            <svg width="100%" viewBox={`0 0 220 ${kinds.length * 20}`} aria-hidden="true" style={{ background: PAPER, borderRadius: 6 }}>
              {kinds.map((k, i) => {
                const st = LINE_STYLE[k.id]
                const pts = [{ x: 8, y: 10 + i * 20 }, { x: 78, y: 10 + i * 20 }]
                return (
                  <g key={k.id}>
                    <path d={pathOf(pts)} stroke={INK} strokeWidth={st.w} strokeDasharray={st.dash} />
                    {st.mark && marks(pts, st.mark)}
                    <text x={86} y={14 + i * 20} fontSize={9.5} fill={INK}>{k.label}</text>
                  </g>
                )
              })}
            </svg>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Symbols follow ISO 10628 and ISA-5.1 in simplified form. Instrument bubbles read their letters and loop number from the tag.
          </p>
        </div>
      )}
    </aside>
  )
}
