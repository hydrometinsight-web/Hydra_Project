// Counter-current decantation (CCD) washing. Pure functions.
// Thickener 1 takes the leach slurry, wash enters the last thickener and overflows towards the first.

export type CcdInput = {
  solidsTh: number      // dry solids, t/h
  feedSolids: number    // leach slurry, % solids w/w
  ufSolids: number      // underflow of every thickener, % solids w/w
  liquorSg: number      // one SG for all liquor
  feedGL: number        // dissolved metal in the leach liquor, g/L
  washGL: number        // dissolved metal in the wash, g/L
  washRatio: number     // m3 wash per m3 underflow liquor
  mixing: number        // mixing efficiency, %
  ufLast?: number       // underflow of the last thickener, % solids w/w; 0 or absent = same as the others
}
export type CcdStage = { stage: number; overflowGL: number; underflowGL: number; overflowM3h: number; underflowM3h: number }
export type CcdResult = {
  ok: boolean; error?: string
  feedLiquor: number; ufLiquor: number; wash: number; plsFlow: number; plsGL: number
  lossKgH: number; lossPct: number; recovery: number; stages: CcdStage[]
  inKgH: number; outKgH: number // metal with the leach slurry and wash, and with the PLS and last underflow
}

/** Gaussian elimination with partial pivoting. */
function solve(a: number[][], b: number[]) {
  const n = b.length
  const m = a.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
    ;[m[c], m[p]] = [m[p], m[c]]
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c] / m[c][c]
      if (f) for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r][n]
    for (let k = r + 1; k < n; k++) s -= m[r][k] * x[k]
    x[r] = s / m[r][r]
  }
  return x
}

/**
 * Steady-state balance over n thickeners. A share (1 - mixing) of the underflow liquor volume passes
 * a stage without meeting the wash; the rest mixes fully with the overflow of the next stage.
 */
export function ccd(p: CcdInput, n: number): CcdResult {
  const liquor = (cw: number) => (p.solidsTh * (100 - cw)) / cw / p.liquorSg // m3/h
  const L0 = liquor(p.feedSolids)
  const last = p.ufLast && p.ufLast > 0 ? p.ufLast : p.ufSolids
  const L = Array.from({ length: n }, (_, i) => liquor(i === n - 1 ? last : p.ufSolids)) // liquor in each underflow
  const Lu = L[n - 1]
  const W = p.washRatio * Lu
  const E = p.mixing / 100
  const plsFlow = L0 + W - Lu
  const base = { feedLiquor: L0, ufLiquor: Lu, wash: W, plsFlow, plsGL: 0, lossKgH: 0, lossPct: 0, recovery: 0, stages: [] as CcdStage[], inKgH: 0, outKgH: 0 }
  const nums = [p.solidsTh, p.feedSolids, p.ufSolids, p.liquorSg, p.feedGL]
  if (nums.some((v) => !(v > 0)) || p.feedSolids >= 100 || p.ufSolids >= 100 || last >= 100 || !(E > 0)) return { ...base, ok: false, error: 'Solids rate, % solids, liquor SG, metal in liquor and mixing must be above zero.' }
  if (p.feedSolids > (n > 1 ? p.ufSolids : last)) return { ...base, ok: false, error: 'The leach slurry is thicker than the underflow. Lower the feed % solids or raise the underflow % solids.' }
  if (!(plsFlow > 1e-9)) return { ...base, ok: false, error: 'No overflow is left for the PLS. Raise the wash ratio.' }

  // Overflow of each thickener, from the wash end; V[n] is the wash
  const V = new Array<number>(n + 1).fill(W)
  for (let i = n - 1; i >= 0; i--) V[i] = V[i + 1] + (i === 0 ? L0 : L[i - 1]) - L[i]
  if (V.some((v, i) => i < n && !(v > 1e-9))) return { ...base, ok: false, error: 'A thickener has no overflow. Raise the wash ratio.' }

  // unknowns: y1..yn (overflow), x1..xn (underflow liquor)
  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < n; i++) {
    const mixIn = (i === 0 ? L0 : L[i - 1]) - (1 - E) * L[i] // incoming liquor that mixes
    if (mixIn < 0) return { ...base, ok: false, error: 'Mixing is too low for this change in underflow density. Raise the mixing efficiency.' }
    const mix = new Array<number>(2 * n).fill(0)
    let rhs = 0
    mix[i] = mixIn + V[i + 1]
    if (i === 0) rhs += mixIn * p.feedGL
    else mix[n + i - 1] -= mixIn
    if (i === n - 1) rhs += W * p.washGL
    else mix[i + 1] -= V[i + 1]
    A.push(mix); b.push(rhs)
    const uf = new Array<number>(2 * n).fill(0)
    uf[n + i] = 1
    uf[i] = -E
    let r2 = 0
    if (i === 0) r2 = (1 - E) * p.feedGL
    else uf[n + i - 1] -= 1 - E
    A.push(uf); b.push(r2)
  }
  const s = solve(A, b)
  const lossKgH = Lu * s[2 * n - 1] // g/L = kg/m3
  const feedKgH = L0 * p.feedGL
  return {
    ...base, ok: true, plsGL: s[0], lossKgH, lossPct: (lossKgH / feedKgH) * 100, recovery: 100 - (lossKgH / feedKgH) * 100,
    inKgH: feedKgH + W * p.washGL, outKgH: plsFlow * s[0] + lossKgH,
    stages: Array.from({ length: n }, (_, i) => ({ stage: i + 1, overflowGL: s[i], underflowGL: s[n + i], overflowM3h: V[i], underflowM3h: L[i] })),
  }
}

export const MAX_STAGES = 10

/** Fewest thickeners that reach a target wash recovery, or null if 10 are not enough. */
export function stagesFor(p: CcdInput, target: number) {
  for (let n = 1; n <= MAX_STAGES; n++) {
    const r = ccd(p, n)
    if (r.ok && r.recovery >= target) return n
  }
  return null
}

/** Wash ratio that reaches a target recovery with n thickeners (bisection), or null if 10:1 is not enough. */
export function washFor(p: CcdInput, n: number, target: number) {
  const rec = (w: number) => { const r = ccd({ ...p, washRatio: w }, n); return r.ok ? r.recovery : -1 }
  let hi = 10
  let lo = 0
  if (rec(hi) < target) return null
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (rec(m) >= target) hi = m; else lo = m }
  return hi
}

export type Sizing = { area: number; diameter: number; rise: number; by: 'solids' | 'overflow' }
/** Size of one thickener: area for the solids or for the overflow, whichever is larger. Loading in t/h per m2, rise rate in m/h. */
export function thickenerSize(solidsTh: number, overflowM3h: number, loading: number, maxRise: number): Sizing {
  const s = solidsTh / loading, o = overflowM3h / maxRise, area = Math.max(s, o)
  return { area, diameter: Math.sqrt((4 * area) / Math.PI), rise: overflowM3h / area, by: s >= o ? 'solids' : 'overflow' }
}

export type CostRow = { n: number; ok: boolean; lossPct: number; valueLost: number; cost: number; total: number }
/** Value lost with the residue plus the yearly cost of the thickeners, for 1 to 10 thickeners. Money per year; price per tonne. */
export function costByStages(p: CcdInput, hours: number, price: number, perThickener: number): { rows: CostRow[]; best: number } {
  const rows = Array.from({ length: MAX_STAGES }, (_, i) => {
    const r = ccd(p, i + 1), valueLost = ((r.lossKgH * hours) / 1000) * price, cost = (i + 1) * perThickener
    return { n: i + 1, ok: r.ok, lossPct: r.lossPct, valueLost, cost, total: valueLost + cost }
  })
  const ok = rows.filter((r) => r.ok)
  return { rows, best: ok.length ? ok.reduce((a, r) => (r.total < a.total - 1e-9 ? r : a)).n : 0 }
}
