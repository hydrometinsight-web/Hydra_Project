// Aqueous equilibrium for acid liquors: pH, speciation, and hydroxide, sulfide and gypsum precipitation. Pure functions.
// Constants: MINTEQA2 version 4 (US EPA) as distributed with PHREEQC by the USGS (minteq.v4.dat), 25 °C, with the
// reaction enthalpy (kJ/mol) for other temperatures. Activity coefficients by Davies, held constant above I = 0.5.

export type Medium = 'sulfate' | 'chloride'
/** Complex: OH, SO4 and Cl per metal ion, log K of M + q H2O + s SO4 + c Cl = complex + q H+, enthalpy. */
type Cx = [q: number, s: number, c: number, logK: number, dH: number, label: string]
/** Solid: solid + nH H+ = M + nSO4 SO4 + nHS HS-. M is g per mol of metal. */
export type Solid = { id: string; label: string; kind: 'hydroxide' | 'sulfide' | 'sulfate'; logK: number; dH: number; nH: number; nSO4: number; nHS: number; M: number }
export type MetalDef = { id: string; el: string; name: string; label: string; M: number; z: number; color: string; cx: Cx[]; fresh: Solid; aged?: Solid; sulfide?: Solid; sulfate?: Solid }

const oh = (label: string, logK: number, dH: number, nH: number, M: number): Solid => ({ id: label, label, kind: 'hydroxide', logK, dH, nH, nSO4: 0, nHS: 0, M })
const su = (label: string, logK: number, dH: number, M: number): Solid => ({ id: label, label, kind: 'sulfide', logK, dH, nH: 1, nSO4: 0, nHS: 1, M })
const so = (label: string, logK: number, dH: number, M: number): Solid => ({ id: label, label, kind: 'sulfate', logK, dH, nH: 0, nSO4: 1, nHS: 0, M })

export const METALS_AQ: MetalDef[] = [
  { id: 'Fe3', el: 'Fe', name: 'Iron(III)', label: 'Fe³⁺', M: 55.845, z: 3, color: '#e07b39', cx: [[1, 0, 0, -2.187, 41.81, 'FeOH²⁺'], [2, 0, 0, -4.594, 0, 'Fe(OH)₂⁺'], [3, 0, 0, -12.56, 103.8, 'Fe(OH)₃ aq'], [4, 0, 0, -21.588, 0, 'Fe(OH)₄⁻'], [0, 1, 0, 4.05, 25, 'FeSO₄⁺'], [0, 2, 0, 5.38, 19.2, 'Fe(SO₄)₂⁻'], [0, 0, 1, 1.48, 23, 'FeCl²⁺'], [0, 0, 2, 2.13, 0, 'FeCl₂⁺'], [0, 0, 3, 1.13, 0, 'FeCl₃ aq']], fresh: oh('Fe(OH)₃', 3.191, -73.374, 3, 106.867), aged: oh('FeOOH, goethite', 0.491, -60.584, 3, 88.851) },
  { id: 'Al', el: 'Al', name: 'Aluminium', label: 'Al³⁺', M: 26.982, z: 3, color: '#9fb3c8', cx: [[1, 0, 0, -4.997, 47.81, 'AlOH²⁺'], [2, 0, 0, -10.094, 0, 'Al(OH)₂⁺'], [3, 0, 0, -16.791, 0, 'Al(OH)₃ aq'], [4, 0, 0, -22.688, 173.24, 'Al(OH)₄⁻'], [0, 1, 0, 3.89, 28, 'AlSO₄⁺'], [0, 2, 0, 4.92, 11.9, 'Al(SO₄)₂⁻']], fresh: oh('Al(OH)₃', 10.8, -111, 3, 78.003), aged: oh('Al(OH)₃, gibbsite', 8.291, -95.395, 3, 78.003) },
  { id: 'Cr', el: 'Cr', name: 'Chromium(III)', label: 'Cr³⁺', M: 51.996, z: 3, color: '#4fae9a', cx: [[1, 0, 0, -3.657, 51.71, 'CrOH²⁺'], [2, 0, 0, -9.5688, 129.62, 'Cr(OH)₂⁺'], [3, 0, 0, -17.991, 129.62, 'Cr(OH)₃ aq'], [4, 0, 0, -27.388, 129.62, 'Cr(OH)₄⁻'], [0, 1, 0, 3.3683, 31, 'CrSO₄⁺'], [1, 1, 0, -1.2817, 129.62, 'CrOHSO₄ aq'], [0, 0, 1, 0.112, 26, 'CrCl²⁺']], fresh: oh('Cr(OH)₃', 8.8188, -159.39, 3, 103.018) },
  { id: 'Cu', el: 'Cu', name: 'Copper', label: 'Cu²⁺', M: 63.546, z: 2, color: '#2f8fd0', cx: [[1, 0, 0, -7.497, 35.81, 'CuOH⁺'], [2, 0, 0, -16.194, 0, 'Cu(OH)₂ aq'], [3, 0, 0, -26.879, 0, 'Cu(OH)₃⁻'], [4, 0, 0, -39.98, 0, 'Cu(OH)₄²⁻'], [0, 1, 0, 2.36, 8.7, 'CuSO₄ aq'], [0, 0, 1, 0.2, 8.3, 'CuCl⁺'], [0, 0, 2, -0.26, 44.183, 'CuCl₂ aq']], fresh: oh('Cu(OH)₂', 8.674, -56.42, 2, 97.561), aged: oh('CuO, tenorite', 7.644, -64.867, 2, 79.545), sulfide: su('CuS', -22.3, 97, 95.606) },
  { id: 'Zn', el: 'Zn', name: 'Zinc', label: 'Zn²⁺', M: 65.38, z: 2, color: '#a78bfa', cx: [[1, 0, 0, -8.997, 55.81, 'ZnOH⁺'], [2, 0, 0, -17.794, 0, 'Zn(OH)₂ aq'], [3, 0, 0, -28.091, 0, 'Zn(OH)₃⁻'], [4, 0, 0, -40.488, 0, 'Zn(OH)₄²⁻'], [0, 1, 0, 2.34, 6.2, 'ZnSO₄ aq'], [0, 2, 0, 3.28, 0, 'Zn(SO₄)₂²⁻'], [0, 0, 1, 0.4, 5.4, 'ZnCl⁺'], [0, 0, 2, 0.6, 37, 'ZnCl₂ aq'], [0, 0, 3, 0.5, 39.999, 'ZnCl₃⁻'], [0, 0, 4, 0.199, 45.857, 'ZnCl₄²⁻']], fresh: oh('Zn(OH)₂', 12.474, -80.62, 2, 99.395), aged: oh('ZnO', 11.334, -89.62, 2, 81.379), sulfide: su('ZnS', -9.052, 15.355, 97.44) },
  { id: 'Ni', el: 'Ni', name: 'Nickel', label: 'Ni²⁺', M: 58.693, z: 2, color: '#3fae78', cx: [[1, 0, 0, -9.897, 51.81, 'NiOH⁺'], [2, 0, 0, -18.994, 0, 'Ni(OH)₂ aq'], [3, 0, 0, -29.991, 0, 'Ni(OH)₃⁻'], [0, 1, 0, 2.3, 5.8, 'NiSO₄ aq'], [0, 2, 0, 0.82, 0, 'Ni(SO₄)₂²⁻'], [0, 0, 1, 0.408, 2, 'NiCl⁺'], [0, 0, 2, -1.89, 0, 'NiCl₂ aq']], fresh: oh('Ni(OH)₂', 12.794, -95.96, 2, 92.708), sulfide: su('NiS', -5.6, 0, 90.753) },
  { id: 'Co', el: 'Co', name: 'Cobalt', label: 'Co²⁺', M: 58.933, z: 2, color: '#d0628c', cx: [[1, 0, 0, -9.697, 0, 'CoOH⁺'], [2, 0, 0, -18.794, 0, 'Co(OH)₂ aq'], [3, 0, 0, -31.491, 0, 'Co(OH)₃⁻'], [4, 0, 0, -46.288, 0, 'Co(OH)₄²⁻'], [0, 1, 0, 2.3, 6.2, 'CoSO₄ aq'], [0, 0, 1, 0.539, 2, 'CoCl⁺']], fresh: oh('Co(OH)₂', 13.094, -90.2, 2, 92.948), sulfide: su('CoS', -7.44, 0, 90.993) },
  { id: 'Mn', el: 'Mn', name: 'Manganese(II)', label: 'Mn²⁺', M: 54.938, z: 2, color: '#e2a9c4', cx: [[1, 0, 0, -10.597, 55.81, 'MnOH⁺'], [3, 0, 0, -34.8, 0, 'Mn(OH)₃⁻'], [4, 0, 0, -48.288, 0, 'Mn(OH)₄²⁻'], [0, 1, 0, 2.25, 8.7, 'MnSO₄ aq'], [0, 0, 1, 0.1, 0, 'MnCl⁺'], [0, 0, 2, 0.25, 0, 'MnCl₂ aq'], [0, 0, 3, -0.31, 0, 'MnCl₃⁻']], fresh: oh('Mn(OH)₂', 15.194, -97.01, 2, 88.953), sulfide: su('MnS', 0.17, -32, 86.998) },
  { id: 'Fe2', el: 'Fe', name: 'Iron(II)', label: 'Fe²⁺', M: 55.845, z: 2, color: '#8fbf6a', cx: [[1, 0, 0, -9.397, 55.81, 'FeOH⁺'], [2, 0, 0, -20.494, 119.62, 'Fe(OH)₂ aq'], [3, 0, 0, -28.991, 126.43, 'Fe(OH)₃⁻'], [0, 1, 0, 2.39, 8, 'FeSO₄ aq']], fresh: oh('Fe(OH)₂', 13.564, -91.8, 2, 89.86), sulfide: su('FeS', -2.95, -11, 87.905) },
  { id: 'Cd', el: 'Cd', name: 'Cadmium', label: 'Cd²⁺', M: 112.414, z: 2, color: '#c9b458', cx: [[1, 0, 0, -10.097, 54.81, 'CdOH⁺'], [2, 0, 0, -20.294, 0, 'Cd(OH)₂ aq'], [3, 0, 0, -32.505, 0, 'Cd(OH)₃⁻'], [4, 0, 0, -47.288, 0, 'Cd(OH)₄²⁻'], [0, 1, 0, 2.37, 8.7, 'CdSO₄ aq'], [0, 2, 0, 3.5, 0, 'Cd(SO₄)₂²⁻'], [0, 0, 1, 1.98, 1, 'CdCl⁺'], [0, 0, 2, 2.6, 3, 'CdCl₂ aq'], [0, 0, 3, 2.4, 10, 'CdCl₃⁻']], fresh: oh('Cd(OH)₂', 13.73, -86.902, 2, 146.43), aged: oh('Cd(OH)₂, crystalline', 13.644, -94.62, 2, 146.43), sulfide: su('CdS', -14.36, 55, 144.474) },
  { id: 'Pb', el: 'Pb', name: 'Lead', label: 'Pb²⁺', M: 207.2, z: 2, color: '#8a94a3', cx: [[1, 0, 0, -7.597, 0, 'PbOH⁺'], [2, 0, 0, -17.094, 0, 'Pb(OH)₂ aq'], [3, 0, 0, -28.091, 0, 'Pb(OH)₃⁻'], [4, 0, 0, -39.699, 0, 'Pb(OH)₄²⁻'], [0, 1, 0, 2.69, 0, 'PbSO₄ aq'], [0, 2, 0, 3.47, 0, 'Pb(SO₄)₂²⁻'], [0, 0, 1, 1.55, 8.7, 'PbCl⁺'], [0, 0, 2, 2.2, 12, 'PbCl₂ aq'], [0, 0, 3, 1.8, 4, 'PbCl₃⁻'], [0, 0, 4, 1.46, 14.77, 'PbCl₄²⁻']], fresh: oh('Pb(OH)₂', 13.514, -56.14, 2, 241.215), sulfide: su('PbS', -13.97, 80, 239.265), sulfate: so('PbSO₄', -7.79, 12, 303.26) },
  { id: 'Mg', el: 'Mg', name: 'Magnesium', label: 'Mg²⁺', M: 24.305, z: 2, color: '#7dd3c0', cx: [[1, 0, 0, -11.397, 67.81, 'MgOH⁺'], [0, 1, 0, 2.26, 5.8, 'MgSO₄ aq']], fresh: oh('Mg(OH)₂', 18.794, -113.996, 2, 58.319), aged: oh('Mg(OH)₂, brucite', 16.844, -113.996, 2, 58.319) },
  { id: 'Ca', el: 'Ca', name: 'Calcium', label: 'Ca²⁺', M: 40.078, z: 2, color: '#b9a77a', cx: [[1, 0, 0, -12.697, 64.11, 'CaOH⁺'], [0, 1, 0, 2.36, 7.1, 'CaSO₄ aq']], fresh: oh('Ca(OH)₂', 22.804, -128.62, 2, 74.093), sulfate: so('Gypsum', -4.61, 1, 172.17) },
]
export const metalOf = (id: string) => METALS_AQ.find((m) => m.id === id)

const R = 8.314462, LN10 = Math.LN10
const kT = (logK: number, dH: number, T: number) => 10 ** (logK - ((dH * 1000) / (R * LN10)) * (1 / T - 1 / 298.15))
/** Davies, with the ionic strength held at 0.5 above that. */
const davies = (I: number, T: number) => { const i = Math.min(0.5, Math.max(0, I)), s = Math.sqrt(i), a = 0.509 * (1 + 0.0017 * (T - 298.15)); return -a * (s / (1 + s) - 0.3 * i) }

export type State = {
  tot: Record<string, number>   // metal, mol/L
  so4: number; cl: number; na: number; s: number // totals, mol/L; na also stands for other +1 ions, s for sulfide
  tempC: number; aged: boolean; solids: boolean
}
type Row = { id: string; aq: number; free: number; sat: number; ppt: Record<string, number>; cx: { label: string; c: number }[] }
export type Eqm = { pH: number; rows: Row[]; I: number; H: number; OH: number; so4: number; hso4: number; hs: number; h2s: number; toth: number; ok: boolean }

/** Root of an increasing function of ln x; returns both sides and where the target lies between them, for jumps between two solids. */
function root(f: (x: number) => number, target: number, hi: number, near = 0): [number, number, number] {
  let a = Math.log(1e-45), b = Math.log(hi), fb = f(hi), fa = 0
  if (fb <= target) return [hi, hi, 1]
  if (near > 0 && near < hi) {
    // Close in on the last answer first
    for (const w of [1e-3, 0.05, 1]) { const l = Math.log(near) - w, u = Math.log(near) + w; let hit = false; if (l > a) { const v = f(Math.exp(l)); if (v < target) { a = l; fa = v; hit = true } else { b = l; fb = v } } if (u < b) { const v = f(Math.exp(u)); if (v >= target) { b = u; fb = v } else { a = u; fa = v; hit = false } } if (hit && b <= u + 1e-12) break }
  }
  for (let i = 0; i < 90 && b - a > 1e-10; i++) {
    // A secant step two times out of three, a halving otherwise
    let m = (a + b) / 2
    if (i % 3 !== 2 && fb > fa) { const q = a + ((target - fa) / (fb - fa)) * (b - a), e = (b - a) * 1e-3; m = Math.min(b - e, Math.max(a + e, q)) }
    const v = f(Math.exp(m))
    if (v < target) { a = m; fa = v } else { b = m; fb = v }
    if (Math.abs(v - target) < 1e-11 * target) return [Math.exp(m), Math.exp(m), 1]
  }
  return [Math.exp(a), Math.exp(b), fb > fa ? Math.min(1, Math.max(0, (target - fa) / (fb - fa))) : 1]
}

export type Warm = { I: number; sa: number; ca: number; hsa: number }
/** Equilibrium of a liquor at a given pH. */
export function equilibrium(st: State, pH: number, warm?: Warm): Eqm {
  const T = st.tempC + 273.15, h = 10 ** -pH, Kw = kT(-13.997, 55.81, T), Kh = kT(1.99, 22, T), Kh2s = kT(7.02, -22, T), Kna = kT(0.73, 1, T)
  const ms = METALS_AQ.filter((m) => (st.tot[m.id] ?? 0) > 0).map((m) => ({
    m, tot: st.tot[m.id], cx: m.cx.map(([q, s, c, k, dH, label]) => ({ q, s, c, z: m.z - q - 2 * s - c, k: kT(k, dH, T) * h ** -q, label })),
    solids: st.solids ? [st.aged && m.aged ? m.aged : m.fresh, m.sulfide, m.sulfate].flatMap((x) => (x && (!x.nHS || st.s > 0) ? [{ x, k: kT(x.logK, x.dH, T) * h ** x.nH }] : [])) : [],
  }))
  let I = Math.min(3, 0.5 * (4 * st.so4 + st.cl + st.na + h + ms.reduce((a, r) => a + r.tot * r.m.z ** 2, 0))), sa = st.so4 * 0.2, ca = st.cl * 0.7, hsa = 0
  if (warm && warm.I > 0) { I = warm.I; if (warm.sa) sa = warm.sa; if (warm.ca) ca = warm.ca; hsa = warm.hsa }
  let done = false, res!: Omit<Eqm, 'pH' | 'ok'>
  for (let it = 0; it < 80 && !done; it++) {
    const lg = davies(I, T), g = (z: number) => 10 ** (lg * z * z), g1 = g(1), g2 = g(2)
    /** One metal at given activities of sulfate and sulfide. */
    const one = (r: (typeof ms)[number], s: number, hs: number) => {
      let A = 1 / g(r.m.z), Bs = 0, Bc = 0, Q = 0
      for (const c of r.cx) { const v = (c.k * (c.s === 0 ? 1 : c.s === 1 ? s : s * s) * (c.c === 0 ? 1 : ca ** c.c)) / g(c.z); A += v; Bs += c.s * v; Bc += c.c * v; Q += c.q * v }
      let a = r.tot / A, sol: Solid | null = null, sat = Infinity
      for (const { x, k } of r.solids) { const lim = k / (x.nSO4 ? s : 1) / (x.nHS ? hs : 1); if (lim < sat) sat = lim; if (lim < a) { a = lim; sol = x } }
      return { a, sol, sat, p: sol ? Math.max(0, r.tot - a * A) : 0, A, Bs, Bc, Q }
    }
    const useS = (s: number) => s / g2 + (Kh * h * s) / g1 + (Kna * (st.na * g1) * s) / g1 / (1 + (Kna * s)) + ms.reduce((acc, r) => { const o = one(r, s, hsa); return acc + o.a * o.Bs + o.p * (o.sol?.nSO4 ?? 0) }, 0)
    const [s0, s1, ts] = st.so4 > 0 ? root(useS, st.so4, st.so4 * g2 * 1.001, sa) : [0, 0, 1]
    sa = s1
    let h0 = 0, h1 = 0, th = 1
    if (st.s > 0) {
      const useH = (x: number) => x / g1 + Kh2s * h * x + ms.reduce((acc, r) => { const o = one(r, s1, x); return acc + o.p * (o.sol?.nHS ?? 0) }, 0)
      ;[h0, h1, th] = root(useH, st.s, st.s * 1.001, hsa)
      hsa = h1
    }
    // A blend of both sides of a jump keeps the sulfate and sulfide balances closed when two solids share a metal
    const lo = ms.map((r) => one(r, s0, h0 || h1)), hi = ms.map((r) => one(r, s1, h1)), t = st.s > 0 ? th : ts
    let i = h / g1 + Kw / h / g1 + 4 * (s1 / g2) + (Kh * h * s1) / g1 + ca / g1 + st.na + h1 / g1, clB = 0
    let toth = h / g1 - Kw / h / g1 + (Kh * h * s1) / g1 + Kh2s * h * h1
    const rows = ms.map((r, j): Row => {
      const L = lo[j], H = hi[j], ppt: Record<string, number> = {}
      const add = (o: typeof H, w: number) => { if (o.sol && o.p * w > 0) { ppt[o.sol.id] = (ppt[o.sol.id] ?? 0) + o.p * w; toth -= o.p * w * (o.sol.nH) } }
      if (L.sol === H.sol) add(H, 1); else { add(L, 1 - t); add(H, t) }
      const a = H.a, free = a / g(r.m.z), cx = r.cx.map((c) => ({ c: (c.k * a * sa ** c.s * ca ** c.c) / g(c.z), q: c.q, z: c.z, cl: c.c, label: c.label }))
      i += free * r.m.z ** 2; for (const c of cx) { i += c.c * c.z * c.z; toth -= c.q * c.c; clB += c.cl * c.c }
      return { id: r.m.id, aq: free + cx.reduce((p, c) => p + c.c, 0), free, sat: H.sat / g(r.m.z), ppt, cx: cx.map(({ label, c }) => ({ label, c })) }
    })
    const In = i / 2, cn = Math.max(0, st.cl - clB) * g1
    done = Math.abs(In - I) < 1e-6 * Math.max(1e-3, I) && Math.abs(cn - ca) <= 1e-6 * Math.max(1e-6, ca)
    I = 0.4 * I + 0.6 * In; ca = 0.4 * ca + 0.6 * cn
    res = { rows, I, H: h / g1, OH: Kw / h / g1, so4: s1 / g2, hso4: (Kh * h * s1) / g1, hs: h1 / g1, h2s: Kh2s * h * h1, toth }
  }
  if (warm) { warm.I = I; warm.sa = sa; warm.ca = ca; warm.hsa = hsa }
  return { pH, ...res, ok: done }
}
/** Partial pressure of H2S over the liquor, bar. */
export const pH2S = (h2s: number) => h2s / 10 ** (-8.01 + 7.02)

/* ---------- Neutralisation and precipitation ---------- */
export type Alkali = { id: string; name: string; M: number; eq: number; ion: 'Ca' | 'Mg' | 'Na'; per: number; co2: number; top: number }
/** eq and cations per mol; top is the pH it can reach in practice. */
export const ALKALI: Alkali[] = [
  { id: 'CaCO3', name: 'Limestone, CaCO3', M: 100.087, eq: 2, ion: 'Ca', per: 1, co2: 1, top: 6 },
  { id: 'Ca(OH)2', name: 'Hydrated lime, Ca(OH)2', M: 74.093, eq: 2, ion: 'Ca', per: 1, co2: 0, top: 12.4 },
  { id: 'CaO', name: 'Quicklime, CaO', M: 56.077, eq: 2, ion: 'Ca', per: 1, co2: 0, top: 12.4 },
  { id: 'MgO', name: 'Magnesia, MgO', M: 40.304, eq: 2, ion: 'Mg', per: 1, co2: 0, top: 9 },
  { id: 'NaOH', name: 'Caustic soda, NaOH', M: 39.997, eq: 1, ion: 'Na', per: 1, co2: 0, top: 14 },
  { id: 'Na2CO3', name: 'Soda ash, Na2CO3', M: 105.988, eq: 2, ion: 'Na', per: 2, co2: 1, top: 6.5 },
]
/** Sulfide reagents: alkalinity per mol of S, relative to HS-. */
export const SULFIDES: { id: string; name: string; M: number; alk: number; na: number }[] = [
  { id: 'NaHS', name: 'Sodium hydrosulfide, NaHS', M: 56.063, alk: 0, na: 1 }, { id: 'Na2S', name: 'Sodium sulfide, Na2S', M: 78.045, alk: 1, na: 2 }, { id: 'H2S', name: 'Hydrogen sulfide, H2S', M: 34.081, alk: -1, na: 0 },
]
export const ACID_M: Record<Medium, { name: string; M: number; eq: number }> = { sulfate: { name: 'H2SO4', M: 98.079, eq: 2 }, chloride: { name: 'HCl', M: 36.461, eq: 1 } }

export type PhInput = {
  medium: Medium; metals: { id: string; gl: number }[]
  acidGL: number            // free acid of the feed
  naGL: number              // sodium already in the liquor, as its salt
  tempC: number; aged: boolean
  alkali: string
  sulfide: string; sGL: number // sulfide dosed, g S per L of feed; 0 = none
  fed?: number              // alkali that is already in the liquor, eq/L
  strength?: number         // alkali in its slurry or solution, % by weight; 100 = dry
}
/** water: L of water that comes with one eq of alkali. */
type Base = { st: State; tIn: number; al: Alkali; water: number }
function base(p: PhInput, acidGL: number, solids: boolean): Base {
  const tot: Record<string, number> = {}, A = ACID_M[p.medium], al = ALKALI.find((a) => a.id === p.alkali) ?? ALKALI[0], su = SULFIDES.find((x) => x.id === p.sulfide) ?? SULFIDES[0]
  let eq = 0
  for (const m of p.metals) { const d = metalOf(m.id); if (d && m.gl > 0) { tot[d.id] = (tot[d.id] ?? 0) + m.gl / d.M; eq += (d.z * m.gl) / d.M } }
  const c = acidGL / A.M, na = p.naGL / 22.99 + (p.fed ?? 0), s = Math.max(0, p.sGL) / 32.06
  const an = c * A.eq + eq + p.naGL / 22.99, str = Math.min(100, Math.max(1, p.strength ?? 100)) / 100
  return { al, water: (al.M / al.eq / 1000) * (1 / str - 1), tIn: c * A.eq - s * su.alk - (p.fed ?? 0), st: { tot, so4: p.medium === 'sulfate' ? an / 2 : 0, cl: p.medium === 'chloride' ? an : 0, na: na + s * su.na, s, tempC: p.tempC, aged: p.aged, solids } }
}
/** eq of alkali per L of feed, below zero when acid is needed instead; vol: L of liquor per L of feed. Concentrations are per L of the liquor that leaves. */
export type Point = Eqm & { eq: number; vol: number; tot: Record<string, number> }
export type March = { eq: number; warm: Warm }
export const march = (): March => ({ eq: 0, warm: { I: 0, sa: 0, ca: 0, hsa: 0 } })

/** The liquor brought to a pH: alkali needed, and the equilibrium with its cation in solution. */
export function atPH(b: Base, pH: number, m: March = march()): Point {
  let eq = m.eq, e!: Eqm, st = b.st, vol = 1, was = 0, wasEq = NaN
  const cl = b.st.cl > 0 && !b.st.so4
  for (let i = 0; i < 40; i++) {
    const add = Math.max(0, eq), more = Math.max(0, -eq), { ion, eq: z, per } = b.al, x = (add / z) * per
    vol = 1 + add * b.water
    const f = 1 / vol, tot: Record<string, number> = {}
    for (const k in b.st.tot) tot[k] = b.st.tot[k] * f
    if (ion !== 'Na' && x > 0) tot[ion] = (tot[ion] ?? 0) + x * f
    st = { ...b.st, tot, na: (b.st.na + (ion === 'Na' ? x : 0)) * f, so4: (b.st.so4 + (cl ? 0 : more / 2)) * f, cl: (b.st.cl + (cl ? more : 0)) * f, s: b.st.s * f }
    e = equilibrium(st, pH, m.warm)
    const d = b.tIn - e.toth * vol - eq
    if (Math.abs(d) < 1e-7 * Math.max(1e-2, Math.abs(eq))) break
    // Secant on the difference once two points are known
    const slope = isFinite(wasEq) && Math.abs(eq - wasEq) > 1e-14 ? (d - was) / (eq - wasEq) : -1
    was = d; wasEq = eq
    eq += slope < -0.2 && slope > -5 ? -d / slope : d * 0.7
  }
  m.eq = eq
  return { ...e, eq, vol, tot: st.tot }
}
export const feedBase = base

/** pH of the feed before anything is added; solids are left out because a clear feed can be supersaturated. */
export function feedPH(p: PhInput): number {
  const b = base({ ...p, sGL: 0 }, p.acidGL, false)
  let lo = -1.5, hi = 14
  for (let i = 0; i < 45; i++) { const m = (lo + hi) / 2; if (equilibrium(b.st, m).toth > b.tIn) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** Free acid that gives a feed this pH, g/L; zero when the metal salts alone are more acid than that. */
export function acidFor(p: PhInput, pH: number): number {
  let lo = 0, hi = 2000
  if (feedPH({ ...p, acidGL: 0 }) <= pH) return 0
  for (let i = 0; i < 45; i++) { const m = i < 1 ? 100 : (lo + hi) / 2; if (feedPH({ ...p, acidGL: m }) > pH) lo = m; else hi = m }
  return (lo + hi) / 2
}
