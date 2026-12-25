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
      return { ok: true, errors, warnings, loaded, extractionPct, stages: n - 1 + Math.min(1, frac), wholeStages: n, path, rows, pinch: false }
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
      return { ok: true, errors, warnings, stripped, stripPct, stages: n - 1 + Math.min(1, frac), wholeStages: n, path, rows, pinch: false }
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
export function oaSweep(p: ExtractionIn, oaMin: number, n = 28) {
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
/** pls: g/L in the PLS (carried over as entrained droplets); org: g/L co-extracted on the loaded organic; D: org/aq at scrub conditions. */
export type Impurity = { name: string; pls: number; org: number; D: number }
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
}
/** Example values, not design data. */
export const DEFAULT_SCRUB: ScrubCase = {
  mode: 'off', size: 'target', key: 0, target: 80, stages: 2, oa: 10, eff: 90, reagent: 'h2so4', reagentName: '', strength: 10, ppm: 200, metalIn: 0, metalD: 20, to: 'pls',
  imps: [{ name: 'Fe', pls: 3, org: 0.03, D: 0.05 }, { name: 'Mn', pls: 1.5, org: 0, D: 0.02 }],
}

export const SCRUB_REAGENTS: [string, string][] = [
  ['h2so4', 'Dilute sulfuric acid'], ['hcl', 'Dilute hydrochloric acid'], ['oxalic', 'Oxalic acid'], ['metal', 'Pay-metal solution'], ['water', 'Water'], ['other', 'Other reagent'],
]
export const reagentText = (s: ScrubCase) => (s.reagent === 'other' && s.reagentName.trim()) || SCRUB_REAGENTS.find((r) => r[0] === s.reagent)?.[1] || 'Scrub liquor'
/** Water and pay-metal solutions have no separate reagent strength. */
export const hasStrength = (s: ScrubCase) => s.reagent !== 'water' && s.reagent !== 'metal'

/** Fills in fields added after a calculation was saved. A scrub saved with a typed stage count keeps it. */
export const fillScrub = (s: Partial<ScrubCase> | undefined): ScrubCase => ({ ...DEFAULT_SCRUB, ...(s && s.mode && s.mode !== 'off' && !s.size ? { size: 'fixed' as const } : {}), ...s })

export type ScrubSizing = {
  ok: boolean; errors: string[]
  /** Fractional stages at the stage efficiency and at 100%, and whole stages to install. */
  stages: number; ideal: number; whole: number
  /** Highest O/A at which the target can be met with any number of stages. */
  oaMax: number
  /** Impurity on the organic in and out, spent liquor grade (mg/L), and the slope of the equilibrium line. */
  yIn: number; yOut: number; xOut: number; slope: number
  path: IsoPoint[]; rows: StageRow[]
}

/**
 * McCabe-Thiele stages for a scrub or wash, as in stripping but with a barren liquor (stage 1 = loaded organic in).
 * The organic carries co-extracted metal and entrained droplets, so at equilibrium total = (D + entrainment) x.
 * A wash only acts on the droplets, so there the total is the entrained part and D is zero. Values in mg/L.
 */
export function sizeScrub(s: ScrubCase): ScrubSizing {
  const bad = (e: string): ScrubSizing => ({ ok: false, errors: [e], stages: NaN, ideal: NaN, whole: 0, oaMax: NaN, yIn: NaN, yOut: NaN, xOut: NaN, slope: NaN, path: [], rows: [] })
  const c = s.imps[Math.min(s.key, s.imps.length - 1)]
  if (!c) return bad('Add at least one impurity to size the stages.')
  const wash = s.mode === 'wash', e = s.ppm * 1e-6, eff = s.eff / 100
  const slope = (wash ? 0 : c.D) + e
  const yIn = ((wash ? 0 : c.org) + e * c.pls) * 1000
  const name = c.name || 'the impurity'
  if (!(yIn > 0)) return bad(wash ? `A wash is sized on the entrained PLS: enter ${name} in the PLS and the entrainment.` : `Enter how much ${name} is on the organic.`)
  if (!(s.oa > 0)) return bad('Scrub O/A must be above zero.')
  if (!(eff > 0 && eff <= 1)) return bad('Scrub stage efficiency must be between 1 and 100%.')
  let yOut: number
  if (s.size === 'fixed') {
    const t = scrubTrain({ stages: Math.max(1, Math.round(s.stages)), oa: s.oa, eff, e, orgIn: wash ? 0 : c.org, entIn: c.pls, liquorIn: 0, D: c.D, chemical: !wash })
    if (!t) return bad('The scrub stages could not be solved with these inputs.')
    yOut = (t.org + e * t.ent) * 1000
  } else {
    if (!(s.target > 0 && s.target < 100)) return bad('The removal target must be between 0 and 100%.')
    yOut = yIn * (1 - s.target / 100)
  }
  const removal = 1 - yOut / yIn
  const oaMax = slope > 0 ? 1 / (slope * removal) : Infinity
  const base = { oaMax, yIn, yOut, xOut: (yIn - yOut) * s.oa, slope }
  if (s.size === 'target' && s.oa >= oaMax) return { ...bad(`No number of stages reaches ${+s.target.toFixed(2)}% removal at O/A ${+s.oa.toFixed(2)}: the operating line crosses the equilibrium line. Keep O/A below ${oaMax.toPrecision(3)}, use a reagent with a lower D, or lower the target.`), ...base }
  const walk = (ef: number) => {
    const path: IsoPoint[] = [{ aq: base.xOut, org: yIn }], rows: StageRow[] = []
    let y = yIn, x = base.xOut
    for (let n = 1; n <= 20; n++) {
      const next = y - ef * (y - slope * x)
      if (next <= yOut + yIn * 1e-7) {
        path.push({ aq: x, org: yOut }); rows.push({ n, aqIn: 0, aqOut: x, orgIn: y, orgOut: yOut })
        return { stages: n - 1 + Math.min(1, (y - yOut) / (y - next)), whole: n, path, rows }
      }
      const xn = (next - yOut) * s.oa
      path.push({ aq: x, org: next }, { aq: xn, org: next }); rows.push({ n, aqIn: xn, aqOut: x, orgIn: y, orgOut: next })
      y = next; x = xn
    }
    return null
  }
  const w = walk(eff), i = walk(1)
  if (!w) return { ...bad('More than 20 stages needed. Lower O/A, use a reagent with a lower D, or lower the target.'), ...base }
  return { ok: true, errors: [], ...base, stages: w.stages, whole: w.whole, ideal: i ? i.stages : NaN, path: w.path, rows: w.rows }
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

export type ScrubTrain = { org: number; ent: number; liquor: number }
/**
 * One component through n counter-current scrub stages (stage 1 = loaded organic in, spent scrub liquor out).
 * Organic phase y, entrained droplets z and scrub liquor x, per unit organic flow:
 *   y_n = y_(n-1) - eff (y_(n-1) - D x_n)      chemical transfer (skipped for a wash)
 *   z_n = z_(n-1) - eff (z_(n-1) - x_n)        dilution of the entrained droplets
 *   (y_(n-1) - y_n) + e (z_(n-1) - z_n) + (x_(n+1) - x_n) / (O/A) = 0
 */
export function scrubTrain(p: { stages: number; oa: number; eff: number; e: number; orgIn: number; entIn: number; liquorIn: number; D: number; chemical: boolean }): ScrubTrain | null {
  const N = p.stages, M: number[][] = [], b: number[] = []
  const ey = p.chemical ? p.eff : 0
  const add = (terms: [number, number][], rhs: number) => { const r = new Array<number>(3 * N).fill(0); terms.forEach(([i, v]) => { r[i] += v }); M.push(r); b.push(rhs) }
  for (let n = 0; n < N; n++) {
    const y = 3 * n, z = y + 1, x = y + 2
    const eqY: [number, number][] = [[y, 1], [x, -ey * p.D]], eqZ: [number, number][] = [[z, 1], [x, -p.eff]]
    const bal: [number, number][] = [[y, -1], [z, -p.e], [x, -1 / p.oa]]
    let rY = 0, rZ = 0, rB = 0
    if (n) { eqY.push([y - 3, ey - 1]); eqZ.push([z - 3, p.eff - 1]); bal.push([y - 3, 1], [z - 3, p.e]) }
    else { rY = (1 - ey) * p.orgIn; rZ = (1 - p.eff) * p.entIn; rB -= p.orgIn + p.e * p.entIn }
    if (n < N - 1) bal.push([x + 3, 1 / p.oa]); else rB -= p.liquorIn / p.oa
    add(eqY, rY); add(eqZ, rZ); add(bal, rB)
  }
  const s = solveLinear(M, b)
  return s ? { org: s[3 * N - 3], ent: s[3 * N - 2], liquor: s[2] } : null
}

export type ScrubRow = { name: string; before: number; after: number; removal: number; toStripKgd: number; liquor: number; org: number; ent: number }

/** Every impurity through one scrub bank. after = org + entrained part, g per L of organic. */
export function scrubRows(s: ScrubCase, orgFlow: number): ScrubRow[] {
  const e = s.ppm * 1e-6
  return s.imps.map((c) => {
    const t = scrubTrain({ stages: Math.max(1, Math.round(s.stages)), oa: s.oa, eff: s.eff / 100, e, chemical: s.mode === 'scrub', orgIn: c.org, entIn: c.pls, liquorIn: 0, D: c.D })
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
 * Entrained pay metal is left out of the metal balance; impurity recycle does not build up in the PLS figures given.
 */
export function scrubChain(p: { banks: ScrubCase[]; flow: number; feed: number; raff: number; oa: number; barren: number }): ScrubChain {
  const loadedAt = (feedAq: number) => p.barren + (feedAq - p.raff) / (p.oa || 1)
  const banks: ScrubBank[] = []
  const bypass = (errors: string[], errorBank = -1): ScrubChain => ({ ok: !errors.length, errors, errorBank, orgFlow: p.flow * p.oa, aqFlow: p.flow, feedAq: p.feed, metalOrg: loadedAt(p.feed), metalInTd: 0, banks })
  if (!p.banks.length) return bypass([])
  let imps = p.banks[0].imps
  for (let i = 0; i < p.banks.length; i++) {
    const b = p.banks[i]
    // Later banks receive the organic of the bank before; only D is their own, and entrainment is one figure for the circuit
    const s0: ScrubCase = { ...b, imps: i ? imps.map((c, j) => ({ ...c, D: b.imps[j]?.D ?? p.banks[0].imps[j].D })) : imps, ppm: p.banks[0].ppm, metalIn: b.mode === 'wash' ? 0 : b.metalIn }
    const size = sizeScrub(s0)
    const s = s0.size === 'target' && size.ok ? { ...s0, stages: size.whole } : s0
    const bank: ScrubBank = { s, size, rows: [], liquorFlow: NaN, metalOrg: NaN, metalLiquor: NaN, metalOutTd: NaN }
    banks.push(bank)
    if (!(s.oa > 0)) return bypass(['Scrub O/A must be above zero.'], i)
    if (!(s.eff > 0 && s.eff <= 100)) return bypass(['Scrub stage efficiency must be between 1 and 100%.'], i)
    if (s.size === 'target' && !size.ok) return bypass(size.errors, i)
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
export type StripCase = { metal: number; iso: IsoPoint[]; model: IsoModel; spent: number; advance: number; oa: number; eff: number }
/** Example values for a second strip with fresh, stronger acid. */
export const DEFAULT_STRIP2: StripCase = {
  metal: -1, spent: 0, advance: 5, oa: 10, eff: 90,
  iso: [{ aq: 1, org: 0.02 }, { aq: 2, org: 0.04 }, { aq: 5, org: 0.1 }, { aq: 10, org: 0.25 }, { aq: 20, org: 0.6 }],
  model: { ...DEFAULT_MODEL, qmax: 6, K: 0.005, Kf: 0.02, n: 0.9, D: 0.02 },
}
