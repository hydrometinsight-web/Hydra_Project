// Every piece of equipment has a guide, and every example runs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { EQUIPMENT, UNIT_TYPES, newId, sanitizeFlowsheet, solveBalance, type Flowsheet } from '../lib/hydrocore/flowsheet'
import { ENTERS, EQUIP_GUIDE, addExample, exampleFlowsheet, exampleOf, exampleOwner, fitsIn, searchGuide } from '../lib/hydrocore/equipGuide'
import { offGoal } from '../lib/hydrocore/goals'

const run = (id: string) => { const fs = exampleFlowsheet(id); return { fs, r: solveBalance(fs), at: (name: string) => { const s = fs.streams.find((q) => q.name === name)!; return solveBalance(fs).streams[s.id].ph! } } }
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${what} got ${a}, expected ${b}`)

test('every piece of equipment has a guide with an example that uses it', () => {
  assert.deepEqual(Object.keys(EQUIP_GUIDE).filter((k) => !EQUIPMENT.some((e) => e.id === k)), [])
  for (const e of EQUIPMENT) { const g = EQUIP_GUIDE[e.id]; assert.ok(g?.use && g.tip && ENTERS[e.type], e.id); assert.equal(typeof EQUIP_GUIDE[exampleOwner(e.id)].ex, 'object', e.id); assert.ok(exampleFlowsheet(exampleOwner(e.id)).units.some((u) => u.equip === e.id || u.type === e.type), `${e.id} is not in its example`) }
})

test('every example closes, is fully connected and leaves nothing to check', () => {
  for (const e of EQUIPMENT.filter((q) => exampleOwner(q.id) === q.id)) {
    const { fs, r } = run(e.id)
    assert.ok(r.converged, e.id); assert.deepEqual(r.checks, [], e.id); assert.deepEqual(r.assumed ?? [], [], e.id); assert.deepEqual(offGoal(fs, r), [], e.id); assert.deepEqual(sanitizeFlowsheet(JSON.parse(JSON.stringify(fs))), fs, e.id)
    for (const c of fs.components) assert.ok(Math.abs(r.totals.inMass[c] - r.totals.outMass[c]) <= 1e-6 * Math.max(1, r.totals.inMass[c]), `${e.id} ${c}`)
    fs.units.forEach((u, i) => { for (const q of fs.units.slice(i + 1)) assert.ok(Math.abs(u.x - q.x) >= 180 || Math.abs(u.y - q.y) >= 72, `${e.id}: ${u.name} on ${q.name}`); UNIT_TYPES[u.type].outlets.forEach((_, p) => assert.ok(fs.streams.some((s) => s.from!.unit === u.id && s.from!.port === p), `${e.id}: ${u.name} outlet ${p}`)) })
  }
})

test('what the examples say agrees with the figures', () => {
  const i = (id: string, c: string) => exampleFlowsheet(id).components.indexOf(c)
  near(run('cone_crusher').at('Crusher product').sol, 167e3, 0.01); near(run('ball_mill').at('Mill discharge').sol, 333e3, 0.01); near(run('ew_cell').at('Cu cathode').sol, 675, 1e-3); near(run('er_cell').at('Cu cathode').sol, 9800, 0.01)
  { const p = run('heap_leach').at('Leach liquor'); near(p.m.aq[i('heap_leach', 'Cu')] / p.aq, 4.2, 0.01) } { const p = run('ms_strip').at('Strip liquor'); near(p.m.aq[i('ms_strip', 'Co')] / p.aq, 78, 0.01) }
  { const p = run('ccd').at('Pregnant liquor'); near(p.m.aq[0], 1500 * 0.995, 0.001) } near(run('neutralisation').at('Gypsum').sol, 862, 0.002); { const p = run('evaporator').at('Concentrate'); near(p.m.aq[0] / p.aq, 14, 0.01) } { const p = run('splitter').at('Circulating liquor'); near(p.aq, 100, 1e-6); near(p.m.aq[0] / p.aq, 0.4, 1e-3) }
  { const q = run('sulfide_precip'), a = i('sulfide_precip', 'H2SO4'); near(q.at('Treated liquor').m.aq[a] + q.at('Copper sulfide').m.aq[a] - 100, 76, 0.02) }
  for (const [id, kw] of [['heat_exchanger', 2032], ['heater', 871]] as const) { const { fs, r } = run(id), h = Object.values(r.units ?? {}).map((u) => u.duty ?? 0); assert.ok(h.some((v) => Math.abs(v - kw) < 0.05 * kw), `${id} ${h} ${fs.units.length}`) }
})

test('the search finds equipment by name, duty, product and metal', () => {
  for (const [q, id] of [['filter press', 'filter_press'], ['gypsum', 'neutralisation'], ['cyanide', 'cil'], ['organic', 'ms_extract'], ['tungsten', 'h2_furnace'], ['wash water', 'filter_press'], ['mixer settler', 'ms_strip'], ['batteries', 'shredder'], ['pH 3', 'iron_removal'], ['STEAM', 'condenser']]) assert.ok(searchGuide(q).some((e) => e.id === id), `${q}: ${searchGuide(q).map((e) => e.id)}`)
  assert.equal(searchGuide('thickener')[0].id, 'thickener'); assert.equal(searchGuide('').length, EQUIPMENT.length); assert.equal(searchGuide('zzz').length, 0); assert.ok(searchGuide('O/A').length < 10)
})

test('an example can be added to a flowsheet without changing what is there', () => {
  const blank: Flowsheet = { v: 1, components: ['Cu'], units: [], streams: [] }, a = addExample(blank, 'ms_strip', newId)
  assert.deepEqual(a.fs.components, exampleOf('ms_strip').c); assert.deepEqual(solveBalance(a.fs).checks, [])
  assert.equal(fitsIn(a.fs, 'ew_cell'), false); assert.equal(fitsIn(a.fs, 'centrifugal_contactor'), false)
  const plant = exampleFlowsheet('ms_scrub'), was = solveBalance(plant), b = addExample(addExample(plant, 'ms_strip', newId).fs, 'ms_strip', newId), r = solveBalance(b.fs)
  assert.deepEqual(r.checks, []); assert.deepEqual(r.assumed ?? [], []); assert.equal(new Set(b.fs.units.map((u) => u.name)).size, b.fs.units.length); assert.equal(new Set(b.fs.units.map((u) => u.id)).size, b.fs.units.length)
  for (const s of plant.streams) assert.deepEqual(r.streams[s.id], was.streams[s.id])
  const g = addExample(blank, 'mix_tank', newId).fs; assert.ok(g.streams.some((s) => s.id === g.units.find((u) => u.feed?.goal)!.feed!.goal!.s))
})
