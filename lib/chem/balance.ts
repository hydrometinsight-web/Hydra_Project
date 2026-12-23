// Chemical formula parser and equation balancer. Pure functions, exact arithmetic.

/** Standard atomic weights (IUPAC, abridged); mass number of a long-lived isotope where none is defined. */
export const ATOMIC_WEIGHT: Record<string, number> = {
  H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.18,
  Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, Ar: 39.95, K: 39.098, Ca: 40.078,
  Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38,
  Ga: 69.723, Ge: 72.63, As: 74.922, Se: 78.971, Br: 79.904, Kr: 83.798, Rb: 85.468, Sr: 87.62, Y: 88.906, Zr: 91.224,
  Nb: 92.906, Mo: 95.95, Tc: 97, Ru: 101.07, Rh: 102.91, Pd: 106.42, Ag: 107.87, Cd: 112.41, In: 114.82, Sn: 118.71,
  Sb: 121.76, Te: 127.6, I: 126.9, Xe: 131.29, Cs: 132.91, Ba: 137.33, La: 138.91, Ce: 140.12, Pr: 140.91, Nd: 144.24,
  Pm: 145, Sm: 150.36, Eu: 151.96, Gd: 157.25, Tb: 158.93, Dy: 162.5, Ho: 164.93, Er: 167.26, Tm: 168.93, Yb: 173.05,
  Lu: 174.97, Hf: 178.49, Ta: 180.95, W: 183.84, Re: 186.21, Os: 190.23, Ir: 192.22, Pt: 195.08, Au: 196.97, Hg: 200.59,
  Tl: 204.38, Pb: 207.2, Bi: 208.98, Po: 209, At: 210, Rn: 222, Fr: 223, Ra: 226, Ac: 227, Th: 232.04, Pa: 231.04, U: 238.03,
  Np: 237, Pu: 244, Am: 243, Cm: 247, Bk: 247, Cf: 251, Es: 252, Fm: 257, Md: 258, No: 259, Lr: 262, Rf: 267, Db: 268, Sg: 269,
  Bh: 270, Hs: 269, Mt: 277, Ds: 281, Rg: 282, Cn: 285, Nh: 286, Fl: 290, Mc: 290, Lv: 293, Ts: 294, Og: 294,
}

export type Species = {
  /** formula without charge, state or leading coefficient, e.g. "Fe2(SO4)3" */
  formula: string
  charge: number
  state: string
  atoms: Record<string, number>
  mass: number
}

const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** Unicode sub/superscripts, minus signs and dots to plain text. Superscript runs become ^… */
export function normalise(s: string) {
  return s
    .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, (m) => '^' + Array.from(m).map((c) => (c === '⁺' ? '+' : c === '⁻' ? '-' : SUP.indexOf(c))).join(''))
    .replace(/[₀-₉]/g, (c) => String(SUB.indexOf(c)))
    .replace(/[−–]/g, '-')
    .replace(/[·•*∙⋅]/g, '.')
    .replace(/\u00a0/g, ' ')
}

function fail(msg: string): never {
  throw new Error(msg)
}

/** Splits the charge off the end of a formula. "SO42-" is read as SO4 with 2-, "NH4+" as NH4 with 1+. */
function splitCharge(raw: string): [string, number] {
  const sign = (c: string) => (c === '-' ? -1 : 1)
  let m = raw.match(/^(.*?)\^\{?\(?(\d*)([+-])(\d*)\)?\}?$/) // Fe^3+, Fe^+3
  if (m) return [m[1], sign(m[3]) * Number(m[2] || m[4] || 1)]
  m = raw.match(/^(.*?)\{(\d*)([+-])(\d*)\}$/) || raw.match(/^(.*?)\((\d*)([+-])(\d*)\)$/) // Fe{3+}, Fe(3+)
  if (m) return [m[1], sign(m[3]) * Number(m[2] || m[4] || 1)]
  m = raw.match(/^(.*[^+-])([+-])(\d+)$/) // Fe+3, SO4-2
  if (m) return [m[1], sign(m[2]) * Number(m[3])]
  m = raw.match(/^(.*[^+-])(\++|-+)$/)
  if (!m) return [raw, 0]
  const [, body, signs] = m
  const s = sign(signs[0])
  if (signs.length > 1) return [body, s * signs.length] // Fe+++
  const d = body.match(/^(.*?)(\d+)$/)
  if (!d) return [body, s]
  const [, stem, digits] = d
  // One element and one digit, or a closed bracket: the digit is the charge (Fe3+, [Fe(CN)6]4-)
  if (digits.length === 1) return /^[A-Z][a-z]?$/.test(stem) || stem.endsWith(']') ? [stem, s * Number(digits)] : [body, s]
  return [stem + digits.slice(0, -1), s * Number(digits.slice(-1))]
}

function countAtoms(f: string, original: string): Record<string, number> {
  let i = 0
  const num = () => {
    const m = f.slice(i).match(/^\d+/)
    if (!m) return 1
    i += m[0].length
    if (Number(m[0]) === 0) fail(`${original}: a subscript cannot be 0.`)
    return Number(m[0])
  }
  const group = (close: string): Record<string, number> => {
    const out: Record<string, number> = {}
    const add = (a: Record<string, number>, k: number) => { for (const e in a) out[e] = (out[e] || 0) + a[e] * k }
    while (i < f.length) {
      const c = f[i]
      const pair = ({ '(': ')', '[': ']', '{': '}' } as Record<string, string>)[c]
      if (pair) { i++; const g = group(pair); add(g, num()); continue }
      if (c === ')' || c === ']' || c === '}') {
        if (c !== close) fail(`${original}: the brackets do not match.`)
        i++
        return out
      }
      const m = f.slice(i).match(/^[A-Z][a-z]?/)
      if (!m) fail(/[a-z]/.test(c) ? `${original}: element symbols start with a capital letter, like Cu or Fe.` : `${original}: “${c}” does not belong in a formula.`)
      const el = m![0]
      if (!ATOMIC_WEIGHT[el]) fail(`${original}: “${el}” is not an element.`)
      i += el.length
      add({ [el]: 1 }, num())
    }
    if (close) fail(`${original}: a bracket is not closed.`)
    return out
  }
  return group('')
}

/** Reads one species. Accepts an optional leading coefficient, charge, hydrate water and state. */
export function parseSpecies(input: string): Species {
  let s = normalise(input).trim()
  let state = ''
  const st = s.match(/\s*\((aq|s|l|g|org)\)$/i)
  if (st) { state = st[1].toLowerCase(); s = s.slice(0, st.index).trim() }
  s = s.replace(/^\d+\s*(?=[A-Za-z([{])/, '').replace(/\s+(?=\^?\d*[+-])/, '^').replace('^^', '^')
  if (/^e(\^?1?-|\^-1|)$/.test(s)) return { formula: 'e', charge: -1, state: '', atoms: {}, mass: 0 }
  if (/\s/.test(s)) fail(`“${input.trim()}”: put a + between two substances.`)
  const [body, charge] = splitCharge(s)
  if (!body) fail(`“${input.trim()}” is not a formula.`)
  if (/(^|\D)0\.\d/.test(body)) fail(`${body}: use whole numbers in formulas, for example Fe95O100 for Fe0.95O.`)
  const atoms: Record<string, number> = {}
  body.split('.').forEach((part, i) => {
    const m = part.match(/^(\d*)(.*)$/)!
    if (!m[2]) fail(`${body}: something is missing next to the dot.`)
    const k = i === 0 ? 1 : Number(m[1] || 1)
    const a = countAtoms(m[2], body)
    for (const e in a) atoms[e] = (atoms[e] || 0) + a[e] * k
  })
  const mass = Object.entries(atoms).reduce((t, [e, n]) => t + n * ATOMIC_WEIGHT[e], 0)
  return { formula: body, charge, state, atoms, mass }
}

const ARROW = /\s*(?:<-+>|<=+>|⇌|⇄|→|⟶|=+>|->|=+)\s*/

/** Splits one side at the plus signs that separate substances, leaving charges alone. */
function splitSide(side: string): string[] {
  const out: string[] = []
  let cur = ''
  for (let i = 0; i < side.length; i++) {
    const c = side[i]
    if (c !== '+') { cur += c; continue }
    const rest = side.slice(i + 1)
    const isCharge =
      cur.trim() !== '' && (
        /\^\{?\(?\d*$/.test(cur) || /[({]\d+$/.test(cur) || // Fe^3+, Fe{3+}
        /^\d*\s*[)}]/.test(rest) ||
        (!/\s$/.test(cur) && (/^\s*(\+|$)/.test(rest) || /^\d+\s*(\+|$)/.test(rest) || /^\s*\((aq|s|l|g|org)\)/i.test(rest)))
      )
    if (isCharge) cur += c
    else { out.push(cur); cur = '' }
  }
  out.push(cur)
  return out
}

export function parseEquation(text: string) {
  const parts = normalise(text).trim().split(ARROW)
  if (parts.length < 2) fail('Add an arrow or an equals sign between the reactants and the products.')
  if (parts.length > 2) fail('Use only one arrow.')
  const [left, right] = parts.map((p, k) => {
    if (!p.trim()) fail(k ? 'Add the products after the arrow.' : 'Add the reactants before the arrow.')
    return splitSide(p).map((t) => { if (!t.trim()) fail('There is a + with nothing next to it.'); return parseSpecies(t) })
  })
  return { left, right }
}

/* ---------- exact linear algebra ---------- */
type Q = [bigint, bigint] // numerator, denominator > 0
const B0 = BigInt(0), B1 = BigInt(1)
const abs = (a: bigint) => (a < B0 ? -a : a)
const gcd = (a: bigint, b: bigint): bigint => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a }
const q = (n: bigint, d: bigint): Q => { if (d < B0) { n = -n; d = -d } const g = gcd(n, d) || B1; return [n / g, d / g] }
const mul = (a: Q, b: Q) => q(a[0] * b[0], a[1] * b[1])
const sub = (a: Q, b: Q) => q(a[0] * b[1] - b[0] * a[1], a[1] * b[1])
const div = (a: Q, b: Q) => q(a[0] * b[1], a[1] * b[0])

/** Basis of the null space of an integer matrix, one rational vector per free column. */
function nullSpace(rows: number[][], n: number): Q[][] {
  const m = rows.map((r) => r.map((v) => [BigInt(v), B1] as Q))
  const pivots: number[] = []
  let r = 0
  for (let c = 0; c < n && r < m.length; c++) {
    const p = m.findIndex((row, i) => i >= r && row[c][0] !== B0)
    if (p < 0) continue
    ;[m[r], m[p]] = [m[p], m[r]]
    const lead = m[r][c]
    m[r] = m[r].map((v) => div(v, lead))
    for (let i = 0; i < m.length; i++) if (i !== r && m[i][c][0] !== B0) { const f = m[i][c]; m[i] = m[i].map((v, k) => sub(v, mul(f, m[r][k]))) }
    pivots.push(c)
    r++
  }
  const free = Array.from({ length: n }, (_, i) => i).filter((c) => !pivots.includes(c))
  return free.map((f) => {
    const v: Q[] = Array.from({ length: n }, () => [B0, B1] as Q)
    v[f] = [B1, B1]
    pivots.forEach((c, i) => { v[c] = [-m[i][f][0], m[i][f][1]] })
    return v
  })
}
function toIntegers(v: Q[]): number[] {
  const l = v.reduce((a, x) => (a * x[1]) / gcd(a, x[1]), B1)
  let w = v.map((x) => (x[0] * l) / x[1])
  const g = w.reduce((a, x) => gcd(a, x), B0) || B1
  w = w.map((x) => x / g)
  if (w.filter((x) => x < B0).length > w.filter((x) => x > B0).length) w = w.map((x) => -x)
  return w.map(Number)
}

const label = (s: Species) => (s.formula === 'e' ? 'e' : s.formula) + (s.charge ? `^${Math.abs(s.charge) === 1 ? '' : Math.abs(s.charge)}${s.charge < 0 ? '-' : '+'}` : '')
export const speciesText = label

type Solved = { dim: number; coef: number[] }
function solve(left: Species[], right: Species[]): Solved {
  const all = [...left, ...right]
  const els = Array.from(new Set(all.flatMap((s) => Object.keys(s.atoms))))
  const sg = (i: number) => (i < left.length ? 1 : -1)
  const rows = els.map((e) => all.map((s, i) => sg(i) * (s.atoms[e] || 0)))
  rows.push(all.map((s, i) => sg(i) * s.charge))
  const ns = nullSpace(rows, all.length)
  return { dim: ns.length, coef: ns.length === 1 ? toIntegers(ns[0]) : [] }
}

export type Term = { species: Species; coef: number }
export type Suggestion = { add: string; equation: string }
export type BalanceResult =
  | { ok: true; left: Term[]; right: Term[]; check: { name: string; left: number; right: number }[] }
  | { ok: false; error: string; suggestion?: Suggestion }

const HELPERS = [['H2O'], ['H^+'], ['OH^-'], ['e^-'], ['O2'], ['H2O', 'H^+'], ['H2O', 'OH^-'], ['H^+', 'e^-'], ['H2O', 'H^+', 'e^-']]
const PLAIN = (a: string) => a.replace('^', '')

/** Looks for a small set of common species that makes the equation balance in exactly one way. */
function suggest(left: Species[], right: Species[]): Suggestion | undefined {
  const known = new Set([...left, ...right].map(label))
  for (const h of HELPERS) {
    const extra = h.filter((x) => !known.has(x))
    if (extra.length !== h.length) continue
    const add = h.map(parseSpecies)
    const s = solve(left, [...right, ...add])
    if (s.dim !== 1) continue
    const n = left.length + right.length
    if (s.coef.slice(0, n).some((c) => c <= 0) || s.coef.slice(n).some((c) => c === 0)) continue
    const l = [...left, ...add.filter((_, i) => s.coef[n + i] < 0)], r = [...right, ...add.filter((_, i) => s.coef[n + i] > 0)]
    return { add: h.map(PLAIN).join(' and '), equation: `${l.map(label).join(' + ')} -> ${r.map(label).join(' + ')}` }
  }
}

export function balance(text: string): BalanceResult {
  let left: Species[], right: Species[]
  try {
    ;({ left, right } = parseEquation(text))
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
  const all = [...left, ...right]
  if (all.length > 20) return { ok: false, error: 'Use at most 20 substances.' }
  const twice = all.map(label).find((x, i, a) => a.indexOf(x) !== i)
  if (twice) return { ok: false, error: `${PLAIN(twice)} appears twice. Keep it once, on the side where it is used or formed.` }
  const s = solve(left, right)
  const hint = () => suggest(left, right)
  if (s.dim === 0) {
    const on = (side: Species[]) => new Set(side.flatMap((x) => Object.keys(x.atoms)))
    const L = on(left), R = on(right)
    const lone = [...Array.from(L).filter((e) => !R.has(e)), ...Array.from(R).filter((e) => !L.has(e))]
    return {
      ok: false,
      error: lone.length
        ? `${lone.join(', ')} ${lone.length > 1 ? 'are' : 'is'} on one side only, so the equation cannot balance.`
        : 'These substances cannot balance. A reactant or product is missing, or a formula is wrong.',
      suggestion: hint(),
    }
  }
  if (s.dim > 1) return { ok: false, error: 'This equation has more than one valid answer, because it combines two or more independent reactions. Remove a substance or balance each reaction on its own.' }
  if (s.coef.some((c) => c <= 0)) {
    const zero = all.filter((_, i) => s.coef[i] === 0).map((x) => PLAIN(label(x)))
    const neg = all.filter((_, i) => s.coef[i] < 0).map((x) => PLAIN(label(x)))
    return {
      ok: false,
      error: zero.length
        ? `Only part of this balances: ${zero.join(', ')} ${zero.length > 1 ? 'take' : 'takes'} no part in it. Remove it, or add the substance that is missing.`
        : `It balances only if ${neg.join(', ')} ${neg.length > 1 ? 'move' : 'moves'} to the other side.`,
      suggestion: zero.length ? hint() : {
        add: '',
        equation: `${[...left.filter((_, i) => s.coef[i] > 0), ...right.filter((_, i) => s.coef[left.length + i] < 0)].map(label).join(' + ')} -> ${[...right.filter((_, i) => s.coef[left.length + i] > 0), ...left.filter((_, i) => s.coef[i] < 0)].map(label).join(' + ')}`,
      },
    }
  }
  const l = left.map((species, i) => ({ species, coef: s.coef[i] }))
  const r = right.map((species, i) => ({ species, coef: s.coef[left.length + i] }))
  const total = (side: Term[], f: (x: Species) => number) => side.reduce((a, t) => a + t.coef * f(t.species), 0)
  const els = Array.from(new Set(all.flatMap((x) => Object.keys(x.atoms))))
  const check = els.map((e) => ({ name: e, left: total(l, (x) => x.atoms[e] || 0), right: total(r, (x) => x.atoms[e] || 0) }))
  if (all.some((x) => x.charge)) check.push({ name: 'Charge', left: total(l, (x) => x.charge), right: total(r, (x) => x.charge) })
  return { ok: true, left: l, right: r, check }
}
