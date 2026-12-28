// Cementation: a dissolved metal is reduced by a less noble metal powder. Pure functions.
// Potentials by Nernst with concentrations for activities; rate limited by mass transfer to the powder.
import { FARADAY } from './calcs'

export type System = 'simple' | 'chloride' | 'cyanide'
export const SYSTEMS: [System, string][] = [['simple', 'Sulfate or nitrate'], ['chloride', 'Chloride'], ['cyanide', 'Cyanide']]

/** Dissolved metal that can be cemented. E0 in V at 25 °C, D in 1e-9 m2/s at 25 °C; lig = ligands released per ion. */
export type Ion = { id: string; metal: string; name: string; label: string; M: number; n: number; E0: number; D: number; lig: number; sys: System[]; color: string }
const both: System[] = ['simple', 'chloride']
export const IONS: Ion[] = [
  { id: 'Cu', metal: 'Cu', name: 'Copper', label: 'Cu²⁺', M: 63.546, n: 2, E0: 0.3419, D: 0.714, lig: 0, sys: both, color: '#2f8fd0' },
  { id: 'Ag', metal: 'Ag', name: 'Silver', label: 'Ag⁺', M: 107.868, n: 1, E0: 0.7996, D: 1.648, lig: 0, sys: ['simple'], color: '#b9c6d2' },
  { id: 'AgCl2', metal: 'Ag', name: 'Silver', label: 'AgCl₂⁻', M: 107.868, n: 1, E0: 0.5015, D: 1.2, lig: 2, sys: ['chloride'], color: '#b9c6d2' },
  { id: 'AuCl4', metal: 'Au', name: 'Gold', label: 'AuCl₄⁻', M: 196.967, n: 3, E0: 1.002, D: 1.2, lig: 4, sys: ['chloride'], color: '#e0b93a' },
  { id: 'PdCl4', metal: 'Pd', name: 'Palladium', label: 'PdCl₄²⁻', M: 106.42, n: 2, E0: 0.591, D: 1.0, lig: 4, sys: ['chloride'], color: '#c98a4b' },
  { id: 'PtCl4', metal: 'Pt', name: 'Platinum', label: 'PtCl₄²⁻', M: 195.084, n: 2, E0: 0.755, D: 1.0, lig: 4, sys: ['chloride'], color: '#d9a066' },
  { id: 'AuCN', metal: 'Au', name: 'Gold', label: 'Au(CN)₂⁻', M: 196.967, n: 1, E0: -0.6, D: 1.3, lig: 2, sys: ['cyanide'], color: '#e0b93a' },
  { id: 'AgCN', metal: 'Ag', name: 'Silver', label: 'Ag(CN)₂⁻', M: 107.868, n: 1, E0: -0.31, D: 1.3, lig: 2, sys: ['cyanide'], color: '#b9c6d2' },
  { id: 'Pb', metal: 'Pb', name: 'Lead', label: 'Pb²⁺', M: 207.2, n: 2, E0: -0.1262, D: 0.945, lig: 0, sys: both, color: '#8a94a3' },
  { id: 'Sn', metal: 'Sn', name: 'Tin', label: 'Sn²⁺', M: 118.71, n: 2, E0: -0.1375, D: 0.7, lig: 0, sys: both, color: '#a3acb8' },
  { id: 'Ni', metal: 'Ni', name: 'Nickel', label: 'Ni²⁺', M: 58.693, n: 2, E0: -0.257, D: 0.661, lig: 0, sys: both, color: '#3fae78' },
  { id: 'Co', metal: 'Co', name: 'Cobalt', label: 'Co²⁺', M: 58.933, n: 2, E0: -0.28, D: 0.732, lig: 0, sys: both, color: '#d0628c' },
  { id: 'In', metal: 'In', name: 'Indium', label: 'In³⁺', M: 114.818, n: 3, E0: -0.3382, D: 0.7, lig: 0, sys: both, color: '#9fb3c8' },
  { id: 'Cd', metal: 'Cd', name: 'Cadmium', label: 'Cd²⁺', M: 112.414, n: 2, E0: -0.403, D: 0.719, lig: 0, sys: both, color: '#9fb3c8' },
]
export type Reductant = { id: string; name: string; ion: string; M: number; n: number; E0: number; rho: number; lig: number }
export const REDUCTANTS: Reductant[] = [
  { id: 'Cu', name: 'Copper', ion: 'Cu²⁺', M: 63.546, n: 2, E0: 0.3419, rho: 8960, lig: 0 },
  { id: 'Fe', name: 'Iron', ion: 'Fe²⁺', M: 55.845, n: 2, E0: -0.447, rho: 7874, lig: 0 },
  { id: 'Zn', name: 'Zinc', ion: 'Zn²⁺', M: 65.38, n: 2, E0: -0.7618, rho: 7140, lig: 0 },
  { id: 'Al', name: 'Aluminium', ion: 'Al³⁺', M: 26.982, n: 3, E0: -1.662, rho: 2700, lig: 0 },
  { id: 'Mg', name: 'Magnesium', ion: 'Mg²⁺', M: 24.305, n: 2, E0: -2.372, rho: 1738, lig: 0 },
]
const ZN_CN: Reductant = { ...REDUCTANTS[2], ion: 'Zn(CN)₄²⁻', E0: -1.26, lig: 4 }
export const reductantsFor = (s: System) => (s === 'cyanide' ? [ZN_CN] : REDUCTANTS)
export const ionsFor = (s: System) => IONS.filter((i) => i.sys.includes(s))
export const ionOf = (id: string) => IONS.find((i) => i.id === id)

export type CemInput = {
  system: System; ligand: number            // free ligand, mol/L
  reductant: string; target: string; feedGL: number
  others: { id: string; gl: number }[]
  redGL: number                             // cementing metal already in solution, g/L
  flow: number; pH: number; tempC: number
  dose: number                              // powder fed, x the stoichiometric need of the target metal alone
  purity: number; size: number              // %, um
  tanks: number; minutes: number            // total residence time
  recovery: number                          // wanted, %
  fe3: number; oxygen: number; acidShare: number // g/L, mg/L, % of the free acid that reacts
  factor: number                            // real rate over the still-sphere correlation
  kLab: number                              // measured k, 1e-5 m/s; 0 = use the correlation
}
export type IonResult = { ion: Ion; c0: number; c: number; ceq: number; E: number; recovery: number; kgH: number; k: number; reacts: boolean }
export type Use = { key: string; label: string; kgH: number }

const R = 8.314462
const mu = (T: number) => 2.414e-5 * 10 ** (247.8 / (T - 140)) // water, Pa s
const RHO = 997

/** Settling velocity of a sphere (Schiller-Naumann drag), m/s. */
export function settling(d: number, rho: number, T: number) {
  const m = mu(T), dr = Math.abs(rho - RHO)
  let v = (dr * 9.81 * d * d) / (18 * m)
  for (let i = 0; i < 60; i++) { const re = (RHO * v * d) / m; v = 0.5 * v + (0.5 * (dr * 9.81 * d * d)) / (18 * m * (1 + 0.15 * re ** 0.687)) }
  return v
}
/** Mass transfer coefficient to a freely settling sphere: Sh = 2 + 0.6 Re^1/2 Sc^1/3, m/s. */
export function kSphere(D25: number, d: number, rho: number, tempC: number) {
  const T = tempC + 273.15, m = mu(T), D = D25 * 1e-9 * (T / 298.15) * (mu(298.15) / m)
  const re = (RHO * settling(d, rho, T) * d) / m, sc = m / RHO / D
  return ((2 + 0.6 * Math.sqrt(re) * Math.cbrt(sc)) * D) / d
}
/** Share of the driving force left after a time in n equal stirred tanks; n = 0 is a batch. */
export const left = (kaT: number, n: number) => (n > 0 ? (1 + kaT / n) ** -n : Math.exp(-kaT))
/** k·a·t needed to leave a share f. */
export const needKat = (f: number, n: number) => (n > 0 ? n * (f ** (-1 / n) - 1) : -Math.log(f))

export function stoich(ion: Ion, r: Reductant) { return ((ion.n / r.n) * r.M) / ion.M } // kg powder per kg metal

export function cementation(p: CemInput) {
  const ion = ionsFor(p.system).find((i) => i.id === p.target), red = reductantsFor(p.system).find((r) => r.id === p.reductant)
  const fail = (error: string) => ({ ok: false as const, error })
  if (!ion || !red) return fail('Choose a metal and a cementing metal that exist in this solution.')
  if (ion.metal === red.id) return fail('A metal cannot cement itself. Choose another cementing metal.')
  if (![p.feedGL, p.flow, p.dose, p.purity, p.size, p.tanks, p.minutes].every((v) => v > 0)) return fail('Metal in the feed, flow, powder and residence time must be above zero.')
  if (p.system !== 'simple' && !(p.ligand > 0)) return fail(`Enter the free ${p.system} in the solution.`)
  const T = p.tempC + 273.15, f = (R * T) / FARADAY
  const lnL = p.system === 'simple' ? 0 : Math.log(p.ligand)
  const Eion = (i: Ion, c: number) => i.E0 + (f / i.n) * (Math.log(Math.max(c, 1e-30)) - i.lig * lnL)
  const Ered = (c: number) => red.E0 + (f / red.n) * (Math.log(Math.max(c, 1e-9)) - red.lig * lnL)
  const ceqOf = (i: Ion, er: number) => Math.exp(Math.max(-300, Math.min(50, ((er - i.E0) * i.n) / f + i.lig * lnL)))

  const list = [{ ion, gl: p.feedGL }, ...p.others.flatMap((o) => { const i = ionsFor(p.system).find((x) => x.id === o.id); return i && i.metal !== ion.metal && i.metal !== red.id && o.gl > 0 ? [{ ion: i, gl: o.gl }] : [] })]
  const stoi = stoich(ion, red), pureKgM3 = p.feedGL * stoi * p.dose // kg pure powder per m3
  const d = p.size * 1e-6, area = (6 * pureKgM3) / (red.rho * d) // m2 per m3 of solution
  const kOf = (i: Ion) => (p.kLab > 0 ? p.kLab * 1e-5 * (i.D / ion.D) ** (2 / 3) : kSphere(i.D, d, red.rho, p.tempC) * p.factor)
  const cr0 = p.redGL / red.M
  const fedE = (pureKgM3 / red.M) * red.n // mol electrons per litre
  const acid = p.system === 'cyanide' ? 0 : 10 ** -p.pH * (Math.min(100, p.acidShare) / 100)
  const o2 = (4 * p.oxygen) / 31998, fe3 = p.system === 'cyanide' || red.E0 > 0.77 ? 0 : p.fe3 / 55.845
  const sideAcid = red.E0 < 0 ? acid : 0 // copper does not displace hydrogen

  // The equilibrium depends on the metal that dissolves, and that on the conversion
  let cr = cr0 + 1e-6, short = 0
  let rows: { ion: Ion; c0: number; c: number; ceq: number; k: number }[] = [], used = { fe3: 0, o2: 0, acid: 0 }
  for (let it = 0; it < 80; it++) {
    const er = Ered(cr)
    rows = list.map(({ ion: i, gl }) => {
      const c0 = gl / i.M, ceq = ceqOf(i, er), k = kOf(i)
      return { ion: i, c0, ceq, k, c: ceq >= c0 ? c0 : ceq + (c0 - ceq) * left(k * area * p.minutes * 60, p.tanks) }
    })
    let rest = fedE
    const take = (w: number) => { const g = Math.min(w, rest); rest -= g; return g }
    const want = fe3 + o2 + sideAcid + rows.reduce((a, r) => a + (r.c0 - r.c) * r.ion.n, 0)
    used = { fe3: take(fe3), o2: take(o2), acid: 0 }
    // Not enough powder: the most noble metal goes first
    for (const r of [...rows].sort((a, b) => Eion(b.ion, b.c0) - Eion(a.ion, a.c0))) r.c = r.c0 - take((r.c0 - r.c) * r.ion.n) / r.ion.n
    used.acid = take(sideAcid)
    short = Math.max(0, want - fedE)
    const next = cr0 + (fedE - rest) / red.n
    if (Math.abs(next - cr) < 1e-12) { cr = next; break }
    cr = 0.5 * cr + 0.5 * next
  }
  const kg = (e: number) => (e / red.n) * red.M * p.flow // mol e/L -> kg/h of powder
  const ions: IonResult[] = rows.map((r) => ({ ion: r.ion, c0: r.c0 * r.ion.M, c: r.c * r.ion.M, ceq: r.ceq * r.ion.M, k: r.k, E: Eion(r.ion, r.c0), recovery: (1 - r.c / r.c0) * 100, kgH: (r.c0 - r.c) * r.ion.M * p.flow, reacts: r.ceq < r.c0 }))
  const uses: Use[] = [
    ...rows.map((r) => ({ key: r.ion.id, label: `${r.ion.metal} cemented`, kgH: kg((r.c0 - r.c) * r.ion.n) })),
    { key: 'fe3', label: 'Fe³⁺ reduced to Fe²⁺', kgH: kg(used.fe3) }, { key: 'o2', label: 'Dissolved oxygen', kgH: kg(used.o2) }, { key: 'acid', label: 'Hydrogen from the acid', kgH: kg(used.acid) },
  ].filter((u) => u.kgH > 0)
  const usedKg = uses.reduce((a, u) => a + u.kgH, 0), pureFed = pureKgM3 * p.flow, fed = pureFed / (p.purity / 100), leftKg = pureFed - usedKg > 1e-9 * pureFed ? pureFed - usedKg : 0
  const main = ions[0], solids = ions.reduce((a, i) => a + i.kgH, 0) + leftKg + (fed - pureFed)

  // Time and powder for the wanted recovery
  const ct = p.feedGL * (1 - p.recovery / 100), share = (ct - main.ceq) / (p.feedGL - main.ceq), ka = main.k * area
  const time = (n: number) => (main.reacts && share > 0 && share < 1 ? needKat(share, n) / ka / 60 : NaN)
  const er0 = Ered(Math.max(cr0, 1e-6)), dE0 = ion.E0 - red.E0
  const curve = (n: number, t: number) => main.ceq >= p.feedGL ? p.feedGL : main.ceq + (p.feedGL - main.ceq) * left(ka * t * 60, n)
  const hAfter = Math.max(10 ** -p.pH - used.acid - used.o2, 1e-14)
  return {
    ok: true as const, ion, red, stoi, ions, uses, area, ka, k: main.k, solids,
    E: main.E, Ered: er0, dE: main.E - er0, dE0, dG0: (-ion.n * FARADAY * dE0) / 1000, logK: (ion.n * dE0) / (f * Math.LN10),
    fed, pureFed, usedKg, leftKg, short: short > 1e-9, needPure: kg(rows.reduce((a, r) => a + (r.c0 - r.c) * r.ion.n, 0) + fe3 + o2 + sideAcid) , perKg: main.kgH > 0 ? fed / main.kgH : NaN,
    grade: solids > 0 ? (main.kgH / solids) * 100 : 0, redOut: cr * red.M, h2: (used.acid / 2) * p.flow * 24.05, pHAfter: p.system === 'cyanide' ? p.pH : -Math.log10(hAfter),
    volume: (p.flow * p.minutes) / 60, time: time(p.tanks), batch: time(0), curve, settle: settling(d, red.rho, T),
    tanksGL: Array.from({ length: p.tanks }, (_, j) => (main.ceq >= p.feedGL ? p.feedGL : Math.max(main.c, main.ceq + (p.feedGL - main.ceq) * (1 + (ka * p.minutes * 60) / p.tanks) ** -(j + 1)))),
  }
}
export type CemResult = Extract<ReturnType<typeof cementation>, { ok: true }>

/** What a process engineer would point out. */
export function cemNotes(p: CemInput, r: CemResult): string[] {
  const w: string[] = [], m = r.ion.metal, id = r.red.id
  if (!r.ions[0].reacts) w.push(`${r.red.name} is not less noble than ${m} at these concentrations, so nothing cements.`)
  else if (r.ions[0].ceq > p.feedGL * (1 - p.recovery / 100)) w.push(`Equilibrium leaves ${r.ions[0].ceq.toPrecision(2)} g/L ${m}. The wanted recovery cannot be reached with ${r.red.name.toLowerCase()}, however long the reaction.`)
  if (r.short) w.push('The powder runs out before the reactions end. Raise the powder dose or remove what consumes it.')
  if ((id === 'Zn' || id === 'Fe') && p.system !== 'cyanide' && p.pH < 1.5) w.push(`At pH ${p.pH} much of the ${r.red.name.toLowerCase()} can dissolve in the acid. Check the share of the acid that reacts, or work near pH 2 to 3.`)
  if (id !== 'Cu' && p.system !== 'cyanide' && p.pH > 4.5) w.push('Above pH 4 to 5 hydroxides and basic salts can coat the powder and stop the reaction.')
  if (id === 'Al') w.push('Aluminium is covered by oxide. It usually needs chloride in the solution, or a pH that dissolves the oxide, before it reacts. The heat released is large.')
  if (id === 'Mg') w.push('Magnesium also reacts with water. Expect a much higher use of powder than shown.')
  if (m === 'Ni' || m === 'Co') w.push(`${m} cements far slower than mass transfer allows. Plants use 70 to 95 °C and an activator. Use a rate measured in the laboratory.`)
  if (p.system === 'cyanide' && p.oxygen > 1) w.push('Remove the oxygen first (vacuum tower). It uses zinc and dissolves the gold again.')
  if (p.system === 'cyanide') w.push('In a Merrill-Crowe plant most of the gold cements in the zinc cake on the filter, which holds far more zinc than the flowing liquor. The time shown is for stirred tanks.')
  if (p.fe3 > 0.5 && p.system !== 'cyanide') w.push('Fe³⁺ uses much of the powder. Reduce it first with a cheaper reagent, or remove it.')
  if (p.system === 'chloride' && (id === 'Cu' || p.target === 'Cu')) w.push('In strong chloride copper also forms Cu⁺ complexes, which are not in this model. Copper use can be up to twice as high.')
  return w
}
