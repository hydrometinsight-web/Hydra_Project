// Builds a connected solvent extraction circuit: extraction, scrubbing, stripping and the organic tank.
import { MAX_COMPONENTS, defaultSplits, EQUIPMENT, newId, type Feed, type Flowsheet, type Stream, type Unit } from './flowsheet'
import { acidOf, isMetal } from './unitPars'

export type SxPlan = {
  metal: string
  extraction: number; scrub: number; strip: number // stages; scrub 0 = none
  from: { unit: string; port: number } | null // outlet that brings the aqueous; null = a new feed
  aqueous: number; conc: number // m3/h; g/L of the metal in a new feed
  oa: number // organic per aqueous in extraction
  acid: string // strip acid when the flowsheet follows none yet
}
export const sxPlan = (metal = 'Cu'): SxPlan => ({ metal, extraction: 2, scrub: 0, strip: 2, from: null, aqueous: 100, conc: 5, oa: 1, acid: 'H2SO4' })

export function sxCircuit(fs: Flowsheet, p: SxPlan, at: { x: number; y: number }): { fs: Flowsheet; units: string[] } | { error: string } {
  const metal = p.metal.trim(), acid = acidOf(fs.components) ?? p.acid
  if (!metal || !isMetal(metal)) return { error: 'Enter the metal to extract, for example Cu.' }
  if (!(p.oa > 0) || !(p.aqueous > 0) || (!p.from && !(p.conc > 0))) return { error: 'Flow, concentration and O/A must be above zero.' }
  const components = [...fs.components, ...[metal, acid].filter((c) => !fs.components.includes(c))]
  if (components.length > MAX_COMPONENTS) return { error: `A flowsheet follows at most ${MAX_COMPONENTS} components.` }
  const used = new Set(fs.units.map((u) => u.name)), units: Unit[] = [], streams: Stream[] = []
  const zero = Object.fromEntries(components.map((c) => [c, 0])), nm = (b: string) => { let n = 1; while (used.has(n > 1 ? `${b} ${n}` : b)) n++; const t = n > 1 ? `${b} ${n}` : b; used.add(t); return t }
  const add = (equip: string, name: string, dx: number, dy: number, set: Record<string, number> | Partial<Feed>) => {
    const type = EQUIPMENT.find((e) => e.id === equip)!.type, id = newId('u')
    units.push({ id, type, equip, name: nm(name), x: at.x + dx, y: at.y + dy, splits: defaultSplits(type, components), ...(type === 'feed' ? { feed: { flow: 0, addMass: { ...zero }, ...set, conc: { ...zero, ...(set as Partial<Feed>).conc } } as Feed } : type === 'product' ? {} : { par: set as Record<string, number> }) })
    return id
  }
  const go = (name: string, unit: string, port: number, to: string) => streams.push({ id: newId('s'), name, from: { unit, port }, to })
  const tr = (main: number, rest: number) => Object.fromEntries(components.map((c) => [`tr:${c}`, c === metal ? main : isMetal(c) ? rest : 0]))
  const org = p.aqueous * p.oa, chloride = acid === 'HCl', X = 270, sc = p.scrub > 0 ? 1 : 0

  const ex = add('ms_extract', `${metal} extraction`, X, 170, { n: p.extraction, ...tr(80, 1) })
  const st = add('ms_strip', `${metal} strip`, X * (2 + sc), 170, { n: p.strip, ...tr(80, 80) })
  const ot = add('storage_tank', 'Organic tank', X * (2 + sc / 2), 420, { circo: org })
  const sa = add('reagent', 'Strip acid', X * (1 + sc) + 20, 0, { flow: org / 4, conc: { [acid]: chloride ? 150 : 180 } })
  const raf = add('product', 'Raffinate', X, 420, {}), rich = add('product', `${metal} strip liquor`, X * (3 + sc), 170, {})
  if (p.from) streams.push({ id: newId('s'), name: 'Aqueous feed', from: p.from, to: ex })
  else go('Aqueous feed', add('feed', 'Aqueous feed', 0, 170, { flow: p.aqueous, conc: { [metal]: p.conc } }), 0, ex)
  if (sc) {
    const sb = add('ms_scrub', `${metal} scrub`, X * 2, 170, { n: p.scrub, ...tr(2, 60) }), sl = add('reagent', 'Scrub liquor', X + 20, 0, { flow: org / 20, conc: { [acid]: chloride ? 20 : 15 } })
    go('Loaded organic', ex, 0, sb); go('Scrubbed organic', sb, 0, st); go('Scrub liquor', sl, 0, sb); go('Used scrub liquor', sb, 1, ex)
  } else go('Loaded organic', ex, 0, st)
  go('Strip acid', sa, 0, st); go('Stripped organic', st, 0, ot); go('Barren organic', ot, 0, ex); go('Raffinate', ex, 1, raf); go('Strip liquor', st, 1, rich)
  // A product that only took this stream is no longer needed
  const cut = p.from && fs.streams.find((s) => s.from?.unit === p.from!.unit && s.from.port === p.from!.port), gone = cut?.to && fs.units.find((u) => u.id === cut.to)?.type === 'product' && !fs.streams.some((s) => s !== cut && s.to === cut.to) ? cut.to : ''
  const old = fs.units.filter((u) => u.id !== gone).map((u) => ({ ...u, splits: u.splits.map((s) => ({ ...s, comps: { ...zero, ...s.comps } })), ...(u.feed ? { feed: { ...u.feed, conc: { ...zero, ...u.feed.conc }, addMass: { ...zero, ...u.feed.addMass } } } : {}) }))
  return { fs: { ...fs, components, units: [...old, ...units], streams: [...fs.streams.filter((s) => !(p.from && s.from?.unit === p.from.unit && s.from.port === p.from.port)), ...streams] }, units: units.map((u) => u.id) }
}
