// The summary a user puts next to a line: which figures of the stream it shows, a text of his own, and where it stands.
import { DENS, pulp, solidsPct, type Phases } from './balance'
import { pHOf } from './blockPh'
import { freeAcid } from './goals'
import { ionM, ionOf, leachIon } from './leachDesign'
import { acidOf, anionName } from './unitPars'

/** show: keys of figures; at: distance of the box from the number of the line, chosen by itself when left out. */
export type StreamNote = { show: string[]; text?: string; at?: [number, number] }
export type NoteUnits = { num: (v: number) => string; U: { flowUnit: string; massUnit: string; flowOut: (v: number) => number; massOut: (v: number) => number } }
type Item = { k: string; label: string; get: (p: Phases, comps: string[], d: typeof DENS, f: NoteUnits) => string | undefined }

const liquor = (p: Phases) => p.aq + p.org
export const NOTE_ITEMS: Item[] = [
  { k: 'liq', label: 'Liquid', get: (p, _c, _d, { num, U }) => (liquor(p) > 0 ? `${num(U.flowOut(liquor(p)))} ${U.flowUnit}` : undefined) },
  { k: 'pulp', label: 'Slurry', get: (p, _c, d, { num, U }) => (p.sol > 0 && liquor(p) > 0 ? `${num(U.flowOut(pulp(p, d).vol))} ${U.flowUnit}` : undefined) },
  { k: 'sol', label: 'Dry solids', get: (p, _c, _d, { num }) => (p.sol > 0 ? (p.sol < 100 ? `${num(p.sol)} kg/h` : `${num(p.sol / 1000)} t/h`) : undefined) },
  { k: 'pct', label: 'Solids', get: (p, _c, d, { num }) => (p.sol > 0 ? `${num(solidsPct(p, d))} wt %` : undefined) },
  { k: 'ls', label: 'L/S', get: (p, _c, _d, { num }) => (p.sol > 0 && liquor(p) > 0 ? `${num((liquor(p) * 1000) / p.sol)} m³/t` : undefined) },
  { k: 'sg', label: 'SG', get: (p, _c, d) => (liquor(p) + p.sol > 0 ? pulp(p, d).sg.toFixed(2) : undefined) },
  { k: 'mass', label: 'Total mass', get: (p, _c, d, { num }) => { const m = p.aq * d.aq + p.org * d.org + (p.sol + p.gas + p.vap) / 1000; return m > 0 ? `${num(m)} t/h` : undefined } },
  { k: 'T', label: 'Temperature', get: (p) => (liquor(p) + p.sol + p.gas + p.vap > 0 ? `${Math.round(p.T * 10) / 10} °C` : undefined) },
  { k: 'pH', label: 'pH, about', get: (p, c) => pHOf(p, c)?.toFixed(1) },
  { k: 'acid', label: 'Free acid', get: (p, c, _d, { num }) => { const v = freeAcid(p, c); return v !== undefined && v > 1e-6 ? `${num(v)} g/L ${acidOf(c)}` : undefined } },
  { k: 'ion', label: 'Total Cl or SO4', get: (p, c, _d, { num }) => { const i = leachIon(c), v = i && p.aq > 0 ? ionOf((x) => (p.m.aq[c.indexOf(x)] ?? 0) / p.aq, c) : 0; return i && v > 1e-6 ? `${num(v)} g/L ${anionName(i) ?? i}, ${num(v / ionM(c))} M` : undefined } },
  { k: 'gas', label: 'Gas', get: (p, _c, _d, { num }) => (p.gas > 0 ? `${num(p.gas)} kg/h` : undefined) },
  { k: 'vap', label: 'Steam', get: (p, _c, _d, { num }) => (p.vap > 0 ? `${num(p.vap)} kg/h` : undefined) },
]
/** Figures of one component: in the liquid, in all phases, and in the solids. */
export const NOTE_PARTS = [['gl', 'g/L'], ['kg', 'mass'], ['gr', '% in solids']] as const
const partOf = (part: string, i: number, p: Phases, { num, U }: NoteUnits): string | undefined => {
  if (i < 0) return undefined
  if (part === 'gl') { const v = liquor(p) > 0 ? (p.m.aq[i] + p.m.org[i]) / liquor(p) : 0; return v > 1e-9 ? `${num(v)} g/L` : undefined }
  if (part === 'kg') { const v = p.m.aq[i] + p.m.org[i] + p.m.sol[i] + p.m.gas[i]; return v > 1e-9 ? `${num(U.massOut(v))} ${U.massUnit}` : undefined }
  const v = p.sol > 0 ? (100 * p.m.sol[i]) / p.sol : 0
  return v > 1e-9 ? `${num(v)} %` : undefined
}
/** One figure of a stream as text; undefined when the stream does not have it. */
export function noteValue(k: string, p: Phases, comps: string[], d: typeof DENS, f: NoteUnits): string | undefined {
  const at = k.indexOf(':')
  return at < 0 ? NOTE_ITEMS.find((q) => q.k === k)?.get(p, comps, d, f) : partOf(k.slice(0, at), comps.indexOf(k.slice(at + 1)), p, f)
}
/** The lines of the box, in a fixed order; figures the stream does not have are left out. */
export function noteRows(n: StreamNote, p: Phases | undefined, comps: string[], d: typeof DENS, f: NoteUnits): [string, string][] {
  const own = (n.text ?? '').split('\n').filter((t) => t.trim()).map((t): [string, string] => [t, ''])
  if (!p) return own
  const keys = [...NOTE_ITEMS.map((q) => q.k), ...comps.flatMap((c) => NOTE_PARTS.map(([q]) => `${q}:${c}`))].filter((k) => n.show.includes(k))
  return [...own, ...keys.flatMap((k): [string, string][] => { const v = noteValue(k, p, comps, d, f), c = k.indexOf(':'); return v === undefined ? [] : [[c < 0 ? NOTE_ITEMS.find((q) => q.k === k)!.label : k.startsWith('gr:') ? `${k.slice(c + 1)} in solids` : k.slice(c + 1), v]] })]
}

export function cleanNote(raw: unknown, comps: string[]): StreamNote | undefined {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const ok = (k: unknown): k is string => typeof k === 'string' && (NOTE_ITEMS.some((q) => q.k === k) || (NOTE_PARTS.some(([q]) => k.startsWith(`${q}:`)) && comps.includes(k.slice(3))))
  const show = Array.from(new Set((Array.isArray(o.show) ? o.show : []).filter(ok))).slice(0, 60), text = typeof o.text === 'string' ? o.text.slice(0, 160) : ''
  const at = Array.isArray(o.at) && o.at.length === 2 && o.at.every((v) => typeof v === 'number' && isFinite(v)) ? o.at.map((v) => Math.round(Math.max(-3000, Math.min(3000, v)))) as [number, number] : undefined
  return show.length || text.trim() ? { show, ...(text.trim() ? { text } : {}), ...(at ? { at } : {}) } : undefined
}

export type Rect = { x: number; y: number; w: number; h: number }
const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
/** A free place for a box near the number of its line: off the equipment and other boxes first, then off the lines. */
export function noteSpot(at: { x: number; y: number }, w: number, h: number, solid: Rect[], lines: { x: number; y: number }[][]): [number, number] {
  const segs = lines.flatMap((p) => p.slice(1).map((q, i): Rect => ({ x: Math.min(p[i].x, q.x) - 2, y: Math.min(p[i].y, q.y) - 2, w: Math.abs(q.x - p[i].x) + 4, h: Math.abs(q.y - p[i].y) + 4 })))
  let best: [number, number] = [4, 14], low = Infinity
  for (const dy of [14, -h - 20, 40, -h - 46, 70, -h - 76, 110, -h - 116, 160, -h - 166]) for (const dx of [4, 40, -40, 80, -80, -w - 8, 130, -w - 60]) {
    const r: Rect = { x: at.x + dx, y: at.y + dy, w, h }
    if (r.y < 4 || r.x < 4) continue
    const cost = solid.filter((q) => hits(r, q)).length * 1000 + segs.filter((q) => hits(r, q)).length * 120 + Math.abs(dx - 4) * 0.4 + Math.abs(dy < 0 ? dy + h : dy)
    if (cost < low) { low = cost; best = [dx, dy] }
  }
  return best
}
