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
