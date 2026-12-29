// Neutralisation and precipitation of a flowing liquor, on top of the equilibrium in aqueous.ts. Pure functions.
import { ALKALI, SULFIDES, atPH, feedBase, feedPH, march, metalOf, pH2S, METALS_AQ, type PhInput, type Point } from './aqueous'

export const PH_FROM = 0.5, PH_TO = 12
export type Curve = { pH: number[]; eq: number[]; out: Record<string, number[]>; feedPH: number }
/** Share of each metal that has left the liquor, and the alkali used, over the pH range. */
export function phCurve(p: PhInput, step = 0.1): Curve {
  const b = feedBase(p, p.acidGL, true), n = Math.round((PH_TO - PH_FROM) / step) + 1, c: Curve = { pH: [], eq: [], out: {}, feedPH: feedPH(p) }, m = march()
  const ids = METALS_AQ.filter((d) => b.st.tot[d.id] > 0).map((d) => d.id)
  for (const id of ids) c.out[id] = []
  for (let i = 0; i < n; i++) { const pH = PH_FROM + i * step, r = atPH(b, pH, m); c.pH.push(pH); c.eq.push(r.eq); for (const id of ids) c.out[id].push(gone(r, id, b.st.tot[id])) }
  return c
}
/** % of what the feed holds that is now solid; calcium from the reagent is not counted. */
const gone = (r: Point, id: string, fed: number) => { const x = r.rows.find((q) => q.id === id); return x ? Math.min(100, Math.max(0, (1 - (x.aq * r.vol) / fed) * 100)) : 0 }

/** First pH at which a metal has lost a share, by interpolation; undefined when it never does. */
export function reach(c: Curve, id: string, pct: number): number | undefined {
  const y = c.out[id]; if (!y) return undefined
  for (let i = 0; i < y.length; i++) if (y[i] >= pct) return i === 0 ? c.pH[0] : c.pH[i - 1] + ((pct - y[i - 1]) / (y[i] - y[i - 1])) * (c.pH[i] - c.pH[i - 1])
  return undefined
}

export type Goal = 'keep' | 'remove'
export type Window = { from: number; to: number; ok: boolean; late?: string; first?: string; best: number }
/** pH range in which the metals to remove are out and the metals to keep are still in solution. */
export function window_(c: Curve, goals: Record<string, Goal>, out: number, loss: number): Window | null {
  const rm = Object.keys(c.out).filter((k) => goals[k] === 'remove'), kp = Object.keys(c.out).filter((k) => goals[k] === 'keep')
  if (!rm.length) return null
  let from = 0, late: string | undefined, to = PH_TO, first: string | undefined
  for (const k of rm) { const v = reach(c, k, out) ?? Infinity; if (v > from) { from = v; late = k } }
  for (const k of kp) { const v = reach(c, k, loss) ?? Infinity; if (v < to) { to = v; first = k } }
  const ok = from < to
  return { from, to, ok, late, first, best: Math.round((ok ? Math.min(from + 0.2, (from + to) / 2) : Math.max(PH_FROM, Math.min(to, PH_TO))) * 10) / 10 }
}

export type Flow = { flow: number; pH: number; purity: number; util: number }
export type SolidOut = { id: string; label: string; el?: string; kgH: number }
export type Treated = {
  point: Point; feedPH: number; needsAcid: number // kg/h of acid when the pH lies below that of the feed
  pureKgH: number; fedKgH: number; deadKgH: number; co2KgH: number; waterM3h: number; outM3h: number
  metals: { id: string; inGL: number; outGL: number; pct: number; solid: string; kgH: number }[]
  solids: SolidOut[]; solidsKgH: number; gypsum: number
  split: { acid: number; metals: { id: string; eq: number }[]; rest: number; total: number } // eq per L of feed
  sulfideKgH: number; h2sBar: number; h2sLost: number
}
/** One tank: the feed taken to a pH, with its reagents and solids. */
export function treat(p: PhInput, f: Flow): Treated {
  const b = feedBase(p, p.acidGL, true), r = atPH(b, f.pH), al = ALKALI.find((a) => a.id === p.alkali) ?? ALKALI[0], su = SULFIDES.find((x) => x.id === p.sulfide) ?? SULFIDES[0]
  const pureKgH = (Math.max(0, r.eq) / al.eq) * al.M * f.flow, fedKgH = pureKgH / (f.purity / 100) / (f.util / 100), per = f.flow * r.vol
  const by: Record<string, SolidOut> = {}
  for (const row of r.rows) for (const [id, mol] of Object.entries(row.ppt)) {
    const d = metalOf(row.id)!, x = [d.fresh, d.aged, d.sulfide, d.sulfate].find((s) => s?.id === id)!
    const kgH = mol * x.M * per
    if (kgH > 1e-9) by[id] = { id, label: x.label, el: d.id, kgH: (by[id]?.kgH ?? 0) + kgH }
  }
  const metals = Object.entries(b.st.tot).map(([id, mol]) => {
    const d = metalOf(id)!, row = r.rows.find((q) => q.id === id)!, pct = gone(r, id, mol), main = Object.entries(row.ppt).sort((x, y) => y[1] - x[1])[0]
    return { id, inGL: mol * d.M, outGL: row.aq * d.M, pct, solid: pct > 0.05 && main ? main[0] : '', kgH: mol * d.M * f.flow * (pct / 100) }
  })
  // Where the alkali goes: the free acid, then each metal by the hydrogen ions its solid sets free
  const eqs = r.rows.map((row) => { const d = metalOf(row.id)!; return { id: row.id, eq: Object.entries(row.ppt).reduce((a, [id, mol]) => a + mol * r.vol * ([d.fresh, d.aged, d.sulfide, d.sulfate].find((s) => s?.id === id)?.nH ?? 0), 0) } }).filter((x) => x.eq > 1e-9)
  const total = Math.max(0, r.eq), acid = Math.min(total, Math.max(0, b.tIn - (r.H + r.hso4) * r.vol)), used = eqs.reduce((a, x) => a + x.eq, 0)
  const solids = Object.values(by).sort((x, y) => y.kgH - x.kgH), dead = fedKgH - pureKgH
  const water = Math.max(0, r.eq) * b.water * f.flow
  return {
    point: r, feedPH: feedPH(p), needsAcid: r.eq < 0 ? -r.eq * (p.medium === 'sulfate' ? 49.04 : 36.461) * f.flow : 0,
    pureKgH, fedKgH, deadKgH: dead, co2KgH: (pureKgH / al.M) * al.co2 * 44.009, waterM3h: water, outM3h: f.flow + water,
    metals, solids, solidsKgH: solids.reduce((a, x) => a + x.kgH, 0) + dead, gypsum: by.Gypsum?.kgH ?? 0,
    split: { acid, metals: eqs, rest: Math.max(0, total - acid - used), total },
    sulfideKgH: (Math.max(0, p.sGL) / 32.06) * su.M * f.flow, h2sBar: pH2S(r.h2s), h2sLost: (r.h2s + r.hs) * 32.06 * r.vol,
  }
}
/** Sulfur that turns the metals to remove into sulfides, g/L of feed. */
export const sulfurFor = (p: PhInput, goals: Record<string, Goal>) => p.metals.reduce((a, m) => { const d = metalOf(m.id); return a + (d?.sulfide && goals[m.id] === 'remove' ? (m.gl / d.M) * 32.06 : 0) }, 0)
/** Share of each metal out of solution against the sulfide dose, at one pH. */
export function doseCurve(p: PhInput, pH: number, full: number, top = 2, n = 60) {
  const out: Record<string, number[]> = {}, x: number[] = []
  for (let i = 0; i <= n; i++) {
    const d = (top * i) / n, b = feedBase({ ...p, sGL: full * d }, p.acidGL, true), r = atPH(b, pH)
    x.push(d)
    for (const id of Object.keys(b.st.tot)) (out[id] ??= []).push(gone(r, id, b.st.tot[id]))
  }
  return { x, out }
}

/** The result as settings of a precipitation block in the mass balance, for the components it follows. */
export function toBlock(t: Treated, components: string[]): { par: Record<string, number>; used: string[]; missing: string[] } {
  const par: Record<string, number> = {}, used: string[] = [], missing: string[] = [], round = (v: number) => Math.round(v * 1e4) / 1e4
  const el: Record<string, { kg: number; fed: number }> = {}
  for (const m of t.metals) { const e = metalOf(m.id)!.el, q = (el[e] ??= { kg: 0, fed: 0 }); q.kg += m.kgH; q.fed += m.inGL }
  const f = t.metals.length ? t.outM3h - t.waterM3h : 0
  let kg = 0, eq = 0
  for (const [e, q] of Object.entries(el)) { const c = components.find((x) => x.trim() === e); if (!c) { missing.push(e); continue } par[`pr:${c}`] = q.fed > 0 ? round((q.kg / (q.fed * f)) * 100) : 0; kg += q.kg; used.push(c) }
  for (const m of t.metals) if (components.some((x) => x.trim() === metalOf(m.id)!.el)) { const s = t.split.metals.find((x) => x.id === m.id); eq += s ? s.eq * f : 0 }
  const solids = t.solids.filter((s) => s.id !== 'Gypsum' && s.el && used.includes(metalOf(s.el)!.el)).reduce((a, s) => a + s.kgH, 0)
  if (kg > 1e-9) { par.kf = round(solids / kg); par.ac = -round((eq * (t.point.so4 + t.point.hso4 > 0 ? 49.04 : 36.461)) / kg) }
  return { par, used, missing }
}
