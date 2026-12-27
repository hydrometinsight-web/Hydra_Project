// Editing operations, lists, checks and ready-made blocks for PFD and P&ID sheets. Pure functions.
import {
  SYM, FRAME, TB_H, TB_W, MAX_ITEMS, canSize, canStretch, clampSize, dId, endDir, endXY, itemBox, nextTag, portXY, routeLine, sheetDims, sized,
  type Block, type Clip, type CustomSym, type DItem, type DLine, type DMark, type Drawing, type DrawingDoc, type DrawingKind, type LineKind, type PropKey, type Pt, type Rot, type Sheet, type SymCat,
} from './drawingModel'
import { PID_BLOCKS } from './pidBlocks'

// ---------- selection ----------
export type Sel = { items: string[]; lines: string[]; marks: string[] }
export const NONE: Sel = { items: [], lines: [], marks: [] }
export const selCount = (s: Sel) => s.items.length + s.lines.length + s.marks.length
export const oneItem = (id: string): Sel => ({ ...NONE, items: [id] })
/** Adds every member of the groups that are touched. */
export function withGroups(d: Drawing, s: Sel): Sel {
  const g = new Set<string>()
  for (const i of d.items) if (i.g && s.items.includes(i.id)) g.add(i.g)
  for (const l of d.lines) if (l.g && s.lines.includes(l.id)) g.add(l.g)
  for (const m of d.marks ?? []) if (m.g && s.marks.includes(m.id)) g.add(m.g)
  if (!g.size) return s
  const add = <T extends { id: string; g?: string }>(ids: string[], all: T[]) => Array.from(new Set([...ids, ...all.filter((x) => x.g && g.has(x.g)).map((x) => x.id)]))
  return { items: add(s.items, d.items), lines: add(s.lines, d.lines), marks: add(s.marks, d.marks ?? []) }
}
/** Adds b to a, or takes it away when all of it is already in. */
export function toggle(a: Sel, b: Sel): Sel {
  const has = (['items', 'lines', 'marks'] as const).every((k) => b[k].every((x) => a[k].includes(x)))
  const f = (k: keyof Sel) => (has ? a[k].filter((x) => !b[k].includes(x)) : Array.from(new Set([...a[k], ...b[k]])))
  return { items: f('items'), lines: f('lines'), marks: f('marks') }
}
type Box = { x0: number; y0: number; x1: number; y1: number }
export const ptsBox = (p: Pt[]): Box => ({ x0: Math.min(...p.map((q) => q.x)), y0: Math.min(...p.map((q) => q.y)), x1: Math.max(...p.map((q) => q.x)), y1: Math.max(...p.map((q) => q.y)) })
const box = (it: DItem): Box => { const b = itemBox(it); return { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h } }
export const markBox = (m: DMark): Box => (m.t === 'delta' ? { x0: m.pts[0].x - 16, y0: m.pts[0].y - 16, x1: m.pts[0].x + 16, y1: m.pts[0].y + 14 } : ptsBox(m.pts))
export function selBox(d: Drawing, s: Sel): Box | null {
  const b = [...d.items.filter((i) => s.items.includes(i.id)).map(box), ...d.lines.filter((l) => s.lines.includes(l.id)).map((l) => ptsBox(l.pts)), ...(d.marks ?? []).filter((m) => s.marks.includes(m.id)).map(markBox)]
  return b.length ? { x0: Math.min(...b.map((x) => x.x0)), y0: Math.min(...b.map((x) => x.y0)), x1: Math.max(...b.map((x) => x.x1)), y1: Math.max(...b.map((x) => x.y1)) } : null
}
/** Everything that lies fully inside a rectangle. */
export function inBox(d: Drawing, a: Pt, b: Pt): Sel {
  const r = ptsBox([a, b]), inside = (q: Box) => q.x0 >= r.x0 && q.y0 >= r.y0 && q.x1 <= r.x1 && q.y1 <= r.y1
  return { items: d.items.filter((i) => inside(box(i))).map((i) => i.id), lines: d.lines.filter((l) => inside(ptsBox(l.pts))).map((l) => l.id), marks: (d.marks ?? []).filter((m) => inside(markBox(m))).map((m) => m.id) }
}

// ---------- lines follow their symbols ----------
/** True when the line leaves its start port and enters its end port square to the symbol side. */
function squareToPorts(pts: Pt[], l: DLine, byId: Record<string, DItem>) {
  const sd = (a: Pt, b: Pt) => ({ x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) })
  if (pts.length < 2) return true
  if (l.from && byId[l.from.item]) {
    const d = endDir(byId[l.from.item], l.from), s = sd(pts[0], pts[1])
    if ((d.x || d.y) && (s.x !== d.x || s.y !== d.y)) return false
  }
  if (l.to && byId[l.to.item]) {
    const d = endDir(byId[l.to.item], l.to), s = sd(pts[pts.length - 2], pts[pts.length - 1])
    if ((d.x || d.y) && (s.x !== -d.x || s.y !== -d.y)) return false
  }
  return true
}
/** Re-attach line ends to the ports of items that moved or turned, keeping the first and last runs orthogonal. */
export function reattach(lines: DLine[], items: DItem[], touched: Set<string>, orig: DLine[]): DLine[] {
  const byId = Object.fromEntries(items.map((i) => [i.id, i]))
  const was = Object.fromEntries(orig.map((l) => [l.id, l]))
  return lines.map((l) => {
    const o = was[l.id] || l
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
    if (hitFrom) fix(0, 1, endXY(byId[l.from!.item], l.from!))
    if (hitTo) fix(pts.length - 1, pts.length - 2, endXY(byId[l.to!.item], l.to!))
    const ortho = pts.every((p, i) => i === 0 || p.x === pts[i - 1].x || p.y === pts[i - 1].y)
    if (!ortho || !squareToPorts(pts, l, byId)) pts = routeLine(items, pts[0], l.from, pts[pts.length - 1], l.to)
    return { ...l, pts }
  })
}
/** Re-route every line that ends on a symbol, so it meets each port square to the symbol side. */
export const rerouteAll = (d: Drawing): Drawing => ({ ...d, lines: d.lines.map((l) => (l.from || l.to ? { ...l, pts: routeLine(d.items, l.pts[0], l.from, l.pts[l.pts.length - 1], l.to) } : l)) })

// ---------- changes to a selection ----------
/** Connection points drawn on the wall of a unit: its nozzles. They follow the unit. */
export function nozzlesOf(d: Drawing, ids: Set<string>): string[] {
  const box = (i: DItem) => { const b = itemBox(i); return { x0: b.x - 6, y0: b.y - 6, x1: b.x + b.w + 6, y1: b.y + b.h + 6 } }
  const units = d.items.filter((i) => groupOf(SYM[i.sym].cat) === 'equipment'), mine = units.filter((i) => ids.has(i.id)).map(box)
  if (!mine.length) return []
  const others = units.filter((i) => !ids.has(i.id)).map(box)
  return d.items.filter((n) => {
    if (n.sym !== 'node' || ids.has(n.id)) return false
    const c = itemBox(n), on = (b: { x0: number; y0: number; x1: number; y1: number }) => c.cx > b.x0 && c.cx < b.x1 && c.cy > b.y0 && c.cy < b.y1
    return mine.some(on) && !others.some(on)
  }).map((n) => n.id)
}
export function moveSel(d: Drawing, s: Sel, dx: number, dy: number): Drawing {
  const it = new Set(s.items)
  nozzlesOf(d, it).forEach((id) => it.add(id))
  const ln = new Set(s.lines), sh = (p: Pt) => ({ x: p.x + dx, y: p.y + dy })
  const items = d.items.map((i) => (it.has(i.id) ? { ...i, x: i.x + dx, y: i.y + dy } : i))
  // A line moves as a whole when nothing holds it back: each end moves too, or is free on a selected line
  const whole = new Set(d.lines.filter((l) => (l.from || l.to || ln.has(l.id)) && [l.from, l.to].every((e) => (e ? it.has(e.item) : ln.has(l.id)))).map((l) => l.id))
  const rest = reattach(d.lines.filter((l) => !whole.has(l.id)), items, it, d.lines), byId = new Map(rest.map((l) => [l.id, l]))
  const lines = d.lines.map((l) => (whole.has(l.id) ? { ...l, pts: l.pts.map(sh) } : byId.get(l.id)!))
  return { ...d, items, lines, ...(d.marks ? { marks: d.marks.map((m) => (s.marks.includes(m.id) ? { ...m, pts: m.pts.map(sh) } : m)) } : {}) }
}
export function removeSel(d0: Drawing, s: Sel): Drawing {
  const it = new Set(s.items), gone = new Set(s.lines)
  // A valve taken out of a line leaves the line whole
  let d = d0
  for (const id of s.items) {
    const i = d.items.find((x) => x.id === id)
    if (!i || !isInline(i.sym)) continue
    const at = d.lines.filter((l) => l.from?.item === id || l.to?.item === id), a = at.find((l) => l.to?.item === id), b = at.find((l) => l.from?.item === id)
    if (at.length !== 2 || !a || !b || a === b || a.kind !== b.kind || gone.has(a.id) || gone.has(b.id)) continue
    const { to: _t, ...ra } = a, pts = joinPts(a.pts, b.pts), keep = a.label ? a : b
    const one: DLine = { ...ra, pts, ...(b.to ? { to: b.to } : {}), ...(keep.label ? { label: keep.label } : {}), ...(keep.no ? { no: keep.no } : {}) }
    delete one.lx; delete one.ly; if (b.arrow) one.arrow = true; else delete one.arrow
    d = { ...d, lines: d.lines.filter((l) => l !== b).map((l) => (l === a ? one : l)) }
  }
  return { ...d, items: d.items.filter((i) => !it.has(i.id)), ...(d.marks ? { marks: d.marks.filter((m) => !s.marks.includes(m.id)) } : {}),
    lines: d.lines.filter((l) => !s.lines.includes(l.id)).map((l) => { const x = { ...l }; if (x.from && it.has(x.from.item)) delete x.from; if (x.to && it.has(x.to.item)) delete x.to; return x }) }
}
/** Joins two runs that met at a symbol; the straight part across the symbol becomes one piece. */
export const joinPts = (a: Pt[], b: Pt[]) => { const q = [...a, ...b].filter((p, i, z) => !i || p.x !== z[i - 1].x || p.y !== z[i - 1].y); return q.filter((p, i) => !i || i === q.length - 1 || !((q[i - 1].x === p.x && p.x === q[i + 1].x) || (q[i - 1].y === p.y && p.y === q[i + 1].y))) }
/** Symbols that sit in a line: two nozzles opposite each other. The two port numbers, or null. */
export function inlinePorts(sym: string): [number, number] | null {
  const s = SYM[sym]
  if (!s || s.inside || !['Valves', 'Fittings', 'Instruments'].includes(s.cat)) return null
  if (sym === 'node') return [0, 0]
  const a = s.ports.findIndex((p) => p[0] === 0), b = s.ports.findIndex((p) => p[0] === s.w)
  return a >= 0 && b >= 0 && s.ports[a][1] === s.ports[b][1] ? [a, b] : null
}
export const isInline = (sym: string) => !!inlinePorts(sym)
export const flowKind = (k: LineKind) => k === 'process' || k === 'secondary' || k === 'utility'
/** Puts a symbol into the pipe under p: the line is cut, the symbol turned into the flow and both parts connected. */
export function insertInline(d: Drawing, it: DItem, p: Pt, reach = 12, only?: string): Drawing | null {
  const ports = inlinePorts(it.sym)
  if (!ports) return null
  let best: { l: DLine; k: number; q: Pt } | null = null, dist = reach
  for (const l of d.lines) {
    if (!flowKind(l.kind) || (only && l.id !== only) || l.from?.item === it.id || l.to?.item === it.id) continue
    for (let k = 1; k < l.pts.length; k++) {
      const a = l.pts[k - 1], b = l.pts[k]
      if (a.x !== b.x && a.y !== b.y) continue
      const q = { x: Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), p.x)), y: Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), p.y)) }, far = Math.hypot(q.x - p.x, q.y - p.y)
      if (far < dist) { dist = far; best = { l, k, q } }
    }
  }
  if (!best) return null
  const { l, k } = best, a = l.pts[k - 1], b = l.pts[k], dir = { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) }, len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
  const { rot: _r, mirror: _m, ...rest } = it, node = it.sym === 'node', w = node ? 0 : SYM[it.sym].w * (it.sx ?? 1)
  if (len < w + 4) return null
  let at = Math.abs(best.q.x - a.x) + Math.abs(best.q.y - a.y)
  at = Math.max(w / 2 + 2, Math.min(len - w / 2 - 2, Math.round(at / 5) * 5))
  const c = { x: Math.round(a.x + dir.x * at), y: Math.round(a.y + dir.y * at) }
  const n: DItem = { ...rest, x: 0, y: 0, rot: dir.y > 0 ? 90 : dir.y < 0 ? 270 : 0, ...(dir.x < 0 ? { mirror: true as const } : {}) }
  const p0 = portXY(n, ports[0]), p1 = portXY(n, ports[1])
  n.x = Math.round(c.x - (p0.x + p1.x) / 2); n.y = Math.round(c.y - (p0.y + p1.y) / 2)
  // Rounding may leave the nozzles one unit beside the pipe
  const e0 = portXY(n, ports[0]); if (dir.x) n.y += a.y - e0.y; else n.x += a.x - e0.x
  const q0 = portXY(n, ports[0]), q1 = portXY(n, ports[1])
  const { no, label, lx: _x, ly: _y, arrow, to, ...base } = l, first = at > len / 2 ? 0 : 1, id2 = dId('l'), name = { ...(label ? { label } : {}), ...(no ? { no } : {}) }
  const one: DLine = { ...base, pts: joinPts(l.pts.slice(0, k), [q0]), to: { item: n.id, port: ports[0] }, ...(first === 0 ? name : {}) }
  const { from: _f, ...tail } = base
  const two: DLine = { ...tail, id: id2, pts: joinPts([q1], l.pts.slice(k)), from: { item: n.id, port: ports[1] }, ...(to ? { to } : {}), ...(arrow ? { arrow } : {}), ...(first === 1 ? name : {}) }
  return { ...d, items: d.items.some((x) => x.id === n.id) ? d.items.map((x) => (x.id === n.id ? n : x)) : [...d.items, n], lines: d.lines.flatMap((x) => (x.id === l.id ? [one, two] : [x])) }
}

export function turnItems(d: Drawing, ids: string[], f: (i: DItem) => DItem): Drawing {
  const t = new Set(ids), was = new Map(d.items.map((i) => [i.id, i])), turned = new Map(ids.flatMap((id) => { const i = was.get(id); return i ? [[id, f(i)] as const] : [] }))
  // Nozzles on the wall keep their place on it when a unit grows or shrinks
  const shift = new Map<string, DItem>()
  for (const [id, i] of Array.from(turned)) {
    const o = was.get(id)!
    if (i.rot !== o.rot || !!i.mirror !== !!o.mirror) continue
    const a = itemBox(o), b = itemBox(i)
    for (const n of nozzlesOf(d, new Set([id]))) { const q = was.get(n)!, c = itemBox(q); if (!t.has(n)) shift.set(n, { ...q, x: q.x + b.x + ((c.cx - a.x) / a.w) * b.w - c.cx, y: q.y + b.y + ((c.cy - a.y) / a.h) * b.h - c.cy }) }
  }
  const items = d.items.map((i) => turned.get(i.id) ?? shift.get(i.id) ?? i)
  shift.forEach((_, id) => t.add(id))
  return { ...d, items, lines: reattach(d.lines, items, t, d.lines) }
}
export const rotated = (i: DItem): DItem => ({ ...i, rot: ((i.rot + 90) % 360) as Rot })
export const mirrored = (i: DItem): DItem => { const { mirror, ...r } = i; return mirror ? r : { ...i, mirror: true } }

// ---------- size ----------
/** Handle positions on a selection box: 0, 0.5 or 1 across and down. */
export type Handle = { u: 0 | 0.5 | 1; v: 0 | 0.5 | 1 }
export const handlesFor = (stretch: boolean): Handle[] => ([0, 0.5, 1] as const).flatMap((v) => ([0, 0.5, 1] as const).map((u) => ({ u, v }))).filter((h) => (h.u !== 0.5 || h.v !== 0.5) && (stretch || (h.u !== 0.5 && h.v !== 0.5)))
/** Drags one handle of an item to p. The opposite side stays where it is; corners keep the proportions unless `free`. */
export function resizeItem(it: DItem, h: Handle, p: Pt, free = false): DItem {
  const b = itemBox(it), swap = it.rot === 90 || it.rot === 270, grid = (v: number) => Math.round(v / 5) * 5
  const ax = h.u === 0 ? b.x + b.w : b.x, ay = h.v === 0 ? b.y + b.h : b.y // the fixed side
  const corner = h.u !== 0.5 && h.v !== 0.5, sx = it.sx ?? 1, sy = it.sy ?? 1
  let fx = h.u === 0.5 ? 1 : Math.max(1, h.u === 0 ? ax - grid(p.x) : grid(p.x) - ax) / b.w, fy = h.v === 0.5 ? 1 : Math.max(1, h.v === 0 ? ay - grid(p.y) : grid(p.y) - ay) / b.h
  if (!corner || (free && canStretch(it.sym))) {
    const step = (f: number, k: number) => Math.round(f * k * 20) / 20 / k
    if (h.u !== 0.5) fx = step(fx, swap ? sy : sx)
    if (h.v !== 0.5) fy = step(fy, swap ? sx : sy)
  } else {
    // Whole steps of 5 %, and a common factor that keeps both sides inside the limits
    const big = Math.max(sx, sy), small = Math.min(sx, sy)
    const f = Math.max(0.5 / small, Math.min(4 / big, (Math.round(Math.max(fx, fy) * big * 20) / 20) / big))
    fx = fy = f
  }
  const kx = clampSize(sx * (swap ? fy : fx)), ky = clampSize(sy * (swap ? fx : fy))
  const w = (b.w * (swap ? ky / sy : kx / sx)), ht = (b.h * (swap ? kx / sx : ky / sy))
  const x0 = h.u === 0.5 ? b.cx - w / 2 : h.u === 0 ? ax - w : ax, y0 = h.v === 0.5 ? b.cy - ht / 2 : h.v === 0 ? ay - ht : ay
  return sized(it, kx, ky, { x: x0 + w / 2, y: y0 + ht / 2 })
}
/** Sets the size of items around their own centres. Lines follow the nozzles. */
export const sizeItems = (d: Drawing, ids: string[], sx: number, sy = sx): Drawing => turnItems(d, ids, (i) => sized(i, sx, sy))
/** Scales a whole selection from one corner: distances as well as symbols. */
export function scaleSel(d: Drawing, s: Sel, a: Pt, f: number): Drawing {
  const it = new Set(s.items), ln = new Set(s.lines), at = (p: Pt) => ({ x: Math.round(a.x + (p.x - a.x) * f), y: Math.round(a.y + (p.y - a.y) * f) })
  const items = d.items.map((i) => { if (!it.has(i.id)) return i; const b = itemBox(i), c = at({ x: b.cx, y: b.cy }); return canSize(i.sym) ? sized(i, (i.sx ?? 1) * f, (i.sy ?? 1) * f, c) : { ...i, x: Math.round(c.x - b.w / 2), y: Math.round(c.y - b.h / 2) } })
  const base = d.lines.map((l) => { const e = [l.from, l.to]; return ln.has(l.id) || e.every((x) => x && it.has(x.item)) ? { ...l, pts: l.pts.map(at) } : l })
  return { ...d, items, lines: reattach(base, items, it, base), ...(d.marks ? { marks: d.marks.map((m) => (s.marks.includes(m.id) ? { ...m, pts: m.pts.map(at) } : m)) } : {}) }
}

// ---------- tags that keep clear of lines ----------
export type TagSpot = { x: number; y: number; anchor: 'start' | 'middle' | 'end' }
/** The usual place: above valves and fittings, below everything else. A tag moved by hand is measured from here. */
export function usualSpot(i: DItem): TagSpot { const b = itemBox(i), c = SYM[i.sym].cat; return { x: b.cx, y: c === 'Valves' || c === 'Fittings' ? b.y - 5 : b.y + b.h + 15, anchor: 'middle' } }
/** Where the tag (and the description under it) goes: the usual place, or the nearest one that no line runs through. */
export function tagSpots(d: Drawing): Map<string, TagSpot> {
  const out = new Map<string, TagSpot>()
  const segs = d.lines.flatMap((l) => l.pts.slice(1).map((p, i) => ({ x0: Math.min(p.x, l.pts[i].x), x1: Math.max(p.x, l.pts[i].x), y0: Math.min(p.y, l.pts[i].y), y1: Math.max(p.y, l.pts[i].y) })))
  const boxes = d.items.filter((i) => i.sym !== 'text' && i.sym !== 'node').map((i) => ({ id: i.id, b: itemBox(i) }))
  for (const i of d.items) {
    const s = SYM[i.sym]
    if (s.inside || i.sym === 'text' || i.sym === 'node' || !(i.tag || i.text)) continue
    const b = itemBox(i), valve = s.cat === 'Valves' || s.cat === 'Fittings', size = valve ? 9.5 : 11.5
    const base = usualSpot(i)
    if (i.tx !== undefined || i.ty !== undefined) { out.set(i.id, { ...base, x: base.x + (i.tx ?? 0), y: base.y + (i.ty ?? 0) }); continue }
    const note = !valve && i.text ? i.text.slice(0, 40).length * 5.4 : 0, w = Math.max(i.tag.length * size * 0.62, note), h = i.tag && note ? size + 13 : size
    const low = b.y + b.h + 15, high = b.y - 5 - (h - size), mid = b.cy + size * 0.35 - (h - size) / 2
    const tries: TagSpot[] = valve
      ? [base, { x: b.x + b.w + 5, y: b.y + size, anchor: 'start' }, { x: b.x - 5, y: b.y + size, anchor: 'end' }, { x: b.cx, y: b.y + b.h + size + 4, anchor: 'middle' }]
      : [base, { x: b.cx - 6, y: low, anchor: 'end' }, { x: b.cx + 6, y: low, anchor: 'start' }, { x: b.cx, y: high, anchor: 'middle' }, { x: b.x + b.w + 6, y: mid, anchor: 'start' }, { x: b.x - 6, y: mid, anchor: 'end' }]
    // How many lines and symbols a place touches
    const hits = (t: TagSpot) => {
      const x0 = t.anchor === 'middle' ? t.x - w / 2 : t.anchor === 'end' ? t.x - w : t.x, x1 = x0 + w, y0 = t.y - size, y1 = y0 + h + 2
      return segs.filter((q) => q.x0 < x1 + 1 && q.x1 > x0 - 1 && q.y0 < y1 && q.y1 > y0).length + boxes.filter((q) => q.id !== i.id && q.b.x < x1 && q.b.x + q.b.w > x0 && q.b.y < y1 && q.b.y + q.b.h > y0).length
    }
    let best = base, least = Infinity
    for (const t of tries) { const n = hits(t); if (n < least) { best = t; least = n } if (!n) break }
    out.set(i.id, best)
  }
  return out
}

export type AlignTo = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom' | 'spreadH' | 'spreadV'
export function alignItems(d: Drawing, ids: string[], to: AlignTo): Drawing {
  const its = d.items.filter((i) => ids.includes(i.id))
  if (its.length < (to.startsWith('spread') ? 3 : 2)) return d
  const bs = its.map((i) => ({ i, b: itemBox(i) })), move = new Map<string, Pt>()
  const x0 = Math.min(...bs.map((q) => q.b.x)), x1 = Math.max(...bs.map((q) => q.b.x + q.b.w)), y0 = Math.min(...bs.map((q) => q.b.y)), y1 = Math.max(...bs.map((q) => q.b.y + q.b.h))
  if (to === 'spreadH' || to === 'spreadV') {
    const c = to === 'spreadH' ? 'cx' : 'cy', o = [...bs].sort((p, q) => p.b[c] - q.b[c]), a = o[0].b[c], step = (o[o.length - 1].b[c] - a) / (o.length - 1)
    o.forEach((q, k) => { const v = Math.round(a + step * k - q.b[c]); move.set(q.i.id, c === 'cx' ? { x: v, y: 0 } : { x: 0, y: v }) })
  } else for (const { i, b } of bs) {
    const dx = to === 'left' ? x0 - b.x : to === 'right' ? x1 - b.x - b.w : to === 'centre' ? (x0 + x1) / 2 - b.cx : 0
    const dy = to === 'top' ? y0 - b.y : to === 'bottom' ? y1 - b.y - b.h : to === 'middle' ? (y0 + y1) / 2 - b.cy : 0
    move.set(i.id, { x: Math.round(dx), y: Math.round(dy) })
  }
  return turnItems(d, ids, (i) => { const m = move.get(i.id); return m ? { ...i, x: i.x + m.x, y: i.y + m.y } : i })
}
export function setGroup(d: Drawing, s: Sel, on: boolean): Drawing {
  const g = dId('g'), f = <T extends { id: string; g?: string }>(ids: string[]) => (x: T): T => { if (!ids.includes(x.id)) return x; const { g: _old, ...r } = x; return (on ? { ...r, g } : r) as T }
  return { ...d, items: d.items.map(f(s.items)), lines: d.lines.map(f(s.lines)), ...(d.marks ? { marks: d.marks.map(f(s.marks)) } : {}) }
}

// ---------- copy, paste and blocks ----------
/** Copies a selection. Lines between two copied symbols come along. */
export function copySel(d: Drawing, s: Sel): Clip | null {
  const b = selBox(d, s)
  if (!b) return null
  const it = new Set(s.items), ox = Math.floor(b.x0 / 10) * 10, oy = Math.floor(b.y0 / 10) * 10, sh = (p: Pt) => ({ x: p.x - ox, y: p.y - oy })
  const lines = d.lines.filter((l) => s.lines.includes(l.id) || (l.from && l.to && it.has(l.from.item) && it.has(l.to.item)))
    .map((l) => { const x: DLine = { ...l, pts: l.pts.map(sh) }; if (x.from && !it.has(x.from.item)) delete x.from; if (x.to && !it.has(x.to.item)) delete x.to; return x })
  const items = d.items.filter((i) => it.has(i.id)).map((i) => { const { link: _l, ...r } = i; return { ...r, x: i.x - ox, y: i.y - oy } })
  const customs = Array.from(new Set(items.map((i) => i.sym))).flatMap((id): CustomSym[] => { const c = SYM[id]; return c?.shapes ? [{ ...c, shapes: c.shapes, portNames: c.portNames ?? [] }] : [] })
  return { items, lines, marks: (d.marks ?? []).filter((m) => s.marks.includes(m.id)).map((m) => ({ ...m, pts: m.pts.map(sh) })), ...(customs.length ? { customs } : {}) }
}
const TAG = /^([A-Za-z]+)([-\s]?)(\d+)(.*)$/
/** Adds a clip at a point with new ids. Tags that are taken move on together, so a loop such as FT, FIC and FV keeps one number. */
export function pasteClip(d: Drawing, clip: Clip, at: Pt, taken: Set<string>, seqs: Set<string>): { d: Drawing; sel: Sel } | null {
  if (d.items.length + clip.items.length > MAX_ITEMS) return null
  const ids = new Map<string, string>(), gs = new Map<string, string>()
  const gOf = (g?: string) => { if (!g) return {}; if (!gs.has(g)) gs.set(g, dId('g')); return { g: gs.get(g)! } }
  const sh = (p: Pt) => ({ x: p.x + at.x, y: p.y + at.y })
  const keep = (i: DItem) => i.sym === 'offpage' || i.sym === 'stream_no' || !TAG.test(i.tag)
  const tag = (i: DItem, k: number) => i.tag.replace(TAG, (_m, a, sep, n: string, r) => `${a}${sep}${String(Number(n) + k).padStart(n.length, '0')}${r}`)
  let k = 0
  while (k < 5000 && clip.items.some((i) => !keep(i) && taken.has(tag(i, k)))) k++
  let next = Math.max(1000, ...Array.from(seqs).map(Number).filter(isFinite))
  const items = clip.items.map((i): DItem => { const id = dId('i'); ids.set(i.id, id); const { g, ...r } = i; return { ...r, id, x: i.x + at.x, y: i.y + at.y, tag: keep(i) ? i.tag : tag(i, k), ...gOf(g) } })
  const lines = clip.lines.map((l): DLine => {
    const { g, no, label, ...r } = l, end = (e?: DLine['from']) => (e && ids.has(e.item) ? { ...e, item: ids.get(e.item)! } : undefined)
    const n = no ? { ...no, seq: seqs.has(no.seq) ? String(++next) : no.seq } : undefined
    const x: DLine = { ...r, id: dId('l'), pts: l.pts.map(sh), ...gOf(g), ...(n ? { no: n, label: [n.dn, n.fluid, n.seq, n.mat, n.ins].filter(Boolean).join('-') } : label ? { label } : {}) }
    const a = end(l.from), b = end(l.to)
    delete x.from; delete x.to
    return { ...x, ...(a ? { from: a } : {}), ...(b ? { to: b } : {}) }
  })
  const marks = clip.marks.map((m): DMark => { const { g, ...r } = m; return { ...r, id: dId('m'), pts: m.pts.map(sh), ...gOf(g) } })
  return { d: { ...d, items: [...d.items, ...items], lines: [...d.lines, ...lines], ...(d.marks || marks.length ? { marks: [...(d.marks ?? []), ...marks] } : {}) }, sel: { items: items.map((i) => i.id), lines: lines.map((l) => l.id), marks: marks.map((m) => m.id) } }
}
export const tagsOf = (sheets: Drawing[]) => new Set(sheets.flatMap((s) => s.items.map((i) => i.tag)).filter(Boolean))
export const seqsOf = (sheets: Drawing[]) => new Set(sheets.flatMap((s) => s.lines.flatMap((l) => (l.no?.seq ? [l.no.seq] : []))))
export const nextSeq = (sheets: Drawing[]) => String(Math.max(1000, ...Array.from(seqsOf(sheets)).map(Number).filter(isFinite)) + 1)

type C = [string, number, string, number, LineKind?, Pt[]?]
function clipOf(list: [string, string, number, number, string?, string?][], conns: C[]): Clip {
  const items: DItem[] = list.map(([id, sym, x, y, tag = '', text]) => ({ id, sym, x, y, rot: 0, tag, ...(text ? { text } : {}) }))
  const by = Object.fromEntries(items.map((i) => [i.id, i]))
  const lines: DLine[] = conns.map(([a, pa, b, pb, kind = 'process', via], n) => {
    const from = { item: a, port: pa }, to = { item: b, port: pb }, p = portXY(by[a], pa), q = portXY(by[b], pb)
    return { id: `l${n}`, kind, pts: via ? [p, ...via, q] : routeLine(items, p, from, q, to), from, to, ...((kind === 'process' || kind === 'secondary') && !['Valves', 'Fittings', 'Instruments'].includes(SYM[by[b].sym].cat) ? { arrow: true } : {}) }
  })
  return { items, lines, marks: [] }
}
let ready: Block[] | null = null
/** Ready-made arrangements that are drawn again and again. */
export function readyBlocks(): Block[] {
  if (ready) return ready
  ready = [
    ...PID_BLOCKS,
    { id: 'r_pumps', name: 'Duty and standby pumps', kind: 'pid', clip: clipOf([
      ['n1', 'node', 25, 95], ['g1', 'v_gate', 80, 32], ['pa', 'pump', 150, 20, 'P-101A'], ['c1', 'v_check', 230, 15], ['g2', 'v_gate', 290, 15],
      ['g3', 'v_gate', 80, 152], ['pb', 'pump', 150, 140, 'P-101B'], ['c2', 'v_check', 230, 135], ['g4', 'v_gate', 290, 135], ['n2', 'node', 365, 75]],
      [['n1', 0, 'g1', 0], ['g1', 1, 'pa', 0], ['pa', 1, 'c1', 0], ['c1', 1, 'g2', 0], ['g2', 1, 'n2', 0], ['n1', 0, 'g3', 0], ['g3', 1, 'pb', 0], ['pb', 1, 'c2', 0], ['c2', 1, 'g4', 0], ['g4', 1, 'n2', 0]]) },
    { id: 'r_cv', name: 'Control valve with bypass', kind: 'pid', clip: clipOf([
      ['na', 'node', 5, 35], ['g1', 'v_gate', 60, 32], ['cv', 'v_control', 130, 8, 'FV-101'], ['g2', 'v_gate', 200, 32], ['nb', 'node', 275, 35], ['by', 'v_globe', 130, 92]],
      [['na', 0, 'g1', 0], ['g1', 1, 'cv', 0], ['cv', 1, 'g2', 0], ['g2', 1, 'nb', 0], ['na', 0, 'by', 0], ['by', 1, 'nb', 0]]) },
    { id: 'r_level', name: 'Tank level control', kind: 'pid', clip: clipOf([
      ['tk', 'tank_agitated', 0, 60, 'TK-101'], ['lt', 'i_field', 110, 86, 'LT-101'], ['lic', 'i_dcs', 190, 86, 'LIC-101'], ['lv', 'v_control', 193, 168, 'LV-101']],
      [['tk', 1, 'lt', 2, 'secondary'], ['lt', 3, 'lic', 2, 'signal'], ['lic', 1, 'lv', 2, 'signal'], ['tk', 2, 'lv', 0]]) },
    { id: 'r_flow', name: 'Flow control loop', kind: 'pid', clip: clipOf([
      ['n', 'node', 13, 95], ['ft', 'i_field', 0, 20, 'FT-101'], ['fic', 'i_dcs', 80, 20, 'FIC-101'], ['fv', 'v_control', 83, 68, 'FV-101']],
      [['ft', 1, 'n', 0, 'secondary'], ['ft', 3, 'fic', 2, 'signal'], ['fic', 1, 'fv', 2, 'signal'], ['n', 0, 'fv', 0]]) },
    { id: 'r_temp', name: 'Exchanger temperature control', kind: 'pid', clip: clipOf([
      ['hx', 'hx_shell', 100, 100, 'E-101'], ['n', 'node', 275, 117], ['tt', 'i_field', 262, 50, 'TT-101'], ['tic', 'i_dcs', 180, 50, 'TIC-101'], ['tv', 'v_control', 40, 20, 'TV-101']],
      [['hx', 1, 'n', 0], ['tt', 1, 'n', 0, 'secondary'], ['tt', 2, 'tic', 3, 'signal'], ['tic', 2, 'tv', 2, 'signal'], ['tv', 1, 'hx', 2, 'utility']]) },
    { id: 'r_leach', name: 'Leach train, 3 tanks', kind: 'pfd', clip: clipOf([
      ['a', 'tank_agitated', 0, 0, 'TK-101', 'Leach tank 1'], ['b', 'tank_agitated', 140, 0, 'TK-102', 'Leach tank 2'], ['c', 'tank_agitated', 280, 0, 'TK-103', 'Leach tank 3']], [['a', 1, 'b', 0], ['b', 1, 'c', 0]]) },
    { id: 'r_thick', name: 'Thickener with underflow pump', kind: 'pfd', clip: clipOf([
      ['t', 'thickener', 0, 0, 'TH-101', 'Thickener'], ['p', 'pump', 110, 90, 'P-101', 'Underflow pump']], [['t', 2, 'p', 0]]) },
    { id: 'r_filter', name: 'Filter feed tank, pump and press', kind: 'pfd', clip: clipOf([
      ['t', 'tank_agitated', 0, 0, 'TK-101', 'Filter feed tank'], ['p', 'pump', 110, 100, 'P-101', 'Filter feed pump'], ['f', 'filter_press', 220, 78, 'FP-101', 'Filter press']], [['t', 2, 'p', 0], ['p', 1, 'f', 0]]) },
    { id: 'r_ccd', name: 'CCD train, 3 thickeners', kind: 'pfd', clip: clipOf([
      ['a', 'thickener', 30, 50, 'TH-101', 'CCD 1'], ['b', 'thickener', 250, 50, 'TH-102', 'CCD 2'], ['c', 'thickener', 470, 50, 'TH-103', 'CCD 3']],
      [['a', 2, 'b', 0, 'process', [{ x: 90, y: 160 }, { x: 220, y: 160 }, { x: 220, y: 70 }]], ['b', 2, 'c', 0, 'process', [{ x: 310, y: 160 }, { x: 440, y: 160 }, { x: 440, y: 70 }]],
        ['b', 1, 'a', 0, 'secondary', [{ x: 390, y: 66 }, { x: 390, y: 20 }, { x: 10, y: 20 }, { x: 10, y: 70 }]], ['c', 1, 'b', 0, 'secondary', [{ x: 610, y: 66 }, { x: 610, y: 0 }, { x: 230, y: 0 }, { x: 230, y: 70 }]]]) },
    // In mixer-settlers the aqueous phase is drawn as a main line and the organic as a secondary line
    { id: 'r_sx3', name: 'SX extraction, 3 stages counter-current', kind: 'pfd', clip: clipOf([
      ['a', 'ms_pump', 30, 60, 'SX-101', 'Extraction 1'], ['b', 'ms_pump', 260, 60, 'SX-102', 'Extraction 2'], ['c', 'ms_pump', 490, 60, 'SX-103', 'Extraction 3']],
      [['a', 3, 'b', 1], ['b', 3, 'c', 1],
        ['b', 2, 'a', 0, 'secondary', [{ x: 435, y: 94 }, { x: 435, y: 34 }, { x: 10, y: 34 }, { x: 10, y: 90 }]], ['c', 2, 'b', 0, 'secondary', [{ x: 665, y: 94 }, { x: 665, y: 14 }, { x: 236, y: 14 }, { x: 236, y: 90 }]]]) },
    { id: 'r_sxloop', name: 'SX circuit: extraction, scrub, strip', kind: 'pfd', clip: clipOf([
      ['a', 'ms_pump', 40, 20, 'SX-101', 'Extraction'], ['b', 'sx_wash', 270, 26, 'SX-201', 'Scrubbing'], ['c', 'ms_pump', 470, 28, 'SX-301', 'Stripping'], ['t', 'sx_organic_tank', 280, 170, 'TK-101', 'Organic tank']],
      [['a', 2, 'b', 0, 'secondary'], ['b', 2, 'c', 0, 'secondary'], ['c', 2, 't', 1, 'secondary', [{ x: 660, y: 62 }, { x: 660, y: 192 }]], ['t', 0, 'a', 0, 'secondary', [{ x: 10, y: 198 }, { x: 10, y: 50 }]]]) },
    { id: 'r_ixll', name: 'IX lead-lag, 2 columns', kind: 'pfd', clip: clipOf([
      ['a', 'ix_column', 0, 40, 'IX-101', 'Lead'], ['b', 'ix_column', 160, 40, 'IX-102', 'Lag']], [['a', 1, 'b', 0, 'process', [{ x: 25, y: 200 }, { x: 105, y: 200 }, { x: 105, y: 20 }, { x: 185, y: 20 }]]]) },
    { id: 'r_hpal', name: 'HPAL: preheat, autoclave, flash', kind: 'pfd', clip: clipOf([
      ['h', 'lx_preheater', 0, 60, 'E-101', 'Preheater'], ['p', 'pump_diaphragm', 90, 200, 'P-101', 'Feed pump'], ['a', 'lx_autoclave', 200, 136, 'AC-101', 'Autoclave'], ['f', 'lx_flash', 460, 100, 'V-101', 'Flash vessel']],
      [['h', 2, 'p', 0], ['p', 1, 'a', 0], ['a', 1, 'f', 0], ['f', 1, 'h', 1, 'secondary', [{ x: 492, y: 40 }, { x: 90, y: 40 }, { x: 90, y: 148 }]]]) },
    { id: 'r_ppt', name: 'Precipitation, thickener and filter', kind: 'pfd', clip: clipOf([
      ['r', 'px_draft', 0, 0, 'R-101', 'Precipitation'], ['t', 'sp_thickener_rake', 150, 10, 'TH-101', 'Thickener'], ['p', 'pump', 270, 120, 'P-101', 'Underflow pump'], ['f', 'filter_press', 380, 98, 'FP-101', 'Product filter']],
      [['r', 1, 't', 0], ['t', 2, 'p', 0], ['p', 1, 'f', 0]]) },
    { id: 'r_ew', name: 'Electrowinning with electrolyte tank', kind: 'pfd', clip: clipOf([
      ['t', 'tank', 0, 80, 'TK-101', 'Electrolyte tank'], ['p', 'pump', 110, 98, 'P-101', 'Circulation'], ['e', 'ew_rectified', 230, 20, 'EW-101', 'Electrowinning']],
      [['t', 1, 'p', 0], ['p', 1, 'e', 0], ['e', 1, 't', 0, 'secondary', [{ x: 390, y: 70 }, { x: 390, y: 210 }, { x: -30, y: 210 }, { x: -30, y: 115 }]]]) },
    { id: 'r_scrub', name: 'Gas scrubber with circulation pump', kind: 'pfd', clip: clipOf([
      ['s', 'rg_scrubber', 0, 0, 'SB-101', 'Off-gas scrubber'], ['p', 'pump', 90, 165, 'P-101', 'Circulation pump']], [['s', 3, 'p', 0], ['p', 1, 's', 2, 'process', [{ x: 160, y: 168 }, { x: 160, y: 24 }]]]) },
  ]
  return ready
}

// ---------- lists ----------
export type ListId = 'equipment' | 'lines' | 'valves' | 'instruments'
export type ListRow = { id: string; sheet: string; kind: 'item' | 'line'; cells: string[]; edit: (PropKey | 'tag' | 'text' | null)[] }
export type List = { id: ListId; title: string; head: string[]; rows: ListRow[] }
export const groupOf = (c: SymCat): ListId | null => (c === 'Valves' ? 'valves' : c === 'Instruments' ? 'instruments' : c === 'Fittings' || c === 'Annotation' ? null : 'equipment')
const byTag = (a: ListRow, b: ListRow) => a.cells[0].localeCompare(b.cells[0], 'en', { numeric: true })

export function lists(sheets: Sheet[]): List[] {
  const item = (id: ListId, cols: [string, (i: DItem) => string, PropKey | 'tag' | 'text' | null][]) => ({
    head: [...cols.map((c) => c[0]), 'Drawing'],
    rows: sheets.flatMap((s) => s.items.filter((i) => groupOf(SYM[i.sym].cat) === id).map((i): ListRow => ({ id: i.id, sheet: s.id, kind: 'item', cells: [...cols.map((c) => c[1](i)), s.title.number || s.name], edit: [...cols.map((c) => c[2]), null] }))).sort(byTag),
  })
  const pr = (k: PropKey) => (i: DItem) => i.props?.[k] ?? ''
  const name = (i: DItem) => SYM[i.sym].label
  const end = (s: Sheet, e?: DLine['from']) => { const i = e && s.items.find((x) => x.id === e.item); return i ? i.tag || SYM[i.sym].label : '' }
  return [
    { id: 'equipment', title: 'Equipment', ...item('equipment', [['Tag', (i) => i.tag, 'tag'], ['Description', (i) => i.text ?? '', 'text'], ['Type', name, null], ['Dimensions', pr('size'), 'size'], ['Capacity', pr('capacity'), 'capacity'], ['Material', pr('material'), 'material'], ['Design conditions', pr('conditions'), 'conditions'], ['Remark', pr('remark'), 'remark']]) },
    { id: 'lines', title: 'Lines', head: ['Line number', 'Type', 'From', 'To', 'DN', 'Fluid', 'Material', 'Insulation', 'Drawing'],
      rows: sheets.flatMap((s) => s.lines.filter((l) => l.kind === 'process' || l.kind === 'secondary' || l.kind === 'utility').map((l): ListRow => ({ id: l.id, sheet: s.id, kind: 'line', cells: [l.label ?? '', { process: 'Process', secondary: 'Secondary', utility: 'Utility' }[l.kind as 'process'], end(s, l.from), end(s, l.to), l.no?.dn ?? '', l.no?.fluid ?? '', l.no?.mat ?? '', l.no?.ins ?? '', s.title.number || s.name], edit: Array(9).fill(null) }))).sort(byTag) },
    { id: 'valves', title: 'Valves', ...item('valves', [['Tag', (i) => i.tag, 'tag'], ['Type', name, null], ['Size', pr('size'), 'size'], ['Material', pr('material'), 'material'], ['Service', pr('service'), 'service'], ['Remark', pr('remark'), 'remark']]) },
    { id: 'instruments', title: 'Instruments', ...item('instruments', [['Tag', (i) => i.tag, 'tag'], ['Function', (i) => isaText(i.tag), null], ['Type', name, null], ['Range', pr('capacity'), 'capacity'], ['Set point', pr('setpoint'), 'setpoint'], ['Service', pr('service'), 'service'], ['Remark', pr('remark'), 'remark']]) },
  ]
}
const FIRST: Record<string, string> = { A: 'Analysis', B: 'Burner', C: 'Conductivity', D: 'Density', E: 'Voltage', F: 'Flow', H: 'Hand', I: 'Current', J: 'Power', K: 'Time', L: 'Level', M: 'Moisture', O: 'Torque', P: 'Pressure', Q: 'Quantity', R: 'Radiation', S: 'Speed', T: 'Temperature', U: 'Multivariable', V: 'Vibration', W: 'Weight', X: 'Special', Y: 'Event', Z: 'Position' }
const NEXT: Record<string, string> = { A: 'alarm', C: 'controller', E: 'element', G: 'gauge', H: 'high', I: 'indicating', L: 'low', Q: 'totalising', R: 'recording', S: 'switch', T: 'transmitter', V: 'valve', Y: 'relay', Z: 'final element' }
/** Function in words from the ISA-5.1 letters of a tag, e.g. FIC-101: Flow indicating controller. */
export function isaText(tag: string) {
  const m = tag.trim().toUpperCase().match(/^(PD|FF|TD)?([A-Z]+?)[-\s]?\d/)
  if (!m) return ''
  const L = m[2], head = m[1] ? { PD: 'Pressure difference', FF: 'Flow ratio', TD: 'Temperature difference' }[m[1]]! : FIRST[L[0]]
  const rest = (m[1] ? L : L.slice(1)).split('').map((c) => NEXT[c] ?? '')
  return head && rest.every(Boolean) ? [head, ...rest].join(' ') : ''
}

// ---------- drawing check ----------
export type Issue = { level: 'error' | 'warn' | 'info'; text: string; note?: string; sheet: string; sel: Sel }
export function check(doc: DrawingDoc, kind: DrawingKind): Issue[] {
  const out: Issue[] = [], add = (level: Issue['level'], sheet: string, sel: Partial<Sel>, text: string, note?: string) => out.push({ level, sheet, sel: { ...NONE, ...sel }, text, note })
  const flow = (k: LineKind) => k === 'process' || k === 'secondary' || k === 'utility'
  const name = (i: DItem) => i.tag || SYM[i.sym].label
  const seen = new Map<string, { s: Sheet; id: string }>(), nums = new Map<string, Sheet>()
  for (const s of doc.sheets) {
    const { w, h } = sheetDims(s), used = new Set(s.lines.flatMap((l) => [l.from?.item, l.to?.item]))
    const at = (id: string) => s.lines.filter((l) => l.from?.item === id || l.to?.item === id)
    for (const i of s.items) {
      const def = SYM[i.sym], g = groupOf(def.cat), me = { items: [i.id] }
      if (g) {
        const t = i.tag.trim().toUpperCase()
        if (t) { const o = seen.get(t); if (o) add('error', s.id, me, `${i.tag} is used twice`, o.s.id === s.id ? undefined : `Also on ${o.s.name}`); else seen.set(t, { s, id: i.id }) }
        else if (g !== 'valves') add('warn', s.id, me, `${def.label} has no tag`)
        if (g === 'equipment' && !used.has(i.id)) add('warn', s.id, me, `${name(i)} has no line connected`)
      }
      if (def.cat === 'Instruments' && def.inside) {
        if (i.tag && !/^[A-Z]{2,5}[-\s]?\d+[A-Z]?$/i.test(i.tag.trim())) add('warn', s.id, me, `${i.tag} is not an ISA-5.1 tag`, 'Use letters and a loop number, for example FIC-101')
        if (!used.has(i.id)) add('warn', s.id, me, `${name(i)} is not connected`)
      }
      if (i.sym === 'v_control') {
        const loop = i.tag.match(/\d+/)?.[0]
        const wired = at(i.id).some((l) => !flow(l.kind)), ctl = loop && doc.sheets.some((q) => q.items.some((x) => SYM[x.sym].inside && SYM[x.sym].cat === 'Instruments' && /^[A-Z]+C[A-Z]*[-\s]?\d/i.test(x.tag) && x.tag.match(/\d+/)?.[0] === loop))
        if (!wired && !ctl) add('warn', s.id, me, `${name(i)} has no controller`, 'Connect a signal line, or give the controller the same loop number')
      }
      if (kind === 'pid' && ['vessel_v', 'vessel_h', 'autoclave', 'reactor_jacketed', 'sphere'].includes(i.sym)) {
        // Follow the lines through valves and fittings until a relief device is found
        const been = new Set([i.id]), queue = [i.id]
        let ok = false
        while (queue.length && !ok) for (const l of at(queue.shift()!)) for (const e of [l.from?.item, l.to?.item]) {
          const x = e && !been.has(e) ? s.items.find((q) => q.id === e) : undefined
          if (!x) continue
          been.add(x.id)
          if (x.sym === 'v_relief' || x.sym === 'rupture_disc') ok = true
          else if (SYM[x.sym].cat === 'Valves' || SYM[x.sym].cat === 'Fittings') queue.push(x.id)
        }
        if (!ok) add('info', s.id, me, `${name(i)}: no relief device found`, 'Confirm that the vessel is protected against overpressure')
      }
      if (i.sym === 'offpage' && !i.ext && doc.sheets.length > 1) {
        if (!i.toSheet) add('info', s.id, me, `Connector ${i.tag || 'without text'} is not linked to a sheet`, 'Choose a sheet, or mark it as battery limit')
        else if (!doc.sheets.find((q) => q.id === i.toSheet)?.items.some((x) => x.sym === 'offpage' && x.tag === i.tag)) add('warn', s.id, me, `Connector ${i.tag} has no pair on ${doc.sheets.find((q) => q.id === i.toSheet)?.name}`)
      }
      const b = itemBox(i)
      if (b.x < FRAME || b.y < FRAME || b.x + b.w > w - FRAME || b.y + b.h > h - FRAME) add('warn', s.id, me, `${name(i)} is outside the frame`)
      else if (b.x + b.w > w - FRAME - TB_W && b.y + b.h > h - FRAME - TB_H - (s.revs?.length ? 16 * (s.revs.length + 1) : 0)) add('warn', s.id, me, `${name(i)} covers the title block`)
    }
    for (const l of s.lines) {
      const who = l.label || (flow(l.kind) ? 'Line' : 'Signal line'), me = { lines: [l.id] }
      if (!l.from || !l.to) add('warn', s.id, me, `${who}: ${!l.from && !l.to ? 'both ends are' : !l.from ? 'the start is' : 'the end is'} not connected`)
      if (flow(l.kind) && l.label) { const k = l.label.trim().toUpperCase(), o = l.no ? nums.get(k) : undefined; if (o) add('error', s.id, me, `Line number ${l.label} is used twice`, o.id === s.id ? undefined : `Also on ${o.name}`); else if (l.no) nums.set(k, s) }
    }
    const no = kind === 'pid' ? s.lines.filter((l) => l.kind === 'process' && !l.label) : []
    if (no.length) add('info', s.id, { lines: no.map((l) => l.id) }, `${no.length} process ${no.length === 1 ? 'line has' : 'lines have'} no line number`)
    const miss = [['number', 'drawing number'], ['date', 'date'], ['drawn', 'drawn by'], ['checked', 'checked by']].filter(([k]) => !s.title[k as 'number'].trim()).map((x) => x[1])
    if (miss.length) add('info', s.id, {}, `Title block: ${miss.join(', ')} missing`)
  }
  const rank = { error: 0, warn: 1, info: 2 }
  return out.sort((a, b) => rank[a.level] - rank[b.level])
}

/** Codes offered by the line number builder. */
export const DN = ['15', '20', '25', '40', '50', '65', '80', '100', '150', '200', '250', '300', '350', '400', '450', '500', '600', '750', '900']
export const FLUIDS: [string, string][] = [['PL', 'Process liquor'], ['SL', 'Slurry'], ['SO', 'Solids'], ['AC', 'Acid'], ['CA', 'Caustic'], ['OR', 'Organic'], ['RE', 'Reagent'], ['PW', 'Process water'], ['CW', 'Cooling water'], ['DW', 'Demineralised water'], ['ST', 'Steam'], ['CO', 'Condensate'], ['PA', 'Plant air'], ['IA', 'Instrument air'], ['GA', 'Gas'], ['VT', 'Vent'], ['DR', 'Drain']]
export const MATS: [string, string][] = [['CS', 'Carbon steel'], ['SS304', 'Stainless 304L'], ['SS316', 'Stainless 316L'], ['DX', 'Duplex steel'], ['TI', 'Titanium'], ['HAST', 'Nickel alloy'], ['RL', 'Rubber-lined steel'], ['PTFE', 'PTFE-lined steel'], ['HDPE', 'HDPE'], ['PP', 'Polypropylene'], ['PVC', 'PVC or CPVC'], ['FRP', 'Fibreglass']]
export const INS: [string, string][] = [['', 'None'], ['H', 'Hot insulation'], ['C', 'Cold insulation'], ['P', 'Personnel protection'], ['ET', 'Electric tracing'], ['ST', 'Steam tracing']]

// ---------- crossings ----------
/** Radius of the small bridge that shows two lines cross without being connected. */
export const HOP_R = 6
/**
 * SVG path of every line, where a horizontal run bridges the vertical runs of other lines it crosses.
 * Ends that meet a line (tees, nozzles) are not crossings. Crossings close together share one bridge.
 */
export function linePaths(lines: DLine[]): Map<string, string> {
  const up: { id: string; x: number; y0: number; y1: number }[] = []
  for (const l of lines) for (let i = 1; i < l.pts.length; i++) {
    const a = l.pts[i - 1], b = l.pts[i]
    if (a.x === b.x && a.y !== b.y) up.push({ id: l.id, x: a.x, y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) })
  }
  up.sort((a, b) => a.x - b.x)
  return new Map(lines.map((l) => {
    let d = l.pts.length ? `M${l.pts[0].x} ${l.pts[0].y}` : ''
    for (let i = 1; i < l.pts.length; i++) {
      const a = l.pts[i - 1], b = l.pts[i]
      if (a.y === b.y && a.x !== b.x) {
        const lo = Math.min(a.x, b.x) + HOP_R + 2, hi = Math.max(a.x, b.x) - HOP_R - 2, spans: [number, number][] = []
        for (const v of up) {
          if (v.id === l.id || v.x < lo || v.x > hi || v.y0 > a.y - 3 || v.y1 < a.y + 3) continue
          const last = spans[spans.length - 1]
          if (last && v.x - last[1] < 2 * HOP_R + 4) last[1] = v.x; else spans.push([v.x, v.x])
        }
        const right = b.x > a.x
        for (const [p, q] of right ? spans : spans.reverse()) {
          const s = right ? p - HOP_R : q + HOP_R, e = right ? q + HOP_R : p - HOP_R
          d += `L${s} ${a.y}A${Math.abs(e - s) / 2} ${HOP_R} 0 0 ${right ? 1 : 0} ${e} ${a.y}`
        }
      }
      d += `L${b.x} ${b.y}`
    }
    return [l.id, d]
  }))
}
