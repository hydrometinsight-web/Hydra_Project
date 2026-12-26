// Turns SVG path data into plain point lists, for the DXF export and for symbols taken from SVG drawings. No DOM here.
import type { Pt } from './drawingModel'

export type Poly = { pts: Pt[]; closed: boolean }
const STEPS = 14

/** Points of an SVG arc, by the conversion in the SVG specification (implementation notes, F.6). */
function arc(a: Pt, rx: number, ry: number, phi: number, large: boolean, sweep: boolean, b: Pt): Pt[] {
  if (!rx || !ry) return [b]
  rx = Math.abs(rx); ry = Math.abs(ry)
  const c = Math.cos(phi), s = Math.sin(phi), dx = (a.x - b.x) / 2, dy = (a.y - b.y) / 2
  const x1 = c * dx + s * dy, y1 = -s * dx + c * dy
  const L = (x1 / rx) ** 2 + (y1 / ry) ** 2
  if (L > 1) { rx *= Math.sqrt(L); ry *= Math.sqrt(L) }
  const den = (rx * y1) ** 2 + (ry * x1) ** 2
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - den) / (den || 1)))
  const cx1 = (k * rx * y1) / ry, cy1 = (-k * ry * x1) / rx
  const cx = c * cx1 - s * cy1 + (a.x + b.x) / 2, cy = s * cx1 + c * cy1 + (a.y + b.y) / 2
  const t0 = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx)
  let dt = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - t0
  if (sweep && dt < 0) dt += 2 * Math.PI
  if (!sweep && dt > 0) dt -= 2 * Math.PI
  const n = Math.max(4, Math.ceil((Math.abs(dt) / (2 * Math.PI)) * 36))
  return Array.from({ length: n }, (_, i) => { const t = t0 + (dt * (i + 1)) / n, ex = rx * Math.cos(t), ey = ry * Math.sin(t); return i === n - 1 ? b : { x: cx + c * ex - s * ey, y: cy + s * ex + c * ey } })
}

export function pathToPolys(d: string): Poly[] {
  const tok = d.match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  const out: Poly[] = []
  let i = 0, cmd = '', cur: Pt = { x: 0, y: 0 }, start = cur, poly: Poly | null = null, ctrl: Pt | null = null, was = ''
  const isCmd = (t?: string) => !!t && /^[A-Za-z]$/.test(t)
  const num = () => Number(tok[i++])
  // Arc flags may be written without spaces, as in "a5 5 0 0110 0"
  const flag = () => { const t = tok[i] ?? '0'; if (t.length > 1 && /^[01]/.test(t)) { tok[i] = t.slice(1); return t[0] === '1' } i++; return t === '1' }
  const to = (p: Pt) => { if (!poly) { poly = { pts: [cur], closed: false }; out.push(poly) } poly.pts.push(p); cur = p }
  let guard = 0
  while (i < tok.length && guard++ < 20000) {
    if (isCmd(tok[i])) cmd = tok[i++]
    else if (!cmd) { i++; continue }
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), o = rel ? cur : { x: 0, y: 0 }
    if (C === 'Z') { if (poly) (poly as Poly).closed = true; cur = start; poly = null; ctrl = null; was = 'Z'; cmd = ''; continue }
    if (i >= tok.length) break
    if (C === 'M') { cur = { x: o.x + num(), y: o.y + num() }; start = cur; poly = null; cmd = rel ? 'l' : 'L' }
    else if (C === 'L') to({ x: o.x + num(), y: o.y + num() })
    else if (C === 'H') to({ x: o.x + num(), y: cur.y })
    else if (C === 'V') to({ x: cur.x, y: o.y + num() })
    else if (C === 'C' || C === 'S') {
      const a = cur
      const c1: Pt = C === 'C' ? { x: o.x + num(), y: o.y + num() } : ctrl && /[CS]/.test(was) ? { x: 2 * a.x - (ctrl as Pt).x, y: 2 * a.y - (ctrl as Pt).y } : a
      const c2 = { x: o.x + num(), y: o.y + num() }, b = { x: o.x + num(), y: o.y + num() }
      for (let k = 1; k <= STEPS; k++) { const t = k / STEPS, u = 1 - t; to(k === STEPS ? b : { x: u ** 3 * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * b.x, y: u ** 3 * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * b.y }) }
      ctrl = c2
    } else if (C === 'Q' || C === 'T') {
      const a = cur
      const c: Pt = C === 'Q' ? { x: o.x + num(), y: o.y + num() } : ctrl && /[QT]/.test(was) ? { x: 2 * a.x - (ctrl as Pt).x, y: 2 * a.y - (ctrl as Pt).y } : a
      const b = { x: o.x + num(), y: o.y + num() }
      for (let k = 1; k <= STEPS; k++) { const t = k / STEPS, u = 1 - t; to(k === STEPS ? b : { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }) }
      ctrl = c
    } else if (C === 'A') {
      const rx = num(), ry = num(), phi = (num() * Math.PI) / 180, lg = flag(), sw = flag(), b = { x: o.x + num(), y: o.y + num() }
      for (const p of arc(cur, rx, ry, phi, lg, sw, b)) to(p)
    } else { i++; continue }
    was = C
  }
  return out.filter((p) => p.pts.length > 1 && p.pts.every((q) => isFinite(q.x) && isFinite(q.y)))
}

/** Drops points that lie on a straight run, within a tolerance (Ramer-Douglas-Peucker). */
export function thinOut(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts
  const a = pts[0], b = pts[pts.length - 1], len = Math.hypot(b.x - a.x, b.y - a.y)
  let far = 0, at = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], d = len < 1e-9 ? Math.hypot(p.x - a.x, p.y - a.y) : Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len
    if (d > far) { far = d; at = i }
  }
  return far <= tol ? [a, b] : [...thinOut(pts.slice(0, at + 1), tol).slice(0, -1), ...thinOut(pts.slice(at), tol)]
}
