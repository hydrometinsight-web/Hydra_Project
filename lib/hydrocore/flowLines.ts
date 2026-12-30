// How streams are drawn in a flowsheet: the phase that gives each line its colour, a path that goes
// around the equipment, and a small jump where two lines cross.
import { SOLID_FEEDS } from './materials'
import { UNIT_TYPES, type Flowsheet, type Phase, type Stream, type Unit, type UnitType } from './flowsheet'

export const PHASES: Record<Phase, { label: string; color: string; css: string }> = {
  aqueous: { label: 'Aqueous', color: '#38bdf8', css: 'var(--ph-aqueous, #38bdf8)' },
  organic: { label: 'Organic', color: '#fb923c', css: 'var(--ph-organic, #fb923c)' },
  solid: { label: 'Solids / slurry', color: '#c08a55', css: 'var(--ph-solid, #c08a55)' },
  gas: { label: 'Gas / vapour', color: '#a3aebd', css: 'var(--ph-gas, #a3aebd)' },
}

/** Phase of each outlet; a type that is missing here passes on what enters it. */
const OUT: Partial<Record<UnitType, Phase[]>> = {
  size_red: ['solid'], conc: ['solid', 'solid'], magsep: ['solid', 'solid'], thermal: ['solid', 'gas'], leach: ['solid'], thickener: ['aqueous', 'solid'], filter: ['aqueous', 'solid'],
  cyclone: ['solid', 'solid'], screen: ['solid', 'solid'], sx_extract: ['organic', 'aqueous'], sx_scrub: ['organic', 'aqueous'], sx_strip: ['organic', 'aqueous'], ix: ['aqueous', 'aqueous'],
  precip: ['aqueous', 'solid'], crystal: ['aqueous', 'solid'], ew: ['aqueous', 'solid'], evap: ['aqueous', 'gas'], membrane: ['aqueous', 'aqueous'], ed: ['aqueous', 'aqueous', 'aqueous'],
  gasclean: ['gas', 'aqueous'], dust: ['gas', 'solid'], condense: ['aqueous', 'gas'], flash: ['solid', 'gas'], smelt: ['solid', 'solid'], orgsep: ['aqueous', 'organic'],
  crud: ['organic', 'aqueous', 'solid'], adsorb: ['aqueous', 'solid'], cil: ['solid', 'solid'], elute: ['aqueous', 'solid'], er: ['aqueous', 'solid', 'solid'],
  acidrec: ['aqueous', 'aqueous'], boiler: ['gas', 'aqueous'], whb: ['gas', 'aqueous', 'gas'], turbine: ['gas'], acidplant: ['aqueous', 'gas', 'gas'], asu: ['gas', 'gas'],
}
const RANK: Phase[] = ['solid', 'organic', 'aqueous', 'gas']

function feedPhase(name: string, equip?: string): Phase {
  if (SOLID_FEEDS.includes(equip ?? '')) return 'solid'
  if (equip === 'gas_feed') return 'gas'
  if (/organic|solvent|extractant|diluent|kerosene/i.test(name)) return 'organic'
  if (equip === 'feed' || !equip) {
    if (/\b(ore|slurry|pulp|solids?|concentrate|black mass|cake|calcine|scrap|powder|carbon|resin)\b/i.test(name)) return 'solid'
    if (/\b(gas|air|steam|oxygen|vapou?r)\b/i.test(name)) return 'gas'
  }
  return 'aqueous'
}

/** Phase of every stream: what the user set, or else worked out from the unit it leaves. */
export function streamPhases(fs: Flowsheet): Record<string, Phase> {
  const unit = Object.fromEntries(fs.units.map((u) => [u.id, u])), into: Record<string, Stream[]> = {}
  for (const s of fs.streams) if (s.to) (into[s.to] ??= []).push(s)
  const out: Record<string, Phase> = {}, busy = new Set<string>()
  const find = (s: Stream): Phase | undefined => {
    if (s.phase) return (out[s.id] = s.phase)
    if (out[s.id]) return out[s.id]
    const u = s.from ? unit[s.from.unit] : undefined
    if (!u) return (out[s.id] = feedPhase(s.name))
    if (u.type === 'feed') {
      const f = u.feed
      return (out[s.id] = f?.gas !== undefined ? 'gas' : f?.liquid === 'org' ? 'organic' : f?.solids ? 'solid' : f?.liquid === 'aq' && f.flow > 0 ? 'aqueous' : feedPhase(u.name, u.equip))
    }
    // Heaps and vats keep their solids; the solution runs off
    if (/^(heap_leach|vat_leach|isr)$/.test(u.equip ?? '')) return (out[s.id] = 'aqueous')
    const fixed = OUT[u.type]?.[s.from!.port]
    if (fixed) return (out[s.id] = fixed)
    if (busy.has(u.id)) return undefined // a recycle: decided by the other streams that enter
    busy.add(u.id)
    const seen = (into[u.id] ?? []).map(find)
    busy.delete(u.id)
    const p = RANK.find((x) => seen.includes(x))
    // Inside a loop the answer may still be partial, so only a finished one is kept
    if (p && busy.size === 0) out[s.id] = p
    return p
  }
  for (const s of fs.streams) out[s.id] = find(s) ?? 'aqueous'
  return out
}

/** Picture of a product block: the one chosen, or for a plain product the one that suits the unit it comes from. */
export function productEquip(fs: Flowsheet, u: Unit): string | undefined {
  if (u.type !== 'product' || (u.equip && u.equip !== 'product')) return u.equip
  for (const s of fs.streams) {
    if (s.to !== u.id || !s.from) continue
    const src = fs.units.find((x) => x.id === s.from!.unit), label = src ? UNIT_TYPES[src.type].outlets[s.from.port] : ''
    if (label === 'Cathode' || (src?.type === 'smelt' && label === 'Metal')) return 'product_cathode'
    if (label === 'Crystals') return 'product_crystal'
    if (label === 'Precipitate' || label === 'Anode slimes') return 'product_cake'
    if (src?.equip === 'h2_furnace' && s.from.port === 0) return 'product_powder'
  }
  return u.equip
}

export type Pt = { x: number; y: number }
export type Box = { id: string; x0: number; y0: number; x1: number; y1: number }
/** `inlet` names the nozzle a stream enters: only streams to the same nozzle may share a line. */
export type Wire = { id: string; a: Pt; b: Pt; from?: string; to?: string; inlet?: string }
type Seg = { x0: number; y0: number; x1: number; y1: number; h: boolean; inlet?: string }

const segsOf = (p: Pt[], w: Wire): Seg[] => p.slice(1).map((q, i) => ({ x0: Math.min(p[i].x, q.x), x1: Math.max(p[i].x, q.x), y0: Math.min(p[i].y, q.y), y1: Math.max(p[i].y, q.y), h: p[i].y === q.y, inlet: w.inlet }))
const lengthOf = (p: Pt[]) => p.slice(1).reduce((t, q, i) => t + Math.abs(q.x - p[i].x) + Math.abs(q.y - p[i].y), 0)
/** Drops points that repeat or lie on a straight run. */
const clean = (p: Pt[]) => p.filter((q, i) => i === 0 || q.x !== p[i - 1].x || q.y !== p[i - 1].y)
  .filter((q, i, a) => i === 0 || i === a.length - 1 || !((a[i - 1].x === q.x && q.x === a[i + 1].x) || (a[i - 1].y === q.y && q.y === a[i + 1].y)))

const LANE = 18, BAND = 60

/** Right-angled path of every stream, kept clear of the equipment, its names and the other streams as far as possible. */
export function routeStreams(wires: Wire[], boxes: Box[], fixed?: Record<string, Pt[]>): Record<string, Pt[]> {
  const rows = new Map<number, Seg[]>(), cols = new Map<number, Seg[]>(), out: Record<string, Pt[]> = {}
  const put = (m: Map<number, Seg[]>, s: Seg, lo: number, hi: number) => { for (let k = Math.floor(lo / BAND); k <= Math.floor(hi / BAND); k++) { const l = m.get(k); if (l) l.push(s); else m.set(k, [s]) } }
  const keep = (p: Pt[], w: Wire) => { for (const s of segsOf(p, w)) { put(rows, s, s.y0, s.y1); put(cols, s, s.x0, s.x1) } }
  // Streams that stay as they were take their place first
  for (const w of wires) if (fixed?.[w.id]) { out[w.id] = fixed[w.id]; keep(fixed[w.id], w) }
  const low = Math.max(120, ...boxes.map((b) => b.y1)) + LANE
  for (const w of wires) {
    if (out[w.id]) continue
    const { a, b } = w, list: { p: Pt[]; base: number }[] = []
    const add = (p0: Pt[]) => { const p = clean(p0); list.push({ p, base: lengthOf(p) + 14 * (p.length - 2) }) }
    if (a.y === b.y && b.x > a.x) add([a, b])
    if (b.x > a.x + 20) {
      const mid = Math.round((a.x + b.x) / 2), xs = new Set([mid, a.x + 16, a.x + 16 + LANE, b.x - 16, b.x - 16 - LANE, mid - LANE, mid + LANE, mid - 2 * LANE, mid + 2 * LANE])
      for (const o of boxes) { xs.add(o.x0 - 14); xs.add(o.x1 + 14) }
      // The middle is the usual place to turn, so other places cost a little more
      for (const x of Array.from(xs)) if (x >= a.x + 8 && x <= b.x - 12) { add([a, { x, y: a.y }, { x, y: b.y }, b]); list[list.length - 1].base += Math.abs(x - mid) * 0.02 }
    }
    const top = Math.min(a.y, b.y), bot = Math.max(a.y, b.y), far = (y: number) => (y < top ? top - y : y > bot ? y - bot : 0)
    const ys = Array.from(new Set(boxes.flatMap((o) => [o.y0 - 12, o.y0 - 12 - LANE, o.y1 + 10, o.y1 + 10 + LANE]).map(Math.round)))
      .filter((y) => y >= 10).sort((p, q) => far(p) - far(q)).slice(0, 80)
    for (let k = 0; k < 6; k++) ys.push(low + k * LANE)
    for (const y of ys) for (const i of [16, 16 + LANE, 16 + 2 * LANE]) for (const j of [18, 18 + LANE, 18 + 2 * LANE])
      add([a, { x: a.x + i, y: a.y }, { x: a.x + i, y }, { x: b.x - j, y }, { x: b.x - j, y: b.y }, b])
    list.sort((p, q) => p.base - q.base)
    let best = list[0]?.p ?? [a, b], cost = Infinity
    for (const c of list) {
      if (c.base >= cost) break
      let t = c.base
      const segs = segsOf(c.p, w)
      for (const s of segs) {
        for (const o of boxes) {
          // A line starts at the side of its own unit, but does not run along its top or bottom
          const own = o.id === w.from || o.id === w.to, m = own ? 0 : 5, v = own ? 14 : 5
          if (s.x1 > o.x0 - m && s.x0 < o.x1 + m && s.y1 > o.y0 - v && s.y0 < o.y1 + v) t += 4000
        }
        if (t >= cost) break
      }
      if (t >= cost) continue
      for (const s of segs) {
        // Lines close by: the lists are kept per 60 px band, so only neighbours are looked at
        const seen = new Set<Seg>(), lo = Math.floor(((s.h ? s.y0 : s.x0) - 10) / BAND), hi = Math.floor(((s.h ? s.y1 : s.x1) + 10) / BAND)
        for (let k = lo; k <= hi; k++) for (const d of (s.h ? rows : cols).get(k) ?? []) {
          if (seen.has(d)) continue
          seen.add(d)
          if (d.h !== s.h) { if (s.x1 > d.x0 && s.x0 < d.x1 && s.y1 > d.y0 && s.y0 < d.y1) t += 25; continue }
          const gap = s.h ? Math.abs(s.y0 - d.y0) : Math.abs(s.x0 - d.x0)
          if (gap >= 10) continue
          const same = !!d.inlet && d.inlet === w.inlet
          const over = s.h ? Math.min(s.x1, d.x1) - Math.max(s.x0, d.x0) : Math.min(s.y1, d.y1) - Math.max(s.y0, d.y0)
          if (over > 0) t += same ? (gap === 0 ? 0 : over * 0.5) : 60 + over * 6
        }
        if (t >= cost) break
      }
      if (t < cost) { cost = t; best = c.p }
    }
    out[w.id] = best
    keep(best, w)
  }
  return out
}

const J = 5, BEND = 6

/** SVG path of every stream: rounded corners, and the horizontal line jumps over a line it crosses. */
export function drawStreams(routes: Record<string, Pt[]>): Record<string, string> {
  const vert = Object.entries(routes).flatMap(([id, p]) => p.slice(1).flatMap((q, i) => (p[i].x === q.x ? [{ id, x: q.x, y0: Math.min(p[i].y, q.y), y1: Math.max(p[i].y, q.y) }] : [])))
  return Object.fromEntries(Object.entries(routes).map(([id, p]) => {
    let d = `M${p[0].x} ${p[0].y}`
    for (let i = 1; i < p.length; i++) {
      const s = p[i - 1], e = p[i], n = p[i + 1], dir = Math.sign(e.x - s.x)
      if (s.y === e.y && dir) {
        const x0 = Math.min(s.x, e.x) + BEND + J + 2, x1 = Math.max(s.x, e.x) - BEND - J - 2
        const at = Array.from(new Set(vert.filter((v) => v.id !== id && v.x > x0 && v.x < x1 && v.y0 < s.y - BEND && v.y1 > s.y + BEND).map((v) => v.x))).sort((g, h) => (g - h) * dir)
        let last = -1e9
        for (const x of at) { if (Math.abs(x - last) < 2 * J + 2) continue; d += `H${x - dir * J}a${J} ${J} 0 0 ${dir > 0 ? 1 : 0} ${dir * 2 * J} 0`; last = x }
      }
      if (!n) { d += `L${e.x} ${e.y}`; continue }
      const r = Math.min(BEND, (Math.abs(e.x - s.x) + Math.abs(e.y - s.y)) / 2, (Math.abs(n.x - e.x) + Math.abs(n.y - e.y)) / 2)
      const back = { x: e.x - Math.sign(e.x - s.x) * r, y: e.y - Math.sign(e.y - s.y) * r }, on = { x: e.x + Math.sign(n.x - e.x) * r, y: e.y + Math.sign(n.y - e.y) * r }
      d += `L${back.x} ${back.y}Q${e.x} ${e.y} ${on.x} ${on.y}`
    }
    return [id, d]
  }))
}

/** Where the number and the name go: the first horizontal run with room for them, or else the longest one. Without one, the number sits on the vertical run. */
export function labelSpot(p: Pt[], all: Pt[][] = []): { x: number; y: number; room: number } {
  const runs = p.slice(1).flatMap((q, i) => (p[i].y === q.y ? [{ x: Math.min(p[i].x, q.x), y: q.y, room: Math.abs(q.x - p[i].x) }] : []))
  const best = runs.find((r) => r.room >= 90) ?? runs.sort((g, h) => h.room - g.room)[0]
  if (best && best.room >= 30) {
    // Slide along the run when another line crosses where the number would sit
    const cross = all.flatMap((o) => (o === p ? [] : o.slice(1).flatMap((q, i) => (o[i].x === q.x && Math.min(o[i].y, q.y) < best.y + 8 && Math.max(o[i].y, q.y) > best.y - 8 ? [q.x] : []))))
    for (let d = 0; best.room - d >= 30; d += 6) if (!cross.some((x) => Math.abs(x - best.x - d - 17) < 14)) return { x: best.x + d, y: best.y, room: best.room - d }
    return best
  }
  const v = p.slice(1).flatMap((q, i) => (p[i].x === q.x ? [{ x: q.x - 17, y: Math.round((p[i].y + q.y) / 2), room: Math.abs(q.y - p[i].y) }] : [])).sort((g, h) => h.room - g.room)[0]
  return v && v.room >= 30 ? { ...v, room: 24 } : best ?? { x: p[0].x, y: p[0].y, room: 0 }
}
