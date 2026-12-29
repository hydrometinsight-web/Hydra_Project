// The pH chemistry applied to liquors of the mass balance.
import { METALS_AQ, acidFor, equilibrium, feedBase, feedPH, type PhInput } from './aqueous'
import { mix, type Phases } from './balance'
import type { BalanceResult, Flowsheet, Unit } from './flowsheet'
import { BASES, acidOf } from './unitPars'

const ID: Record<string, string> = Object.fromEntries(METALS_AQ.map((m) => [m.el, m.id]))
export type BlockLiquor = { p: PhInput; aq: number; acid?: string; other: string[]; hasIron: boolean }
/** A liquor of the balance as input for the pH chemistry; undefined when it holds nothing it can work with. */
export function liquorOf(ph: Phases | undefined, components: string[], fe2 = false, tempC = 25): BlockLiquor | undefined {
  if (!ph || !(ph.aq > 0)) return undefined
  const acid = acidOf(components), gl = (c: string) => { const i = components.indexOf(c); return i < 0 ? 0 : ph.m.aq[i] / ph.aq }
  const metals: PhInput['metals'] = [], other: string[] = []
  let fed = 0, s = 0
  for (const c of components) {
    const t = c.trim().replace(/\+$/, ''), v = gl(c)
    if (!(v > 0) || c === acid) continue
    if (BASES[t]) fed += (v * BASES[t].z) / BASES[t].M
    else if (t === 'NaHS') s += (v * 32.06) / 56.063
    else if (t === 'Na2S') { s += (v * 32.06) / 78.045; fed += v / 78.045 }
    else if (ID[t]) metals.push({ id: t === 'Fe' ? (fe2 ? 'Fe2' : 'Fe3') : ID[t], gl: v })
    else if (t !== 'Na' && t !== 'SO4' && t !== 'Cl') other.push(c)
  }
  if (!metals.length && !acid) return undefined
  return { aq: ph.aq, acid, other, hasIron: metals.some((m) => m.id.startsWith('Fe')), p: { medium: acid === 'HCl' ? 'chloride' : 'sulfate', metals, acidGL: acid ? gl(acid) : 0, naGL: gl('Na') || gl('Na+'), tempC: Math.min(95, Math.max(5, tempC)), aged: false, alkali: 'NaOH', sulfide: 'NaHS', sGL: s, fed } }
}
/** Everything that flows into a unit, as one liquor. */
export function inletOf(fs: Flowsheet, r: BalanceResult, u: Unit, fe2 = false): BlockLiquor | undefined {
  const list = fs.streams.filter((s) => s.to === u.id).flatMap((s) => { const p = r.streams[s.id]?.ph; return p ? [p] : [] })
  if (!list.length) return undefined
  return liquorOf(mix(list, fs.components.length), fs.components, fe2)
}
/** pH of a liquor as it is, solids left out. */
export function pHOf(ph: Phases | undefined, components: string[]): number | undefined {
  const q = liquorOf(ph, components); if (!q || !q.acid || !/^(H2SO4|HCl)$/.test(q.acid)) return undefined
  if (!q.p.fed && !q.p.sGL) return feedPH(q.p)
  const b = feedBase(q.p, q.p.acidGL, true); let lo = -1.5, hi = 14
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (equilibrium(b.st, m).toth > b.tIn) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** Free acid, g/L, that gives this liquor a pH; 0 when that pH lies above what its metals allow without acid. */
export function acidAt(ph: Phases | undefined, components: string[], pH: number): number | undefined {
  const q = liquorOf(ph, components)
  return q?.acid && /^(H2SO4|HCl)$/.test(q.acid) ? acidFor({ ...q.p, fed: 0, sGL: 0 }, pH) : undefined
}
