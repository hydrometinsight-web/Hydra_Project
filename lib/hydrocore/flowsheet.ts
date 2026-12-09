// HydroCore flowsheet model and steady-state mass balance.
//
// The balance is a split-fraction (black-box) model, the usual first step in flowsheeting:
// every unit mixes all streams that enter it, then sends a set fraction of the volume flow and
// of each component's mass flow to each of its outlets. Nothing reacts or dissolves inside a
// unit, so reagents, ore leaching or plating are entered as feed streams or as outlets.
// Recycle loops are solved by sequential substitution until the streams stop changing.

export type UnitType =
  | 'leach' | 'thickener' | 'sx_extract' | 'sx_strip' | 'ix' | 'precip' | 'ew' | 'mixer' | 'splitter'

export type UnitSpec = { label: string; color: string; outlets: string[]; hint: string }

export const UNIT_TYPES: Record<UnitType, UnitSpec> = {
  leach: { label: 'Leach tank', color: '#f59e0b', outlets: ['Slurry'], hint: 'Mixes ore, acid and recycle into one slurry.' },
  thickener: { label: 'Thickener / CCD', color: '#94a3b8', outlets: ['Overflow', 'Underflow'], hint: 'Solid-liquid separation.' },
  sx_extract: { label: 'SX extraction', color: '#38bdf8', outlets: ['Loaded organic', 'Raffinate'], hint: 'Metal moves from aqueous to organic.' },
  sx_strip: { label: 'SX stripping', color: '#38bdf8', outlets: ['Barren organic', 'Rich electrolyte'], hint: 'Metal moves back to a strong acid.' },
  ix: { label: 'Ion exchange', color: '#a78bfa', outlets: ['Eluate', 'Barren solution'], hint: 'Loading and elution in one block.' },
  precip: { label: 'Precipitation', color: '#f472b6', outlets: ['Solution', 'Precipitate'], hint: 'Hydroxide, sulfide or carbonate product.' },
  ew: { label: 'Electrowinning', color: '#93D419', outlets: ['Spent electrolyte', 'Cathode'], hint: 'Metal leaves as cathode.' },
  mixer: { label: 'Mixer', color: '#64748b', outlets: ['Out'], hint: 'Combines streams.' },
  splitter: { label: 'Splitter', color: '#64748b', outlets: ['A', 'B'], hint: 'Divides one stream in two.' },
}

/** Fraction of the unit's total inflow sent to one outlet. The last outlet always takes the remainder. */
export type Split = { flow: number; comps: Record<string, number> }

export type Unit = { id: string; type: UnitType; name: string; x: number; y: number; splits: Split[] }

/** External feed: volume flow with concentrations, plus mass added without volume (e.g. metal leached from ore). */
export type Feed = { flow: number; conc: Record<string, number>; addMass?: Record<string, number> } // m³/h, g/L, kg/h

export type Stream = {
  id: string
  name: string
  from: { unit: string; port: number } | null // null: external feed
  to: string | null // unit id, null: leaves the flowsheet as a product
  feed?: Feed
}

export type Flowsheet = { v: 1; components: string[]; units: Unit[]; streams: Stream[] }

export type StreamResult = { flow: number; mass: Record<string, number> } // m³/h, kg/h

export type BalanceResult = {
  ok: boolean
  iterations: number
  converged: boolean
  streams: Record<string, StreamResult>
  warnings: string[]
  totals: { inFlow: number; outFlow: number; inMass: Record<string, number>; outMass: Record<string, number> }
}

export const emptyFlowsheet = (): Flowsheet => ({ v: 1, components: ['Cu', 'H2SO4'], units: [], streams: [] })

export const newId = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`

export function defaultSplits(type: UnitType, components: string[]): Split[] {
  const n = UNIT_TYPES[type].outlets.length
  return Array.from({ length: n }, () => ({
    flow: 1 / n,
    comps: Object.fromEntries(components.map((c) => [c, 1 / n])),
  }))
}

const clamp01 = (v: unknown) => {
  const n = typeof v === 'number' && isFinite(v) ? v : 0
  return Math.min(1, Math.max(0, n))
}
const nonNeg = (v: unknown) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0)
const str = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback)

/** Cleans a flowsheet sent by a browser before it is stored. */
export function sanitizeFlowsheet(raw: unknown): Flowsheet {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const components = Array.isArray(r.components)
    ? Array.from(new Set(r.components.map((c) => str(c, 24).trim()).filter(Boolean))).slice(0, 12)
    : ['Cu']
  const units: Unit[] = (Array.isArray(r.units) ? r.units : []).slice(0, 60).flatMap((u0) => {
    const u = u0 as Record<string, unknown>
    const type = u.type as UnitType
    if (!UNIT_TYPES[type]) return []
    const n = UNIT_TYPES[type].outlets.length
    const sp = Array.isArray(u.splits) ? u.splits : []
    const splits: Split[] = Array.from({ length: n }, (_, i) => {
      const s = (sp[i] || {}) as Record<string, unknown>
      const comps = (s.comps || {}) as Record<string, unknown>
      return { flow: clamp01(s.flow), comps: Object.fromEntries(components.map((c) => [c, clamp01(comps[c])])) }
    })
    return [{
      id: str(u.id, 40) || newId('u'), type, name: str(u.name, 60, UNIT_TYPES[type].label),
      x: Math.round(Number(u.x) || 0), y: Math.round(Number(u.y) || 0), splits,
    }]
  })
  const ids = new Set(units.map((u) => u.id))
  const streams: Stream[] = (Array.isArray(r.streams) ? r.streams : []).slice(0, 200).flatMap((s0) => {
    const s = s0 as Record<string, unknown>
    const f = s.from as { unit?: unknown; port?: unknown } | null
    const from = f && typeof f.unit === 'string' && ids.has(f.unit) ? { unit: f.unit, port: Math.max(0, Math.floor(Number(f.port) || 0)) } : null
    const to = typeof s.to === 'string' && ids.has(s.to) ? s.to : null
    if (!from && !to) return []
    const fd = (s.feed || {}) as Record<string, unknown>
    const conc = (fd.conc || {}) as Record<string, unknown>
    const add = (fd.addMass || {}) as Record<string, unknown>
    return [{
      id: str(s.id, 40) || newId('s'), name: str(s.name, 60, 'Stream'), from, to,
      ...(from ? {} : { feed: { flow: nonNeg(fd.flow), conc: Object.fromEntries(components.map((c) => [c, nonNeg(conc[c])])), addMass: Object.fromEntries(components.map((c) => [c, nonNeg(add[c])])) } }),
    }]
  })
  return { v: 1, components, units, streams }
}

/** Fractions actually used: the last outlet takes whatever the others leave. */
export function effectiveSplits(unit: Unit, components: string[]): Split[] {
  const n = unit.splits.length
  const out: Split[] = unit.splits.map((s) => ({ flow: s.flow, comps: { ...s.comps } }))
  const rest = (get: (s: Split) => number) => Math.max(0, 1 - out.slice(0, n - 1).reduce((a, s) => a + get(s), 0))
  out[n - 1] = {
    flow: rest((s) => s.flow),
    comps: Object.fromEntries(components.map((c) => [c, rest((s) => s.comps[c] ?? 0)])),
  }
  return out
}

export function solveBalance(fs: Flowsheet, maxIter = 2000, tol = 1e-10): BalanceResult {
  const { components, units, streams } = fs
  const warnings: string[] = []
  const zero = (): StreamResult => ({ flow: 0, mass: Object.fromEntries(components.map((c) => [c, 0])) })
  const val: Record<string, StreamResult> = Object.fromEntries(streams.map((s) => [s.id, zero()]))

  for (const s of streams) {
    if (!s.from && s.feed) {
      const f = s.feed
      val[s.id] = { flow: f.flow, mass: Object.fromEntries(components.map((c) => [c, f.flow * (f.conc[c] ?? 0) + (f.addMass?.[c] ?? 0)])) }
    }
  }
  const splits = Object.fromEntries(units.map((u) => [u.id, effectiveSplits(u, components)]))
  for (const u of units) {
    UNIT_TYPES[u.type].outlets.forEach((label, i) => {
      const n = streams.filter((s) => s.from?.unit === u.id && s.from.port === i).length
      if (n === 0) warnings.push(`${u.name}: outlet "${label}" is not connected, so its flow is not counted.`)
      if (n > 1) warnings.push(`${u.name}: outlet "${label}" has ${n} streams; each takes the full outlet. Use a splitter.`)
    })
    if (!streams.some((s) => s.to === u.id)) warnings.push(`${u.name} has no inlet stream.`)
    splits[u.id].forEach((sp, i) => {
      if (i < splits[u.id].length - 1) return
      const raw = u.splits.slice(0, -1)
      if (raw.reduce((a, s) => a + s.flow, 0) > 1 + 1e-9) warnings.push(`${u.name}: flow fractions add up to more than 100%.`)
      for (const c of components) if (raw.reduce((a, s) => a + (s.comps[c] ?? 0), 0) > 1 + 1e-9) warnings.push(`${u.name}: ${c} fractions add up to more than 100%.`)
      void sp
    })
  }
  if (!streams.some((s) => !s.from)) warnings.push('There is no feed stream yet. Add one from a unit\'s panel.')

  let it = 0
  let converged = false
  for (; it < maxIter; it++) {
    let delta = 0
    let scale = 1e-12
    for (const u of units) {
      const inlet = zero()
      for (const s of streams) {
        if (s.to !== u.id) continue
        inlet.flow += val[s.id].flow
        for (const c of components) inlet.mass[c] += val[s.id].mass[c]
      }
      splits[u.id].forEach((sp, port) => {
        for (const s of streams) {
          if (s.from?.unit !== u.id || s.from.port !== port) continue
          const next: StreamResult = {
            flow: inlet.flow * sp.flow,
            mass: Object.fromEntries(components.map((c) => [c, inlet.mass[c] * (sp.comps[c] ?? 0)])),
          }
          delta = Math.max(delta, Math.abs(next.flow - val[s.id].flow), ...components.map((c) => Math.abs(next.mass[c] - val[s.id].mass[c])))
          scale = Math.max(scale, Math.abs(next.flow), ...components.map((c) => Math.abs(next.mass[c])))
          val[s.id] = next
        }
      })
    }
    if (delta <= tol * scale) { converged = true; it++; break }
  }
  if (!converged) warnings.push('The recycle loops did not settle. Check for a loop that sends 100% of a stream back to itself.')

  const sumMass = (ids: string[]) => Object.fromEntries(components.map((c) => [c, ids.reduce((a, id) => a + val[id].mass[c], 0)]))
  const feeds = streams.filter((s) => !s.from).map((s) => s.id)
  const products = streams.filter((s) => s.from && !s.to).map((s) => s.id)
  const totals = {
    inFlow: feeds.reduce((a, id) => a + val[id].flow, 0),
    outFlow: products.reduce((a, id) => a + val[id].flow, 0),
    inMass: sumMass(feeds),
    outMass: sumMass(products),
  }
  return { ok: converged, iterations: it, converged, streams: val, warnings, totals }
}

/** Concentration in g/L (= kg/m³) from a stream result. */
export const concOf = (r: StreamResult, c: string) => (r.flow > 0 ? r.mass[c] / r.flow : 0)

/**
 * Starting template: copper heap leach, SX and EW. Every number here is an example input chosen
 * so the balance closes in round figures (PLS 500 m³/h, O/A 1), not plant data. Users replace them.
 * The organic is entered as a feed and leaves as a product, so its loop does not need closing.
 */
export function exampleFlowsheet(): Flowsheet {
  const components = ['Cu', 'H2SO4']
  const u = (id: string, type: UnitType, name: string, x: number, y: number, splits: [number, Record<string, number>][]) =>
    ({ id, type, name, x, y, splits: splits.map(([flow, comps]) => ({ flow, comps })) }) as Unit
  const units: Unit[] = [
    u('leach', 'leach', 'Heap leach', 180, 160, [[1, { Cu: 1, H2SO4: 1 }]]),
    u('ext', 'sx_extract', 'Extraction', 520, 160, [[0.5, { Cu: 0.9, H2SO4: 0 }], [0.5, { Cu: 0.1, H2SO4: 1 }]]),
    u('split', 'splitter', 'Raffinate split', 520, 400, [[0.9, { Cu: 0.9, H2SO4: 0.9 }], [0.1, { Cu: 0.1, H2SO4: 0.1 }]]),
    u('strip', 'sx_strip', 'Stripping', 860, 160, [[0.5, { Cu: 0.235, H2SO4: 0 }], [0.5, { Cu: 0.765, H2SO4: 1 }]]),
    u('ew', 'ew', 'Electrowinning', 1200, 160, [[1, { Cu: 0.7, H2SO4: 1 }], [0, { Cu: 0.3, H2SO4: 0 }]]),
  ]
  const comp = (cu: number, acid: number) => ({ Cu: cu, H2SO4: acid })
  const streams: Stream[] = [
    { id: 'ore', name: 'Cu leached from ore', from: null, to: 'leach', feed: { flow: 0, conc: comp(0, 0), addMass: comp(1000, 0) } },
    { id: 'mu', name: 'Make-up acid solution', from: null, to: 'leach', feed: { flow: 50, conc: comp(0, 20), addMass: comp(0, 0) } },
    { id: 'pls', name: 'PLS', from: { unit: 'leach', port: 0 }, to: 'ext' },
    { id: 'bo_in', name: 'Barren organic (from stripping)', from: null, to: 'ext', feed: { flow: 500, conc: comp(2, 0), addMass: comp(0, 0) } },
    { id: 'lo', name: 'Loaded organic', from: { unit: 'ext', port: 0 }, to: 'strip' },
    { id: 'raf', name: 'Raffinate', from: { unit: 'ext', port: 1 }, to: 'split' },
    { id: 'rec', name: 'Raffinate to heap', from: { unit: 'split', port: 0 }, to: 'leach' },
    { id: 'bleed', name: 'Raffinate bleed', from: { unit: 'split', port: 1 }, to: null },
    { id: 'bo_out', name: 'Barren organic (to extraction)', from: { unit: 'strip', port: 0 }, to: null },
    { id: 're', name: 'Rich electrolyte', from: { unit: 'strip', port: 1 }, to: 'ew' },
    { id: 'se', name: 'Spent electrolyte', from: { unit: 'ew', port: 0 }, to: 'strip' },
    { id: 'cath', name: 'Cathode copper', from: { unit: 'ew', port: 1 }, to: null },
  ]
  return { v: 1, components, units, streams }
}
