// Conditions a leach tank is kept at: solids at the start, total chloride or sulfate, free acid and oxidant.
// Each one is met by changing the flow of one feed, so the mass balance stays an ordinary one.
import { solveBalance, type BalanceResult, type Feed, type Flowsheet, type Unit } from './flowsheet'
import { strengthOf } from './goals'
import { acidOf, anionName, eqPerKg, saltOf } from './unitPars'
import type { LeachInfo } from './balance'

export type AimKind = 'solids' | 'ion' | 'acid' | 'ox'
export type SolidsAs = 'pct' | 'ls' | 'gl'
/** How each figure can be given. solids: wt %, m³/t, g/L. ion: g/L or mol/L at the start, g/L at the end. acid: kg/t of solids, g/L free at the end, times the use. ox: kg/t, times the need. */
export const WAYS = { solids: ['pct', 'ls', 'gl'], ion: ['gls', 'mol', 'gl'], acid: ['kgt', 'gl', 'need'], ox: ['kgt', 'need'] } as const
export type AimAs = (typeof WAYS)[AimKind][number]
/** Without `as`: what the figure meant before there was a choice. */
const PLAIN: Record<AimKind, AimAs> = { solids: 'pct', ion: 'gl', acid: 'gl', ox: 'need' }
export const wayOf = (kind: AimKind, a?: Pick<Aim, 'as'>): AimAs => a?.as ?? PLAIN[kind]
/** v: the figure to hold; by: the feed whose flow changes; as: how the figure is given. */
export type Aim = { v: number; by: string; as?: AimAs }
export type Aims = Partial<Record<AimKind, Aim>>
export const AIM_KINDS: AimKind[] = ['solids', 'ion', 'acid', 'ox']

/** Leach tanks that are filled with slurry; heaps, vats and wellfields are not. */
export const isLeachTank = (u: Pick<Unit, 'type' | 'equip'>) => u.type === 'leach' && !/^(heap_leach|vat_leach|isr)$/.test(u.equip ?? '')

/** Ready solutions of salts that bring chloride: g/L of each ion, from the usual strength and density. */
export const SALTS: { label: string; set: Record<string, number> }[] = [
  { label: 'NaCl 26%', set: { Na: 122, Cl: 189 } }, { label: 'CaCl2 35%', set: { Ca: 169, Cl: 300 } }, { label: 'AlCl3 28%', set: { Al: 72.5, Cl: 286 } }, { label: 'FeCl3 40%', set: { Fe: 196, Cl: 372 } },
]

/** The ion that a chloride or sulfate leach works with: that of the acid. */
export function leachIon(components: string[]): string | undefined {
  const a = acidOf(components), ion = a === 'HCl' ? 'Cl' : a === 'H2SO4' ? 'SO4' : undefined
  return ion ? components.find((c) => anionName(c) === ion) ?? ion : components.find((c) => /^(Cl|SO4)$/.test(anionName(c) ?? ''))
}
export const ionM = (components: string[]) => (anionName(leachIon(components) ?? '') === 'SO4' ? 96.06 : 35.45)
/** g/L of that ion in a feed or liquor, the part held by the acid included. */
export function ionOf(conc: (c: string) => number, components: string[]): number {
  const ion = leachIon(components), a = acidOf(components), s = saltOf(components, a), per = s?.per ?? (a === 'HCl' ? 35.45 / 36.461 : a === 'H2SO4' ? 96.06 / 98.079 : 0)
  return (ion && components.includes(ion) ? conc(ion) : 0) + (a ? conc(a) * per : 0)
}

/** Metals below hydrogen: acid alone does not dissolve them, they need an oxidant. */
export const NOBLE = ['Cu', 'Ag', 'Au', 'Pd', 'Pt', 'Rh', 'Bi', 'Sb', 'As', 'Te', 'Hg']
const elem = (c: string) => /^[A-Z][a-z]?/.exec(c.trim())?.[0] ?? ''
export const isNoble = (c: string) => NOBLE.includes(elem(c)) && eqPerKg(c) > 0
/** kg/h of H2O2 that the noble metals need when they are metal, by charge. */
export const h2o2For = (l: LeachInfo, components: string[]) => (components.reduce((a, c, i) => a + (isNoble(c) ? l.gone[i] * eqPerKg(c) : 0), 0) * 34.015) / 2000

/** Solids at the start in the way they were asked for. rho: t/m³ of the liquor. */
export function solidsAs(l: LeachInfo, as: SolidsAs, rho: number): number | undefined {
  if (!(l.inn.sol > 0)) return undefined
  if (as === 'pct') return (100 * l.inn.sol) / (l.inn.sol + l.inn.aq * rho * 1000)
  return l.inn.aq > 0 ? (as === 'ls' ? (l.inn.aq * 1000) / l.inn.sol : l.inn.sol / l.inn.aq) : undefined
}
/** m³ of liquor for one tonne of solids. */
const liquorFor = (v: number, as: SolidsAs, rho: number) => (as === 'pct' ? (v > 0 ? (100 - v) / v / rho : Infinity) : as === 'ls' ? v : v > 0 ? 1000 / v : Infinity)

/** What a condition is now; undefined when it cannot be told. */
export function aimNow(kind: AimKind, l: LeachInfo | undefined, components: string[], as: AimAs, rho: number): number | undefined {
  if (!l) return undefined
  if (kind === 'solids') return solidsAs(l, as as SolidsAs, rho)
  const kg = (c?: string) => l.inn.m[components.indexOf(c ?? '')] ?? 0, part = (x: number, y: number) => (y > 0 ? x / y : undefined)
  if (kind === 'ox') return as === 'kgt' ? part(kg('H2O2') * 1000, l.inn.sol) : part(kg('H2O2'), h2o2For(l, components))
  if (kind === 'acid' && as !== 'gl') return as === 'kgt' ? part(kg(acidOf(components)) * 1000, l.inn.sol) : part(kg(acidOf(components)), l.acid.metals + l.acid.gangue)
  if (kind === 'ion' && as !== 'gl') return l.inn.aq > 0 ? ionOf((c) => kg(c) / l.inn.aq, components) / (as === 'mol' ? ionM(components) : 1) : undefined
  if (!(l.out.aq > 0)) return undefined
  const gl = (c: string) => { const i = components.indexOf(c); return i < 0 ? 0 : l.out.m[i] / l.out.aq }
  if (kind === 'ion') return ionOf(gl, components)
  const a = acidOf(components)
  return a ? gl(a) : undefined
}
/** How much 1 m³ of a feed moves the condition, in the unit of `off`; above zero when the feed can meet it. */
function pull(kind: AimKind, f: Feed, aim: Aim, components: string[], rho: number): number {
  if (f.liquid === 'org' || f.gas !== undefined) return 0
  if (kind === 'solids') return 1
  if (kind === 'ox') return f.conc.H2O2 ?? 0
  if (kind === 'acid' && wayOf(kind, aim) !== 'gl') return f.conc[acidOf(components) ?? ''] ?? 0
  return kind === 'ion' ? ionOf((c) => f.conc[c] ?? 0, components) - aim.v * (aim.as === 'mol' ? ionM(components) : 1) : strengthOf(f, components) - aim.v
}
/** Too much of it, in m³ of liquor or kg/h: close to a straight line in the flows. */
function off(kind: AimKind, aim: Aim, l: LeachInfo, components: string[], rho: number): number {
  if (kind === 'solids') return l.inn.aq - (l.inn.sol / 1000) * liquorFor(aim.v, (aim.as ?? 'pct') as SolidsAs, rho)
  const as = wayOf(kind, aim), kg = (c?: string) => l.inn.m[components.indexOf(c ?? '')] ?? 0, acid = kg(acidOf(components)), t = l.inn.sol / 1000
  if (kind === 'ox') return kg('H2O2') - aim.v * (as === 'kgt' ? t : h2o2For(l, components))
  if (kind === 'acid' && as !== 'gl') return acid - aim.v * (as === 'kgt' ? t : l.acid.metals + l.acid.gangue)
  if (kind === 'ion' && as !== 'gl') return ((aimNow(kind, l, components, as, rho) ?? 0) - aim.v) * (as === 'mol' ? ionM(components) : 1) * l.inn.aq
  return ((aimNow(kind, l, components, 'gl', rho) ?? 0) - aim.v) * l.out.aq - (kind === 'acid' ? l.acid.short : 0)
}

/** Feeds whose flow reaches the tank: connected to it, or by way of tanks, mixers and pumps. */
export function feedsInto(fs: Flowsheet, unit: string): Unit[] {
  const seen = new Set([unit]), out: Unit[] = []
  const walk = (id: string) => fs.streams.filter((s) => s.to === id && s.from).forEach((s) => {
    const u = fs.units.find((q) => q.id === s.from!.unit)
    if (!u || seen.has(u.id)) return
    seen.add(u.id)
    if (u.type === 'feed') out.push(u); else if (/^(storage|mixer|pass)$/.test(u.type)) walk(u.id)
  })
  walk(unit)
  return out
}
/** Feeds that can hold a condition, the best first. */
export function feedsFor(fs: Flowsheet, u: Unit, kind: AimKind): Unit[] {
  const list = feedsInto(fs, u.id).filter((q) => q.feed && !(q.feed.solids && !q.feed.flow) && q.feed.liquid !== 'org' && q.feed.gas === undefined), g = (q: Unit, c?: string) => (c ? q.feed!.conc[c] ?? 0 : 0), acid = acidOf(fs.components)
  if (kind === 'ox') return list.filter((q) => g(q, 'H2O2') > 0)
  if (kind === 'acid') return list.filter((q) => g(q, acid) > 0)
  const salt = (q: Unit) => ionOf((c) => g(q, c), fs.components)
  // The acid feed is needed for the acid, so a salt comes first
  if (kind === 'ion') return list.filter((q) => salt(q) > 0).sort((a, b) => (g(a, acid) > 0 ? 1 : 0) - (g(b, acid) > 0 ? 1 : 0))
  const plain = (q: Unit) => fs.components.reduce((a, c) => a + g(q, c), 0)
  return [...list].sort((a, b) => plain(a) - plain(b))
}

type Job = { u: Unit; kind: AimKind; aim: Aim; feed: Unit; slope: number }
export type AimState = { ok: boolean; now?: number; text?: string }
/** The conditions that can be worked out, and why the others cannot. One feed holds one condition. */
function jobsOf(fs: Flowsheet): { jobs: Job[]; stuck: Record<string, string> } {
  const used = new Set<string>(), jobs: Job[] = [], stuck: Record<string, string> = {}
  for (const u of fs.units) for (const kind of AIM_KINDS) {
    const aim = isLeachTank(u) ? u.aims?.[kind] : undefined
    if (!aim) continue
    const key = `${u.id}:${kind}`, feed = feedsInto(fs, u.id).find((q) => q.id === aim.by), rho = rhoOf(fs, u)
    if (!feed?.feed) { stuck[key] = 'Choose the feed that sets it.'; continue }
    if (used.has(feed.id)) { stuck[key] = `${feed.name} already sets another figure. Choose a different feed.`; continue }
    const slope = pull(kind, feed.feed, aim, fs.components, rho)
    if (!(slope > 0)) { stuck[key] = kind === 'ox' ? `${feed.name} holds no H2O2.` : `${feed.name} is weaker than the figure to hold, so it cannot reach it.`; continue }
    used.add(feed.id); jobs.push({ u, kind, aim, feed, slope })
  }
  return { jobs, stuck }
}
/** t/m³ of the leach liquor, for % solids. */
export const rhoOf = (fs: Flowsheet, u: Unit) => u.par?.rl ?? fs.dens?.aq ?? 1
export const hasAims = (fs: Flowsheet) => fs.units.some((u) => u.aims && AIM_KINDS.some((k) => u.aims![k]))
/** Which condition sets the flow of a feed. */
export const heldBy = (fs: Flowsheet, feed: string) => { const j = jobsOf(fs).jobs.find((q) => q.feed.id === feed); return j ? { u: j.u, kind: j.kind } : undefined }

const r3 = (v: number) => String(Number(v.toPrecision(3)))
const close = (now: number | undefined, v: number, fine = 2e-3) => now !== undefined && Math.abs(now - v) <= fine * Math.max(1e-3, Math.abs(v))

/** Sets the flows of the feeds that hold a condition. The flowsheet comes back as it was when its balance does not close. */
export function holdAims(fs0: Flowsheet): Flowsheet {
  const { jobs } = jobsOf(fs0), n = jobs.length, comps = fs0.components
  if (!n) return fs0
  const put = (x: number[]): Flowsheet => ({ ...fs0, units: fs0.units.map((u) => { const i = jobs.findIndex((j) => j.feed.id === u.id); return i < 0 ? u : { ...u, feed: { ...u.feed!, flow: x[i] } } }) })
  const look = (x: number[]) => {
    const r = solveBalance(put(x))
    if (!r.converged) return null
    const l = jobs.map((j) => r.units?.[j.u.id]?.leach)
    return l.some((q) => !q) ? null : l.map((q, i) => off(jobs[i].kind, jobs[i].aim, q!, comps, rhoOf(fs0, jobs[i].u)))
  }
  /** Broyden from the slope of each feed alone; the steps taken show how the feeds act on each other. */
  const root = (x0: number[], run: boolean[]) => {
    let x = x0, at = look(x)
    if (!at) return null
    const B = jobs.map((j, i) => jobs.map((_, k) => (i === k && run[i] ? 1 / j.slope : 0)))
    for (let it = 0; it < 60; it++) {
      const y = x.map((v, i) => (run[i] ? Math.max(0, v - B[i].reduce((a, b, k) => a + (run[k] ? b * at![k] : 0), 0)) : 0)), dx = y.map((v, i) => v - x[i])
      if (dx.every((d, i) => Math.abs(d) < 1e-10 * Math.max(1, x[i]))) break
      const next = look(y)
      if (!next) break
      const df = next.map((v, i) => (run[i] ? v - at![i] : 0)), Bf = B.map((row) => row.reduce((a, b, k) => a + b * df[k], 0)), den = dx.reduce((a, d, i) => a + d * Bf[i], 0)
      if (Math.abs(den) > 1e-16) { const tB = jobs.map((_, k) => dx.reduce((a, d, i) => a + d * B[i][k], 0)); B.forEach((row, i) => row.forEach((_, k) => { if (run[i] && run[k]) row[k] += ((dx[i] - Bf[i]) * tB[k]) / den })) }
      x = y; at = next
    }
    return { x, at }
  }
  const first = jobs.map((j) => j.feed.feed!.flow), start = look(first)
  if (!start) return fs0
  // A feed that is off and still brings too much cannot hold its condition; the others are then met without it
  let run = jobs.map(() => true), x = first
  for (let round = 0; round <= n; round++) {
    const q = root(run.map((on, i) => (on ? first[i] : 0)), run)
    if (!q) return fs0
    x = q.x
    const next = run.map((on, i) => on && !(x[i] < 1e-9 && q.at[i] > 1e-6))
    if (next.every((on, i) => on === run[i])) break
    run = next
  }
  const end = x.map((v) => (v < 1e-9 ? 0 : Number(v.toPrecision(7))))
  // Nothing to change: the same flowsheet, so that it does not count as an edit
  return end.every((v, i) => Math.abs(v - jobs[i].feed.feed!.flow) <= 2e-6 * Math.max(v, 1e-6)) ? fs0 : put(end)
}

const calcOf = (f: Flowsheet) => JSON.stringify([f.components, f.dens, f.units.map((u) => [u.id, u.type, u.equip, u.feed, u.par, u.aims]), f.streams.map((s) => [s.id, s.from, s.to, s.feed])])
/** After an edit: the conditions are met again, unless only the drawing changed. */
export const holdAfter = (before: Flowsheet, now: Flowsheet): Flowsheet => (before === now || !hasAims(now) || calcOf(before) === calcOf(now) ? now : holdAims(now))

/** How each condition of a tank stands. */
export function aimStates(fs: Flowsheet, r: BalanceResult, u: Unit): Partial<Record<AimKind, AimState>> {
  const { jobs, stuck } = jobsOf(fs), l = r.converged ? r.units?.[u.id]?.leach : undefined
  return Object.fromEntries(AIM_KINDS.flatMap((k): [AimKind, AimState][] => {
    const aim = u.aims?.[k]
    if (!aim) return []
    const now = aimNow(k, l, fs.components, wayOf(k, aim), rhoOf(fs, u)), why = stuck[`${u.id}:${k}`], j = jobs.find((q) => q.u.id === u.id && q.kind === k)
    if (why) return [[k, { ok: false, now, text: why }]]
    if (close(now, aim.v)) return [[k, { ok: true, now }]]
    if (now === undefined) return [[k, { ok: false, text: k === 'solids' ? 'Connect the solids to the tank first.' : k === 'ox' ? 'Nothing here to relate the H2O2 to.' : 'The tank receives no liquor yet.' }]]
    return [[k, { ok: false, now, text: k === 'solids' && l && j && !(j.feed.feed!.flow > 0) ? `Too much liquor: ${r3(l.inn.aq)} m³/h enters without ${j.feed.name}, and only ${r3((l.inn.sol / 1000) * liquorFor(aim.v, (aim.as ?? 'pct') as SolidsAs, rhoOf(fs, u)))} fits. Lower another feed or the solids.` : j && !(j.feed.feed!.flow > 0) ? `Out of reach: the other feeds already bring ${k === 'solids' ? 'too much liquor' : 'too much'}, even without ${j.feed.name}.` : 'Not met together with the other conditions.' }]]
  }))
}

/** g/L of silver that a chloride liquor can hold at 100 °C, from 1 to 3 mol/kg HCl: measured 10^-2.88 and 10^-2.23 mol/kg (Gammons and Seward, in Xiong, Geochem. Trans. 7:4, 2006). Outside that range undefined. */
export function silverLimit(cl: number): number | undefined {
  const m = cl / 35.45
  return m >= 0.95 && m <= 3.2 ? 107.868 * 10 ** (-2.88 + (0.65 / Math.log10(3)) * Math.log10(m)) : undefined
}
