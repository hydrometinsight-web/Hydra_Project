// Flow of an acid or alkali feed from the free acid that is wanted.
import test from 'node:test'
import assert from 'node:assert/strict'
import { EQUIPMENT, defaultSplits, sanitizeFlowsheet, solveBalance, type Feed, type Flowsheet } from '../lib/hydrocore/flowsheet'
import { adjustFlows, freeAcid, goalStreams, offGoal, strengthOf } from '../lib/hydrocore/goals'

const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} got ${a}, expected ${b}`)
function plant(components: string[], units: [string, string, object?][], streams: string[]): Flowsheet {
  return { v: 1, calc: 2, components, units: units.map(([id, equip, x]) => { const type = EQUIPMENT.find((e) => e.id === equip)!.type; return { id, type, equip, name: id, x: 0, y: 0, splits: defaultSplits(type, components), ...(type === 'feed' ? { feed: { flow: 0, conc: {}, ...x } as Feed } : x ? { par: x as Record<string, number> } : {}) } }),
    streams: streams.map((s) => { const [a, b] = s.split('>'), [u, p = '0'] = a.split('.'); return { id: `${u}${p}`, name: `${u}${p}`, from: { unit: u, port: Number(p) }, to: b || null } }) }
}
const at = (fs: Flowsheet, id: string) => freeAcid(solveBalance(fs).streams[id].ph, fs.components)!
const flow = (fs: Flowsheet, id: string) => fs.units.find((u) => u.id === id)!.feed!.flow
const C = ['Ni', 'Co', 'Na', 'NaOH', 'H2SO4']
/** Two extractions in a row, each with its own NaOH; the first one's flow reaches the second. */
const two = (a: object = {}, b: object = {}) => plant(C, [['f', 'feed', { flow: 100, conc: { Ni: 20, Co: 5, H2SO4: 2 } }], ['n1', 'reagent', { flow: 1, conc: { NaOH: 763 }, goal: { s: 'e1', gl: 0.05 }, ...a }], ['n2', 'reagent', { flow: 1, conc: { NaOH: 763 }, goal: { s: 'x1', gl: 0.03 }, ...b }], ['o', 'feed', { flow: 100, liquid: 'org' }], ['q', 'feed', { flow: 200, liquid: 'org' }],
  ['e', 'ms_extract', { 'tr:Co': 95, 'tr:Ni': 1, 'tr:Na': 0 }], ['x', 'ms_extract', { 'tr:Ni': 95, 'tr:Co': 90, 'tr:Na': 0 }], ['p', 'product']], ['f>e', 'n1>e', 'o>e', 'e.0>', 'e.1>x', 'n2>x', 'q>x', 'x.0>', 'x.1>p'])

test('one alkali feed: the flow is the stoichiometric one', () => {
  // 100 m³/h with 10 g/L acid down to 1: 100 × 10 − 1 × (100 + v) = v × 763 × 98.079 / 79.994
  const fs = plant(C, [['f', 'feed', { flow: 100, conc: { H2SO4: 10 } }], ['n', 'reagent', { flow: 0, conc: { NaOH: 763 }, goal: { s: 'm0', gl: 1 } }], ['m', 'mix_tank']], ['f>m', 'n>m', 'm>']), k = (763 * 98.079) / 79.994
  near(strengthOf(fs.units[1].feed, C), -k, 1e-9); const q = adjustFlows(fs); assert.deepEqual(q.missed, []); near(flow(q.fs, 'n'), 900 / (k + 1), 1e-4); near(at(q.fs, 'm0'), 1, 0.005)
})

test('two extractions in a row reach both targets, from any starting flow', () => {
  for (const [a, b] of [[1, 1], [0, 0], [8, 0.1], [0.2, 20]]) {
    const q = adjustFlows(two({ flow: a }, { flow: b })); assert.deepEqual(q.missed, [], `${a} ${b}`); near(at(q.fs, 'e1'), 0.05, 0.01); near(at(q.fs, 'x1'), 0.03, 0.01); assert.deepEqual(offGoal(q.fs, solveBalance(q.fs)), [])
    assert.deepEqual(adjustFlows(q.fs).changed, [])
  }
})

test('a target that is no longer met is reported, and adjusting puts it right', () => {
  const q = adjustFlows(two()).fs, less: Flowsheet = { ...q, units: q.units.map((u) => (u.id === 'e' ? { ...u, par: { ...u.par, 'tr:Co': 60 } } : u)) }
  assert.deepEqual(offGoal(less, solveBalance(less)).map((g) => g.u.id), ['n1', 'n2']); const z = adjustFlows(less); assert.equal(z.changed.length, 2); assert.deepEqual(z.missed, []); assert.deepEqual(offGoal(z.fs, solveBalance(z.fs)), [])
})

test('an acid feed is set for a leach, and other feeds are left alone', () => {
  const fs = plant(['Cu', 'H2SO4'], [['ore', 'ore_feed', { solids: 10, grade: { Cu: 2 } }], ['w', 'water', { flow: 30 }], ['a', 'reagent', { flow: 0.01, conc: { H2SO4: 1800 }, goal: { s: 'l0', gl: 10 } }], ['l', 'agitated_leach', { 'ext:Cu': 90 }]], ['ore>l', 'w>l', 'a>l', 'l>'])
  const q = adjustFlows(fs); assert.deepEqual(q.missed, []); near(at(q.fs, 'l0'), 10, 0.05); assert.equal(flow(q.fs, 'w'), 30); near(flow(q.fs, 'a') * 1800, 180 * 1.54343 + 10 * (30 + flow(q.fs, 'a')), 2)
})

test('a target that cannot be met says why', () => {
  const fs = plant(C, [['f', 'feed', { flow: 100, conc: { H2SO4: 1 } }], ['n', 'reagent', { flow: 1, conc: { NaOH: 763 }, goal: { s: 'm0', gl: 5 } }], ['m', 'mix_tank']], ['f>m', 'n>m', 'm>'])
  const q = adjustFlows(fs); assert.equal(flow(q.fs, 'n'), 0); assert.match(q.missed[0].text, /Not needed/)
})

test('the stream offered first is the liquor of the unit it enters, and the target is saved', () => {
  const fs = two(), r = solveBalance(fs); assert.equal(goalStreams(fs, 'n1', r)[0].id, 'e1'); assert.ok(goalStreams(fs, 'n1', r).every((s) => s.id !== 'e0'))
  const s = sanitizeFlowsheet(JSON.parse(JSON.stringify(fs))); assert.deepEqual(s.units[1].feed!.goal, { s: 'e1', gl: 0.05 }); assert.equal('goal' in s.units[0].feed!, false)
})
