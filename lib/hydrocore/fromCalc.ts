// Takes the result of a saved calculation over into the settings of a unit in the mass balance.
import { electrowinning, METALS } from './calcs'
import { acidDemand, ACID_MINERALS, type AcidRow } from './acid'
import type { Unit } from './flowsheet'

export type SavedCalc = { id: string; tool: string; name: string; data: Record<string, unknown> }
/** Tools whose results fit a unit. */
export const toolsFor = (u: Unit): string[] => (u.type === 'sx_extract' || u.type === 'sx_strip' ? ['sx-staging'] : u.type === 'thickener' ? ['ccd'] : u.type === 'leach' ? ['acid'] : u.type === 'ew' ? ['electrowinning'] : [])

const n = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d)
const round = (v: number) => Math.round(v * 1e4) / 1e4

/** The settings, and a line that says what was taken over; or why nothing fits. */
export function fromCalc(c: SavedCalc, u: Unit, components: string[]): { par?: Record<string, number>; text: string } {
  const d = c.data
  if (c.tool === 'sx-staging') {
    const k = (d.case ?? {}) as Record<string, unknown>, metal = String(k.metal ?? 'Cu'), feed = n(k.feed, 3), raff = n(k.raff, 0.3), oa = n(k.oa, 0.4), barren = n(k.barren, 1)
    if (!components.includes(metal)) return { text: `This calculation is for ${metal}, which is not a component of this flowsheet.` }
    if (!(feed > raff) || !(oa > 0)) return { text: 'This calculation has no valid feed and raffinate.' }
    const loaded = barren + (feed - raff) / oa
    const v = u.type === 'sx_extract' ? ((feed - raff) / feed) * 100 : ((loaded - barren) / loaded) * 100
    return { par: { n: 1, [`tr:${metal}`]: round(v) }, text: u.type === 'sx_extract' ? `${metal} extraction ${round(v)}%, from ${feed} to ${raff} g/L. The calculation uses O/A ${oa}: set the organic flow to match.` : `${metal} stripping ${round(v)}%, from ${round(loaded)} to ${barren} g/L in the organic.` }
  }
  if (c.tool === 'ccd') return { par: { n: Math.min(12, Math.max(1, Math.round(n(d.n, 5)))), s1: n(d.ufCw, 50), mix: n(d.mix, 95) }, text: `${n(d.n, 5)} thickeners, ${n(d.ufCw, 50)}% solids in the underflow, ${n(d.mix, 95)}% mixing. The calculation uses a wash ratio of ${n(d.wr, 2)}: set the wash feed to match.` }
  if (c.tool === 'acid') {
    const rows = (Array.isArray(d.rows) ? d.rows : []).filter((r): r is AcidRow => !!r && ACID_MINERALS.some((m) => m.key === (r as AcidRow).key))
    if (!rows.length) return { text: 'This calculation holds no minerals. Open it and enter the mineralogy first.' }
    const g = acidDemand({ rows, liquorPerT: 0, freeAcid: 0, credit: 0, strength: 100, oreTh: 0, availability: 0, price: 0 }).gangue
    return { par: { gang: round(g) }, text: `Acid used by gangue ${round(g)} kg/t. The acid for the metals follows from their extraction.` }
  }
  if (c.tool === 'electrowinning') {
    const metal = String(d.metal ?? 'Cu')
    if (!METALS[metal]) return { text: 'This metal is not known.' }
    const r = electrowinning({ metal, currentA: n(d.currentA, 30000), cells: n(d.cells, 100), ce: n(d.ce, 92), voltage: n(d.voltage, 2), hoursPerDay: n(d.hours, 24) })
    const kwh = r.kWhPerT
    return isFinite(kwh) ? { par: { kwh: round(kwh) }, text: `Power ${Math.round(kwh)} kWh/t ${metal}, at ${n(d.voltage, 2)} V and ${n(d.ce, 92)}% current efficiency.` } : { text: 'No power figure in this calculation.' }
  }
  return { text: 'Nothing in this calculation fits this unit.' }
}
