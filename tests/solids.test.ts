// Density of the solids and volume of the pulp, against hand calculations.
import test from 'node:test'
import assert from 'node:assert/strict'
import { EQUIPMENT, defaultSplits, sanitizeFlowsheet, solveBalance, type Feed, type Flowsheet, type Unit } from '../lib/hydrocore/flowsheet'
import { pulp } from '../lib/hydrocore/balance'

const near = (a: number, b: number, tol = 1e-6, what = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-9, Math.abs(b)), `${what} got ${a}, expected ${b}`)
function plant(components: string[], units: [string, string, (Record<string, number> | Partial<Feed>)?][], streams: string[]): Flowsheet {
  return {
    v: 1, calc: 2, components,
    units: units.map(([id, equip, x]): Unit => { const type = EQUIPMENT.find((e) => e.id === equip)!.type; return { id, type, equip, name: id, x: 0, y: 0, splits: defaultSplits(type, components), ...(type === 'feed' ? { feed: { flow: 0, conc: {}, ...x } as Feed } : x ? { par: x as Record<string, number> } : {}) } }),
    streams: streams.map((s, i) => { const m = /^(\w+)(?:\.(\d))?>(\w*)$/.exec(s)!; return { id: `${m[1]}${m[2] ?? 0}`, name: `S${i}`, from: { unit: m[1], port: Number(m[2] ?? 0) }, to: m[3] || null } }),
  }
}

test('pulp volume and SG follow the SG of the feed', () => {
  const r = solveBalance(plant(['Cu'], [['f', 'ore_feed', { solids: 100, flow: 5, sg: 3.2, grade: { Cu: 1 } }], ['w', 'water', { flow: 145 }], ['m', 'ball_mill'], ['c', 'hydrocyclone', { s2: 70, s1: 65 }], ['a', 'product'], ['b', 'product']], ['f>m', 'w>m', 'm>c', 'c.0>a', 'c.1>b']))
  const p = pulp(r.streams.m0.ph!); near(p.vol, 150 + 100 / 3.2); near(p.sg, 250 / (150 + 31.25)); near(p.solid, 3.2)
  near(pulp(r.streams.c0.ph!).solid, 3.2); near(pulp(r.streams.c1.ph!).vol, 70 / 3.2 + 70 * 35 / 65)
  near(r.phases!.solids.vin, 31.25); near(r.phases!.solids.vout, 31.25)
  // Empty: the value of the project
  near(pulp(solveBalance(plant(['Cu'], [['f', 'ore_feed', { solids: 27, flow: 10 }], ['m', 'ball_mill']], ['f>m', 'm>'])).streams.m0.ph!).vol, 20)
})

test('two solids mix by volume, also in a recycle', () => {
  const r = solveBalance(plant(['Cu'], [['a', 'ore_feed', { solids: 10, flow: 0, sg: 2 }], ['b', 'ore_feed', { solids: 10, flow: 0, sg: 5 }], ['m', 'ball_mill'], ['s', 'screen', { s2: 60, s1: 100 }]], ['a>m', 'b>m', 'm>s', 's.0>m', 's.1>']))
  assert.ok(r.converged, r.warnings[0]); near(pulp(r.streams.m0.ph!).solid, 20 / 7); near(pulp(r.streams.s1.ph!).vol, 7)
})

test('concentrate SG leaves the rest of the volume to the tailings', () => {
  const mk = (sg: number) => solveBalance(plant(['Cu'], [['f', 'feed', { solids: 100, flow: 200, sg: 2.8, grade: { Cu: 1 } }], ['x', 'rougher', { pull: 10, 'rec:Cu': 90, sg }]], ['f>x', 'x.0>', 'x.1>']))
  const r = mk(4), c = pulp(r.streams.x0.ph!), t = pulp(r.streams.x1.ph!)
  near(c.solid, 4); near(t.solid, 90 / (100 / 2.8 - 2.5)); assert.ok(!r.warnings.some((w) => /SG of the first outlet/.test(w)))
  assert.ok(mk(0.2).warnings.some((w) => /SG of the first outlet/.test(w)))
})

test('leach residue, precipitate and plated metal', () => {
  const feed = { solids: 10, flow: 30, sg: 3, grade: { Cu: 10 } }
  const at = (par: Record<string, number>) => pulp(solveBalance(plant(['Cu'], [['f', 'feed', feed], ['l', 'agitated_leach', { 'ext:Cu': 100, ...par }]], ['f>l', 'l>'])).streams.l0.ph!)
  near(at({}).solid, 3); near(at({}).vol, 33); near(at({ sg: 2.5 }).solid, 2.5); near(at({ sg: 2.5 }).vol, 30 + 9 / 2.5)
  const r = solveBalance(plant(['Cu'], [['f', 'feed', { flow: 10, conc: { Cu: 40 } }], ['e', 'ew_cell', { 'dep:Cu': 50 }]], ['f>e', 'e.0>', 'e.1>']))
  near(pulp(r.streams.e1.ph!).solid, 8.96)
  const q = solveBalance(plant(['Fe'], [['f', 'feed', { flow: 10, conc: { Fe: 10 } }], ['p', 'precip_reactor', { 'pr:Fe': 100, kf: 1.9, sg: 3.4 }]], ['f>p', 'p.0>', 'p.1>']))
  near(pulp(q.streams.p1.ph!).solid, 3.4)
})

test('the SG does not change the mass balance and is kept when saved', () => {
  const mk = (sg?: number) => plant(['Cu', 'H2SO4'], [['f', 'feed', { solids: 10, flow: 30, grade: { Cu: 5 }, conc: { H2SO4: 50 }, ...(sg ? { sg } : {}) }], ['l', 'agitated_leach', { 'ext:Cu': 90 }], ['x', 'filter_press', { moist: 20 }]], ['f>l', 'l>x', 'x.0>', 'x.1>'])
  const strip = (fs: Flowsheet) => { const r = solveBalance(fs); return Object.values(r.streams).map((s) => ({ ...s.ph!, sv: 0 })) }
  assert.deepEqual(strip(mk()), strip(mk(4)))
  assert.equal(sanitizeFlowsheet(mk(4))!.units[0].feed!.sg, 4); assert.equal(sanitizeFlowsheet(mk(400))!.units[0].feed!.sg, undefined)
})
