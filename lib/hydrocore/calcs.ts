// HydroCore calculators. Pure functions so they can be tested and reused by the flowsheet later.
export const FARADAY = 96485.33212 // C/mol

export const METALS: Record<string, { name: string; M: number; n: number }> = {
  Cu: { name: 'Copper', M: 63.546, n: 2 },
  Ni: { name: 'Nickel', M: 58.693, n: 2 },
  Co: { name: 'Cobalt', M: 58.933, n: 2 },
  Zn: { name: 'Zinc', M: 65.38, n: 2 },
  Mn: { name: 'Manganese', M: 54.938, n: 2 },
}

/** Electrowinning by Faraday's law. */
export function electrowinning(p: { metal: string; currentA: number; cells: number; ce: number; voltage: number; hoursPerDay: number }) {
  const m = METALS[p.metal]
  const ce = p.ce / 100
  const kgPerHour = (p.currentA * p.cells * 3600 * m.M * ce) / (m.n * FARADAY) / 1000
  const tPerDay = (kgPerHour * p.hoursPerDay) / 1000
  // J per gram = V · n·F / (M · CE); ×1e6 g/t, ÷3.6e6 J/kWh
  const kWhPerT = ((p.voltage * m.n * FARADAY) / (m.M * ce)) * (1e6 / 3.6e6)
  const powerKW = (p.voltage * p.currentA * p.cells) / 1000
  return { kgPerHour, tPerDay, tPerYear: tPerDay * 365, kWhPerT, powerKW, gPerAh: (m.M * ce) / (m.n * FARADAY) * 3600 }
}

/** Current needed for a target production. */
export function currentFor(p: { metal: string; tPerDay: number; cells: number; ce: number; hoursPerDay: number }) {
  const m = METALS[p.metal]
  const kgPerHour = (p.tPerDay * 1000) / p.hoursPerDay
  return (kgPerHour * 1000 * m.n * FARADAY) / (3600 * m.M * (p.ce / 100) * Math.max(1, p.cells))
}

export const REAGENTS: Record<string, { name: string; M: number; molPerAcid: number; ca: boolean; co2: boolean }> = {
  CaCO3: { name: 'Limestone, CaCO3', M: 100.087, molPerAcid: 1, ca: true, co2: true },
  CaO: { name: 'Quicklime, CaO', M: 56.077, molPerAcid: 1, ca: true, co2: false },
  'Ca(OH)2': { name: 'Hydrated lime, Ca(OH)2', M: 74.093, molPerAcid: 1, ca: true, co2: false },
  MgO: { name: 'Magnesia, MgO', M: 40.304, molPerAcid: 1, ca: false, co2: false },
  NaOH: { name: 'Caustic soda, NaOH', M: 39.997, molPerAcid: 2, ca: false, co2: false },
  Na2CO3: { name: 'Soda ash, Na2CO3', M: 105.988, molPerAcid: 1, ca: false, co2: true },
}
const M_H2SO4 = 98.079
const M_GYPSUM = 172.17 // CaSO4·2H2O
const M_CO2 = 44.009

/** Reagent needed to neutralise free sulfuric acid. */
export function neutralisation(p: { flowM3h: number; acidGL: number; reagent: string; purity: number; utilisation: number }) {
  const r = REAGENTS[p.reagent]
  const acidKgH = p.flowM3h * p.acidGL // g/L = kg/m³
  const acidKmolH = acidKgH / M_H2SO4
  const pureKgH = acidKmolH * r.molPerAcid * r.M
  const reagentKgH = pureKgH / (p.purity / 100) / (p.utilisation / 100)
  return {
    acidKgH,
    reagentKgH,
    reagentTPerDay: (reagentKgH * 24) / 1000,
    ratio: acidKgH > 0 ? reagentKgH / acidKgH : 0, // kg reagent per kg acid
    gypsumKgH: r.ca ? acidKmolH * M_GYPSUM : 0,
    co2KgH: r.co2 ? acidKmolH * M_CO2 : 0,
  }
}

/** Slurry properties from % solids by mass and phase SGs. */
export function slurry(p: { solidsPct: number; sgSolids: number; sgLiquid: number; drySolidsTh: number }) {
  const cw = p.solidsPct / 100
  const sg = 1 / (cw / p.sgSolids + (1 - cw) / p.sgLiquid)
  const cv = (cw * sg) / p.sgSolids
  const slurryTh = cw > 0 ? p.drySolidsTh / cw : 0
  const slurryM3h = slurryTh / sg
  const liquidTh = slurryTh - p.drySolidsTh
  return { sg, volPct: cv * 100, slurryTh, slurryM3h, liquidTh, liquidM3h: liquidTh / p.sgLiquid, solidsGL: cv * p.sgSolids * 1000 }
}

export type IsoPoint = { aq: number; org: number }

/** Organic loading in equilibrium with an aqueous concentration, by linear interpolation. */
export function isoOrg(pts: IsoPoint[], aq: number) {
  if (aq <= pts[0].aq) return (pts[0].org * aq) / Math.max(pts[0].aq, 1e-9)
  for (let i = 1; i < pts.length; i++) if (aq <= pts[i].aq) {
    const a = pts[i - 1], b = pts[i]
    return a.org + ((b.org - a.org) * (aq - a.aq)) / (b.aq - a.aq)
  }
  return pts[pts.length - 1].org
}
/** Aqueous concentration in equilibrium with an organic loading (inverse of isoOrg). */
export function isoAq(pts: IsoPoint[], org: number) {
  if (org <= pts[0].org) return (pts[0].aq * org) / Math.max(pts[0].org, 1e-9)
  for (let i = 1; i < pts.length; i++) if (org <= pts[i].org) {
    const a = pts[i - 1], b = pts[i]
    return b.org === a.org ? a.aq : a.aq + ((b.aq - a.aq) * (org - a.org)) / (b.org - a.org)
  }
  return NaN // above the highest loading measured
}

/**
 * Counter-current extraction stages by McCabe-Thiele stepping from the feed end.
 * Operating line: org = barren + (aq - raffinate) / OA.
 */
export function sxStages(p: { pts: IsoPoint[]; feedAq: number; raffAq: number; oa: number; barrenOrg: number; maxStages?: number }) {
  const pts = [...p.pts].filter((x) => x.aq >= 0 && x.org >= 0).sort((a, b) => a.aq - b.aq)
  const errors: string[] = []
  if (pts.length < 2) errors.push('Enter at least two isotherm points.')
  for (let i = 1; i < pts.length; i++) if (pts[i].org < pts[i - 1].org) { errors.push('Organic loading must rise with aqueous concentration.'); break }
  if (!(p.feedAq > p.raffAq)) errors.push('The feed must be richer than the target raffinate.')
  if (!(p.oa > 0)) errors.push('O/A must be above zero.')
  const loaded = p.barrenOrg + (p.feedAq - p.raffAq) / (p.oa || 1)
  if (errors.length) return { ok: false as const, errors, loaded, steps: [] as IsoPoint[][], stages: 0, wholeStages: 0, pinch: false }
  if (p.barrenOrg >= isoOrg(pts, p.raffAq)) errors.push('Barren organic is too loaded to reach this raffinate: it is above the isotherm at the raffinate end.')
  if (loaded > isoOrg(pts, p.feedAq)) errors.push('Loaded organic would sit above the isotherm at the feed. Raise O/A or accept a higher raffinate.')
  if (errors.length) return { ok: false as const, errors, loaded, steps: [] as IsoPoint[][], stages: 0, wholeStages: 0, pinch: false }
  const max = p.maxStages ?? 15
  const steps: IsoPoint[][] = []
  let org = loaded
  let aq = p.feedAq
  let stages = 0
  let pinch = false
  while (stages < max) {
    const aqEq = isoAq(pts, org)
    if (!isFinite(aqEq)) { pinch = true; break }
    steps.push([{ aq, org }, { aq: aqEq, org }])
    stages++
    if (aqEq <= p.raffAq + 1e-9) {
      // fractional last stage
      const prevAq = aq
      const frac = (prevAq - p.raffAq) / Math.max(prevAq - aqEq, 1e-12)
      return { ok: true as const, errors: [], loaded, steps, stages: stages - 1 + Math.min(1, frac), wholeStages: stages, pinch: false }
    }
    const orgNext = p.barrenOrg + (aqEq - p.raffAq) / p.oa
    steps[steps.length - 1].push({ aq: aqEq, org: orgNext })
    if (Math.abs(aq - aqEq) < 1e-6) { pinch = true; break }
    aq = aqEq
    org = orgNext
  }
  return { ok: false as const, errors: [pinch ? 'The operating line touches the isotherm (pinch). Raise O/A.' : `More than ${max} stages needed. Raise O/A or relax the raffinate target.`], loaded, steps, stages, wholeStages: stages, pinch: true }
}
