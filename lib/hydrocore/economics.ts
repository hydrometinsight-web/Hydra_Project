// Project economics by estimate class. Pure functions, money in millions of the chosen currency unless a name says otherwise.
// Classes and accuracy after AACE International RP 47R-11 (mining and mineral processing) and 18R-97 (process plants);
// study levels, operating cost accuracy and price basis after the CIM leading practice guidelines for mineral processing (2022).

export type ClassNo = 5 | 4 | 3 | 2 | 1
export type ClassDef = { no: ClassNo; study: string; short: string; use: string; defined: string; low: [number, number]; high: [number, number]; opex: number; contingency: number; method: string }
/** low and high: the widest and the narrowest accuracy, %, after contingency. */
export const CLASSES: ClassDef[] = [
  { no: 5, study: 'Scoping study', short: 'Scoping', use: 'Is the idea worth more work?', defined: '0 to 2%', low: [-50, -20], high: [100, 30], opex: 35, contingency: 35, method: 'Scaled from the cost of a known plant' },
  { no: 4, study: 'Pre-feasibility study', short: 'Pre-feasibility', use: 'Which option is best, and does it hold?', defined: '1 to 15%', low: [-30, -15], high: [50, 20], opex: 25, contingency: 25, method: 'Equipment list with factors' },
  { no: 3, study: 'Feasibility study, bankable', short: 'Feasibility', use: 'Can it be approved and financed?', defined: '10 to 40%', low: [-20, -10], high: [30, 10], opex: 15, contingency: 15, method: 'Quoted equipment, quantities for the main disciplines' },
  { no: 2, study: 'Control estimate', short: 'Control', use: 'What do we hold the contractors to?', defined: '30 to 75%', low: [-15, -5], high: [20, 5], opex: 10, contingency: 10, method: 'Firm prices and measured quantities' },
  { no: 1, study: 'Definitive estimate', short: 'Definitive', use: 'Does the bid or a change hold up?', defined: '65 to 100%', low: [-10, -3], high: [15, 3], opex: 10, contingency: 5, method: 'Contracts and complete take-off' },
]
export const classOf = (n: number) => CLASSES.find((c) => c.no === n) ?? CLASSES[0]

export type Basis = 'factor' | 'database' | 'budget' | 'firm'
export const BASES_: [Basis, string][] = [['factor', 'Factor or guess'], ['database', 'Database, past job'], ['budget', 'Budget quote'], ['firm', 'Firm quote, contract']]
const RANK: Record<string, number> = { factor: 0, database: 1, budget: 2, firm: 3 }

export type Equip = { name: string; n: number; price: number; basis: string } // price each, thousands
/** A cost line: % of the delivered equipment, or an amount in millions once it is known. */
export type CostLine = { id: string; name: string; group: 'direct' | 'indirect'; pct: number; own: boolean; amount: number; basis: string }
/** Solid and fluid plant, % of delivered equipment (Peters, Timmerhaus and West). */
export const LINES: CostLine[] = ([
  ['inst', 'Equipment installation', 'direct', 39], ['ctrl', 'Instruments and controls', 'direct', 26], ['pipe', 'Piping', 'direct', 31], ['elec', 'Electrical', 'direct', 10], ['bldg', 'Buildings', 'direct', 29], ['yard', 'Earthworks and yard', 'direct', 12], ['util', 'Utilities and services', 'direct', 55],
  ['eng', 'Engineering and supervision', 'indirect', 32], ['cons', 'Construction expenses', 'indirect', 34], ['legal', 'Legal and permits', 'indirect', 4], ['fee', 'Contractor fee', 'indirect', 19],
] as [string, string, 'direct' | 'indirect', number][]).map(([id, name, group, pct]) => ({ id, name, group, pct, own: false, amount: 0, basis: 'factor' }))

export type Product = { name: string; tpy: number; price: number; pay: number } // t/y at full rate, per t, % paid
export type OpLine = { name: string; kind: string; use: number; price: number; unit?: string } // per t of feed: use × price; per year: amount in millions = use
export type EconInput = {
  cls: ClassNo; cur: string
  feedTpy: number; feedCost: number // per t, below zero when you are paid to take it
  products: Product[]; opex: OpLine[]; people: number; perPerson: number; maint: number; ga: number // maint: % of direct capital a year; ga: millions a year
  method: 'scale' | 'equipment'
  ref: { cost: number; cap: number; exp: number; i0: number; i1: number; loc: number }
  equipment: Equip[]; freight: number; lines: CostLine[]; owner: number; contingency: number
  build: number; life: number; ramp: number[]; sustain: number; closure: number; wcMonths: number; royalty: number; tax: number; depr: number; rate: number
}

export type Capex = { equipment: number; delivered: number; direct: number; indirect: number; owner: number; base: number; contingency: number; total: number; lines: { id: string; name: string; group: string; cost: number; basis: string }[]; priced: Record<string, number>; missing: number }
export function capex(p: EconInput): Capex {
  const cont = p.contingency / 100, none = { equipment: 0, delivered: 0, direct: 0, indirect: 0, owner: 0, lines: [], priced: {}, missing: 0 }
  if (p.method === 'scale') {
    const r = p.ref, base = r.cap > 0 && r.i0 > 0 ? r.cost * (p.feedTpy / r.cap) ** r.exp * (r.i1 / r.i0) * r.loc : 0
    // Direct cost only serves the maintenance allowance; about 70% of a plant
    return { ...none, direct: base * 0.7, base, contingency: base * cont, total: base * (1 + cont), priced: { factor: base } }
  }
  const eq = p.equipment.reduce((a, e) => a + e.n * e.price, 0) / 1000, delivered = eq * (1 + p.freight / 100)
  const lines = [{ id: 'eq', name: 'Equipment, delivered', group: 'direct', cost: delivered, basis: '' }, ...p.lines.map((l) => ({ id: l.id, name: l.name, group: l.group, cost: l.own ? l.amount : (delivered * l.pct) / 100, basis: l.own ? l.basis : 'factor' }))]
  const sum = (g: string) => lines.filter((l) => l.group === g).reduce((a, l) => a + l.cost, 0), direct = sum('direct'), indirect = sum('indirect'), owner = ((direct + indirect) * p.owner) / 100, base = direct + indirect + owner
  const priced: Record<string, number> = {}
  for (const e of p.equipment) priced[e.basis] = (priced[e.basis] ?? 0) + (e.n * e.price) / 1000
  return { equipment: eq, delivered, direct, indirect, owner, base, contingency: base * cont, total: base * (1 + cont), lines, priced, missing: p.equipment.filter((e) => !(e.price > 0) && e.n > 0).length }
}

export type Opex = { items: { name: string; cost: number }[]; variable: number; fixed: number; total: number }
/** Yearly operating cost at full rate, millions; the feed is part of it. */
export function opexOf(p: EconInput, c: Capex): Opex {
  const t = p.feedTpy / 1e6, items: { name: string; cost: number; fix: boolean }[] = []
  if (p.feedCost) items.push({ name: 'Feed material', cost: t * p.feedCost, fix: false })
  for (const o of p.opex) items.push(o.kind === 'year' ? { name: o.name, cost: o.use, fix: true } : { name: o.name, cost: t * o.use * o.price, fix: false })
  items.push({ name: 'People', cost: (p.people * p.perPerson) / 1000, fix: true }, { name: 'Maintenance', cost: (c.direct * p.maint) / 100, fix: true }, { name: 'General and administration', cost: p.ga, fix: true })
  const s = (f: boolean) => items.filter((i) => i.fix === f).reduce((a, i) => a + i.cost, 0)
  return { items: items.filter((i) => i.cost), variable: s(false), fixed: s(true), total: s(false) + s(true) }
}
export const revenueOf = (p: EconInput) => p.products.reduce((a, x) => a + (x.tpy * x.price * x.pay) / 100, 0) / 1e6

export type Year = { y: number; rate: number; revenue: number; opex: number; royalty: number; capital: number; working: number; tax: number; net: number; cum: number; disc: number }
export type Shock = { capex?: number; price?: number; opex?: number; output?: number; feed?: number } // multipliers
export type Cash = { years: Year[]; npv: number; npvPre: number; irr: number | null; irrPre: number | null; payback: number | null; unit: number }

const npvAt = (r: number, f: number[]) => f.reduce((a, v, i) => a + v / (1 + r) ** i, 0)
/** Rate at which the flows are worth nothing; null when they never turn positive or never were negative. */
export function irr(f: number[]): number | null {
  if (!f.some((v) => v < 0) || !f.some((v) => v > 0)) return null
  let lo = -0.95, hi = 0.1
  if (npvAt(lo, f) < 0) return null
  while (npvAt(hi, f) > 0) { hi *= 2; if (hi > 1e4) return null }
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (npvAt(m, f) > 0) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** Yearly cash flow in constant money. Capital is spent evenly over the building years; losses are carried forward against tax. */
export function cashFlow(p: EconInput, s: Shock = {}): Cash {
  const c = capex(p), o = opexOf(p, c), cap = c.total * (s.capex ?? 1), rev = revenueOf(p) * (s.price ?? 1) * (s.output ?? 1), feed = (p.feedTpy * p.feedCost) / 1e6
  const build = Math.max(1, Math.round(p.build)), life = Math.max(1, Math.round(p.life)), depr = Math.max(1, Math.round(p.depr)), wc = ((o.total * (s.opex ?? 1)) / 12) * p.wcMonths
  const years: Year[] = [], pre: number[] = [], net: number[] = []
  let loss = 0, cum = 0, wcNow = 0, dcost = 0, dout = 0
  const d = (i: number) => (1 + p.rate / 100) ** -i
  for (let y = 0; y < build + life; y++) {
    const op = y - build, on = op >= 0, rate = on ? Math.min(1, (p.ramp[op] ?? 100) / 100) : 0, last = op === life - 1
    const revenue = rev * rate, opex = on ? (feed * (s.feed ?? 1) + (o.variable - feed) * (s.opex ?? 1)) * rate + o.fixed * (s.opex ?? 1) : 0, royalty = (revenue * p.royalty) / 100
    const capital = on ? (op > 0 && !last ? (cap * p.sustain) / 100 : 0) + (last ? (cap * p.closure) / 100 : 0) : cap / build
    const want = on && !last ? wc * rate : 0, working = want - wcNow; wcNow = want
    // Sustaining capital and closure are written off in their own year
    const dep = on && op < depr ? cap / depr : 0, base = on ? revenue - opex - royalty - dep - capital : 0, taxable = base - loss
    loss = on ? Math.max(0, -taxable) : 0
    const tax = on ? (Math.max(0, taxable) * p.tax) / 100 : 0, before = revenue - opex - royalty - capital - working, n = before - tax
    cum += n; pre.push(before); net.push(n)
    dcost += (opex + royalty + capital + working + tax) * d(y); dout += revenue * d(y)
    years.push({ y: y + 1, rate, revenue, opex, royalty, capital, working, tax, net: n, cum, disc: n * d(y) })
  }
  // Payback from the first year of production
  let payback: number | null = null
  for (let i = build; i < years.length; i++) if (years[i].cum >= 0 && (i === 0 || years[i - 1].cum < 0)) { payback = i - build + (years[i].net > 0 ? 1 - years[i].cum / years[i].net : 1); break }
  return { years, npv: npvAt(p.rate / 100, net), npvPre: npvAt(p.rate / 100, pre), irr: irr(net), irrPre: irr(pre), payback, unit: dout > 0 ? dcost / dout : NaN }
}

/** How sure each input is, from the class. Prices and output are the user's. */
export type Spread = { price: number; output: number }
export type Bar = { key: string; name: string; lowText: string; highText: string; low: number; high: number }
export function tornado(p: EconInput, cls: ClassDef, s: Spread): Bar[] {
  const v = (x: Shock) => cashFlow(p, x).npv, lo = 1 + cls.low[0] / 100, hi = 1 + cls.high[0] / 100, o = cls.opex / 100, pr = s.price / 100, q = s.output / 100
  const bars: Bar[] = [
    { key: 'capex', name: 'Capital', lowText: `+${cls.high[0]}%`, highText: `${cls.low[0]}%`.replace('-', '−'), low: v({ capex: hi }), high: v({ capex: lo }) },
    { key: 'price', name: 'Product prices', lowText: `−${s.price}%`, highText: `+${s.price}%`, low: v({ price: 1 - pr }), high: v({ price: 1 + pr }) },
    { key: 'opex', name: 'Operating cost, feed apart', lowText: `+${cls.opex}%`, highText: `−${cls.opex}%`, low: v({ opex: 1 + o }), high: v({ opex: 1 - o }) },
    { key: 'output', name: 'Output, by recovery or grade', lowText: `−${s.output}%`, highText: `+${s.output}%`, low: v({ output: 1 - q }), high: v({ output: 1 + q }) },
  ]
  if (p.feedCost) { const a = v({ feed: 1 + pr }), b = v({ feed: 1 - pr }); bars.push({ key: 'feed', name: 'Feed price', lowText: `${p.feedCost > 0 ? '+' : '−'}${s.price}%`, highText: `${p.feedCost > 0 ? '−' : '+'}${s.price}%`, low: Math.min(a, b), high: Math.max(a, b) }) }
  return bars.sort((a, b) => b.high - b.low - (a.high - a.low))
}

export type Risk = { p10: number; p50: number; p90: number; positive: number; bins: { from: number; to: number; n: number }[]; n: number }
/** Thousands of cases with all inputs moving at once. The ends of the accuracy range are taken as P10 and P90, as AACE describes it. */
export function monteCarlo(p: EconInput, cls: ClassDef, s: Spread, n = 2000): Risk {
  let seed = 20261229
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
  // Two half bells around the estimate, so a long high side stays long
  const pick = (lo: number, hi: number) => { const z = norm(); return Math.max(0.05, 1 + (z < 0 ? -z * (lo / 100) : z * (hi / 100)) / 1.2816) }
  // The middle of the class: neither its best nor its worst range
  const mid = (a: [number, number]) => (a[0] + a[1]) / 2, out: number[] = []
  for (let i = 0; i < n; i++) out.push(cashFlow(p, { capex: pick(mid(cls.low), mid(cls.high)), price: pick(-s.price, s.price), opex: pick(-cls.opex, cls.opex), output: Math.min(1.15, pick(-s.output, s.output)), feed: p.feedCost ? pick(-s.price, s.price) : 1 }).npv)
  out.sort((a, b) => a - b)
  const q = (f: number) => out[Math.min(n - 1, Math.floor(f * n))], a = q(0.005), b = q(0.995), k = 24, w = (b - a) / k || 1
  return { p10: q(0.1), p50: q(0.5), p90: q(0.9), positive: out.filter((v) => v > 0).length / n, n, bins: Array.from({ length: k }, (_, i) => ({ from: a + i * w, to: a + (i + 1) * w, n: out.filter((v) => v >= a + i * w && v < a + (i + 1) * w).length })) }
}

/* ---------- Which class does the information support? ---------- */
export const STATUS = ['Not started', 'Started', 'Preliminary', 'Complete']
/** Status needed for class 5, 4, 3, 2, 1. A summary of ours, after AACE 47R-11 and the CIM guidelines. */
export const DELIVERABLES: { id: string; name: string; hint: string; need: [number, number, number, number, number] }[] = [
  { id: 'feed', name: 'Feed: resource or supply', hint: 'Reserves for a mine; signed supply for a recycler.', need: [1, 2, 3, 3, 3] },
  { id: 'test', name: 'Test work', hint: 'Started: bench. Preliminary: key steps piloted. Complete: variability and pilot.', need: [1, 2, 3, 3, 3] },
  { id: 'bfd', name: 'Block flow diagram', hint: '', need: [2, 3, 3, 3, 3] },
  { id: 'pfd', name: 'Process flow diagrams', hint: '', need: [0, 2, 3, 3, 3] },
  { id: 'mb', name: 'Mass and energy balance', hint: '', need: [1, 2, 3, 3, 3] },
  { id: 'eql', name: 'Equipment list, sized', hint: '', need: [0, 2, 3, 3, 3] },
  { id: 'pid', name: 'P&IDs', hint: 'Needed for the HAZOP.', need: [0, 1, 2, 3, 3] },
  { id: 'plot', name: 'Layout and plot plan', hint: '', need: [0, 1, 2, 3, 3] },
  { id: 'site', name: 'Site and ground survey', hint: '', need: [0, 1, 2, 3, 3] },
  { id: 'sld', name: 'Electrical single line diagrams', hint: '', need: [0, 1, 2, 3, 3] },
  { id: 'mto', name: 'Quantities of steel, concrete, pipe', hint: '', need: [0, 0, 2, 3, 3] },
  { id: 'plan', name: 'Execution plan and schedule', hint: '', need: [0, 1, 2, 3, 3] },
  { id: 'env', name: 'Environment and permits', hint: 'A feasibility study normally carries an impact assessment.', need: [0, 1, 2, 3, 3] },
  { id: 'sale', name: 'Product sales', hint: 'Market study, then letters of intent, then contracts.', need: [0, 1, 2, 3, 3] },
]
/** Share of the equipment value that has at least this price basis. Limits of this tool, not of a standard. */
const PRICE: Partial<Record<ClassNo, [Basis, number]>> = { 4: ['database', 0.7], 3: ['budget', 0.8], 2: ['firm', 0.8], 1: ['firm', 0.95] }
export const priceShare = (c: Capex, b: Basis) => { const all = Object.values(c.priced).reduce((a, v) => a + v, 0); return all > 0 ? Object.entries(c.priced).reduce((a, [k, v]) => a + (RANK[k] >= RANK[b] ? v : 0), 0) / all : 0 }

export type Gap = { text: string; id?: string }
/** What is missing for a class. */
export function gapsFor(no: ClassNo, status: Record<string, number>, p: EconInput, c: Capex): Gap[] {
  const i = 5 - no, out: Gap[] = DELIVERABLES.flatMap((d) => ((status[d.id] ?? 0) < d.need[i] ? [{ id: d.id, text: `${d.name}: ${STATUS[status[d.id] ?? 0].toLowerCase()}, needs ${STATUS[d.need[i]].toLowerCase()}` }] : []))
  if (no < 5 && p.method === 'scale') out.unshift({ text: 'Capital comes from an equipment list, not from scaling another plant' })
  const q = PRICE[no]
  if (q && p.method === 'equipment') { const s = priceShare(c, q[0]); if (s < q[1]) out.unshift({ text: `${Math.round(q[1] * 100)}% of the equipment value ${q[0] === 'firm' ? 'on firm quotes' : q[0] === 'budget' ? 'on budget quotes or better' : 'from a price database, past jobs or quotes'}; now ${Math.round(s * 100)}%` }) }
  if (no <= 3 && p.method === 'equipment') { const f = p.lines.filter((l) => l.group === 'direct' && !l.own); if (f.length) out.push({ text: `Own figures for ${f.length === p.lines.filter((l) => l.group === 'direct').length ? 'the direct costs' : f.map((l) => l.name.toLowerCase()).join(', ')}, in place of factors` }) }
  if (no < 5 && c.missing) out.unshift({ text: `${c.missing} ${c.missing === 1 ? 'piece of equipment has' : 'pieces of equipment have'} no price` })
  return out
}
/** Best class whose needs are all met; undefined when even a scoping study lacks something. */
export function supported(status: Record<string, number>, p: EconInput, c: Capex): ClassNo | undefined {
  let best: ClassNo | undefined
  for (const k of [5, 4, 3, 2, 1] as ClassNo[]) { if (gapsFor(k, status, p, c).length) break; best = k }
  return best
}
