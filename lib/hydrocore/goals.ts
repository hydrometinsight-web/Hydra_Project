// Finds the flow of an acid or alkali feed that gives a chosen free acid in a stream.
import { solveBalance, type BalanceResult, type Feed, type Flowsheet, type Stream, type Unit } from './flowsheet'
import type { Phases } from './balance'
import { BASES, acidOf, eqPerKgAcid } from './unitPars'

/** g/L of acid that 1 m³ of a feed brings; below zero for an alkali, as the acid it takes up. */
export function strengthOf(feed: Feed | undefined, components: string[]): number {
  const acid = acidOf(components), eq = eqPerKgAcid(acid)
  if (!acid || !eq || !feed || feed.liquid === 'org') return 0
  return components.reduce((a, c) => a + (BASES[c] ? (-(feed.conc[c] ?? 0) * 1000 * BASES[c].z) / BASES[c].M / eq : c === acid ? feed.conc[c] ?? 0 : 0), 0)
}
/** Free acid of a liquor, g/L; below zero when alkali is left over, as the acid it would take up. */
export function freeAcid(p: Phases | undefined, components: string[]): number | undefined {
  const acid = acidOf(components), eq = eqPerKgAcid(acid)
  if (!acid || !eq || !p || !(p.aq > 0)) return undefined
  return components.reduce((a, c, i) => a + (BASES[c] ? (-p.m.aq[i] * 1000 * BASES[c].z) / BASES[c].M / eq : c === acid ? p.m.aq[i] : 0), 0) / p.aq
}
/** Liquors the feed acts on: what leaves the unit it enters, past splitters, mixers and tanks. The largest comes first. */
export function goalStreams(fs: Flowsheet, unit: string, r: BalanceResult): Stream[] {
  const seen = new Set<string>(), out: Stream[] = [], aq = (s: Stream) => r.streams[s.id]?.ph?.aq ?? 0
  const walk = (id: string) => fs.streams.filter((s) => s.from?.unit === id && s.to).forEach((s) => {
    if (seen.has(s.to!)) return
    seen.add(s.to!)
    const u = fs.units.find((q) => q.id === s.to)
    if (!u) return
    out.push(...fs.streams.filter((q) => q.from?.unit === u.id && aq(q) > 0 && !(r.streams[q.id].ph!.org > 0) && !out.includes(q)))
    if (/^(splitter|mixer|storage|pass)$/.test(u.type)) walk(u.id)
  })
  walk(unit)
  return out.sort((a, b) => aq(b) - aq(a))
}

type Goal = { u: Unit; s: Stream; gl: number; k: number }
/** Feeds with a target that can be worked out; one for each stream. */
export function goalsOf(fs: Flowsheet): Goal[] {
  const used = new Set<string>()
  return fs.units.flatMap((u): Goal[] => {
    const g = u.feed?.goal, s = g && fs.streams.find((q) => q.id === g.s), k = strengthOf(u.feed, fs.components)
    if (!g || !s || !k || used.has(s.id) || Math.abs(k - g.gl) < 1e-6) return []
    used.add(s.id)
    return [{ u, s, gl: g.gl, k }]
  })
}
const near = (free: number, gl: number, fine: boolean) => Math.abs(free - gl) <= (fine ? Math.max(0.002, 0.005 * gl) : Math.max(0.01, 0.02 * gl))
/** Feeds whose target is not met with the flows as they are. */
export const offGoal = (fs: Flowsheet, r: BalanceResult) => (r.converged ? goalsOf(fs).flatMap(({ u, s, gl }) => { const now = freeAcid(r.streams[s.id]?.ph, fs.components); return now === undefined || near(now, gl, false) ? [] : [{ u, s, gl, now }] }) : [])

export type Adjusted = { fs: Flowsheet; changed: { id: string; name: string; from: number; to: number }[]; missed: { id: string; text: string }[] }
/** Sets all feeds with a target together, because one often changes the liquor of the next. */
export function adjustFlows(fs0: Flowsheet): Adjusted {
  const goals = goalsOf(fs0), n = goals.length, from = goals.map((g) => g.u.feed!.flow)
  const put = (x: number[]): Flowsheet => ({ ...fs0, units: fs0.units.map((u) => { const i = goals.findIndex((g) => g.u.id === u.id); return i < 0 ? u : { ...u, feed: { ...u.feed!, flow: x[i] } } }) })
  // kg/h of acid too much; free: g/L as it is
  const look = (x: number[]) => { const f = put(x), r = solveBalance(f); if (!r.converged) return null; const p = goals.map((g) => r.streams[g.s.id]?.ph), free = p.map((q) => freeAcid(q, fs0.components)); return { free, off: free.map((v, i) => (v === undefined ? 0 : (v - goals[i].gl) * p[i]!.aq)) } }
  let x = [...from], at = n ? look(x) : null
  const B = goals.map((g, i) => goals.map((_, j) => (i === j ? 1 / (g.k - g.gl) : 0))), ok = (a: typeof at) => !!a && a.free.every((v, i) => v !== undefined && near(v, goals[i].gl, true))
  for (let it = 0; it < 40 && at && !ok(at); it++) {
    const y = x.map((v, i) => Math.max(0, v - B[i].reduce((a, b, j) => a + b * at!.off[j], 0))), dx = y.map((v, i) => v - x[i])
    if (dx.every((d, i) => Math.abs(d) < 1e-9 * Math.max(1, x[i]))) break
    const next = look(y)
    if (!next) break
    // Broyden: the step that was taken shows how the feeds act on each other
    const df = next.off.map((v, i) => v - at!.off[i]), Bf = B.map((row) => row.reduce((a, b, j) => a + b * df[j], 0)), den = dx.reduce((a, d, i) => a + d * Bf[i], 0)
    if (Math.abs(den) > 1e-14) { const tB = goals.map((_, j) => dx.reduce((a, d, i) => a + d * B[i][j], 0)); B.forEach((row, i) => row.forEach((_, j) => { row[j] += ((dx[i] - Bf[i]) * tB[j]) / den })) }
    x = y; at = next
  }
  x = x.map((v) => Number(v.toPrecision(5)))
  const missed = goals.flatMap((g, i) => {
    const v = at?.free[i]
    if (at && v !== undefined && near(v, g.gl, false)) return []
    return [{ id: g.u.id, text: !at ? 'The balance does not close with this flow, so nothing was changed.' : v === undefined ? `${g.s.name} has no liquor.` : x[i] === 0 ? `Not needed: ${g.s.name} is at ${Number(v.toPrecision(3))} g/L even without it.` : `The target is out of reach: ${g.s.name} stays at ${Number(v.toPrecision(3))} g/L.` }]
  })
  if (!at) return { fs: fs0, changed: [], missed }
  return { fs: put(x), changed: goals.flatMap((g, i) => (Math.abs(x[i] - from[i]) > 1e-9 + 1e-5 * from[i] ? [{ id: g.u.id, name: g.u.name, from: from[i], to: x[i] }] : [])), missed }
}
