// Steady-state balance with phases. Every stream carries an aqueous, an organic, a solid and a gas phase;
// each component is followed in all four. Units work on the phases with the settings in unitPars.ts.
//
// Assumptions, also written in the guide: ideal mixing; volumes do not change when something dissolves;
// one density for each phase; conversions are given, there is no chemical equilibrium and no heat of reaction.
import { UNIT_TYPES, type Feed, type Flowsheet, type Stream, type Unit } from './flowsheet'
import { acidOf, acidPerKg, assumedOf, eqPerKg, isAcid, isAnion, isMetal, isReagent, eqPerKgAcid, BASES, CEMENT, saltOf, parsOf, parValue } from './unitPars'
import { streamPhases } from './flowLines'
import { expand, tsat } from './steam'

/** aq, org: m³/h. sol, gas (dry), vap (water vapour): kg/h. T: °C. Components in kg/h, by phase. */
/** sv: m³/h of the dry solids, worked out after the balance has closed. */
export type Phases = { sv?: number; aq: number; org: number; sol: number; gas: number; vap: number; T: number; m: { aq: number[]; org: number[]; sol: number[]; gas: number[] } }
/** What a leach receives and what leaves it, kg/h by component; gone: dissolved from the solids; acid: used by the metals and by the gangue, and what is missing of it. */
export type LeachInfo = { inn: { aq: number; sol: number; m: number[]; ms: number[] }; out: { aq: number; sol: number; m: number[]; ms: number[] }; gone: number[]; acid: { metals: number; gangue: number; short: number } }
export type UnitInfo = {
  leach?: LeachInfo
  duty?: number // kW of heat to add; below zero, to take away
  power?: number // kW of electricity; below zero, made
  fuel?: number // kW of heat in the fuel
  more?: [string, number, string][] // other results: name, value, unit
  vol?: number // m³/h of water that the unit draws by itself, less what goes into its products
  used: Record<string, number> // kg/h consumed; below zero, formed
  sx?: { n: number; oa: number; aqIn: number[]; aqOut: number[]; orgIn: number[]; orgOut: number[] } // g/L by component
  h2?: number // kg/h of hydrogen formed by metal and acid; not part of the streams
  makeup?: { aq: number; org: number; m: Record<string, number> } // added by a tank that holds its flow; below zero, bled
  held?: { sol: number; m: Record<string, number> } // kg/h that stays, such as leached ore in a heap
}
export type PhaseTotals = { water: { in: number; out: number }; solids: { in: number; out: number; dissolved: number; formed: number; held: number; vin: number; vout: number }; heat: number; power: number; made: number; fuel: number }

type K = 'aq' | 'org' | 'sol' | 'gas'
const PH: K[] = ['aq', 'org', 'sol', 'gas']
export const DENS = { aq: 1, org: 0.85, sol: 2.7 }
const CP = { aq: 4.18, org: 2, sol: 0.9, gas: 1, vap: 1.9 }, LATENT = 2442, T0 = 25 // kJ/kg K, kJ/kg at 25 °C

export const empty = (n: number): Phases => ({ aq: 0, org: 0, sol: 0, gas: 0, vap: 0, T: T0, m: { aq: Array(n).fill(0), org: Array(n).fill(0), sol: Array(n).fill(0), gas: Array(n).fill(0) } })
const copy = (s: Phases): Phases => ({ ...s, m: { aq: [...s.m.aq], org: [...s.m.org], sol: [...s.m.sol], gas: [...s.m.gas] } })
const heatCap = (s: Phases, d = DENS) => s.aq * d.aq * 1000 * CP.aq + s.org * d.org * 1000 * CP.org + s.sol * CP.sol + s.gas * CP.gas + s.vap * CP.vap
const heat = (s: Phases, d = DENS) => heatCap(s, d) * (s.T - T0) + s.vap * LATENT // kJ/h

export function mix(list: Phases[], n: number, d = DENS): Phases {
  const o = empty(n)
  let H = 0
  for (const s of list) {
    H += heat(s, d)
    o.aq += s.aq; o.org += s.org; o.sol += s.sol; o.gas += s.gas; o.vap += s.vap
    for (const k of PH) for (let i = 0; i < n; i++) o.m[k][i] += s.m[k][i]
  }
  const cp = heatCap(o, d)
  o.T = cp > 1e-9 ? T0 + (H - o.vap * LATENT) / cp : T0
  return o
}
/** Takes a share of one phase, with what is in it. */
function take(s: Phases, k: K, f: number, to: Phases) {
  const g = Math.min(1, Math.max(0, f))
  to[k] += s[k] * g; s[k] *= 1 - g
  for (let i = 0; i < s.m[k].length; i++) { to.m[k][i] += s.m[k][i] * g; s.m[k][i] *= 1 - g }
}
/** Moves a share of one component between phases; returns kg/h. */
function move(s: Phases, i: number, from: K, to: K, f: number) { const x = s.m[from][i] * Math.min(1, Math.max(0, f)); s.m[from][i] -= x; s.m[to][i] += x; return x }

/** Charge in the aqueous phase in eq/L: metals, and the anions that hold them. The free acid balances itself. Null when no anion is followed. */
export function ionBalance(s: Phases, components: string[]): { plus: number; minus: number } | null {
  if (!(s.aq > 0) || !components.some(isAnion)) return null
  let plus = 0, minus = 0
  components.forEach((c, i) => { const q = (s.m.aq[i] * eqPerKg(c)) / s.aq / 1000; if (q > 0) plus += q; else minus -= q })
  return { plus, minus }
}
/** g/L of an anion that balances the metals of a feed, less what other anions already hold. */
export function anionFor(conc: Record<string, number>, components: string[], anion: string): number {
  const one = -eqPerKg(anion)
  return one > 0 ? Math.max(0, components.reduce((a, c) => a + (c === anion ? 0 : (conc[c] ?? 0) * eqPerKg(c)), 0) / one) : 0
}

/** Volume in m³/h and density in t/m³ of liquid and solids together. */
export function pulp(s: Phases, d = DENS): { vol: number; sg: number; solid: number } {
  const sv = s.sv ?? s.sol / 1000 / d.sol, vol = s.aq + s.org + sv
  return { vol, sg: vol > 0 ? (s.aq * d.aq + s.org * d.org + s.sol / 1000) / vol : 0, solid: sv > 0 ? s.sol / 1000 / sv : 0 }
}
/** t/m³ of metals, for cathodes and ingots. */
const METAL: Record<string, number> = { Cu: 8.96, Ni: 8.91, Co: 8.86, Zn: 7.13, Ag: 10.49, Au: 19.3, Pb: 11.34, Sn: 7.29, Mn: 7.3, Fe: 7.87, Al: 2.7, Cd: 8.65, Pd: 12.02, Pt: 21.45, In: 7.31, Sb: 6.69, Bi: 9.78, Cr: 7.19 }
export const solidsPct = (s: Phases, d = DENS) => { const w = s.sol + s.aq * d.aq * 1000 + s.org * d.org * 1000; return w > 0 ? (100 * s.sol) / w : 0 }

export function feedPhases(f: Feed, components: string[], liquid: 'aq' | 'org'): Phases {
  const s = empty(components.length)
  s.T = f.T ?? T0
  if (f.gas !== undefined) {
    s.gas = f.gas; s.vap = f.steam ?? 0
    components.forEach((c, i) => { s.m.gas[i] = f.addMass?.[c] ?? 0 })
    return s
  }
  s[liquid] = f.flow
  s.sol = (f.solids ?? 0) * 1000
  components.forEach((c, i) => {
    s.m[liquid][i] = f.flow * (f.conc[c] ?? 0)
    s.m.sol[i] = s.sol * ((f.grade?.[c] ?? 0) / 100)
    s.m.aq[i] += f.addMass?.[c] ?? 0
  })
  return s
}

/** t/m³ of sulfuric acid at 25 °C, by weight fraction. */
const RHO: [number, number][] = [[0, 0.997], [0.1, 1.064], [0.2, 1.137], [0.3, 1.215], [0.4, 1.299], [0.5, 1.391], [0.6, 1.494], [0.7, 1.606], [0.8, 1.722], [0.9, 1.809], [0.95, 1.829], [0.98, 1.831], [1, 1.827]]
const acidDensity = (s: number) => { const i = Math.max(1, RHO.findIndex(([x]) => x >= s)), [a, p] = RHO[i - 1], [b, q] = RHO[i]; return p + ((q - p) * (s - a)) / (b - a) }

type Out = { out: Phases[]; info: UnitInfo; warn: string[] }

function run(u: Unit, inlets: Phases[], components: string[], d: typeof DENS, whole = false): Out {
  const n = components.length, pars = parsOf(u), acid = acidOf(components), ai = acid ? components.indexOf(acid) : -1, acidEq = eqPerKgAcid(acid)
  const v = (k: string, i = 0) => { const p = pars.find((q) => q.k === k); return p ? parValue(u, p, components[i], i) : undefined }
  const f = (k: string, i = 0) => (v(k, i) ?? 0) / 100
  const all = mix(inlets, n, d), Hin = heat(all, d)
  const info: UnitInfo = { used: {} }, warn: string[] = []
  const nOut = UNIT_TYPES[u.type].outlets.length
  let out: Phases[] = Array.from({ length: nOut }, () => empty(n))
  const use = (i: number, kg: number) => { if (kg) info.used[components[i]] = (info.used[components[i]] ?? 0) + kg }
  /** Acid taken from (or given to) the aqueous phase, never more than there is. */
  const needAcid = (s: Phases, kg: number) => {
    if (ai < 0 || !kg) return 0
    const x = Math.min(kg, s.m.aq[ai])
    s.m.aq[ai] -= x; use(ai, x); bind(s, x)
    if (kg - x > 1e-6 * kg + 1e-9) warn.push(`needs ${Math.round((kg - x) * 10) / 10} kg/h more ${acid} than it receives, so its results are too good. Add ${acid} to what enters it, or lower the %.`)
    return kg - x
  }
  // The acid that reacts leaves its anion with the metals; acid that forms takes it back
  const salt = saltOf(components, acid)
  const bind = (s: Phases, kg: number) => {
    if (!salt || !kg) return
    const x = kg * salt.per, y = Math.max(x, -s.m.aq[salt.i])
    s.m.aq[salt.i] += y; use(salt.i, -y)
    if (x < 0 && y - x > 1e-6 * -x + 1e-9) warn.push(`forms ${acid}, but its liquor holds too little ${components[salt.i]} for that. Check the ${components[salt.i]} of the feeds.`)
  }
  const formAcid = (s: Phases, kg: number) => { if (ai >= 0 && kg) { s.m.aq[ai] += kg; use(ai, -kg); bind(s, -kg) } }
  /** Hydrogen from eq of metal that acid dissolves. */
  const hydrogen = (eq: number) => { if (eq > 0) info.h2 = (info.h2 ?? 0) + (eq * 1.008) / 1000 }
  /** Alkali and acid in the same liquor neutralise each other; the metal of the alkali stays in it when it is followed. */
  const neutral = (s: Phases) => {
    if (ai < 0) return
    components.forEach((c, i) => {
      const b = BASES[c.trim()], x = b && s.m.aq[ai] > 0 ? Math.min(s.m.aq[ai] * acidEq, (s.m.aq[i] * 1000 * b.z) / b.M) : 0 // eq
      if (!(x > 0)) return
      const kg = (x * b.M) / b.z / 1000, a = x / acidEq, k = components.findIndex((q) => q.trim().replace(/\+$/, '') === b.ion)
      s.m.aq[i] = Math.max(0, s.m.aq[i] - kg); use(i, kg); s.m.aq[ai] = Math.max(0, s.m.aq[ai] - a); use(ai, a); bind(s, a)
      if (k >= 0) { const y = (kg * b.m) / b.M; s.m.aq[k] += y; use(k, -y) }
    })
  }
  const charge = (i: number) => acidPerKg(components[i], acid) * f('hx')
  /** Aqueous volume that goes with the solids of `to` for a given % solids. */
  const wet = (s: Phases, to: Phases, pct: number) => { const need = pct > 0 ? (to.sol * (100 - pct)) / pct / (d.aq * 1000) : 0; take(s, 'aq', s.aq > 0 ? need / s.aq : 0, to); if (to.sol > 0 && need > s.aq + to.aq + 1e-9) warn.push('has too little liquor for the % solids that is set.') }
  const r = all
  neutral(r)
  // Live steam condenses in a liquor until it boils
  const more = (a: string, b: number, c: string) => { (info.more ??= []).push([a, b, c]) }
  if (r.vap > 0 && r.aq > 0 && (/^(storage|leach|cil|precip|mixer|pass)$/.test(u.type) && u.equip !== 'blower')) {
    const top = v('tout') ?? (u.equip === 'autoclave' ? 270 : u.equip === 'deaerator' ? 130 : 100), H = heat(r, d), Tl = r.T
    // x kg/h condense: they give their latent heat to everything, and count as water from then on
    const after = (x: number) => { const s = { ...r, vap: r.vap - x, aq: r.aq + x / (d.aq * 1000) }; return T0 + (H - s.vap * LATENT) / heatCap(s, d) }
    let x = r.vap
    if (after(x) > top && v('tout') === undefined) { let a = 0, b = x; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (after(m) > top) b = m; else a = m } x = a }
    if (Tl < top) { r.T = after(x); r.vap -= x; r.aq += x / (d.aq * 1000); more('Steam condensed', x, 'kg/h') }
  }
  const Tmix = r.T
  let own = false // the unit has set the temperature of each outlet
  const drive = (kg: number) => { const k = v('kwt'); if (k && kg > 0) info.power = (kg / 1000) * k }

  switch (u.type) {
    case 'splitter': { const g = f('sh'); for (const k of PH) take(r, k, g, out[0]); out[0].vap = r.vap * g; r.vap *= 1 - g; out[1] = r; break }
    case 'storage': {
      const circ = v('circ'), circo = v('circo'), mk = { aq: 0, org: 0, m: {} as Record<string, number> }
      let on = false
      for (const [k, q] of [['aq', circ], ['org', circo]] as const) {
        if (q === undefined) continue
        on = true
        const extra = q - r[k]
        mk[k] = extra
        // A bleed takes its share of what is dissolved; make-up liquor comes in clean
        if (extra < 0 && r[k] > 0) components.forEach((c, i) => { const x = r.m[k][i] * (extra / r[k]); r.m[k][i] += x; if (x) mk.m[c] = (mk.m[c] ?? 0) + x })
        r[k] = q
      }
      components.forEach((c, i) => {
        const h = v('hold', i)
        if (h === undefined) return
        on = true
        const k = r.aq > 0 || circo === undefined ? 'aq' : 'org', x = h * r[k] - r.m[k][i]
        r.m[k][i] += x; mk.m[c] = (mk.m[c] ?? 0) + x
      })
      if (on) info.makeup = mk
      out[0] = r
      break
    }
    case 'conc': case 'magsep': {
      const c0 = out[0], pull = f('pull')
      const s0 = r.sol; c0.sol = s0 * pull; r.sol -= c0.sol
      for (let i = 0; i < n; i++) { const x = r.m.sol[i] * (isMetal(components[i]) ? f('rec', i) : pull); c0.m.sol[i] = x; r.m.sol[i] -= x }
      if (c0.m.sol.reduce((a, b) => a + b, 0) > c0.sol * (1 + 1e-9)) warn.push('recovers more metal than the mass of its concentrate. Raise the mass pull.')
      wet(r, c0, v('s0')!); out[1] = r
      break
    }
    case 'thermal': {
      const g = out[1], dry = f('dry')
      const w = r.aq * dry; g.vap = r.vap + w * d.aq * 1000; r.vap = 0
      // What was dissolved in the water that leaves stays behind as a solid
      for (let i = 0; i < n; i++) r.sol += move(r, i, 'aq', 'sol', dry)
      r.aq -= w
      const lost = r.sol * f('loi'); r.sol -= lost; g.gas = r.gas + lost; r.gas = 0
      for (let i = 0; i < n; i++) { const x = r.m.sol[i] * f('gas', i); r.m.sol[i] -= x; g.m.gas[i] = r.m.gas[i] + x; r.m.gas[i] = 0; r.sol = Math.max(0, r.sol - x); g.gas += x }
      out[0] = r
      break
    }
    case 'leach': case 'cil': {
      const all0 = r.sol, side = (): LeachInfo['inn'] => ({ aq: r.aq, sol: r.sol, m: [...r.m.aq], ms: [...r.m.sol] }), inn = side(), off0 = Array(n).fill(0) as number[]
      let need = r.sol / 1000 * (v('gang') ?? 0), gone = 0
      const acidUse = u.type === 'leach'
      for (let i = 0; i < n; i++) { if (isAcid(components[i])) continue; const x = move(r, i, 'sol', 'aq', f('ext', i)); gone += x; off0[i] = x; if (acidUse) { need += x * charge(i); if (isMetal(components[i])) hydrogen(x * f('h2', i) * eqPerKg(components[i])) } }
      if (acidUse) for (let i = 0; i < n; i++) if (isReagent(components[i])) { const x = r.m.aq[i] * f('rx', i); r.m.aq[i] -= x; use(i, x) }
      r.sol = Math.max(0, (r.sol - gone) * (1 - (acidUse ? f('loss') : 0)))
      if (acidUse) {
        const gang = need > 0 ? (all0 / 1000 * (v('gang') ?? 0)) / need : 0, before = salt ? r.m.aq[salt.i] : 0
        const short = needAcid(r, need)
        if (salt) { const x = Math.max(0, r.m.aq[salt.i] - before) * gang * f('gs'); r.m.aq[salt.i] -= x; r.m.sol[salt.i] += x; r.sol += x }
        const g = (all0 / 1000) * (v('gang') ?? 0)
        info.leach = { inn, out: side(), gone: off0, acid: { metals: Math.max(0, need - g), gangue: g, short } }
        if (need > 0 && acid) { more(`${acid} the metals use`, need - g, 'kg/h'); if (g > 0) more(`${acid} the gangue uses`, g, 'kg/h'); if (all0 > 0) more(`${acid} used per tonne of solids`, need / (all0 / 1000), 'kg/t') }
      }
      if (u.type === 'cil') {
        const c1 = out[1], carb = Math.min(v('carb') ?? 0, r.sol)
        if ((v('carb') ?? 0) > r.sol + 1e-6) warn.push('takes out more carbon than the solids that enter. Add the carbon as a feed.')
        c1.sol = carb; r.sol -= carb
        for (let i = 0; i < n; i++) { const x = r.m.aq[i] * f('tr', i); r.m.aq[i] -= x; c1.m.sol[i] += x; c1.sol += x }
        out[0] = r
      } else if (/^(heap_leach|vat_leach|isr)$/.test(u.equip ?? '')) {
        info.held = { sol: r.sol, m: Object.fromEntries(components.map((c, i) => [c, r.m.sol[i]])) }
        r.sol = 0; r.m.sol.fill(0); out[0] = r
      } else out[0] = r
      break
    }
    case 'thickener': {
      const N = Math.round(v('n') ?? 1), uf = out[1]
      const washes = N > 1 ? inlets.filter((s) => s.sol <= 1e-9) : [], solids = N > 1 ? inlets.filter((s) => s.sol > 1e-9) : inlets
      const w = mix(washes, n, d), s = mix(solids, n, d)
      take(r, 'sol', 1 - f('fs'), uf)
      if (N > 1 && w.aq > 0 && s.aq > 0) {
        // Counter-current washing: every underflow carries U, the wash W runs from the last thickener to the first
        const pct = v('s1')!, U = Math.min((uf.sol * (100 - pct)) / pct / (d.aq * 1000), s.aq + w.aq), W = w.aq
        // A share 1 − E of the underflow liquor passes a thickener without meeting the wash. Unknown: overflow yj and underflow xj
        const E = f('mix'), F = Math.max(0, s.aq - (1 - E) * U)
        for (let i = 0; i < n; i++) {
          const cf = s.m.aq[i] / s.aq, cw = w.m.aq[i] / W, A: number[][] = [], b: number[] = []
          for (let j = 0; j < N; j++) {
            const y = Array(2 * N).fill(0), x = Array(2 * N).fill(0), q = j ? E * U : F
            y[j] = q + W; if (j < N - 1) y[j + 1] = -W; if (j) y[N + j - 1] = -q
            A.push(y); b.push((j ? 0 : F * cf) + (j === N - 1 ? W * cw : 0))
            x[N + j] = 1; x[j] = -E; if (j) x[N + j - 1] = E - 1
            A.push(x); b.push(j ? 0 : (1 - E) * cf)
          }
          const z = solve(A, b)
          uf.m.aq[i] = z ? Math.min(r.m.aq[i], U * z[2 * N - 1]) : 0; r.m.aq[i] -= uf.m.aq[i]
        }
        uf.aq = U; r.aq -= U
      } else { if (N > 1) warn.push('has no wash stream. Add a water feed without solids.'); wet(r, uf, v('s1')!) }
      out[0] = r
      break
    }
    case 'filter': case 'adsorb': case 'elute': {
      const cake = out[1], washes = inlets.filter((s) => s.sol <= 1e-9 && s.aq > 0), solids = inlets.filter((s) => s.sol > 1e-9)
      if (u.type === 'adsorb') for (let i = 0; i < n; i++) r.sol += move(r, i, 'aq', 'sol', f('tr', i))
      if (u.type === 'elute') for (let i = 0; i < n; i++) r.sol = Math.max(0, r.sol - move(r, i, 'sol', 'aq', f('tr', i)))
      take(r, 'sol', 1 - f('fs'), cake)
      const q = u.type === 'filter' && washes.length && solids.length ? { s: mix(solids, n, d) } : null
      if (q && q.s.aq > 0) {
        const V = Math.min((cake.sol * (v('moist')! / (100 - v('moist')!))) / (d.aq * 1000), r.aq), left = q.s.m.aq.map((x) => x / q.s.aq)
        // One wash after the other, the strongest liquor first and the cleanest last
        const load = (s: Phases) => s.m.aq.reduce((a, b) => a + b, 0) / s.aq
        for (const w of [...washes].sort((a, b) => load(b) - load(a))) { const e = f('wash') * Math.min(1, V > 0 ? w.aq / V : 1); for (let i = 0; i < n; i++) left[i] = (1 - e) * left[i] + e * (w.m.aq[i] / w.aq) }
        for (let i = 0; i < n; i++) { const x = Math.min(r.m.aq[i], V * left[i]); cake.m.aq[i] = x; r.m.aq[i] -= x }
        cake.aq = V; r.aq -= V
      } else wet(r, cake, 100 - v('moist')!)
      out[0] = r
      break
    }
    case 'cyclone': case 'screen': { take(r, 'sol', f('s2'), out[1]); wet(r, out[1], v('s1')!); out[0] = r; break }
    case 'sx_extract': case 'sx_scrub': case 'sx_strip': {
      const load = u.type === 'sx_extract', from: K = load ? 'aq' : 'org', to: K = load ? 'org' : 'aq'
      if (!r.org) warn.push('receives no organic. Set the liquid of its organic feed to Organic, or put a tank with a held flow in a closed organic loop.')
      if (!r.aq) warn.push('receives no aqueous stream. In a closed loop, such as an electrolyte circuit, put a tank with a held flow.')
      const N = Math.max(1, Math.round(v('n') ?? 1)), aqIn = [...r.m.aq], orgIn = [...r.m.org], aq0 = r.aq, org0 = r.org
      if (r.org && r.aq) {
        let h = 0
        // Counter-current stages that each move the same share: what is left falls by that share N times
        for (let i = 0; i < n; i++) { const x = move(r, i, from, to, 1 - (1 - f('tr', i)) ** N); if (!isAcid(components[i])) h += x * charge(i) }
        // Loading gives acid to the aqueous phase, stripping takes it back
        if (load) formAcid(r, h); else needAcid(r, h)
        neutral(r)
        const gl = (m: number[], q: number) => m.map((x) => x / q), metals = (m: number[]) => components.reduce((a, c, i) => a + (isMetal(c) ? m[i] : 0), 0)
        info.sx = { n: N, oa: org0 / aq0, aqIn: gl(aqIn, aq0), aqOut: gl(r.m.aq, aq0), orgIn: gl(orgIn, org0), orgOut: gl(r.m.org, org0) }
        const full = metals(r.m.org) / org0, lim = v('lim')!, sour = ai >= 0 ? r.m.aq[ai] / aq0 : 0, round = (x: number) => Number(x.toPrecision(3))
        if (load && full > lim * (1 + 1e-9)) warn.push(`loads the organic to ${round(full)} g/L of metal, more than the ${round(lim)} g/L it is set to hold. Raise the organic flow or lower the extraction.`)
        if (load && h > 0 && sour * acidEq > 600) warn.push(`leaves ${round(sour)} g/L ${acid} in the aqueous. Acidic extractants give little extraction there. Add an alkali such as NaOH, or lower the extraction.`)
        components.forEach((c, i) => { if (BASES[c.trim()] && r.m.aq[i] / aq0 > 0.05) warn.push(`has ${round(r.m.aq[i] / aq0)} g/L ${c} left over. In an alkaline liquor metals precipitate; feed less ${c}.`) })
      }
      take(r, 'org', 1, out[0]); out[1] = r
      // Entrainment: a little of each phase leaves with the other
      if (out[0].org > 0 && out[1].aq > 0) {
        const lost = Math.min(1, (v('eo')! * out[1].aq) / 1e6 / out[0].org), wetOrg = Math.min(1, (v('ea')! * out[0].org) / 1e6 / out[1].aq)
        const a = out[0], b = out[1]
        if (lost) take(a, 'org', lost, b)
        if (wetOrg) take(b, 'aq', wetOrg, a)
      }
      break
    }
    case 'ix': case 'acidrec': { const e = out[0], ve = f('ve'); e.aq = r.aq * ve; r.aq -= e.aq; for (let i = 0; i < n; i++) { const x = r.m.aq[i] * f('tr', i); e.m.aq[i] = x; r.m.aq[i] -= x } out[1] = r; break }
    case 'precip': {
      let formed = 0, ac = 0, gone = 0
      const dep = Array(n).fill(0) as number[]
      // The acid first, because its anion can precipitate with what was there; an anion is part of the solids formed, not extra
      components.forEach((c, i) => { if (isAcid(c)) { const x = r.m.aq[i] * f('pr', i); r.m.aq[i] -= x; use(i, x); formed += x; if (i === ai) bind(r, x) } })
      for (let i = 0; i < n; i++) {
        if (!isMetal(components[i])) continue
        const x = move(r, i, 'aq', 'sol', f('pr', i)); formed += x; ac += x * (v('ac') ?? 0); dep[i] = x
      }
      if (ac > 0) needAcid(r, ac); else formAcid(r, -ac)
      neutral(r) // the alkali that is dosed takes up the acid that the hydroxides form
      if (CEMENT.test(u.equip ?? '')) {
        // The powder gives its charge to what is deposited, and to the acid it meets
        const work = components.map((c, i) => (isMetal(c) ? f('cm', i) : 0)), main = work.indexOf(Math.max(...work)), all0 = work.reduce((a, b) => a + b, 0)
        if (all0 > 0) {
          const h = ai >= 0 ? r.m.aq[ai] * f('hs') : 0, hEq = h * acidEq
          if (h) needAcid(r, h)
          components.forEach((c, i) => {
            const per = eqPerKg(c)
            if (!work[i] || !(per > 0)) return
            const want = (work[i] * dep.reduce((a, x, j) => a + (j === i ? 0 : x * Math.max(0, eqPerKg(components[j]))), 0) + (i === main ? hEq : 0)) / per
            // The deposit of the same metal is not powder
            const x = Math.min(want, Math.max(0, r.m.sol[i] - dep[i]))
            r.m.sol[i] -= x; r.m.aq[i] += x; gone += x
            if (want - x > 1e-6 * want + 1e-9) warn.push(`needs ${Number((want - x).toPrecision(2))} kg/h more ${c} powder than it receives, so the figures for what is deposited are too optimistic.`)
          })
          hydrogen(hEq)
        }
      }
      let salts = 0
      components.forEach((c, i) => { if (isAnion(c)) salts += move(r, i, 'aq', 'sol', f('pr', i)) })
      r.sol = Math.max(0, r.sol + Math.max(formed * (v('kf') ?? 1), salts) - gone)
      if (whole) { out[1] = r; break }
      take(r, 'sol', 1, out[1]); wet(r, out[1], v('s1')!); out[0] = r
      break
    }
    case 'crystal': {
      let x = 0, salts = 0, eq = 0
      for (let i = 0; i < n; i++) { const y = move(r, i, 'aq', 'sol', f('pr', i)); if (isAnion(components[i])) salts += y; else { x += y; eq += y * Math.max(0, eqPerKg(components[i])) } }
      // The anions share the charge of the metals by what there is of each
      const left = components.map((c, i) => (isAnion(c) ? -eqPerKg(c) * r.m.aq[i] : 0)), all0 = left.reduce((p, q) => p + q, 0), part = all0 > 0 ? Math.min(1, (eq * f('an')) / all0) : 0
      components.forEach((c, i) => { if (isAnion(c)) salts += move(r, i, 'aq', 'sol', part) })
      r.sol += Math.max(x * v('kf')!, x + salts); take(r, 'sol', 1, out[1]); wet(r, out[1], 100 - v('moist')!); out[0] = r; break }
    case 'ew': {
      let t = 0, h = 0
      for (let i = 0; i < n; i++) { if (!isMetal(components[i])) continue; const x = r.m.aq[i] * f('dep', i); r.m.aq[i] -= x; out[1].m.sol[i] = x; t += x; h += x * charge(i) }
      formAcid(r, h)
      out[1].sol = t; info.power = (t / 1000) * v('kwh')!; out[0] = r
      break
    }
    case 'er': {
      let t = 0
      const [, ca, sl] = out, other = Math.max(0, r.sol - r.m.sol.reduce((p, q) => p + q, 0))
      for (let i = 0; i < n; i++) {
        const a = f('cath', i), b = Math.min(f('sl', i), 1 - a), x = r.m.sol[i] + r.m.aq[i]
        if (!isMetal(components[i])) continue
        const c = r.m.sol[i]
        if (f('cath', i) + f('sl', i) > 1 + 1e-9) warn.push(`sends more than 100% of ${components[i]} out.`)
        ca.m.sol[i] = x * a; ca.sol += x * a; t += x * a
        sl.m.sol[i] = c * b; sl.sol += c * b; r.m.aq[i] = x - x * a - c * b; r.m.sol[i] = 0
      }
      // Anode mass that is not one of the components ends up in the slimes
      sl.sol += other; r.sol = 0
      info.power = (t / 1000) * v('kwh')!
      out = [r, ca, sl]
      break
    }
    case 'evap': case 'flash': { const w = r.aq * f('ev'); r.aq -= w; out[1].vap = r.vap + w * d.aq * 1000; r.vap = 0; out[1].gas = r.gas; r.gas = 0; out[1].m.gas = r.m.gas; r.m.gas = Array(n).fill(0); out[0] = r; break }
    case 'membrane': { const p = out[0], rw = f('rw'); p.aq = r.aq * rw; r.aq -= p.aq; for (let i = 0; i < n; i++) { const x = r.m.aq[i] * rw * (1 - f('rej', i)); p.m.aq[i] = x; r.m.aq[i] -= x } out[1] = r; break }
    case 'ed': {
      const va = f('va'), vb = f('vb'), V = r.aq
      if (va + vb > 1 + 1e-9) warn.push('sends more than 100% of its volume to the acid and base.')
      out[0].aq = V * va; out[1].aq = V * Math.min(vb, 1 - va); r.aq = Math.max(0, V - out[0].aq - out[1].aq)
      for (let i = 0; i < n; i++) { const x = r.m.aq[i], a = x * f('ta', i), b = x * Math.min(f('tb', i), 1 - f('ta', i)); out[0].m.aq[i] = a; out[1].m.aq[i] = b; r.m.aq[i] = x - a - b }
      out[2] = r
      break
    }
    case 'gasclean': { const g = out[0]; g.gas = r.gas; g.vap = r.vap; r.gas = 0; r.vap = 0; for (let i = 0; i < n; i++) { const x = r.m.gas[i] * f('cap', i); g.m.gas[i] = r.m.gas[i] - x; r.m.aq[i] += x; r.m.gas[i] = 0; g.gas = Math.max(0, g.gas - x) } take(r, 'sol', 1 - f('fs'), g); out[1] = r; break }
    case 'dust': { take(r, 'sol', f('cap'), out[1]); out[0] = r; break }
    case 'condense': {
      const c = out[0], x = r.vap * f('cw')
      r.vap -= x; take(r, 'aq', 1, c); take(r, 'org', 1, c); take(r, 'sol', 1, c); c.aq += x / (d.aq * 1000)
      for (let i = 0; i < n; i++) { const y = r.m.gas[i] * f('cap', i); r.m.gas[i] -= y; c.m.aq[i] += y; r.gas = Math.max(0, r.gas - y) }
      out[1] = r
      break
    }
    case 'smelt': {
      const me = out[0]
      for (let i = 0; i < n; i++) { const x = r.m.sol[i] * f('rec', i); me.m.sol[i] = x; me.sol += x; r.m.sol[i] -= x }
      r.sol = Math.max(0, r.sol - me.sol); out[1] = r
      break
    }
    case 'orgsep': { take(r, 'org', f('eff'), out[1]); out[0] = r; break }
    case 'crud': { take(r, 'org', 1, out[0]); take(r, 'sol', 1, out[2]); wet(r, out[2], 100 - v('moist')!); out[1] = r; break }
    case 'size_red': drive(r.sol); out[0] = r; break
    case 'boiler': case 'whb': {
      own = true
      const gases = u.type === 'whb' ? inlets.filter((s) => s.aq <= 1e-12 && s.org <= 1e-12) : [], g = mix(gases, n, d), w = mix(inlets.filter((s) => !gases.includes(s)), n, d)
      const [st, bl] = out, p = v('p')!, Ts = tsat(p), T = Math.max(Ts, v('ts') ?? Ts), W = w.aq * d.aq * 1000, bd = f('bd')
      const hw = heat(w, d), hv = LATENT + CP.vap * (T - T0), hl = CP.aq * (Ts - T0), max = W * (1 - bd)
      let make = max
      if (u.type === 'whb') {
        const tg = v('tg')!, Q = heatCap(g, d) * Math.max(0, g.T - tg), could = (x: number) => (Q - x * hl + (W ? (hw * x) / W : 0)) / (hv - hl), want = could(W)
        make = Math.min(max, Math.max(0, want))
        const used = make * hv + (W - make) * hl - hw, cp = heatCap(g, d), one = W ? hw / W : 0, fits = Q / ((1 - bd) * hv + bd * hl - one)
        if (!g.gas && !g.vap) warn.push('receives no hot gas.')
        g.T -= cp > 0 && W ? Math.min(Math.max(0, used), Math.max(Q, 0) || Infinity) / cp : 0
        if (Q > 0) more('Feed water that fits the heat', fits, 'kg/h')
        if (Q > 0 && W > 0 && want > max * 1.02) warn.push(`could make more steam: the gas leaves at ${Math.round(g.T)} °C. Give it ${Math.round(fits)} kg/h of feed water.`)
        else if (Q > 0 && W > fits * 1.02) warn.push(`receives more water than the gas can boil, so much of it leaves as blowdown. Give it ${Math.round(fits)} kg/h.`)
        more('Heat taken from the gas', used / 3600, 'kW')
        out[2] = g
      } else {
        const Q = (make * hv + (W - make) * hl - hw) / 3600 // kW
        more('Heat to the steam', Q, 'kW')
        if (u.equip === 'electric_boiler') info.power = Q / f('eff')
        else { info.fuel = Q / f('eff'); more('Heat of the fuel', info.fuel, 'kW'); more('Fuel', (info.fuel * 3.6) / v('lhv')!, 'kg/h') }
      }
      if (T > Ts + 0.5 || v('ts') === undefined) more('Boils at', Ts, '°C')
      if (v('ts') !== undefined && v('ts')! < Ts - 0.5) warn.push(`cannot make steam of ${v('ts')} °C at ${p} bar: water boils at ${Math.round(Ts)} °C there.`)
      st.vap = w.vap + make; st.gas = w.gas; st.m.gas = w.m.gas; w.m.gas = Array(n).fill(0); w.vap = 0; w.gas = 0; st.T = T
      w.aq = Math.max(0, W - make) / (d.aq * 1000); w.T = Ts
      Object.assign(bl, w)
      break
    }
    case 'turbine': {
      own = true
      const wet = r.aq * d.aq * 1000, m = r.vap + wet, p1 = v('p1')!, p2 = v('p2')!, Ts = tsat(p1)
      if (m > 0) {
        if (r.T < Ts - 1 && r.vap > 0) warn.push(`receives steam of ${Math.round(r.T)} °C, but steam of ${p1} bar is at least ${Math.round(Ts)} °C. Correct the pressure or the steam temperature.`)
        if (p2 >= p1) warn.push('has an exhaust pressure that is not below its inlet pressure, so it makes no power.')
        const e = expand(p1, r.T, r.vap / m, p2, f('eis'))
        info.power = -(m * e.w * f('gen')) / 3600
        more('Steam used per kWh', e.w > 0 ? 3600 / (e.w * f('gen')) : 0, 'kg/kWh')
        r.vap = m * e.x; r.aq = (m * (1 - e.x)) / (d.aq * 1000); r.T = e.T
        if (e.x < 1) more('Moisture of the exhaust', 100 * (1 - e.x), '%')
        if (e.x < 0.87) warn.push(`has ${Math.round(100 * (1 - e.x))}% water in its exhaust, which wears the last blades; 12% is a usual limit. Raise the steam temperature or the exhaust pressure.`)
      }
      out[0] = r
      break
    }
    case 'acidplant': {
      own = true
      const [ac, st, tail] = out, iS = components.findIndex((c) => c.trim() === 'S'), iO = components.findIndex((c) => c.trim() === 'SO2'), iA = components.indexOf('H2SO4'), cv = f('conv')
      let made = 0, o2 = 0
      if (iA < 0 || (iS < 0 && iO < 0)) warn.push('needs H2SO4, and S or SO2, in the list of components.')
      else {
        const burnt = iS >= 0 ? r.m.sol[iS] : 0, s = burnt + (iS >= 0 ? r.m.gas[iS] : 0), so2 = iO >= 0 ? r.m.gas[iO] : 0
        if (iS >= 0) { r.sol = Math.max(0, r.sol - burnt); r.m.sol[iS] = 0; r.m.gas[iS] = s * (1 - cv); use(iS, s * cv) }
        if (iO >= 0) { r.m.gas[iO] = so2 * (1 - cv); use(iO, so2 * cv) }
        made = cv * ((s * 98.079) / 32.06 + (so2 * 98.079) / 64.064)
        o2 = cv * ((s * 47.997) / 32.06 + (so2 * 15.999) / 64.064) + burnt * (1 - cv) * 0.998
        const air = r.gas > 0 ? 0 : (o2 / 0.2314) * 1.3 // it draws its own air when no gas is connected
        r.gas = Math.max(0, r.gas + air + burnt - o2 - (s * cv + so2 * cv))
        if (made > 0) {
          r.m.aq[iA] += made; use(iA, -made)
          const A = r.m.aq[iA], rx = (made * 18.015) / 98.079, W = r.aq * d.aq * 1000, need = rx + A * (1 / f('str') - 1), sg = W > need ? A / (A + W - rx) : f('str')
          const V = A / sg / acidDensity(sg) / 1000, steam = made * v('st')!
          info.vol = V - r.aq + steam / (d.aq * 1000); r.aq = V; st.vap = steam
          more('Acid made, as 100%', made, 'kg/h'); more('Acid strength', 100 * sg, '%'); more('Process water it draws', Math.max(0, need - W), 'kg/h'); more('Boiler feed water it draws', steam, 'kg/h'); more('Air for it, 30% extra', (o2 / 0.2314) * 1.3, 'kg/h')
          drive(made)
          if (W > need * 1.05) warn.push(`receives more water than ${Math.round(100 * f('str'))}% acid takes, so the acid is ${Math.round(100 * sg)}%. Give it ${Math.round(need)} kg/h or less.`)
        } else warn.push('receives no sulfur or SO2.')
      }
      tail.gas = r.gas; tail.vap = r.vap; tail.m.gas = r.m.gas; r.gas = 0; r.vap = 0; r.m.gas = Array(n).fill(0)
      Object.assign(ac, r); ac.T = 40; tail.T = 75; st.T = v('ts') ?? 400
      break
    }
    case 'asu': {
      const [ox] = out, i2 = components.findIndex((c) => c.trim() === 'O2'), x = Math.min(r.gas, i2 >= 0 && r.m.gas[i2] > 0 ? r.m.gas[i2] * f('rec') : r.gas * 0.2314 * f('rec')), q = Math.min(r.gas, x / f('pur'))
      if (i2 >= 0 && r.m.gas[i2] > 0) { r.m.gas[i2] -= x; ox.m.gas[i2] = x }
      ox.gas = q; r.gas -= q; out[1] = r
      more('Oxygen, as 100%', x, 'kg/h'); drive(x)
      if (!r.gas && !q) warn.push('receives no air. Connect a gas feed.')
      break
    }
    default: { const k = v('kw'); if (k) info.power = k; out[0] = r }
  }

  // Heat: all outlets leave at one temperature, set by the user or following from what enters
  if (own) return { out, info, warn }
  const tout = v('tout'), tank = info.makeup
  const cp = out.reduce((a, s) => a + heatCap(s, d), 0) + (info.held ? info.held.sol * CP.sol : 0), lat = out.reduce((a, s) => a + s.vap * LATENT, 0)
  const T = tout !== undefined ? tout : tank ? Tmix : cp > 1e-9 ? T0 + (Hin - lat) / cp : T0
  out.forEach((s) => { s.T = Math.max(-50, T) })
  if (tout !== undefined && cp > 1e-9) info.duty = (cp * (T - T0) + lat - Hin) / 3600
  if (info.duty && info.duty > 1 && T <= 140) more('Same heat as steam of 5 bar', (info.duty * 3600) / 2108, 'kg/h')
  if (tout === undefined && T < 0 && cp > 1e-9 && inlets.length) warn.push('would freeze: more water evaporates than its heat allows. Set an outlet temperature or evaporate less.')
  return { out, info, warn }
}

const pack = (list: Phases[]) => list.flatMap((s) => [s.aq, s.org, s.sol, s.gas, s.vap, s.T, ...s.m.aq, ...s.m.org, ...s.m.sol, ...s.m.gas])
function unpack(x: number[], n: number): Phases[] {
  const w = 6 + 4 * n
  return Array.from({ length: x.length / w }, (_, j) => {
    const a = x.slice(j * w, (j + 1) * w), p = (v: number) => Math.max(0, v)
    return { aq: p(a[0]), org: p(a[1]), sol: p(a[2]), gas: p(a[3]), vap: p(a[4]), T: a[5], m: { aq: a.slice(6, 6 + n).map(p), org: a.slice(6 + n, 6 + 2 * n).map(p), sol: a.slice(6 + 2 * n, 6 + 3 * n).map(p), gas: a.slice(6 + 3 * n).map(p) } }
  })
}

/**
 * Repeats a sweep until nothing changes. Plain repetition needs thousands of sweeps when a loop returns nearly
 * everything, so the last few results are combined (Anderson acceleration), which solves such loops in tens.
 */
export function settle(x0: number[], sweep: (x: number[]) => number[], scaleOf: (i: number) => number, closed: () => boolean, max = 400): { x: number[]; it: number; ok: boolean } {
  const M = 8
  let x = x0, X: number[][] = [], F: number[][] = [], best = Infinity
  for (let it = 1; it <= max; it++) {
    const g = sweep(x), r = g.map((v, i) => v - x[i]), size: number[] = []
    g.forEach((v, i) => { const s = scaleOf(i); size[s] = Math.max(size[s] ?? 1e-9, Math.abs(v)) })
    const e = r.reduce((a, v, i) => Math.max(a, Math.abs(v) / size[scaleOf(i)]), 0)
    if (!isFinite(e)) return { x: g, it, ok: false }
    if (e < 1e-10 && closed()) return { x: g, it, ok: true }
    // Away from the answer the combination can overshoot: then start again from plain steps
    if (e > best * 1e4) { X = []; F = []; best = e }
    best = Math.min(best, e)
    X.push(g); F.push(r.map((v, i) => v / size[scaleOf(i)]))
    if (X.length > M) { X.shift(); F.shift() }
    const m = X.length
    if (it < 3 || m < 2) { x = g; continue }
    // Weights with sum 1 that make the combined change smallest
    const D = F.slice(0, m - 1).map((q) => q.map((v, i) => F[m - 1][i] - v)), A = D.map((a) => D.map((b) => a.reduce((s, v, i) => s + v * b[i], 0))), b = D.map((a) => a.reduce((s, v, i) => s + v * F[m - 1][i], 0))
    const tr = A.reduce((s, row, i) => s + row[i], 0)
    A.forEach((row, i) => { row[i] += 1e-14 * tr + 1e-300 })
    const w = solve(A, b)
    x = w && w.every((v) => isFinite(v) && Math.abs(v) < 1e6) ? g.map((v, i) => v - w.reduce((s, c, j) => s + c * (X[m - 1][i] - X[j][i]), 0)) : g
  }
  return { x: sweep(x), it: max, ok: false }
}
function solve(A0: number[][], b0: number[]): number[] | null {
  const A = A0.map((r, i) => [...r, b0[i]]), n = b0.length
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    if (Math.abs(A[p][c]) < 1e-290) return null
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let r = c + 1; r < n; r++) { const q = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= q * A[c][k] }
  }
  const x = Array(n).fill(0)
  for (let r = n - 1; r >= 0; r--) x[r] = (A[r][n] - x.reduce((s, v, k) => (k > r ? s + A[r][k] * v : s), 0)) / A[r][r]
  return x
}

/** Units in the direction of the flow, so that one sweep carries a change as far as it goes. */
function order(fs: Flowsheet): Unit[] {
  const next: Record<string, string[]> = {}, by = Object.fromEntries(fs.units.map((u) => [u.id, u])), seen = new Set<string>(), out: Unit[] = []
  for (const s of fs.streams) if (s.from && s.to) (next[s.from.unit] ??= []).push(s.to)
  const starts = [...fs.units.filter((u) => u.type === 'feed'), ...fs.units]
  for (const a of starts) {
    if (seen.has(a.id)) continue
    seen.add(a.id)
    const stack: [string, number][] = [[a.id, 0]]
    while (stack.length) {
      const top = stack[stack.length - 1], to = (next[top[0]] ?? [])[top[1]++]
      if (to === undefined) { out.push(by[top[0]]); stack.pop() } else if (!seen.has(to) && by[to]) { seen.add(to); stack.push([to, 0]) }
    }
  }
  return out.reverse().filter((u) => u.type !== 'feed' && u.type !== 'product')
}

/** Streams that return to a unit upstream, one for each loop. */
export function recyclesOf(fs: Flowsheet): Stream[] {
  const at = new Map(order(fs).map((u, i) => [u.id, i]))
  return fs.streams.filter((s) => s.from && s.to && at.has(s.from.unit) && at.has(s.to) && at.get(s.to)! <= at.get(s.from.unit)!)
}

/** One thing to do or to look at: unit is where it is; open means it has an outlet that goes nowhere. */
export type Check = { unit?: string; kind: 'todo' | 'check'; text: string; open?: boolean; adjust?: boolean }
/** The starting values still in use; those of metals that a leach does not receive do not matter. */
export const openOf = (u: Unit, components: string[], info?: UnitInfo) => { const l = info?.leach; return assumedOf(u, components).filter((q) => !(l && l.inn.sol > 0 && q.c && q.p.k === 'ext' && !(l.inn.ms[components.indexOf(q.c)] > 0))) }

export type PhaseBalance = { it: number; ok: boolean; ph: Record<string, Phases>; units: Record<string, UnitInfo>; warnings: string[]; checks: Check[]; assumed: string[]; totals: PhaseTotals & { inMass: Record<string, number>; outMass: Record<string, number>; inFlow: number; outFlow: number } }

export function solvePhases(fs: Flowsheet): PhaseBalance {
  const { components, units, streams } = fs, n = components.length, d = { ...DENS, ...(fs.dens ?? {}) }
  const by = Object.fromEntries(units.map((u) => [u.id, u])), phases = streamPhases(fs)
  const list = order(fs), into: Record<string, number[]> = {}, from: Record<string, number[][]> = {}
  streams.forEach((s, j) => { if (s.to) (into[s.to] ??= []).push(j); if (s.from) ((from[s.from.unit] ??= [])[s.from.port] ??= []).push(j) })
  const feedOf = (s: Stream): Phases | null => {
    const src = s.from ? by[s.from.unit] : undefined, f = src?.type === 'feed' ? src.feed : !s.from ? s.feed : undefined
    return f ? feedPhases(f, components, (f.liquid ?? (phases[s.id] === 'organic' ? 'org' : 'aq'))) : null
  }
  const start = streams.map((s) => feedOf(s) ?? empty(n))
  let last: Record<string, Out> = {}, cur = start
  /** A precipitation tank with only its precipitate outlet connected: liquor and solids leave together. */
  const asSlurry = (u: Unit) => u.type === 'precip' && !from[u.id]?.[0]?.length && !!from[u.id]?.[1]?.length
  const sweep = (x: number[]) => {
    cur = unpack(x, n); last = {}
    for (const u of list) {
      const q = run(u, (into[u.id] ?? []).map((j) => copy(cur[j])), components, d, asSlurry(u))
      last[u.id] = q
      q.out.forEach((s, p) => { const js = from[u.id]?.[p] ?? []; js.forEach((j) => { const t = copy(s); if (js.length > 1) { for (const k of PH) { t[k] /= js.length; t.m[k] = t.m[k].map((v) => v / js.length) } t.vap /= js.length } cur[j] = t }) })
    }
    return pack(cur)
  }
  const width = 6 + 4 * n
  // Volumes, masses, temperature and every component are each compared with the largest of their own kind
  const scaleOf = (i: number) => { const k = i % width; return k < 2 ? 0 : k < 5 ? 1 : k === 5 ? 2 : 3 + ((k - 6) % n) }
  const sum = (s: Phases, i: number) => s.m.aq[i] + s.m.org[i] + s.m.sol[i] + s.m.gas[i]
  const liquid = (s: Phases) => s.aq + s.org + s.vap / (d.aq * 1000)
  /** What enters and leaves the plant; an outlet without a stream counts as leaving. */
  const ends = () => {
    const inn = empty(n), o = empty(n)
    let flowIn = 0, flowOut = 0
    const add = (t: Phases, s: Phases) => { t.sol += s.sol; for (let i = 0; i < n; i++) t.m.aq[i] += sum(s, i) }
    streams.forEach((s, j) => {
      if (!s.from || by[s.from.unit]?.type === 'feed') { add(inn, cur[j]); flowIn += liquid(cur[j]) }
      if (!s.to || by[s.to]?.type === 'product') { add(o, cur[j]); flowOut += liquid(cur[j]) }
    })
    for (const u of list) {
      last[u.id].out.forEach((s, p) => { if (!from[u.id]?.[p]?.length) { add(o, s); flowOut += liquid(s) } })
      const { used, held, makeup } = last[u.id].info
      components.forEach((c, i) => { o.m.aq[i] += (used[c] ?? 0) + (held?.m[c] ?? 0); inn.m.aq[i] += makeup?.m[c] ?? 0 })
      if (makeup) flowIn += makeup.aq + makeup.org
      flowIn += last[u.id].info.vol ?? 0
    }
    return { inn, o, flowIn, flowOut }
  }
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(a), Math.abs(b))
  const res = settle(pack(start), sweep, scaleOf, () => { const e = ends(); return near(e.flowIn, e.flowOut) && e.inn.m.aq.every((v, i) => near(v, e.o.m.aq[i])) })
  // A loop that does not settle: repeat it plainly and see what keeps growing, and where
  let trapped: { what: string; units: string[] }[] = []
  if (!res.ok) {
    let x = pack(start)
    const run2 = (k: number) => { for (let i = 0; i < k; i++) x = sweep(x); return x }
    const a = run2(150), b = run2(150), c = run2(150), names = ['Aqueous liquor', 'Organic', 'Solids', 'Gas', 'Steam', '', ...components]
    const grow = new Map<number, { s: number; g: number }[]>()
    a.forEach((v, i) => {
      const g1 = b[i] - v, g2 = c[i] - b[i], k = i % width, kind = k < 6 ? k : 6 + ((k - 6) % n)
      if (kind !== 5 && g2 > 1e-7 * Math.max(1, Math.abs(c[i])) && g2 > 0.5 * g1) grow.set(kind, [...(grow.get(kind) ?? []), { s: Math.floor(i / width), g: g2 }])
    })
    trapped = Array.from(grow, ([k, l]) => {
      const top = Math.max(...l.map((q) => q.g)), ids = new Set(l.filter((q) => q.g > 0.2 * top).flatMap((q) => [streams[q.s].from?.unit, streams[q.s].to ?? undefined]))
      return { what: names[k], units: list.filter((u) => ids.has(u.id)).map((u) => u.name) }
    })
    // A growing liquor carries everything in it along, so it is named alone
    const bulk = trapped.filter((t) => ['Aqueous liquor', 'Organic', 'Solids'].includes(t.what))
    if (bulk.length) trapped = bulk
    // Components that build up in the same place share one message
    const same = new Map<string, { what: string[]; units: string[] }>()
    trapped.forEach((t) => { const k = t.units.join('|'), q = same.get(k); if (q) q.what.push(t.what); else same.set(k, { what: [t.what], units: t.units }) })
    trapped = Array.from(same.values(), (q) => ({ what: q.what.length > 1 ? `${q.what.slice(0, -1).join(', ')} and ${q.what[q.what.length - 1]}` : q.what[0], units: q.units }))
    sweep(res.x)
  }
  const e = ends(), warnings: string[] = []

  const checks: Check[] = [], say = (unit: string, text: string) => { warnings.push(text); checks.push({ unit, kind: 'check', text }) }
  for (const u of list.length === units.length ? list : units) {
    const outs = UNIT_TYPES[u.type].outlets, open: string[] = [], todo: string[] = []
    outs.forEach((label, p) => {
      const k = from[u.id]?.[p]?.length ?? 0
      if (k === 0 && !(p === 0 && asSlurry(u))) { warnings.push(`${u.name}: outlet "${label}" is not connected. What leaves there is counted as leaving the plant.`); open.push(label) }
      if (k > 1) say(u.id, `${u.name}: outlet "${label}" has ${k} streams, which share it equally. Use a splitter to set the shares.`)
    })
    const fd = u.type === 'feed' ? u.feed : undefined
    if (u.type !== 'feed' && !into[u.id]) { warnings.push(`${u.name} has no inlet stream.`); todo.push('connect what enters it') }
    if (fd && !(fd.flow + (fd.solids ?? 0) + (fd.gas ?? 0) + (fd.steam ?? 0) + Object.values(fd.addMass ?? {}).reduce((x, y) => x + y, 0) > 0)) { warnings.push(`${u.name}: flow and composition are not set yet.`); todo.push('enter its flow and composition') }
    else if (fd && u.equip === 'reagent' && fd.flow > 0 && !(fd.solids ?? 0) && !Object.values(fd.conc).some((x) => x > 0) && !Object.values(fd.addMass ?? {}).some((x) => x > 0)) say(u.id, `${u.name}: it has a flow but no composition, so it counts as water. Enter its g/L.`)
    if (open.length) todo.push(u.type === 'feed' ? 'connect it to a unit' : `connect ${open.join(' and ')}`)
    if (todo.length) checks.push({ unit: u.id, kind: 'todo', text: `${u.name}: ${todo.join('; ')}.`, ...(open.length && u.type !== 'feed' && into[u.id] ? { open: true } : {}) })
    if (fd && Object.values(fd.grade ?? {}).reduce((x, y) => x + y, 0) > 100) say(u.id, `${u.name}: the grades add up to more than 100%.`)
  }
  if (!units.some((u) => u.type === 'feed') && !streams.some((x) => !x.from)) { const text = 'There is no feed yet. Add a Feed block from Inputs.'; warnings.push(text); checks.unshift({ kind: 'todo', text }) }
  // Volume of the solids, unit by unit; recycles repeat until it settles
  const sv = streams.map((s, j) => { const f = s.from ? by[s.from.unit]?.feed : s.feed; return cur[j].sol / 1000 / ((f && f.sg) || d.sol) })
  const room = new Set<string>()
  for (let k = 0; k < 500 && res.ok; k++) {
    let far = 0
    for (const u of list) {
      const inn = into[u.id] ?? [], M = inn.reduce((a, j) => a + cur[j].sol, 0) / 1000, V = inn.reduce((a, j) => a + sv[j], 0), v0 = M > 0 ? V / M : 1 / d.sol, sg = parsOf(u).some((q) => q.k === 'sg') ? u.par?.sg : undefined, outs = last[u.id].out, Mo = outs.reduce((a, s) => a + s.sol, 0) / 1000
      const plate = u.type === 'smelt' ? 0 : u.type === 'ew' || u.type === 'er' ? 1 : -1, sep = u.type === 'conc' || u.type === 'magsep', formed = sep ? 0 : Math.max(0, Mo - M)
      const own = sg ? 1 / sg : Mo > 0 ? ((Mo - formed) * v0 + formed / d.sol) / Mo : v0
      outs.forEach((s, p) => {
        const m = s.sol / 1000
        let v = own
        if (p === plate) { const w = s.m.sol.reduce((a, x) => a + x, 0); v = w > 0 ? s.m.sol.reduce((a, x, i) => a + x / (METAL[components[i].trim()] ?? 8), 0) / w : own } else if (plate >= 0) v = u.type === 'smelt' ? v0 : 1 / d.sol
        else if (sep && sg && p === 1 && m > 0) { v = (V - outs[0].sol / 1000 / sg) / m; if (v < 1 / 25) { room.add(u.id); v = v0 } else room.delete(u.id) }
        for (const j of from[u.id]?.[p] ?? []) { const x = (cur[j].sol / 1000) * v; far = Math.max(far, Math.abs(x - sv[j]) / Math.max(1e-9, x)); sv[j] = x }
      })
    }
    if (far < 1e-10) break
  }
  streams.forEach((_, j) => { cur[j].sv = sv[j] })
  for (const id of Array.from(room)) say(id, `${by[id].name}: the SG of the first outlet takes more volume or leaves less than fits the feed. Check it, or the SG of the feed.`)
  // Size of a leach tank from its residence time and the pulp that leaves it
  for (const u of list) {
    const tau = u.type === 'leach' ? u.par?.tau : undefined, i = last[u.id].info
    if (!tau || !i.leach || !res.ok || !parsOf(u).some((p) => p.k === 'tau')) continue
    const o = last[u.id].out[0], j = from[u.id]?.[0]?.[0], pulpV = i.leach.out.aq + (j === undefined ? o.sol / 1000 / (u.par?.sg ?? d.sol) : (sv[j] * (from[u.id][0].length))), N = Math.max(1, Math.round(u.par?.nt ?? 1)), V = pulpV * tau, each = V / N / ((u.par?.fill ?? 80) / 100)
    ;(i.more ??= []).push(['Pulp in the tanks', V, 'm³'], [N > 1 ? `Volume of each of ${N} tanks` : 'Volume of the tank', each, 'm³'], ['Diameter, with height 1.2 times that', ((4 * each) / (1.2 * Math.PI)) ** (1 / 3), 'm'])
  }
  const active = list.filter((u) => into[u.id]), assumed = active.filter((u) => openOf(u, components, last[u.id]?.info).length).map((u) => u.id)
  for (const u of active) for (const w of Array.from(new Set(last[u.id].warn))) say(u.id, `${u.name} ${w}`)
  if (!res.ok) {
    warnings.unshift(...(trapped.length ? trapped.map((t) => `${t.what} build${/ and /.test(t.what) || t.what === 'Solids' ? '' : 's'} up without end in the loop ${t.units.slice(0, 6).join(', ')}${t.units.length > 6 ? ' and more' : ''}, because there is no way out. No figures are shown. Add a bleed${/^(Aqueous|Organic)/.test(t.what) ? ', or a tank with a held flow' : ''}: see Recycles.`)
      : ['The recycle loops do not settle, so no figures are shown. Check the largest recycle, or lower its return a little: see Recycles.']))
  }

  if (!res.ok) { const at = checks.findIndex((c) => c.kind === 'check'), extra = warnings.slice(0, Math.max(1, trapped.length)).map((text): Check => ({ kind: 'check', text })); checks.splice(at < 0 ? checks.length : at, 0, ...extra) }
  const info = Object.fromEntries(list.map((u) => [u.id, last[u.id].info])), rec = (a: number[]) => Object.fromEntries(components.map((c, i) => [c, a[i]]))
  const held = list.reduce((a, u) => a + (last[u.id].info.held?.sol ?? 0), 0)
  const change = list.reduce((a, u) => { const x = (into[u.id] ?? []).reduce((q, j) => q + cur[j].sol, 0), y = last[u.id].out.reduce((q, s) => q + s.sol, 0) + (last[u.id].info.held?.sol ?? 0); return y > x ? { ...a, formed: a.formed + y - x } : { ...a, dissolved: a.dissolved + x - y } }, { formed: 0, dissolved: 0 })
  return {
    it: res.it, ok: res.ok, ph: Object.fromEntries(streams.map((s, j) => [s.id, cur[j]])), units: info, warnings, checks, assumed,
    totals: {
      inMass: rec(e.inn.m.aq), outMass: rec(e.o.m.aq), inFlow: e.flowIn, outFlow: e.flowOut, water: { in: e.flowIn, out: e.flowOut },
      solids: { in: e.inn.sol, out: e.o.sol, held, ...change, vin: streams.reduce((a, s, j) => a + (!s.from || by[s.from.unit]?.type === 'feed' ? sv[j] : 0), 0), vout: streams.reduce((a, s, j) => a + (!s.to || by[s.to]?.type === 'product' ? sv[j] : 0), 0) },
      heat: list.reduce((a, u) => a + Math.max(0, info[u.id].duty ?? 0), 0), power: list.reduce((a, u) => a + Math.max(0, info[u.id].power ?? 0), 0), made: list.reduce((a, u) => a + Math.max(0, -(info[u.id].power ?? 0)), 0), fuel: list.reduce((a, u) => a + (info[u.id].fuel ?? 0), 0),
    },
  }
}
