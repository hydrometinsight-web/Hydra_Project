// Sheets of a flowsheet: parts of one plant, each with a layout of its own. The balance always covers the whole plant.
import { MAX_PLANT_SHEETS, UNIT_TYPES, newId, type Flowsheet, type PlantSheet, type Stream, type Unit } from './flowsheet'

export const WHOLE = '' // the whole plant on one canvas, as without sheets
export const OVERVIEW = 'overview'
const W = 184, H = 72, AWAY = -100000
const isTag = (u: Unit) => u.type === 'feed' || u.type === 'product'
const wide = (u: Unit) => (isTag(u) ? W : 150)
/** Room for a unit or a tag at a place, with its name below it. */
export const clear = (units: Unit[], x: number, y: number, tag = false) => !units.some((u) => x < u.x + wide(u) + 26 && x + (tag ? W : 150) + 26 > u.x && y < u.y + H + (isTag(u) ? 8 : 60) && y + H + (tag ? 8 : 60) > u.y - (isTag(u) ? 0 : 30))
const spot = (units: Unit[], x: number, y: number, tag = false) => {
  for (let k = 0; k < 120; k++) { const q = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 30; if (q >= 30 && q < 3860 && clear(units, x, q, tag)) return { x, y: q } }
  return { x, y }
}

/** The flowsheet with the places units have on a sheet; those of other sheets are put far outside the canvas. */
export function viewOf(fs: Flowsheet, sid: string): Flowsheet {
  if (!sid || !fs.sheets) return fs
  return { ...fs, units: fs.units.map((u) => (u.sheet === sid ? { ...u, x: u.on?.[0] ?? u.x, y: u.on?.[1] ?? u.y } : { ...u, x: AWAY, y: 0 })) }
}

/** Puts a change made on a sheet back: its places belong to the sheet, new units also get a place in the whole plant. */
export function backFrom(fs: Flowsheet, now: Flowsheet, sid: string): Flowsheet {
  if (!fs.sheets) return now
  const old = new Map(fs.units.map((u) => [u.id, u])), seen = new Map(viewOf(fs, sid).units.map((u) => [u.id, u]))
  const beside = (u: Unit) => now.streams.flatMap((s) => (s.from?.unit === u.id ? [s.to] : s.to === u.id ? [s.from?.unit] : [])).map((q) => old.get(q ?? '')).find((q) => q && (!sid || q.sheet === sid))
  const placed: Unit[] = fs.units.filter((u) => now.units.some((q) => q.id === u.id)), fresh = now.units.filter((u) => !old.has(u.id))
  const lone = fresh.filter((u) => !beside(u)), low = placed.length ? Math.max(...placed.map((u) => u.y)) + 190 : 60
  const dx = 60 - Math.min(...lone.map((u) => u.x)), dy = low - Math.min(...lone.map((u) => u.y))
  const units = now.units.map((u): Unit => {
    const o = old.get(u.id)
    if (o && sid) return { ...u, x: o.x, y: o.y, ...(u.sheet === sid ? { on: [u.x, u.y] as [number, number] } : {}) }
    if (o) return u
    const by = beside(u)
    if (!sid) {
      // Drawn on the whole plant: it goes to the sheet of what it is connected to
      const sheet = by?.sheet ?? fs.sheets![0].id, on = by?.on ?? [60, 60], mates = [...fs.units, ...fresh.filter((q) => q.on)].filter((q) => q.sheet === sheet).map((q) => ({ ...q, x: q.on?.[0] ?? 0, y: q.on?.[1] ?? 0 }))
      const p = spot(mates, Math.max(0, by ? on[0] + u.x - by.x : 60), by ? on[1] + u.y - by.y : 60, isTag(u))
      return { ...u, sheet, on: [p.x, p.y] }
    }
    const v = by && seen.get(by.id), at = by && v ? spot(placed, Math.max(0, Math.min(5800, by.x + u.x - v.x)), Math.max(30, by.y + u.y - v.y), isTag(u)) : spot(placed, Math.min(5800, u.x + dx), Math.min(3860, u.y + dy), isTag(u))
    const q: Unit = { ...u, sheet: sid, on: [u.x, u.y], ...at }
    placed.push(q)
    return q
  })
  return { ...now, units }
}

/** Where the other end of a stream is, when that is on another sheet. */
export type SheetLink = { stream: string; sheet: string; unit: string; dir: 'in' | 'out' }

/** What is drawn on a sheet: its units, its streams, and a tag for every stream that comes from or goes to another sheet. */
export function sheetView(fs: Flowsheet, sid: string): { fs: Flowsheet; links: Record<string, SheetLink> } {
  if (!sid || !fs.sheets || sid === OVERVIEW) return { fs, links: {} }
  const units = viewOf(fs, sid).units.filter((u) => u.sheet === sid), here = new Map(units.map((u) => [u.id, u])), all = new Map(fs.units.map((u) => [u.id, u])), links: Record<string, SheetLink> = {}
  const own = [...units], left = Math.min(...own.map((u) => u.x)), right = Math.max(...own.map((u) => u.x + wide(u)))
  const tag = (s: Stream, dir: 'in' | 'out', at: Unit, far: Unit): string => {
    const id = `link-${s.id}`, port = dir === 'out' ? s.from!.port : 0, n = UNIT_TYPES[at.type].outlets.length
    // Near its unit when there is room in line with it, otherwise at the edge of the sheet
    const y0 = at.y + (dir === 'out' && n > 1 && port === n - 1 ? 30 : 0), x0 = dir === 'in' ? at.x - 250 : at.x + 220, edge = dir === 'in' ? left - 250 : right + 90
    const near = [0, 90, -90, 180, -180].map((d) => ({ x: x0, y: y0 + d })).find((q) => q.y >= 30 && clear(units, q.x, q.y, true)), p = near ?? spot(units, edge, Math.max(30, y0), true)
    units.push({ id, type: dir === 'in' ? 'feed' : 'product', name: s.name, x: p.x, y: p.y, splits: [], sheet: sid })
    links[id] = { stream: s.id, sheet: far.sheet ?? '', unit: far.id, dir }
    return id
  }
  const streams = fs.streams.flatMap((s): Stream[] => {
    const a = s.from ? all.get(s.from.unit) : undefined, b = s.to ? all.get(s.to) : undefined, ha = a && here.get(a.id), hb = b && here.get(b.id)
    if (!ha && !hb) return []
    if (ha && b && !hb) return [{ ...s, to: tag(s, 'out', ha, b) }]
    if (hb && a && !ha) return [{ ...s, from: { unit: tag(s, 'in', hb, a), port: 0 } }]
    return [s]
  })
  return { fs: { ...fs, units, streams }, links }
}

const nameFor = (sheets: PlantSheet[], base: string) => { let n = 1, t = base; while (sheets.some((s) => s.name === t)) t = `${base} ${++n}`; return t }
/** Starts using sheets: everything there is goes on the first one, where it is. */
export function withSheets(fs: Flowsheet, name = 'Sheet 1'): Flowsheet {
  if (fs.sheets) return fs
  const id = newId('p')
  return { ...fs, sheets: [{ id, name }], units: fs.units.map((u) => ({ ...u, sheet: id, on: [u.x, u.y] })) }
}
export function addSheet(fs0: Flowsheet, name?: string): { fs: Flowsheet; id: string } | null {
  const fs = withSheets(fs0), sheets = fs.sheets!
  if (sheets.length >= MAX_PLANT_SHEETS) return null
  const id = newId('p')
  return { fs: { ...fs, sheets: [...sheets, { id, name: nameFor(sheets, name || `Sheet ${sheets.length + 1}`) }] }, id }
}
/** Moves units to a sheet, keeping their arrangement; below what is there already. Streams stay connected. */
export function moveToSheet(fs: Flowsheet, ids: string[], sid: string): Flowsheet {
  const g = fs.units.filter((u) => ids.includes(u.id) && u.sheet !== sid)
  if (!g.length || !fs.sheets?.some((s) => s.id === sid)) return fs
  const x = (u: Unit) => u.on?.[0] ?? u.x, y = (u: Unit) => u.on?.[1] ?? u.y
  // Units of one sheet keep their places to each other; from several sheets the whole plant decides
  const same = g.every((u) => u.sheet === g[0].sheet), px = same ? x : (u: Unit) => u.x, py = same ? y : (u: Unit) => u.y
  const there = fs.units.filter((u) => u.sheet === sid), low = there.length ? Math.max(...there.map(y)) + 190 : 90
  const dx = 310 - Math.min(...g.map(px)), dy = low - Math.min(...g.map(py)), set = new Set(g.map((u) => u.id))
  return { ...fs, units: fs.units.map((u) => (set.has(u.id) ? { ...u, sheet: sid, on: [px(u) + dx, py(u) + dy] } : u)) }
}
/** Takes a sheet away; its units go to the one before it. With one sheet left the flowsheet is whole again. */
export function removeSheet(fs: Flowsheet, sid: string): Flowsheet {
  const sheets = fs.sheets ?? [], i = sheets.findIndex((s) => s.id === sid)
  if (i < 0) return fs
  if (sheets.length <= 2) { const { sheets: _, ...rest } = fs; return { ...rest, units: fs.units.map(({ sheet: _s, on: _o, ...u }) => u) } }
  const to = sheets[i ? i - 1 : 1].id, moved = moveToSheet(fs, fs.units.filter((u) => u.sheet === sid).map((u) => u.id), to)
  return { ...moved, sheets: sheets.filter((s) => s.id !== sid) }
}

/** Sheets as blocks: what enters and leaves the plant at each, and the streams between them. */
export function overviewOf(fs: Flowsheet) {
  const at = new Map(fs.units.map((u) => [u.id, u]))
  const blocks = (fs.sheets ?? []).map((s) => {
    const units = fs.units.filter((u) => u.sheet === s.id)
    return { ...s, units: units.filter((u) => !isTag(u)), feeds: units.filter((u) => u.type === 'feed'), products: units.filter((u) => u.type === 'product') }
  })
  const between: Record<string, { from: string; to: string; streams: Stream[] }> = {}
  for (const s of fs.streams) {
    const a = at.get(s.from?.unit ?? '')?.sheet, b = at.get(s.to ?? '')?.sheet
    if (a && b && a !== b) (between[`${a}>${b}`] ??= { from: a, to: b, streams: [] }).streams.push(s)
  }
  return { blocks, links: Object.values(between) }
}
