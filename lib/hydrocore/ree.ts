// Rare earth separation: one solvent extraction cut between two neighbouring elements. Pure functions.
// The feed is treated as two groups, light (stays aqueous) and heavy (extracted), with a constant separation factor.
// Basis inside the cascade: mole fractions of rare earths, 1 mol of rare earths fed to the feed stage.

export type Ree = { sym: string; name: string; m: number } // m = oxide mass per mole of rare earth, g/mol
/** In order of extraction by acidic organophosphorus extractants. Yttrium is placed next to holmium. */
export const REES: Ree[] = [
  { sym: 'La', name: 'Lanthanum', m: 162.905 }, { sym: 'Ce', name: 'Cerium', m: 172.115 }, { sym: 'Pr', name: 'Praseodymium', m: 170.240 },
  { sym: 'Nd', name: 'Neodymium', m: 168.240 }, { sym: 'Sm', name: 'Samarium', m: 174.360 }, { sym: 'Eu', name: 'Europium', m: 175.963 },
  { sym: 'Gd', name: 'Gadolinium', m: 181.250 }, { sym: 'Tb', name: 'Terbium', m: 186.924 }, { sym: 'Dy', name: 'Dysprosium', m: 186.500 },
  { sym: 'Ho', name: 'Holmium', m: 188.929 }, { sym: 'Y', name: 'Yttrium', m: 112.905 }, { sym: 'Er', name: 'Erbium', m: 191.258 },
  { sym: 'Tm', name: 'Thulium', m: 192.933 }, { sym: 'Yb', name: 'Ytterbium', m: 197.050 }, { sym: 'Lu', name: 'Lutetium', m: 198.966 },
]
export type Feed = Record<string, number> // wt% of total rare earth oxide

/** Published ore compositions, % of total rare earth oxide (USGS Minerals Yearbook, table 2). Values given as "less than" are left out. */
export const FEEDS: { id: string; name: string; feed: Feed }[] = [
  { id: 'ndpr', name: 'NdPr concentrate, 75/25 (example)', feed: { Pr: 25, Nd: 75 } },
  { id: 'mp', name: 'Bastnaesite, Mountain Pass', feed: { La: 34, Ce: 48.8, Pr: 4.2, Nd: 11.7, Sm: 0.79, Eu: 0.13, Gd: 0.21, Y: 0.12 } },
  { id: 'bo', name: 'Bastnaesite, Bayan Obo', feed: { La: 23, Ce: 50, Pr: 6.2, Nd: 18.5, Sm: 0.8, Eu: 0.2, Gd: 0.7, Tb: 0.1, Dy: 0.1 } },
  { id: 'mw', name: 'Monazite, Mount Weld Central', feed: { La: 23.88, Ce: 47.55, Pr: 5.16, Nd: 18.13, Sm: 2.44, Eu: 0.53, Gd: 1.09, Tb: 0.09, Dy: 0.25, Ho: 0.03, Y: 0.76, Er: 0.06, Tm: 0.01, Yb: 0.03 } },
  { id: 'xw', name: 'Ionic clay, Xunwu', feed: { La: 38, Ce: 3.5, Pr: 7.41, Nd: 30.18, Sm: 5.32, Eu: 0.51, Gd: 4.21, Tb: 0.46, Dy: 1.77, Ho: 0.27, Y: 10.07, Er: 0.88, Tm: 0.13, Yb: 0.62, Lu: 0.13 } },
  { id: 'ln', name: 'Ionic clay, Longnan', feed: { La: 2.18, Pr: 1.08, Nd: 3.47, Sm: 2.34, Gd: 5.69, Tb: 1.13, Dy: 7.48, Ho: 1.6, Y: 64.9, Er: 4.26, Tm: 0.6, Yb: 3.34, Lu: 0.47 } },
]

/** Separation factors D(heavier)/D(lighter) of neighbours. A pair without a value here has to be entered by the user. */
export const EXTRACTANTS: { id: string; name: string; beta: Record<string, number>; source: string }[] = [
  { id: 'pc88a', name: 'PC88A / P507', beta: { 'Pr|Nd': 1.5, 'Tb|Dy': 2.1 }, source: 'Nd/Pr: average with a 16.7% saponified, concentrated feed (Lyon, University of Idaho, 2016). Dy/Tb: comparison test in US patent 8,177,881.' },
  { id: 'd2ehpa', name: 'D2EHPA / P204', beta: { 'La|Ce': 2.96, 'Ce|Pr': 2.05, 'Pr|Nd': 1.38, 'Nd|Sm': 6.61, 'Sm|Eu': 1.91, 'Eu|Gd': 1.45, 'Gd|Tb': 4.9, 'Tb|Dy': 2.09, 'Dy|Ho': 1.95, 'Ho|Er': 2.24, 'Er|Tm': 2.5 }, source: 'HDEHP in toluene, as tabulated in J. Nucl. Sci. Technol. 36 (1999). Sm/Nd is the product of the Pm/Nd and Sm/Pm factors.' },
  { id: 'own', name: 'My own values', beta: {}, source: '' },
]

export const present = (feed: Feed) => REES.filter((r) => feed[r.sym] > 0)
/** Possible cuts: between each pair of neighbours that are in the feed. */
export const cutsOf = (feed: Feed) => { const p = present(feed); return p.slice(1).map((h, i) => ({ id: `${p[i].sym}|${h.sym}`, light: p[i].sym, heavy: h.sym })) }

/** Published factor for a cut. When elements between the two are not in the feed, the factors in between are multiplied. */
export function betaFor(extractant: string, cut: string): number | null {
  const t = EXTRACTANTS.find((e) => e.id === extractant)?.beta ?? {}
  if (t[cut]) return t[cut]
  const [a, b] = cut.split('|')
  const chain = REES.map((r) => r.sym).filter((s) => s !== 'Y')
  const i = chain.indexOf(a), j = chain.indexOf(b)
  if (i < 0 || j <= i) return null
  let v = 1
  for (let k = i; k < j; k++) { const x = t[`${chain[k]}|${chain[k + 1]}`]; if (!x) return null; v *= x }
  return v
}

export type CutInput = {
  feed: Feed; cut: string; beta: number
  heavyPurity: number // wt% heavy group in the organic product, REO basis
  lightPurity: number // wt% light group in the raffinate product, REO basis
  reflux: number      // multiple of the minimum reflux
  eff: number         // stage efficiency, %
}
export type ProfileRow = { n: number; section: 'scrub' | 'extraction'; aq: number; org: number } // wt% heavy, REO basis
export type CutResult = {
  ok: boolean; error?: string
  feedHeavy: number                // wt% heavy group in the feed
  heavyYield: number; lightYield: number // recovery of each group to its own product, %
  heavyShare: number               // t heavy product REO per t feed REO
  nMin: number; scrub: number; extraction: number; stages: number // theoretical
  scrubReal: number; extractionReal: number; stagesReal: number   // installed
  refluxMin: number; reflux: number // mol refluxed per mol fed
  loadMol: number                  // mol loaded on the organic per mol fed
  loadT: number                    // t REO loaded per t REO fed
  molPerT: number                  // mol rare earth per t feed REO
  rows: ProfileRow[]
}
export const MAX_THEORETICAL = 1000

const bad = (error: string): CutResult => ({ ok: false, error, feedHeavy: 0, heavyYield: 0, lightYield: 0, heavyShare: 0, nMin: 0, scrub: 0, extraction: 0, stages: 0, scrubReal: 0, extractionReal: 0, stagesReal: 0, refluxMin: 0, reflux: 0, loadMol: 0, loadT: 0, molPerT: 0, rows: [] })

/** Average oxide mass per mole of a group with this composition. */
const groupMass = (feed: Feed, rs: Ree[]) => { const w = rs.reduce((a, r) => a + feed[r.sym], 0); return w / rs.reduce((a, r) => a + feed[r.sym] / r.m, 0) }

/**
 * Ideal counter-current cascade with total reflux of metal at the scrub end, stepped from the loaded-organic end.
 * Equilibrium: y/(1-y) = beta x/(1-x). The organic carries S = reflux + product, the same in every stage.
 */
export function solveCut(p: CutInput): CutResult {
  const all = present(p.feed)
  const [a, b] = p.cut.split('|')
  const at = all.findIndex((r) => r.sym === b)
  if (at < 1 || all[at - 1].sym !== a) return bad('Enter at least two elements in the feed and choose where to cut.')
  if (!(p.beta > 1)) return bad(`The separation factor ${b}/${a} must be above 1. At 1 the two cannot be separated.`)
  if (!(p.eff > 0) || !(p.reflux > 0)) return bad('Stage efficiency and reflux must be above zero.')
  const light = all.slice(0, at), heavy = all.slice(at)
  const mL = groupMass(p.feed, light), mH = groupMass(p.feed, heavy)
  const wt = all.reduce((s, r) => s + p.feed[r.sym], 0)
  const wH = heavy.reduce((s, r) => s + p.feed[r.sym], 0) / wt
  const toMol = (w: number) => w / mH / (w / mH + (1 - w) / mL)
  const toWt = (x: number) => (x * mH) / (x * mH + (1 - x) * mL)
  const P = p.heavyPurity / 100, Q = p.lightPurity / 100
  if (!(P < 1) || !(Q < 1)) return bad('Purity has to be below 100%.')
  if (!(P > wH)) return bad(`The feed already holds ${(wH * 100).toFixed(2)}% heavy group. Set the heavy product purity above that.`)
  if (!(1 - Q < wH)) return bad(`The feed already holds ${((1 - wH) * 100).toFixed(2)}% light group. Set the light product purity above that.`)
  const f = toMol(wH), y0 = toMol(P), xR = toMol(1 - Q), B = p.beta
  const D = (f - xR) / (y0 - xR), R = 1 - D
  const yf = (B * f) / (1 + (B - 1) * f)
  const refluxMin = Math.max(0, (D * (y0 - yf)) / (yf - f))
  if (p.reflux <= 1 && refluxMin > 0) return bad('Reflux must be above its minimum, so use a value above 1.')
  const W = p.reflux * refluxMin, S = W + D
  const eq = (y: number) => y / (B - (B - 1) * y)
  const rows: ProfileRow[] = []
  let y = y0, scrub = 0, extraction = 0, sec: ProfileRow['section'] = 'scrub'
  for (let n = 1; ; n++) {
    if (n > MAX_THEORETICAL) return bad(`More than ${MAX_THEORETICAL} theoretical stages. Raise the reflux or the separation factor, or lower the purity.`)
    const x = eq(y)
    // The stage that first reaches the feed composition takes the feed and counts as extraction
    if (sec === 'scrub' && x <= f) sec = 'extraction'
    if (sec === 'scrub') scrub++; else extraction++
    rows.push({ n, section: sec, aq: toWt(x) * 100, org: toWt(y) * 100 })
    if (x <= xR) break
    y = sec === 'scrub' ? (W * x + D * y0) / S : ((S + R) * x - R * xR) / S
  }
  const e = Math.min(100, p.eff) / 100
  const real = (n: number) => Math.ceil(n / e - 1e-9)
  const mF = f * mH + (1 - f) * mL
  const mS = y0 * mH + (1 - y0) * mL // the organic leaving the scrub has the product composition
  return {
    ok: true, feedHeavy: wH * 100,
    heavyYield: ((D * y0) / f) * 100, lightYield: ((R * (1 - xR)) / (1 - f)) * 100, heavyShare: (D * mS) / mF,
    nMin: Math.log((y0 / (1 - y0)) * ((1 - xR) / xR)) / Math.log(B),
    scrub, extraction, stages: scrub + extraction, scrubReal: real(scrub), extractionReal: real(extraction), stagesReal: real(scrub) + real(extraction),
    refluxMin, reflux: W, loadMol: S, loadT: (S * mS) / mF, molPerT: 1e6 / mF, rows,
  }
}

export const ALKALIS = { NaOH: { name: 'Sodium hydroxide', m: 39.997, salt: 'Sodium chloride', saltM: 58.443 }, NH3: { name: 'Ammonia', m: 17.031, salt: 'Ammonium chloride', saltM: 53.491 } } as const
export type Alkali = keyof typeof ALKALIS
const HCL = 36.461

export type Plant = { tpy: number; avail: number; orgLoad: number; feedGL: number; tau: number; alkali: Alkali; acidExcess: number }
/** Flows, reagents and metal held in the circuit for a solved cut. Three H+ are released per rare earth ion loaded. */
export function plant(r: CutResult, p: Plant) {
  const h = 8760 * (p.avail / 100)
  const kgH = (p.tpy * 1000) / h
  const eqPerT = 3 * r.loadMol * r.molPerT // mol of charge per t REO fed
  const k = ALKALIS[p.alkali]
  const alkaliT = (eqPerT * k.m) / 1e6, saltT = (eqPerT * k.saltM) / 1e6
  const acidT = ((eqPerT * HCL) / 1e6) * (1 + p.acidExcess / 100)
  const orgFlow = (kgH * r.loadT) / p.orgLoad // m3/h
  const orgVolume = orgFlow * (p.tau / 60) * r.stagesReal
  return { kgH, feedFlow: kgH / p.feedGL, orgFlow, alkaliT, acidT, saltT, alkaliY: alkaliT * p.tpy, acidY: acidT * p.tpy, saltY: saltT * p.tpy, orgVolume, heldT: (orgVolume * p.orgLoad) / 1000, heldDays: (orgVolume * p.orgLoad) / (kgH * 24), heavyT: p.tpy * r.heavyShare, lightT: p.tpy * (1 - r.heavyShare) }
}

/* ---------- Separation factor from shake-out tests ---------- */

/** One contact test for one pair. Concentrations in any unit, the same unit for all values of an element. */
export type Shake = { on: boolean; ph: number | null; oa: number | null; lf: number | null; la: number | null; lo: number | null; hf: number | null; ha: number | null; ho: number | null }
export const emptyShake = (s?: Partial<Shake>): Shake => ({ on: true, ph: null, oa: 1, lf: null, la: null, lo: null, hf: null, ha: null, ho: null, ...s })

/** Example numbers for Nd/Pr, made up for the demonstration; not measured data. */
export const EXAMPLE_SHAKES: Shake[] = [
  { on: true, ph: 1.6, oa: 1, lf: 5, la: 4.13, lo: null, hf: 15, ha: 11.45, ho: null },
  { on: true, ph: 1.7, oa: 1, lf: 5, la: 3.59, lo: null, hf: 15, ha: 9.35, ho: null },
  { on: true, ph: 1.8, oa: 1, lf: 5, la: 2.89, lo: 2.13, hf: 15, ha: 7.16, ho: 7.79 },
  { on: true, ph: 1.9, oa: 1, lf: 5, la: 2.11, lo: null, hf: 15, ha: 4.79, ho: null },
  { on: true, ph: 2.0, oa: 1, lf: 5, la: 1.41, lo: null, hf: 15, ha: 3.13, ho: null },
]

type Side = { d: number; org: number; measured: boolean; closure: number | null; rel: number } | { error: string }
/** Distribution ratio of one element. A measured organic is preferred over one calculated from the feed. */
function side(name: string, f: number | null, a: number | null, o: number | null, oa: number | null, err: number): Side {
  if (!(a !== null && a > 0)) return { error: `Enter ${name} in the aqueous after contact, above zero.` }
  if (o !== null && o > 0) return { d: o / a, org: o, measured: true, closure: f && oa ? ((a + o * oa) / f) * 100 : null, rel: Math.SQRT2 * err }
  if (!f || !oa) return { error: `Enter ${name} in the organic, or in the feed together with O/A.` }
  if (f <= a) return { error: `${name} in the aqueous is not below the feed, so nothing was extracted.` }
  return { d: (f - a) / oa / a, org: (f - a) / oa, measured: false, closure: null, rel: (Math.SQRT2 * err * f) / (f - a) }
}
export type ShakeResult = { ok: true; dL: number; dH: number; beta: number; rel: number; orgL: number; orgH: number; measured: boolean; closureL: number | null; closureH: number | null } | { ok: false; error: string; empty: boolean }
/** errPct: relative standard error of one assay, %. rel is the resulting relative standard error of beta. */
export function shake(t: Shake, light: string, heavy: string, errPct: number): ShakeResult {
  const empty = [t.lf, t.la, t.lo, t.hf, t.ha, t.ho].every((v) => v === null)
  const l = side(light, t.lf, t.la, t.lo, t.oa, errPct / 100), h = side(heavy, t.hf, t.ha, t.ho, t.oa, errPct / 100)
  if ('error' in l) return { ok: false, error: l.error, empty }
  if ('error' in h) return { ok: false, error: h.error, empty }
  return { ok: true, dL: l.d, dH: h.d, beta: h.d / l.d, rel: Math.hypot(l.rel, h.rel), orgL: l.org, orgH: h.org, measured: l.measured && h.measured, closureL: l.closure, closureH: h.closure }
}

const fitLine = (p: [number, number][]) => {
  const n = p.length, mx = p.reduce((a, q) => a + q[0], 0) / n, my = p.reduce((a, q) => a + q[1], 0) / n
  const sxx = p.reduce((a, q) => a + (q[0] - mx) ** 2, 0)
  if (n < 3 || sxx < 1e-6) return null
  const slope = p.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / sxx
  return { slope, at: (x: number) => my + slope * (x - mx) }
}
/** Geometric mean of the tests that are switched on, because beta is a ratio. */
export function betaStats(tests: Shake[], light: string, heavy: string, errPct: number) {
  const all = tests.map((t) => ({ t, r: shake(t, light, heavy, errPct) }))
  const used = all.flatMap(({ t, r }) => (t.on && r.ok ? [{ t, r }] : []))
  const n = used.length
  if (!n) return { all, n, mean: 0, lo: 0, hi: 0, sd: 0, slopeL: null, slopeH: null }
  const ln = used.map((u) => Math.log(u.r.beta)), m = ln.reduce((a, v) => a + v, 0) / n
  const sd = n > 1 ? Math.sqrt(ln.reduce((a, v) => a + (v - m) ** 2, 0) / (n - 1)) : 0
  const ph = used.filter((u) => u.t.ph !== null)
  return { all, n, mean: Math.exp(m), lo: Math.exp(Math.min(...ln)), hi: Math.exp(Math.max(...ln)), sd: (Math.exp(sd) - 1) * 100,
    slopeL: fitLine(ph.map((u) => [u.t.ph!, Math.log10(u.r.dL)])), slopeH: fitLine(ph.map((u) => [u.t.ph!, Math.log10(u.r.dH)])) }
}

/** Rows copied from a spreadsheet: pH, O/A, light feed, aqueous, organic, heavy feed, aqueous, organic. Six columns leave out both organics. */
export function parseShakes(text: string): Shake[] {
  const cell = (s?: string) => { const v = (s ?? '').trim().replace(',', '.'); const x = Number(v); return v !== '' && isFinite(x) && x >= 0 ? x : null }
  return text.replace(/\r/g, '').split('\n').flatMap((line) => {
    if (!line.trim()) return []
    const c = /\t/.test(line) ? line.split('\t') : /;/.test(line) ? line.split(';') : line.trim().split(/\s+/)
    const v = c.map(cell)
    if (v.filter((x) => x !== null).length < 4) return [] // headings and notes
    const [ph, oa, ...r] = v
    if (c.length === 6) return [emptyShake({ ph, oa, lf: r[0], la: r[1], hf: r[2], ha: r[3] })]
    return c.length >= 7 ? [emptyShake({ ph, oa, lf: r[0], la: r[1], lo: r[2], hf: r[3], ha: r[4], ho: r[5] ?? null })] : []
  })
}
