// Steam, power and acid blocks. Reference values: IAPWS-IF97 (python iapws 1.5.5) and hand calculations.
import test from 'node:test'
import assert from 'node:assert/strict'
import { expand, steam, tsat, water, psat } from '../lib/hydrocore/steam'
import { EQUIPMENT, defaultSplits, solveBalance, unusedComponents, type Feed, type Flowsheet, type Unit } from '../lib/hydrocore/flowsheet'
import { exampleFlowsheet } from '../lib/hydrocore/equipGuide'
import { UNIT_ICONS, unitPorts } from '../lib/hydrocore/unitIcons'
import { symbolFor } from '../lib/hydrocore/drawingAuto'
import { SYM } from '../lib/hydrocore/drawingModel'
import { UNIT_TYPES } from '../lib/hydrocore/flowsheet'

const near = (a: number, b: number, tol = 1e-6, what = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-9, Math.abs(b)), `${what} got ${a}, expected ${b}`)
function plant(components: string[], units: [string, string, (Record<string, number> | Partial<Feed>)?][], streams: string[]): Flowsheet {
  return {
    v: 1, calc: 2, components,
    units: units.map(([id, equip, x]): Unit => { const type = EQUIPMENT.find((e) => e.id === equip)!.type; return { id, type, equip, name: id, x: 0, y: 0, splits: defaultSplits(type, components), ...(type === 'feed' ? { feed: { flow: 0, conc: {}, ...x } as Feed } : x ? { par: x as Record<string, number> } : {}) } }),
    streams: streams.map((s, i) => { const m = /^(\w+)(?:\.(\d))?>(\w*)$/.exec(s)!; return { id: `${m[1]}${m[2] ?? 0}`, name: `S${i}`, from: { unit: m[1], port: Number(m[2] ?? 0) }, to: m[3] || null } }),
  }
}
const ex = (id: string) => { const fs = exampleFlowsheet(id), r = solveBalance(fs), u = fs.units.find((q) => q.equip === id)!; return { r, i: r.units![u.id], more: (k: string) => r.units![u.id].more!.find((q) => q[0] === k)![1], at: (n: string) => r.streams[fs.streams.find((q) => q.name === n)!.id].ph! } }

test('steam tables', () => {
  near(steam(40, 400).h, 3214.374, 1e-5); near(steam(60, 480).h, 3375.208, 1e-5); near(tsat(10), 179.8856, 1e-5); near(psat(100), 1.01418, 1e-4)
  near(steam(10, tsat(10)).h, 2777.12, 1e-5); near(water(10, tsat(10)).h, 762.683, 1e-5)
  const a = expand(40, 400, 1, 4, 0.78), b = expand(60, 480, 1, 0.1, 0.85), c = expand(10, 200, 1, 2, 0.7)
  near(a.w, 411.91, 1e-4); near(a.T, 172.48, 1e-3); assert.equal(a.x, 1); near(b.w, 1032.959, 1e-4); near(b.x, 0.899, 1e-3); near(c.w, 204.197, 1e-4); near(c.x, 0.9627, 1e-3)
})

test('the energy examples give the figures they state', () => {
  { const q = ex('steam_boiler'); near(q.at('Steam').vap, 9700); near(q.at('Steam').T, 179.89, 1e-3); const kw = (9700 * (2442 + 1.9 * 154.886) + 300 * 4.18 * 154.886 - 10000 * 4.18 * 80) / 3600; near(q.more('Heat to the steam'), kw, 1e-4); near(q.more('Fuel'), (kw / 0.88) * 3.6 / 48, 1e-4); near(q.more('Fuel'), 555, 0.01); near(q.r.phases!.fuel, kw / 0.88, 1e-4) }
  near(ex('electric_boiler').i.power!, 675, 0.01)
  { const q = ex('waste_heat_boiler'); near(q.at('Steam').vap, 8600, 0.01); near(q.at('Cooled gas').T, 350, 0.01) }
  { const q = ex('steam_turbine'); near(-q.i.power!, (20000 * 411.91 * 0.95) / 3600, 1e-4); near(q.r.phases!.made, 2174, 0.01); assert.equal(q.r.phases!.power, 0); near(q.at('Steam to the process').T, 172.48, 1e-3) }
  { const q = ex('deaerator'); near(q.at('Boiler feed water').T, 107, 0.02); assert.ok(q.at('Boiler feed water').vap < 1e-6) }
  { const q = ex('acid_plant'), a = (10000 * 0.997 * 98.079) / 32.06; near(q.at('Acid 98%').m.aq[1], a, 1e-6); near(q.at('Acid 98%').m.aq[1] / q.at('Acid 98%').aq, 1794, 0.005); near(q.more('Acid strength'), 98, 1e-6); near(q.more('Process water it draws'), a * (18.015 / 98.079 + 0.02 / 0.98), 1e-4); near(q.at('Steam').vap, 1.2 * a, 1e-6) }
  { const q = ex('oxygen_plant'); near(q.more('Oxygen, as 100%'), 2314, 1e-3); near(q.i.power!, 926, 0.01) }
})

test('live steam condenses in a tank and gives its heat', () => {
  // 10 m³/h from 25 to 60 °C takes 10000 × 4.18 × 35 kJ/h; each kg gives its latent heat and cools to 60 °C
  const kg = (10000 * 4.18 * 35) / (2442 + 1.9 * 95 - 4.18 * 35)
  const r = solveBalance(plant(['Cu'], [['f', 'water', { flow: 10, T: 25 }], ['s', 'gas_feed', { gas: 0, steam: kg, T: 120 }], ['t', 'agitated_leach']], ['f>t', 's>t', 't>']))
  near(r.streams.t0.ph!.T, 60, 1e-6); near(r.streams.t0.ph!.aq, 10 + kg / 1000, 1e-9); near(r.streams.t0.ph!.vap + 1, 1, 1e-9)
  // Too much steam: the liquor boils and the rest passes
  const q = solveBalance(plant(['Cu'], [['f', 'water', { flow: 10, T: 25 }], ['s', 'gas_feed', { gas: 0, steam: 4000, T: 120 }], ['t', 'agitated_leach']], ['f>t', 's>t', 't>']))
  near(q.streams.t0.ph!.T, 100, 1e-6); assert.ok(q.streams.t0.ph!.vap > 1000)
  // With a set temperature, the heat that is still missing is shown
  const w = solveBalance(plant(['Cu'], [['f', 'water', { flow: 10, T: 25 }], ['s', 'gas_feed', { gas: 0, steam: kg / 2, T: 120 }], ['t', 'heater', { tout: 60 }]], ['f>t', 's>t', 't>']))
  near(w.units!.t.duty!, (kg / 2) * (2442 + 1.9 * 95 - 4.18 * 35) / 3600, 1e-6)
})

test('a sulfur-to-power loop closes: acid plant, turbine, condenser, leach', () => {
  const r = solveBalance(plant(['S', 'H2SO4', 'Ni'], [
    ['s', 'feed_silo', { solids: 5, grade: { S: 100 } }], ['ap', 'acid_plant', { conv: 99.7, st: 1.2 }], ['tb', 'steam_turbine', { p1: 40, p2: 0.1 }], ['cd', 'condenser', { cw: 100, tout: 45 }],
    ['o', 'ore_feed', { solids: 100, flow: 100, grade: { Ni: 1.2 } }], ['l', 'agitated_leach', { 'ext:Ni': 90, 'ext:S': 0, gang: 50 }], ['m', 'ball_mill', { kwt: 12 }], ['d', 'product'], ['p', 'product'], ['g', 'offgas_out'], ['v', 'offgas_out']],
  ['s>ap', 'ap.0>l', 'ap.1>tb', 'ap.2>g', 'tb>cd', 'cd.0>l', 'cd.1>v', 'o>m', 'm>l', 'l>p']))
  assert.ok(r.converged, r.warnings[0]); near(r.totals.inFlow, r.totals.outFlow, 1e-7)
  for (const c of ['S', 'H2SO4', 'Ni']) near(r.totals.inMass[c] + 1, r.totals.outMass[c] + 1, 1e-6, c)
  near(r.units!.m.power!, 1200); assert.ok(r.phases!.made > 4000 && r.phases!.made < 6000, String(r.phases!.made))
})

test('the energy blocks say what is wrong', () => {
  const warns = (u: Parameters<typeof plant>[1], s: string[], c = ['Na', 'H2SO4', 'S']) => solveBalance(plant(c, u, s)).warnings.join(' | ')
  assert.match(warns([['s', 'gas_feed', { gas: 0, steam: 1000, T: 120 }], ['t', 'steam_turbine', { p1: 40, p2: 4 }]], ['s>t', 't>']), /at least 250 °C/)
  assert.match(warns([['s', 'gas_feed', { gas: 0, steam: 1000, T: 260 }], ['t', 'steam_turbine', { p1: 40, p2: 0.05, eis: 88 }]], ['s>t', 't>']), /water in its exhaust/)
  assert.match(warns([['s', 'gas_feed', { gas: 0, steam: 1000, T: 260 }], ['t', 'steam_turbine', { p1: 4, p2: 10 }]], ['s>t', 't>']), /makes no power/)
  assert.match(warns([['g', 'gas_feed', { gas: 10000, T: 800 }], ['w', 'water', { flow: 0.5 }], ['b', 'waste_heat_boiler']], ['g>b', 'w>b', 'b.0>', 'b.1>', 'b.2>']), /could make more steam/)
  assert.match(warns([['g', 'gas_feed', { gas: 10000, T: 800 }], ['w', 'water', { flow: 20 }], ['b', 'waste_heat_boiler']], ['g>b', 'w>b', 'b.0>', 'b.1>', 'b.2>']), /more water than the gas can boil/)
  assert.match(warns([['w', 'water', { flow: 5 }], ['a', 'acid_plant']], ['w>a', 'a.0>', 'a.1>', 'a.2>'], ['Cu']), /needs H2SO4/)
  assert.match(warns([['f', 'feed_silo', { solids: 1, grade: { S: 100 } }], ['w', 'water', { flow: 3 }], ['a', 'acid_plant']], ['f>a', 'w>a', 'a.0>', 'a.1>', 'a.2>']), /so the acid is/)
})

test('every piece of equipment has its own picture, ports for each outlet and a PFD symbol', () => {
  for (const e of EQUIPMENT.filter((q) => q.type !== 'feed' && q.type !== 'product')) {
    assert.ok(UNIT_ICONS[e.id], `${e.id} has no picture`); const p = unitPorts(e.type, e.id)
    assert.ok(p?.in.length, e.id)
    assert.ok(p.out.length >= UNIT_TYPES[e.type].outlets.length, `${e.id}: ports`)
    assert.ok(SYM[symbolFor({ id: 'u', type: e.type, equip: e.id, name: 'u', x: 0, y: 0, splits: [] })], `${e.id}: symbol`)
  }
})

test('components that no feed brings are found, those held or made are not', () => {
  const fs = plant(['Cu', 'Ni', 'Li', 'HCl', 'H2SO4'], [['f', 'feed_bigbag', { solids: 1, grade: { Cu: 1, Ni: 0 } }], ['r', 'reagent', { conc: { HCl: 440 } }], ['l', 'agitated_leach', { 'ext:Ni': 90 }]], ['f>l', 'r>l', 'l>'])
  assert.deepEqual(unusedComponents(fs), ['Ni', 'Li', 'H2SO4'])
  fs.units[2].par!['hold:H2SO4'] = 10
  assert.deepEqual(unusedComponents(fs), ['Ni', 'Li'])
  assert.deepEqual(unusedComponents(plant(['S', 'H2SO4', 'Ni'], [['a', 'acid_plant']], ['a.0>'])), ['Ni'])
})
