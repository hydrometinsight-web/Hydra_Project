/**
 * Solvent extraction staging by McCabe-Thiele, for extraction and stripping.
 * Concentrations in g/L, O/A is the organic-to-aqueous flow ratio.
 */
import { isoOrg, isoAq, type IsoPoint } from './calcs'

export type { IsoPoint }

export type StageRow = { n: number; aqIn: number; aqOut: number; orgIn: number; orgOut: number }
export type StageResult = {
  ok: boolean
  errors: string[]
  warnings: string[]
  /** Theoretical (fractional) stages and whole stages to install. */
  stages: number
  wholeStages: number
  /** McCabe-Thiele staircase, as polyline points in (aq, org). */
  path: IsoPoint[]
  rows: StageRow[]
  pinch: boolean
  /** Where the last whole step lands; the path itself stops at the target. */
  tail?: IsoPoint
}

const clean = (pts: IsoPoint[]) => [...pts].filter((x) => isFinite(x.aq) && isFinite(x.org) && x.aq >= 0 && x.org >= 0).sort((a, b) => a.aq - b.aq)

function checkIso(pts: IsoPoint[], errors: string[]) {
  if (pts.length < 2) errors.push('Enter at least two isotherm points.')
  for (let i = 1; i < pts.length; i++) if (pts[i].org < pts[i - 1].org) { errors.push('Organic loading must rise with aqueous concentration on the isotherm.'); break }
}

/* ---------------- Extraction ---------------- */

export type ExtractionIn = { pts: IsoPoint[]; feedAq: number; raffAq: number; oa: number; barrenOrg: number; eff: number; maxStages?: number }

/** Loaded organic from the mass balance. */
export const loadedOrg = (p: { feedAq: number; raffAq: number; oa: number; barrenOrg: number }) => p.barrenOrg + (p.feedAq - p.raffAq) / (p.oa || 1)

/**
 * Minimum O/A for extraction: the operating line from (raffinate, barren) just touches the isotherm
 * somewhere between the raffinate and the feed. Returns NaN when the barren organic is above the isotherm.
 */
export function minOA(p: { pts: IsoPoint[]; feedAq: number; raffAq: number; barrenOrg: number }) {
  const pts = clean(p.pts)
  if (pts.length < 2 || !(p.feedAq > p.raffAq)) return NaN
  let m = 0
  const N = 400
  for (let i = 1; i <= N; i++) {
    const aq = p.raffAq + ((p.feedAq - p.raffAq) * i) / N
    const gap = isoOrg(pts, aq) - p.barrenOrg
    if (gap <= 0) return NaN
    m = Math.max(m, (aq - p.raffAq) / gap)
  }
  return m
}

/**
 * Counter-current extraction stages, stepped from the feed end (stage 1 = feed / loaded-organic end).
 * eff is the aqueous Murphree stage efficiency (0-1]: aq_out = aq_in - eff * (aq_in - aq_equilibrium).
 */
export function extractionStages(p: ExtractionIn): StageResult & { loaded: number; extractionPct: number } {
  const pts = clean(p.pts)
  const errors: string[] = []
  const warnings: string[] = []
  checkIso(pts, errors)
  if (!(p.feedAq > p.raffAq)) errors.push('The PLS must be richer than the target raffinate.')
  if (!(p.oa > 0)) errors.push('O/A must be above zero.')
  if (!(p.eff > 0 && p.eff <= 1)) errors.push('Stage efficiency must be between 1 and 100%.')
  const loaded = loadedOrg(p)
  const extractionPct = p.feedAq > 0 ? ((p.feedAq - p.raffAq) / p.feedAq) * 100 : NaN
  const base = { loaded, extractionPct, stages: 0, wholeStages: 0, path: [] as IsoPoint[], rows: [] as StageRow[], pinch: false }
  if (errors.length) return { ok: false, errors, warnings, ...base }
  if (p.barrenOrg >= isoOrg(pts, p.raffAq)) errors.push('The barren organic is too loaded to reach this raffinate: it sits above the isotherm at the raffinate end. Strip harder or accept a higher raffinate.')
  if (loaded > isoOrg(pts, p.feedAq)) errors.push('The loaded organic would sit above the isotherm at the PLS end. Raise O/A or accept a higher raffinate.')
  if (pts[pts.length - 1].aq < p.feedAq) warnings.push('The PLS is beyond the last isotherm point; the isotherm is held flat above it. Add a point at or above the PLS grade.')
  if (errors.length) return { ok: false, errors, warnings, ...base }

  const max = p.maxStages ?? 20
  const path: IsoPoint[] = [{ aq: p.feedAq, org: loaded }]
  const rows: StageRow[] = []
  let aqIn = p.feedAq
  let orgOut = loaded
  for (let n = 1; n <= max; n++) {
    const aqEq = isoAq(pts, orgOut)
    if (!isFinite(aqEq)) break
    const aqOut = aqIn - p.eff * (aqIn - aqEq)
    if (aqIn - aqOut < 1e-7) break // pinch
    if (aqOut <= p.raffAq + 1e-9) {
      const frac = (aqIn - p.raffAq) / (aqIn - aqOut)
      path.push({ aq: p.raffAq, org: orgOut })
      rows.push({ n, aqIn, aqOut: p.raffAq, orgIn: p.barrenOrg, orgOut })
      return { ok: true, errors, warnings, loaded, extractionPct, stages: n - 1 + Math.min(1, frac), wholeStages: n, path, rows, pinch: false, tail: { aq: aqOut, org: orgOut } }
    }
    const orgIn = p.barrenOrg + (aqOut - p.raffAq) / p.oa
    path.push({ aq: aqOut, org: orgOut }, { aq: aqOut, org: orgIn })
    rows.push({ n, aqIn, aqOut, orgIn, orgOut })
    aqIn = aqOut
    orgOut = orgIn
  }
  const pinch = rows.length < max
  return { ok: false, errors: [pinch ? 'The operating line touches the isotherm (pinch). Raise O/A.' : `More than ${max} stages needed. Raise O/A or relax the raffinate target.`], warnings, loaded, extractionPct, stages: rows.length, wholeStages: rows.length, path, rows, pinch }
}

/* ---------------- Stripping ---------------- */

export type StripIn = { pts: IsoPoint[]; loadedOrg: number; spentAq: number; advanceAq: number; oa: number; eff: number; maxStages?: number }

/**
 * Counter-current stripping stages, stepped from the loaded-organic end (stage 1 = loaded organic in, advance electrolyte out).
 * The strip isotherm gives the organic left in equilibrium with an electrolyte. eff is the organic Murphree efficiency.
 */
export function stripStages(p: StripIn): StageResult & { stripped: number; stripPct: number } {
  const pts = clean(p.pts)
  const errors: string[] = []
  const warnings: string[] = []
  checkIso(pts, errors)
  if (!(p.advanceAq > p.spentAq)) errors.push('The advance electrolyte must be richer than the spent electrolyte.')
  if (!(p.oa > 0)) errors.push('Strip O/A must be above zero.')
  if (!(p.eff > 0 && p.eff <= 1)) errors.push('Stage efficiency must be between 1 and 100%.')
  const stripped = p.loadedOrg - (p.advanceAq - p.spentAq) / (p.oa || 1)
  const stripPct = p.loadedOrg > 0 ? ((p.loadedOrg - stripped) / p.loadedOrg) * 100 : NaN
  const base = { stripped, stripPct, stages: 0, wholeStages: 0, path: [] as IsoPoint[], rows: [] as StageRow[], pinch: false }
  if (errors.length) return { ok: false, errors, warnings, ...base }
  if (stripped < 0) errors.push('The metal balance gives a negative stripped organic. Raise strip O/A or lower the advance electrolyte target.')
  else if (stripped <= isoOrg(pts, p.spentAq)) errors.push('The stripped organic would sit below the strip isotherm at the spent-electrolyte end. Raise strip O/A or lower the advance electrolyte target.')
  if (isoOrg(pts, p.advanceAq) >= p.loadedOrg) errors.push('The loaded organic is too lean to reach this advance electrolyte: the strip isotherm at the advance grade is above it.')
  if (pts[pts.length - 1].aq < p.advanceAq) warnings.push('The advance electrolyte is beyond the last strip isotherm point; the isotherm is held flat above it.')
  if (errors.length) return { ok: false, errors, warnings, ...base }

  const max = p.maxStages ?? 10
  const path: IsoPoint[] = [{ aq: p.advanceAq, org: p.loadedOrg }]
  const rows: StageRow[] = []
  let orgIn = p.loadedOrg
  let aqOut = p.advanceAq
  for (let n = 1; n <= max; n++) {
    const orgEq = isoOrg(pts, aqOut)
    const orgOut = orgIn - p.eff * (orgIn - orgEq)
    if (orgIn - orgOut < 1e-7) break
    if (orgOut <= stripped + 1e-9) {
      const frac = (orgIn - stripped) / (orgIn - orgOut)
      path.push({ aq: aqOut, org: stripped })
      rows.push({ n, aqIn: p.spentAq, aqOut, orgIn, orgOut: stripped })
      return { ok: true, errors, warnings, stripped, stripPct, stages: n - 1 + Math.min(1, frac), wholeStages: n, path, rows, pinch: false, tail: { aq: aqOut, org: orgOut } }
    }
    const aqIn = p.spentAq + (orgOut - stripped) * p.oa
    path.push({ aq: aqOut, org: orgOut }, { aq: aqIn, org: orgOut })
    rows.push({ n, aqIn, aqOut, orgIn, orgOut })
    orgIn = orgOut
    aqOut = aqIn
  }
  const pinch = rows.length < max
  return { ok: false, errors: [pinch ? 'The strip operating line touches the isotherm (pinch). Raise strip O/A or lower the advance target.' : `More than ${max} strip stages needed.`], warnings, stripped, stripPct, stages: rows.length, wholeStages: rows.length, path, rows, pinch }
}

/** Extraction stages over a range of O/A, for the sensitivity chart. */
export function oaSweep(p: ExtractionIn, oaMin: number, n = 90) {
  if (!isFinite(oaMin) || oaMin <= 0) return []
  const lo = oaMin * 1.02, hi = Math.max(oaMin * 4, p.oa * 1.5)
  return Array.from({ length: n }, (_, i) => {
    const oa = lo + ((hi - lo) * i) / (n - 1)
    const r = extractionStages({ ...p, oa, maxStages: 30 })
    return { oa, stages: r.ok ? r.stages : NaN }
  }).filter((x) => isFinite(x.stages))
}

/* ---------------- Isotherm models ---------------- */

export type IsoKind = 'points' | 'langmuir' | 'freundlich' | 'linear'
/** Langmuir: org = qmax·K·aq / (1 + K·aq). Freundlich: org = Kf·aq^(1/n). Linear: org = D·aq. */
export type IsoModel = { kind: IsoKind; qmax: number; K: number; Kf: number; n: number; D: number }
export const DEFAULT_MODEL: IsoModel = { kind: 'points', qmax: 13, K: 2, Kf: 8, n: 3, D: 3 }

export function modelOrg(m: IsoModel, aq: number) {
  if (aq <= 0) return 0
  if (m.kind === 'langmuir') return (m.qmax * m.K * aq) / (1 + m.K * aq)
  if (m.kind === 'freundlich') return m.Kf * Math.pow(aq, 1 / (m.n || 1))
  return m.D * aq
}

/** The isotherm the calculation uses: the measured points, or the model sampled densely up to xMax. */
export function effectiveIso(pts: IsoPoint[], m: IsoModel, xMax: number): IsoPoint[] {
  if (m.kind === 'points') return pts
  const top = Math.max(xMax, ...pts.map((p) => p.aq), 1e-3) * 1.2
  return Array.from({ length: 160 }, (_, i) => { const aq = (top * (i + 1)) / 160; return { aq, org: modelOrg(m, aq) } })
}

function linreg(x: number[], y: number[]) {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2 }
  const slope = sxx > 0 ? sxy / sxx : NaN
  return { slope, intercept: my - slope * mx }
}

/** R² of a model against the measured points, on organic loading. */
export function r2(pts: IsoPoint[], m: IsoModel) {
  const p = pts.filter((q) => q.aq > 0)
  if (p.length < 2) return NaN
  const mean = p.reduce((a, q) => a + q.org, 0) / p.length
  const ssTot = p.reduce((a, q) => a + (q.org - mean) ** 2, 0)
  const ssRes = p.reduce((a, q) => a + (q.org - modelOrg(m, q.aq)) ** 2, 0)
  return ssTot > 0 ? 1 - ssRes / ssTot : NaN
}

/** Fit a model to measured points (linearised least squares). Returns null if the points do not support it. */
export function fitModel(pts: IsoPoint[], kind: Exclude<IsoKind, 'points'>, base: IsoModel): IsoModel | null {
  const p = pts.filter((q) => q.aq > 0 && q.org > 0)
  if (p.length < 2) return null
  if (kind === 'linear') {
    const D = p.reduce((a, q) => a + q.aq * q.org, 0) / p.reduce((a, q) => a + q.aq * q.aq, 0)
    return isFinite(D) && D > 0 ? { ...base, kind, D } : null
  }
  if (kind === 'freundlich') {
    const { slope, intercept } = linreg(p.map((q) => Math.log(q.aq)), p.map((q) => Math.log(q.org)))
    if (!(slope > 0) || !isFinite(intercept)) return null
    return { ...base, kind, Kf: Math.exp(intercept), n: 1 / slope }
  }
  // Langmuir, linearised as aq/org = 1/(qmax·K) + aq/qmax
  const { slope, intercept } = linreg(p.map((q) => q.aq), p.map((q) => q.aq / q.org))
  if (!(slope > 0) || !(intercept > 0)) return null
  const qmax = 1 / slope
  return { ...base, kind, qmax, K: 1 / (qmax * intercept) }
}

/* ---------------- Scrubbing / washing of the loaded organic ---------------- */

export type ScrubMode = 'off' | 'wash' | 'scrub'
/**
 * pls: g/L in the PLS (carried over as entrained droplets); org: g/L co-extracted on the loaded organic; D: org/aq at scrub conditions.
 * iso: scrub test points in mg/L; model: how the equilibrium is drawn (a constant D when absent, as in older calculations).
 */
export type Impurity = { name: string; pls: number; org: number; D: number; iso?: IsoPoint[]; model?: IsoModel; /** Extraction tests of this metal; with them, `org` is calculated. */ ext?: MetalTests; /** Scrub tests of this metal as entered; iso is worked out from them. */ st?: MetalTests }
/** Example scrub test points, mg/L. */
export const EXAMPLE_SCRUB: IsoPoint[] = [{ aq: 50, org: 2.3 }, { aq: 100, org: 4.7 }, { aq: 200, org: 9.8 }, { aq: 300, org: 15.3 }, { aq: 400, org: 21.2 }]
export const impModel = (c: Impurity): IsoModel => ({ ...DEFAULT_MODEL, kind: 'linear', ...c.model, D: c.D })
export type ScrubCase = {
  mode: ScrubMode
  /** Type to return to when the section is switched on again. */
  last?: 'wash' | 'scrub'
  /** Stages worked out from a removal target, or typed in. */
  size: 'target' | 'fixed'
  /** Impurity the stages are sized on (index in imps) and the removal wanted, %. */
  key: number; target: number
  stages: number; oa: number; eff: number
  reagent: string; reagentName: string
  /** Reagent strength in the fresh liquor, g/L. */
  strength: number
  /** Aqueous entrained in the organic, mL per m³ of organic (ppm v/v). */
  ppm: number
  /** Pay metal in the fresh scrub liquor, g/L, and its D at scrub conditions. */
  metalIn: number; metalD: number
  to: 'pls' | 'bleed'
  imps: Impurity[]
  /** O/A and pay metal of the scrub tests. */
  tests?: ExtTests
}
/** Example values, not design data. */
export const DEFAULT_SCRUB: ScrubCase = {
  mode: 'off', size: 'target', key: 0, target: 80, stages: 2, oa: 10, eff: 90, reagent: 'h2so4', reagentName: '', strength: 10, ppm: 200, metalIn: 0, metalD: 20, to: 'pls',
  imps: [{ name: 'Fe', pls: 3, org: 0.03, D: 0.05, iso: EXAMPLE_SCRUB, model: { ...DEFAULT_MODEL, kind: 'points' } }, { name: 'Mn', pls: 1.5, org: 0, D: 0.02 }],
}

export const SCRUB_REAGENTS: [string, string][] = [
  ['h2so4', 'Dilute H₂SO₄'], ['hcl', 'Dilute HCl'], ['oxalic', 'Oxalic acid'], ['metal', 'Pay-metal solution'], ['water', 'Water'], ['other', 'Other reagent'],
]
export const reagentText = (s: ScrubCase) => (s.reagent === 'other' && s.reagentName.trim()) || SCRUB_REAGENTS.find((r) => r[0] === s.reagent)?.[1] || 'Scrub liquor'
/** Water and pay-metal solutions have no separate reagent strength. */
export const hasStrength = (s: ScrubCase) => s.reagent !== 'water' && s.reagent !== 'metal'

/** Fills in fields added after a calculation was saved. A scrub saved with a typed stage count keeps it. */
export const fillScrub = (s: Partial<ScrubCase> | undefined): ScrubCase => {
  const x: ScrubCase = { ...DEFAULT_SCRUB, ...(s && s.mode && s.mode !== 'off' && !s.size ? { size: 'fixed' as const } : {}), ...s }
  // There is always one metal to work on; its amount is left at zero for the user to fill in
  return x.imps.length ? x : { ...x, key: 0, imps: [{ ...DEFAULT_SCRUB.imps[0], pls: 0, org: 0 }] }
}

/** Organic in equilibrium with a scrub liquor, both mg/L, from test points, a fitted model or a constant D. */
export function scrubEq(c: Impurity): { f: (aq: number) => number; error: string; lastAq: number } {
  const m = impModel(c), name = c.name || 'the impurity'
  if (m.kind !== 'points') return { f: (aq) => modelOrg(m, aq), error: '', lastAq: Infinity }
  const pts = clean(c.iso ?? [])
  const errors: string[] = []
  checkIso(pts, errors)
  if (errors.length) return { f: () => NaN, lastAq: NaN, error: pts.length < 2 ? `Enter at least two scrub test points for ${name}, or switch its isotherm to Linear D.` : `The scrub test points for ${name} must rise: more metal in the liquor cannot leave less on the organic.` }
  return { f: (aq) => isoOrg(pts, aq), error: '', lastAq: pts[pts.length - 1].aq }
}

/** Total on the organic at equilibrium: co-extracted metal (left out for a wash) plus droplets at the liquor grade. */
function scrubTotal(s: ScrubCase, c: Impurity) {
  const e = s.ppm * 1e-6, wash = s.mode === 'wash', eq = wash ? { f: () => 0, error: '', lastAq: Infinity } : scrubEq(c)
  return { e, wash, eq, F: (x: number) => eq.f(x) + e * x, yIn: ((wash ? 0 : c.org) + e * c.pls) * 1000 }
}

/**
 * One impurity through a bank of n stages with fresh liquor, g/L. For a curved isotherm the linear stage system is
 * solved again with D = org/aq taken from the isotherm at each stage, until the stages stop moving.
 */
export function impurityTrain(s: ScrubCase, c: Impurity): ScrubTrain | null {
  const { eq, e, wash } = scrubTotal(s, c)
  if (eq.error) return null
  const N = Math.max(1, Math.round(s.stages))
  const solve = (D: number | number[]) => scrubTrain({ stages: N, oa: s.oa, eff: s.eff / 100, e, chemical: !wash, orgIn: c.org, entIn: c.pls, liquorIn: 0, D })
  if (wash || impModel(c).kind === 'linear') return solve(c.D)
  // org/aq is not defined at zero, so the slope there is read just above it
  const ratio = (x: number) => { const aq = Math.max(x * 1000, 1e-6); return eq.f(aq) / aq }
  let D = new Array<number>(N).fill(ratio(c.org * s.oa / 2))
  for (let i = 0; i < 2000; i++) {
    const t = solve(D)
    if (!t) return null
    const next = t.xs.map(ratio)
    if (next.every((d, n) => Math.abs(d - D[n]) <= 1e-12 * Math.max(d, 1e-9))) return t
    D = D.map((d, n) => (d + next[n]) / 2)
  }
  return solve(D)
}

export type ScrubSizing = {
  ok: boolean; errors: string[]; warnings: string[]
  /** Fractional stages at the stage efficiency and at 100%, and whole stages to install. */
  stages: number; ideal: number; whole: number
  /** Highest O/A at which the target can be met with any number of stages. */
  oaMax: number
  /** Impurity on the organic in and out, and spent liquor grade, mg/L. */
  yIn: number; yOut: number; xOut: number
  /** Equilibrium line for the diagram, mg/L. */
  curve: IsoPoint[]
  path: IsoPoint[]; rows: StageRow[]; tail?: IsoPoint
}

/**
 * McCabe-Thiele stages for a scrub or wash, as in stripping but with a barren liquor (stage 1 = loaded organic in).
 * The organic carries co-extracted metal and entrained droplets, so the equilibrium line is their sum.
 * A wash only acts on the droplets. Values in mg/L.
 */
export function sizeScrub(s: ScrubCase): ScrubSizing {
  const bad = (e: string): ScrubSizing => ({ ok: false, errors: [e], warnings: [], stages: NaN, ideal: NaN, whole: 0, oaMax: NaN, yIn: NaN, yOut: NaN, xOut: NaN, curve: [], path: [], rows: [] })
  const c = s.imps[Math.min(s.key, s.imps.length - 1)]
  if (!c) return bad('Add at least one impurity to size the stages.')
  const { e, wash, eq, F, yIn } = scrubTotal(s, c), eff = s.eff / 100
  const name = c.name || 'the impurity'
  if (eq.error) return bad(eq.error)
  if (!(yIn > 0)) return bad(wash ? `A wash is sized on the entrained PLS: enter ${name} in the PLS and the entrainment.` : `Enter how much ${name} is on the organic.`)
  if (!(s.oa > 0)) return bad('Scrub O/A must be above zero.')
  if (!(eff > 0 && eff <= 1)) return bad('Scrub stage efficiency must be between 1 and 100%.')
  let yOut: number
  if (s.size === 'fixed') {
    const t = impurityTrain(s, c)
    if (!t) return bad('The scrub stages could not be solved with these inputs.')
    yOut = ((wash ? 0 : t.org) + e * t.ent) * 1000
  } else {
    if (!(s.target > 0 && s.target < 100)) return bad('The removal target must be between 0 and 100%.')
    yOut = yIn * (1 - s.target / 100)
  }
  // Pinch: the operating line from (0, yOut) must stay above the equilibrium line until it reaches yIn
  let X = 1
  for (let i = 0; i < 80 && F(X) < yIn; i++) X *= 2
  if (F(X) >= yIn) { let a = 0; for (let i = 0; i < 100; i++) { const m = (a + X) / 2; if (F(m) < yIn) a = m; else X = m } }
  const nodes = wash ? [] : (impModel(c).kind === 'points' ? c.iso ?? [] : []).map((p) => p.aq)
  const span = Math.min(X, isFinite(eq.lastAq) ? Math.max(eq.lastAq, 1e-9) * 4 : X)
  let inv = 0
  for (const x of [X, ...nodes, ...Array.from({ length: 400 }, (_, i) => (span * (i + 1)) / 400)]) if (x > 0 && x <= X) inv = Math.max(inv, (Math.min(F(x), yIn) - yOut) / x)
  const oaMax = inv > 0 ? 1 / inv : Infinity
  const xOut = (yIn - yOut) * s.oa
  const top = xOut * 3, curve = [0, ...nodes.filter((x) => x > 0 && x < top), ...Array.from({ length: 120 }, (_, i) => (top * (i + 1)) / 120)].sort((a, b) => a - b).map((aq) => ({ aq, org: F(aq) }))
  const warnings = xOut > eq.lastAq * 1.0001 ? [`The spent liquor (${xOut.toPrecision(3)} mg/L ${name}) is beyond the last scrub test point; the isotherm is held flat above it. Add a test point at a higher grade.`] : []
  const base = { oaMax, yIn, yOut, xOut, curve, warnings }
  if (s.size === 'target' && s.oa >= oaMax) return { ...bad(`No number of stages reaches ${+s.target.toFixed(2)}% removal at O/A ${+s.oa.toFixed(2)}: the operating line crosses the equilibrium line. Keep O/A below ${oaMax.toPrecision(3)}, use a stronger or different reagent, or lower the target.`), ...base }
  const walk = (ef: number) => {
    const path: IsoPoint[] = [{ aq: xOut, org: yIn }], rows: StageRow[] = []
    let y = yIn, x = xOut
    for (let n = 1; n <= 20; n++) {
      const next = y - ef * (y - F(x))
      if (next <= yOut + yIn * 1e-7) {
        path.push({ aq: x, org: yOut }); rows.push({ n, aqIn: 0, aqOut: x, orgIn: y, orgOut: yOut })
        return { stages: n - 1 + Math.min(1, (y - yOut) / (y - next)), whole: n, path, rows, tail: { aq: x, org: next } }
      }
      const xn = (next - yOut) * s.oa
      path.push({ aq: x, org: next }, { aq: xn, org: next }); rows.push({ n, aqIn: xn, aqOut: x, orgIn: y, orgOut: next })
      y = next; x = xn
    }
    return null
  }
  const w = walk(eff), i = walk(1)
  if (!w) return { ...bad('More than 20 stages needed. Lower O/A, use a stronger or different reagent, or lower the target.'), ...base }
  return { ok: true, errors: [], ...base, stages: w.stages, whole: w.whole, ideal: i ? i.stages : NaN, path: w.path, rows: w.rows, tail: w.tail }
}

/** Gaussian elimination with partial pivoting for the small stage systems. */
function solveLinear(M: number[][], b: number[]) {
  const n = b.length, a = M.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r
    if (Math.abs(a[p][c]) < 1e-14) return null
    ;[a[c], a[p]] = [a[p], a[c]]
    for (let r = c + 1; r < n; r++) { const f = a[r][c] / a[c][c]; if (f) for (let j = c; j <= n; j++) a[r][j] -= f * a[c][j] }
  }
  const x = new Array<number>(n).fill(0)
  for (let r = n - 1; r >= 0; r--) { let s = a[r][n]; for (let j = r + 1; j < n; j++) s -= a[r][j] * x[j]; x[r] = s / a[r][r] }
  return x
}

export type ScrubTrain = { org: number; ent: number; liquor: number; xs: number[] }
/**
 * One component through n counter-current scrub stages (stage 1 = loaded organic in, spent scrub liquor out).
 * Organic phase y, entrained droplets z and scrub liquor x, per unit organic flow:
 *   y_n = y_(n-1) - eff (y_(n-1) - D x_n)      chemical transfer (skipped for a wash)
 *   z_n = z_(n-1) - eff (z_(n-1) - x_n)        dilution of the entrained droplets
 *   (y_(n-1) - y_n) + e (z_(n-1) - z_n) + (x_(n+1) - x_n) / (O/A) = 0
 */
export function scrubTrain(p: { stages: number; oa: number; eff: number; e: number; orgIn: number; entIn: number; liquorIn: number; D: number | number[]; chemical: boolean }): ScrubTrain | null {
  const N = p.stages, M: number[][] = [], b: number[] = []
  const ey = p.chemical ? p.eff : 0
  const add = (terms: [number, number][], rhs: number) => { const r = new Array<number>(3 * N).fill(0); terms.forEach(([i, v]) => { r[i] += v }); M.push(r); b.push(rhs) }
  for (let n = 0; n < N; n++) {
    const y = 3 * n, z = y + 1, x = y + 2
    const eqY: [number, number][] = [[y, 1], [x, -ey * (typeof p.D === 'number' ? p.D : p.D[n])]], eqZ: [number, number][] = [[z, 1], [x, -p.eff]]
    const bal: [number, number][] = [[y, -1], [z, -p.e], [x, -1 / p.oa]]
    let rY = 0, rZ = 0, rB = 0
    if (n) { eqY.push([y - 3, ey - 1]); eqZ.push([z - 3, p.eff - 1]); bal.push([y - 3, 1], [z - 3, p.e]) }
    else { rY = (1 - ey) * p.orgIn; rZ = (1 - p.eff) * p.entIn; rB -= p.orgIn + p.e * p.entIn }
    if (n < N - 1) bal.push([x + 3, 1 / p.oa]); else rB -= p.liquorIn / p.oa
    add(eqY, rY); add(eqZ, rZ); add(bal, rB)
  }
  const s = solveLinear(M, b)
  return s ? { org: s[3 * N - 3], ent: s[3 * N - 2], liquor: s[2], xs: Array.from({ length: N }, (_, n) => s[3 * n + 2]) } : null
}

export type ScrubRow = { name: string; before: number; after: number; removal: number; toStripKgd: number; liquor: number; org: number; ent: number }

/** Every impurity through one scrub bank. after = org + entrained part, g per L of organic. */
export function scrubRows(s: ScrubCase, orgFlow: number): ScrubRow[] {
  const e = s.ppm * 1e-6
  return s.imps.map((c) => {
    const t = impurityTrain(s, c)
    const before = c.org + e * c.pls, after = t ? t.org + e * t.ent : NaN
    return { name: c.name, before, after, removal: before > 0 ? (1 - after / before) * 100 : NaN, toStripKgd: orgFlow * after * 24, liquor: t ? t.liquor : NaN, org: t ? t.org : NaN, ent: t ? t.ent : NaN }
  })
}

export type ScrubBank = {
  /** Inputs as used: stages from the target, impurities as they arrive from the bank before. */
  s: ScrubCase; size: ScrubSizing; rows: ScrubRow[]
  liquorFlow: number
  /** Pay metal on the organic after this bank and in its spent liquor, g/L. */
  metalOrg: number; metalLiquor: number
  /** Pay metal leaving with the spent liquor, less what came in with it, t/d (negative: the liquor loads the organic). */
  metalOutTd: number
}
export type ScrubChain = {
  ok: boolean; errors: string[]; errorBank: number
  orgFlow: number
  /** Aqueous flow and grade entering extraction, including recycled scrub liquor. */
  aqFlow: number; feedAq: number
  /** Pay metal on the organic that goes to stripping, g/L, and pay metal brought in with fresh liquors, t/d. */
  metalOrg: number; metalInTd: number
  banks: ScrubBank[]
}

/**
 * Scrub and wash banks in series on the organic between extraction and stripping. Each has its own fresh liquor,
 * and its spent liquor goes back to the PLS or out as a bleed. With recycle, the extraction O/A applies to
 * PLS + scrub liquors, and the mixed feed grade is found by iteration.
 * Entrained pay metal is left out of the metal balance. Impurities returned with the liquor are followed in solveFront.
 */
export function scrubChain(p: { banks: ScrubCase[]; flow: number; feed: number; raff: number; oa: number; barren: number }): ScrubChain {
  const loadedAt = (feedAq: number) => p.barren + (feedAq - p.raff) / (p.oa || 1)
  const banks: ScrubBank[] = []
  const bypass = (errors: string[], errorBank = -1): ScrubChain => ({ ok: !errors.length, errors, errorBank, orgFlow: p.flow * p.oa, aqFlow: p.flow, feedAq: p.feed, metalOrg: loadedAt(p.feed), metalInTd: 0, banks })
  if (!p.banks.length) return bypass([])
  let imps = p.banks[0].imps
  for (let i = 0; i < p.banks.length; i++) {
    const b = p.banks[i]
    // Later banks receive the organic of the bank before; only the equilibrium (D or test points) is their own, and entrainment is one figure for the circuit
    const s0: ScrubCase = { ...b, imps: i ? imps.map((c, j) => { const own = b.imps[j] ?? p.banks[0].imps[j]; return { ...c, D: own.D, iso: own.iso, model: own.model, st: own.st } }) : imps, ppm: p.banks[0].ppm, metalIn: b.mode === 'wash' ? 0 : b.metalIn }
    const size = sizeScrub(s0)
    const s = s0.size === 'target' && size.ok ? { ...s0, stages: size.whole } : s0
    const bank: ScrubBank = { s, size, rows: [], liquorFlow: NaN, metalOrg: NaN, metalLiquor: NaN, metalOutTd: NaN }
    banks.push(bank)
    if (!(s.oa > 0)) return bypass(['Scrub O/A must be above zero.'], i)
    if (!(s.eff > 0 && s.eff <= 100)) return bypass(['Scrub stage efficiency must be between 1 and 100%.'], i)
    if (s.size === 'target' && !size.ok) return bypass(size.errors, i)
    const wrong = s.mode === 'scrub' ? s.imps.map((c) => scrubEq(c).error).find(Boolean) : ''
    if (wrong) return bypass([wrong], i)
    const rows = scrubRows(s, 1)
    imps = rows.map((r, j) => ({ ...s.imps[j], pls: r.ent, org: r.org }))
  }
  const back = p.oa * banks.reduce((a, b) => a + (b.s.to === 'pls' ? 1 / b.s.oa : 0), 0)
  if (back >= 1) return bypass(['Too much scrub liquor returns to the PLS for this extraction O/A. Raise scrub O/A or bleed the liquor.'], banks.length - 1)
  const orgFlow = (p.oa * p.flow) / (1 - back)
  banks.forEach((b) => { b.liquorFlow = orgFlow / b.s.oa; b.rows = scrubRows(b.s, orgFlow) })
  const recycled = banks.filter((b) => b.s.to === 'pls')
  const aqFlow = p.flow + recycled.reduce((a, b) => a + b.liquorFlow, 0)
  const metals = (loaded: number) => {
    let y = loaded
    for (const { s, ...b } of banks) {
      const t = scrubTrain({ stages: Math.max(1, Math.round(s.stages)), oa: s.oa, eff: s.eff / 100, e: 0, chemical: s.mode === 'scrub', orgIn: y, entIn: 0, liquorIn: s.metalIn, D: s.metalD })
      if (!t) return false
      const bank = banks.find((q) => q.s === s)!
      bank.metalOrg = t.org; bank.metalLiquor = t.liquor; bank.metalOutTd = (b.liquorFlow * (t.liquor - s.metalIn) * 24) / 1000
      y = t.org
    }
    return true
  }
  let feedAq = p.feed, good = metals(loadedAt(feedAq)), settled = !recycled.length
  for (let i = 0; i < 500 && good && !settled; i++) {
    const next = (p.flow * p.feed + recycled.reduce((a, b) => a + b.liquorFlow * b.metalLiquor, 0)) / aqFlow
    settled = Math.abs(next - feedAq) < 1e-10 * Math.max(1, feedAq)
    feedAq = next
    good = metals(loadedAt(feedAq))
  }
  if (!good) return bypass(['The scrub stages could not be solved with these inputs.'], banks.length - 1)
  if (!settled) return bypass(['The scrub recycle does not settle: too much metal returns with the scrub liquor. Raise scrub O/A or the metal D.'], banks.length - 1)
  return { ok: true, errors: [], errorBank: -1, orgFlow, aqFlow, feedAq, metalOrg: banks[banks.length - 1].metalOrg, metalInTd: banks.reduce((a, b) => a + (b.liquorFlow * b.s.metalIn * 24) / 1000, 0), banks }
}

/* ---------------- Strip banks in series ---------------- */

/** metal: -1 for the pay metal, otherwise the impurity (index) this bank strips. */
export type StripCase = { tests?: ExtTests; metal: number; iso: IsoPoint[]; model: IsoModel; spent: number; advance: number; oa: number; eff: number }
/** Example values for a second strip with fresh, stronger acid. */
export const DEFAULT_STRIP2: StripCase = {
  metal: -1, spent: 0, advance: 5, oa: 10, eff: 90,
  iso: [{ aq: 1, org: 0.02 }, { aq: 2, org: 0.04 }, { aq: 5, org: 0.1 }, { aq: 10, org: 0.25 }, { aq: 20, org: 0.6 }],
  model: { ...DEFAULT_MODEL, qmax: 6, K: 0.005, Kf: 0.02, n: 0.9, D: 0.02 },
}

/** Two columns pasted from a spreadsheet. Handles decimal commas: "0,5<tab>3,2", "0,5; 3,2" and "0.5, 3.2". */
export function parsePoints(text: string): IsoPoint[] {
  const num = (t: string) => Number(t.trim().replace(',', '.'))
  return text.trim().split(/\r?\n/).flatMap((line) => {
    const l = line.trim()
    let c = /[\t;]/.test(l) ? l.split(/[\t;]+/) : /,\s/.test(l) ? l.split(/,\s+/) : /\s/.test(l) ? l.split(/\s+/) : l.split(',')
    if (c.length === 4 && !/[\t;\s.]/.test(l)) c = [`${c[0]}.${c[1]}`, `${c[2]}.${c[3]}`]
    c = c.filter((t) => t.trim() !== '')
    const aq = num(c[0] ?? ''), org = num(c[1] ?? '')
    return c.length >= 2 && isFinite(aq) && isFinite(org) && aq >= 0 && org >= 0 ? [{ aq, org }] : []
  })
}

/* ---------------- Extraction tests with every metal ---------------- */

type Maybe = number | null
export type TestCell = { aq: Maybe; org: Maybe }
/** One metal in the shake-out tests, g/L, row by row with ExtTests.rows. sol and fresh: test solution and fresh organic. unit is for display only. */
export type MetalTests = { sol: Maybe; fresh: Maybe; barren: Maybe; rows: TestCell[]; unit?: 'g' | 'mg' }
/**
 * The tests themselves, with the pay metal. by: organic analysed, or from the mass balance of the test.
 * from 'org': scrub and strip tests, which start from a loaded organic and a liquor that may be barren.
 */
export type ExtTests = { from?: 'org'; by: 'assay' | 'balance'; sol: Maybe; fresh: Maybe; rows: (TestCell & { oa: Maybe })[] }

/** Tests of a calculation that only has pay-metal isotherm points. */
export const testsFrom = (iso: IsoPoint[], from?: 'org'): ExtTests => ({ ...(from ? { from } : {}), by: 'assay', sol: null, fresh: null, rows: iso.map((p) => ({ oa: null, aq: p.aq, org: p.org })) })
export const emptyMetal = (n: number): MetalTests => ({ sol: null, fresh: null, barren: null, unit: 'mg', rows: Array.from({ length: n }, () => ({ aq: null, org: null })) })

const isNum = (v: Maybe | undefined): v is number => typeof v === 'number' && isFinite(v)
/** Organic of one test: as analysed, or fresh + (solution - aqueous) / (O/A). NaN when it cannot be known, negative when the assays contradict each other. */
export function testOrg(t: ExtTests, i: number, m: { sol: Maybe; fresh: Maybe }, c: TestCell | undefined): number {
  if (!c) return NaN
  if (t.by === 'assay' && isNum(c.org)) return c.org
  const oa = t.rows[i]?.oa, sol = t.from ? m.sol ?? 0 : m.sol, fresh = t.from ? m.fresh : m.fresh ?? 0
  return isNum(c.aq) && isNum(sol) && isNum(fresh) && isNum(oa) && oa > 0 ? fresh + (sol - c.aq) / oa : NaN
}
/** Isotherm points of the pay metal. */
export const payPoints = (t: ExtTests): IsoPoint[] => t.rows.flatMap((r, i) => { const org = testOrg(t, i, t, r); return isNum(r.aq) && org >= 0 ? [{ aq: r.aq, org: +org.toPrecision(12) }] : [] })

/** Distribution ratio of a metal against the pay-metal loading of the organic in the same test. */
export type DPoint = { load: number; D: number }
export function dPoints(t: ExtTests, m: MetalTests | undefined): DPoint[] {
  if (!m) return []
  const all = t.rows.flatMap((r, i) => {
    const load = testOrg(t, i, t, r), aq = m.rows[i]?.aq, org = testOrg(t, i, m, m.rows[i])
    return load >= 0 && isNum(aq) && aq > 0 && org >= 0 ? [{ load, D: org / aq }] : []
  }).sort((a, b) => a.load - b.load)
  // Repeats at the same loading are averaged
  const out: (DPoint & { n: number })[] = []
  for (const p of all) { const l = out[out.length - 1]; if (l && Math.abs(l.load - p.load) < 1e-9) { l.D = (l.D * l.n + p.D) / (l.n + 1); l.n++ } else out.push({ ...p, n: 1 }) }
  return out
}
export const dAt = (p: DPoint[], load: number) => {
  if (load <= p[0].load) return p[0].D
  for (let i = 1; i < p.length; i++) if (load <= p[i].load) return p[i - 1].D + ((p[i].D - p[i - 1].D) * (load - p[i - 1].load)) / (p[i].load - p[i - 1].load)
  return p[p.length - 1].D
}

export type CoStage = { n: number; aqOut: number; orgOut: number; D: number }
export type CoExtraction = {
  /** Grade in the feed to extraction (with recycled scrub liquor), raffinate and loaded organic, g/L. */
  feed: number; raff: number; loaded: number; extraction: number
  stages: CoStage[]
  /** A stage is loaded less or more than any test with this metal. */
  outside: boolean
}
/**
 * A metal that follows the pay metal through the extraction stages. The pay metal decides how much room is left on the
 * organic, so D is read from the tests at the pay-metal loading of each stage. eff is the aqueous Murphree efficiency.
 */
export function coExtract(p: { stages: StageRow[]; d: DPoint[]; feed: number; barren: number; oa: number; eff: number }): CoExtraction | null {
  const N = p.stages.length
  if (!N || !p.d.length || !(p.feed >= 0) || !(p.oa > 0)) return null
  const D = p.stages.map((s) => dAt(p.d, s.orgOut)), M: number[][] = [], b: number[] = []
  const add = (t: [number, number][], rhs: number) => { const r = new Array<number>(2 * N).fill(0); t.forEach(([i, v]) => { r[i] += v }); M.push(r); b.push(rhs) }
  for (let n = 0; n < N; n++) {
    const x = 2 * n, y = x + 1
    // D x_n = D (1 - eff) x_(n-1) + eff y_n, and the balance over the stage
    const eq: [number, number][] = [[x, D[n]], [y, -p.eff]], bal: [number, number][] = [[x, 1], [y, p.oa]]
    let re = 0, rb = 0
    if (n) { eq.push([x - 2, -D[n] * (1 - p.eff)]); bal.push([x - 2, -1]) } else { re = D[n] * (1 - p.eff) * p.feed; rb += p.feed }
    if (n < N - 1) bal.push([y + 2, -p.oa]); else rb += p.oa * p.barren
    add(eq, re); add(bal, rb)
  }
  const s = solveLinear(M, b)
  if (!s || s.some((v) => !isFinite(v))) return null
  for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) < 1e-15) s[i] = 0
  const raff = s[2 * N - 2], lo = p.d[0].load, hi = p.d[p.d.length - 1].load
  return {
    feed: p.feed, raff, loaded: s[1], extraction: p.feed > 0 ? (1 - raff / p.feed) * 100 : NaN,
    stages: p.stages.map((q, n) => ({ n: q.n, aqOut: s[2 * n], orgOut: s[2 * n + 1], D: D[n] })),
    outside: p.stages.some((q) => q.orgOut < lo * 0.98 - 1e-9 || q.orgOut > hi * 1.02 + 1e-9),
  }
}

export type SxFront = { ext: ReturnType<typeof extractionStages>; scrub: ScrubChain; co: (CoExtraction | null)[]; settled: boolean }
/**
 * Extraction of all metals together with the scrub banks after it. Metals with extraction tests get their loading from
 * the stages; the rest keep the figure typed in. With scrub liquor returned to the PLS, the pay metal and the tested
 * metals in it come back to extraction, so the two sections are solved in turns until nothing changes.
 */
export function solveFront(p: { iso: (feedAq: number) => IsoPoint[]; tests: ExtTests; imps: Impurity[]; banks: ScrubCase[]; flow: number; feed: number; raff: number; oa: number; barren: number; eff: number }): SxFront {
  const d = p.imps.map((c) => dPoints(p.tests, c.ext)), linked = d.some((x) => x.length > 0)
  const chainOf = (co: (CoExtraction | null)[]) => scrubChain({ banks: p.banks.map((b, i) => (i ? b : { ...b, imps: p.imps.map((c, j) => (co[j] ? { ...c, org: co[j]!.loaded } : c)) })), flow: p.flow, feed: p.feed, raff: p.raff, oa: p.oa, barren: p.barren })
  const extOf = (feedAq: number) => extractionStages({ pts: p.iso(feedAq), feedAq, raffAq: p.raff, oa: p.oa, barrenOrg: p.barren, eff: p.eff })
  let feedAq = linked ? p.feed : NaN, grades = p.imps.map((c) => c.pls)
  if (!linked) { const scrub = chainOf([]); return { ext: extOf(scrub.feedAq), scrub, co: p.imps.map(() => null), settled: true } }
  let out: SxFront | null = null
  for (let i = 0; i < 80; i++) {
    const ext = extOf(feedAq), co = p.imps.map((c, j) => (ext.ok && d[j].length ? coExtract({ stages: ext.rows, d: d[j], feed: grades[j], barren: c.ext?.barren ?? 0, oa: p.oa, eff: p.eff }) : null))
    const scrub = chainOf(co), back = scrub.ok ? scrub.banks.filter((b) => b.s.to === 'pls') : []
    const next = p.imps.map((c, j) => (co[j] ? (p.flow * c.pls + back.reduce((a, b) => a + b.liquorFlow * (b.rows[j]?.liquor ?? 0), 0)) / (scrub.aqFlow || 1) : c.pls))
    const same = Math.abs(scrub.feedAq - feedAq) <= 1e-8 * Math.max(1e-6, feedAq) && next.every((g, j) => Math.abs(g - grades[j]) <= 1e-8 * Math.max(1e-6, grades[j]))
    out = { ext, scrub, co, settled: same }
    if (same || !scrub.ok || !ext.ok) break
    feedAq = scrub.feedAq; grades = next
  }
  // Without extraction there is no loading to scrub
  if (out && !out.ext.ok && p.banks.length) out = { ...out, scrub: { ...out.scrub, ok: false, errors: ['Extraction has to solve first: the metals on the organic are calculated from its stages.'], errorBank: 0 } }
  return { ...out!, settled: out!.settled || !out!.scrub.ok || !out!.ext.ok }
}

/** Example tests, not design data: copper with an oxime, iron and manganese in the same solution. */
export const EXAMPLE_TESTS: { tests: ExtTests; metals: { name: string; pls: number; D: number; ext: MetalTests }[] } = (() => {
  const oa = [5.27, 1.93, 1.14, 0.85, 0.59, 0.45, 0.34, 0.16], aq = [0.1, 0.3, 0.6, 1, 2, 3, 4, 6], org = [1.5, 4, 6.5, 8.2, 10.2, 11.2, 11.8, 12.4]
  const col = (sol: number, a: number[], o: number[]): MetalTests => ({ sol, fresh: 0, barren: 0, unit: 'mg', rows: a.map((v, i) => ({ aq: v, org: o[i] })) })
  return {
    tests: { by: 'assay', sol: 8, fresh: 0, rows: oa.map((r, i) => ({ oa: r, aq: aq[i], org: org[i] })) },
    metals: [
      { name: 'Fe', pls: 3, D: 0.05, ext: col(3, [2.663, 2.883, 2.941, 2.962, 2.979, 2.987, 2.992, 2.997], [0.0639, 0.0605, 0.0515, 0.0444, 0.0352, 0.0293, 0.0245, 0.0195]) },
      { name: 'Mn', pls: 1.5, D: 0.02, ext: col(1.5, [1.491, 1.497, 1.498, 1.499, 1.499, 1.5, 1.5, 1.5], [0.00164, 0.0015, 0.00135, 0.0012, 0.0010500000000000002, 0.0009, 0.0009, 0.00075]) },
    ],
  }
})()

const flat = (v: number) => +v.toPrecision(12)
/** Scrub tests of a bank as one table. Older calculations only have the points of each metal, in mg/L. */
export function scrubTests(s: ScrubCase, count = s.imps.length): { tests: ExtTests; metals: MetalTests[] } {
  const own = Array.from({ length: count }, (_, j) => s.imps[j]), n = Math.max(s.tests?.rows.length ?? 0, ...own.map((c) => c?.st?.rows.length ?? c?.iso?.length ?? 0), 0)
  const tests: ExtTests = s.tests ?? { from: 'org', by: 'assay', sol: null, fresh: null, rows: [] }
  const metals = own.map((c): MetalTests => c?.st ?? { ...emptyMetal(0), rows: (c?.iso ?? []).map((p) => ({ aq: flat(p.aq / 1000), org: flat(p.org / 1000) })) })
  return {
    tests: { ...tests, from: 'org', rows: Array.from({ length: n }, (_, i) => tests.rows[i] ?? { oa: null, aq: null, org: null }) },
    metals: metals.map((m) => ({ ...m, rows: Array.from({ length: n }, (_, i) => m.rows[i] ?? { aq: null, org: null }) })),
  }
}
const slopeOf = (p: IsoPoint[]) => { const x = p.reduce((a, q) => a + q.aq * q.aq, 0); return x > 0 ? p.reduce((a, q) => a + q.aq * q.org, 0) / x : NaN }
/** Takes the entered scrub tests over into the equilibrium of one metal: its points when they rise, else one D through them. */
export function withScrubTests(c: Impurity, t: ExtTests, m: MetalTests): Impurity {
  const iso = t.rows.flatMap((_, i) => { const aq = m.rows[i]?.aq, org = testOrg(t, i, m, m.rows[i]); return isNum(aq) && org >= 0 ? [{ aq: flat(aq * 1000), org: flat(org * 1000) }] : [] })
  const next: Impurity = { ...c, st: m, iso }
  if (JSON.stringify(iso) === JSON.stringify(c.iso ?? [])) return next
  const kind = impModel(c).kind, up = [...iso].sort((a, b) => a.aq - b.aq), rises = up.length >= 2 && up.every((p, i) => !i || p.org >= up[i - 1].org)
  // A curve chosen by the user stays; its parameters are fitted again by hand
  if (kind === 'langmuir' || kind === 'freundlich') return next
  if (rises && (kind === 'points' || (c.iso?.length ?? 0) < 2)) return { ...next, model: { ...impModel(c), kind: 'points' } }
  const D = slopeOf(up), use = D > 0 ? +D.toPrecision(4) : c.D
  return { ...next, D: use, model: { ...impModel(c), kind: 'linear', D: use } }
}
/** One D for the pay metal from its scrub tests, or null. */
export const payScrubD = (t: ExtTests) => { const D = slopeOf(payPoints(t)); return D > 0 ? +D.toPrecision(4) : null }

export type PastedTests = { heads: string[] | null; rows: Maybe[][] }
/** A block copied from a spreadsheet, with or without a heading row. Empty cells stay empty. */
export function parseGrid(text: string): PastedTests | null {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '').map((l) => l.split(/\t|;/).map((c) => c.trim()))
  if (!lines.length) return null
  const num = (c: string): Maybe => { const v = Number(c.replace(/\s/g, '').replace(',', '.')); return c !== '' && isFinite(v) && v >= 0 ? v : null }
  const text0 = lines[0].some((c) => c !== '' && num(c) === null)
  return { heads: text0 ? lines[0] : null, rows: (text0 ? lines.slice(1) : lines).map((l) => l.map(num)) }
}
