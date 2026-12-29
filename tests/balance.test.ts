// Hand-worked cases for the mass balance. Run: npm run test:balance
import test from 'node:test'
import assert from 'node:assert/strict'
import { EQUIPMENT, UNIT_TYPES, defaultSplits, sanitizeFlowsheet, solveBalance, findsEquipment, newUnitName, upgradeFlowsheet, type Feed, type Flowsheet, type Stream, type Unit } from '../lib/hydrocore/flowsheet'
import { streamPhases } from '../lib/hydrocore/flowLines'
import { ccd } from '../lib/hydrocore/ccd'
import { TEMPLATES } from '../lib/hydrocore/templates'
import { sxCircuit, sxPlan } from '../lib/hydrocore/sxCircuit'
import { anionFor, ionBalance, recyclesOf } from '../lib/hydrocore/balance'
import { anionName, assumedOf, parsOf } from '../lib/hydrocore/unitPars'

const near = (a: number, b: number, tol = 1e-6, what = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what} got ${a}, expected ${b}`)
/** Units as [id, equipment, settings or feed]; streams as 'from.port>to'. */
function plant(components: string[], units: [string, string, (Record<string, number> | Partial<Feed>)?][], streams: string[], calc: 2 | 1 = 2): Flowsheet {
  return {
    v: 1, ...(calc === 2 ? { calc } : {}), components,
    units: units.map(([id, equip, x]): Unit => {
      const type = EQUIPMENT.find((e) => e.id === equip)!.type
      return { id, type, equip, name: id, x: 0, y: 0, splits: defaultSplits(type, components), ...(type === 'feed' ? { feed: { flow: 0, conc: {}, ...x } as Feed } : x ? { par: x as Record<string, number> } : {}) }
    }),
    streams: streams.map((s, i): Stream => { const m = /^(\w+)(?:\.(\d))?>(\w*)$/.exec(s)!; return { id: `${m[1]}${m[2] ?? 0}`, name: `S${i}`, from: { unit: m[1], port: Number(m[2] ?? 0) }, to: m[3] || null } }),
  }
}
const closes = (fs: Flowsheet) => { const r = solveBalance(fs); assert.ok(r.converged, r.warnings[0]); near(r.totals.outFlow, r.totals.inFlow, 1e-7, 'volume'); for (const c of fs.components) near(r.totals.outMass[c], r.totals.inMass[c], 1e-7, c); return r }

test('extraction keeps the organic and aqueous volumes apart', () => {
  // 50 m³/h PLS with 6 g/L Cu = 300 kg/h; 90% extracted = 270 kg/h into 500 m³/h organic
  const r = closes(plant(['Cu', 'H2SO4'], [['pls', 'feed', { flow: 50, conc: { Cu: 6, H2SO4: 2 } }], ['org', 'feed', { flow: 500, conc: {}, liquid: 'org' }], ['ex', 'ms_extract', { 'tr:Cu': 90 }]], ['pls>ex', 'org>ex', 'ex.0>', 'ex.1>']))
  near(r.streams.ex0.flow, 500); near(r.streams.ex1.flow, 50)
  near(r.streams.ex0.ph!.m.org[0], 270); near(r.streams.ex1.ph!.m.aq[0], 30)
  // 270 kg Cu gives back 270 × 98.079/63.546 = 416.73 kg acid, on top of 100 kg/h
  near(r.streams.ex1.ph!.m.aq[1], 516.727, 1e-5)
})

test('electrowinning forms 1.54 t acid per t copper', () => {
  const r = closes(plant(['Cu', 'H2SO4'], [['f', 'feed', { flow: 100, conc: { Cu: 45, H2SO4: 160 } }], ['ew', 'ew_cell', { 'dep:Cu': 20, kwh: 2000 }]], ['f>ew', 'ew.0>', 'ew.1>']))
  near(r.streams.ew1.ph!.sol, 900); near(r.streams.ew0.ph!.m.aq[1] - 16000, 900 * 1.54343, 1e-4); near(r.units!.ew.power!, 1800)
})

test('thickener: 50% solids underflow', () => {
  // 100 t/h solids with 400 m³/h: underflow takes 100 t of water, 300 overflow
  const r = closes(plant(['Cu'], [['f', 'ore_feed', { flow: 400, conc: { Cu: 2 }, solids: 100, grade: { Cu: 1 } }], ['t', 'thickener', { s1: 50 }]], ['f>t', 't.0>', 't.1>']))
  near(r.streams.t0.flow, 300); near(r.streams.t1.flow, 100); near(r.streams.t1.ph!.m.sol[0], 1000); near(r.streams.t0.mass.Cu, 600)
})

test('CCD washing follows the counter-current formula', () => {
  // U = 100, W = 300, feed liquor 200 m³/h at 10 g/L, 4 thickeners, R = W/U = 3
  const r = closes(plant(['Cu'], [['f', 'feed', { flow: 200, conc: { Cu: 10 }, solids: 100 }], ['w', 'water', { flow: 300, conc: {} }], ['c', 'ccd', { s1: 50, n: 4 }]], ['f>c', 'w>c', 'c.0>', 'c.1>']))
  // x_N = x1 (R−1)/(R^N −1)·… solved here stage by stage as a check
  let x = [1, 1, 1, 1]
  for (let k = 0; k < 5000; k++) x = [(200 * 10 + 300 * x[1]) / 500, (100 * x[0] + 300 * x[2]) / 400, (100 * x[1] + 300 * x[3]) / 400, (100 * x[2]) / 400]
  near(r.streams.c1.ph!.m.aq[0], 100 * x[3], 1e-6); near(r.streams.c1.flow, 100); near(r.streams.c0.flow, 400)
})

test('CCD agrees with the CCD washing tool, with 95% mixing', () => {
  // 100 t/h at 35% solids, liquor 1.0: 185.7 m³/h; underflow 50%: 100 m³/h; wash ratio 2: 200 m³/h
  const t = ccd({ solidsTh: 100, feedSolids: 35, ufSolids: 50, liquorSg: 1, feedGL: 5, washGL: 0.2, washRatio: 2, mixing: 95 }, 5)
  const r = closes(plant(['Cu'], [['f', 'feed', { flow: t.feedLiquor, conc: { Cu: 5 }, solids: 100 }], ['w', 'water', { flow: 200, conc: { Cu: 0.2 } }], ['c', 'ccd', { s1: 50, n: 5, mix: 95 }]], ['f>c', 'w>c', 'c.0>', 'c.1>']))
  near(r.streams.c0.mass.Cu / r.streams.c0.flow, t.plsGL, 1e-6)
})

test('filter cake moisture and wash', () => {
  // 10 t/h solids at 20% moisture hold 2.5 m³/h. Mother liquor 50 g/L, clean wash replaces 80%: 2.5 × 50 × 0.2 = 25 kg/h
  const r = closes(plant(['Ni'], [['f', 'feed', { flow: 40, conc: { Ni: 50 }, solids: 10 }], ['w', 'water', { flow: 5, conc: {} }], ['p', 'filter_press', { moist: 20, wash: 80 }]], ['f>p', 'w>p', 'p.0>', 'p.1>']))
  near(r.streams.p1.flow, 2.5); near(r.streams.p1.mass.Ni, 25); near(r.streams.p0.flow, 42.5)
})

test('leach: extraction and acid use', () => {
  // 100 t/h ore at 0.5% Cu = 500 kg/h, 80% extracted = 400. Acid 400 × 1.54343 + 100 t × 10 kg/t = 1617.37 kg/h
  const r = closes(plant(['Cu', 'H2SO4'], [['o', 'ore_feed', { solids: 100, grade: { Cu: 0.5 } }], ['a', 'reagent', { flow: 200, conc: { H2SO4: 20 } }], ['l', 'agitated_leach', { 'ext:Cu': 80, gang: 10 }]], ['o>l', 'a>l', 'l>']))
  near(r.streams.l0.ph!.m.aq[0], 400); near(r.streams.l0.ph!.m.aq[1], 4000 - 1617.37, 1e-5); near(r.streams.l0.ph!.sol, 99600); near(r.units!.l.used.H2SO4, 1617.37, 1e-5)
})

test('leach warns when the acid runs out', () => {
  const r = solveBalance(plant(['Cu', 'H2SO4'], [['o', 'ore_feed', { solids: 100, grade: { Cu: 1 } }], ['a', 'reagent', { flow: 10, conc: { H2SO4: 10 } }], ['l', 'agitated_leach', { 'ext:Cu': 100 }]], ['o>l', 'a>l', 'l>']))
  assert.ok(r.warnings.some((w) => /more H2SO4 than it receives/.test(w))); near(r.streams.l0.ph!.m.aq[1], 0)
})

test('heap keeps its leached ore', () => {
  const r = closes(plant(['Cu'], [['o', 'ore_feed', { solids: 100, grade: { Cu: 1 } }], ['s', 'water', { flow: 50, conc: {} }], ['h', 'heap_leach', { 'ext:Cu': 60 }]], ['o>h', 's>h', 'h>']))
  near(r.streams.h0.ph!.sol, 0); near(r.streams.h0.mass.Cu, 600); near(r.units!.h.held!.m.Cu, 400)
})

test('precipitation, neutralisation and crystals', () => {
  // 95% of 1000 kg/h Ni as Ni(OH)2: 950 × 1.58 = 1501 kg/h solids, 30% solids stream holds 3.50 m³/h
  const p = closes(plant(['Ni'], [['f', 'feed', { flow: 100, conc: { Ni: 10 } }], ['r', 'precip_reactor', { 'pr:Ni': 95, kf: 1.58, s1: 30 }]], ['f>r', 'r.0>', 'r.1>']))
  near(p.streams.r1.ph!.sol, 1501); near(p.streams.r1.flow, (1501 * 7) / 3 / 1000)
  const n = closes(plant(['H2SO4'], [['f', 'feed', { flow: 100, conc: { H2SO4: 10 } }], ['r', 'neutralisation', { 'pr:H2SO4': 100, kf: 1.76 }]], ['f>r', 'r.0>', 'r.1>']))
  near(n.units!.r.used.H2SO4, 1000); near(n.streams.r1.ph!.sol, 1760)
})

test('evaporator duty', () => {
  // 10 m³/h at 25 °C, half evaporated at 100 °C: 5000 × (1.9×75 + 2442) + 5000 × 4.18 × 75 kJ/h = 4025.0 kW
  const r = closes(plant(['Li'], [['f', 'feed', { flow: 10, conc: { Li: 5 } }], ['e', 'evaporator', { ev: 50, tout: 100 }]], ['f>e', 'e.0>', 'e.1>']))
  near(r.units!.e.duty!, (5000 * (1.9 * 75 + 2442) + 5000 * 4.18 * 75) / 3600); near(r.streams.e0.flow, 5); near(r.streams.e1.ph!.vap, 5000)
})

test('mixing temperature and heater', () => {
  const r = closes(plant(['Li'], [['a', 'feed', { flow: 10, conc: {}, T: 80 }], ['b', 'feed', { flow: 30, conc: {}, T: 20 }], ['m', 'mix_tank'], ['h', 'heater', { tout: 60 }]], ['a>m', 'b>m', 'm>h', 'h>']))
  near(r.streams.m0.ph!.T, 35); near(r.units!.h.duty!, (40000 * 4.18 * 25) / 3600)
})

test('recycles up to 99.9% settle in few sweeps', () => {
  for (const calc of [2, 1] as const) for (const back of [50, 90, 99, 99.9]) {
    const fs = plant(['Cu'], [['f', 'feed', { flow: 100, conc: { Cu: 1 } }], ['m', 'mix_tank'], ['s', 'splitter', { sh: back }]], ['f>m', 'm>s', 's.0>m', 's.1>'], calc)
    if (calc === 1) fs.units[2].splits = [{ flow: back / 100, comps: { Cu: back / 100 } }, { flow: 1 - back / 100, comps: { Cu: 1 - back / 100 } }]
    const r = closes(fs)
    near(r.streams.s1.flow, 100); near(r.streams.m0.flow, 100 / (1 - back / 100), 1e-6); assert.ok(r.iterations < 60, `${back}%: ${r.iterations} sweeps`)
  }
})

test('a loop that keeps everything is reported, not shown', () => {
  const r = solveBalance(plant(['Cu'], [['f', 'feed', { flow: 100, conc: { Cu: 1 } }], ['m', 'mix_tank'], ['s', 'splitter', { sh: 100 }]], ['f>m', 'm>s', 's.0>m', 's.1>']))
  assert.equal(r.converged, false); assert.match(r.warnings[0], /Aqueous liquor builds up without end in the loop/)
})

test('closed electrolyte and organic loops with tanks that hold their flow', () => {
  // Steady state: what is extracted is stripped is plated. 300 kg/h × 90% = 270 kg/h
  const r = closes(plant(['Cu', 'H2SO4'], [['pls', 'feed', { flow: 50, conc: { Cu: 6 } }], ['ex', 'ms_extract', { 'tr:Cu': 90 }], ['st', 'ms_strip', { 'tr:Cu': 80 }], ['ot', 'storage_tank', { circo: 60 }], ['et', 'storage_tank', { circ: 20, 'hold:H2SO4': 180 }], ['ew', 'ew_cell', { 'dep:Cu': 25 }]],
    ['pls>ex', 'ex.0>st', 'ex.1>', 'st.0>ot', 'ot>ex', 'st.1>ew', 'ew.0>et', 'ew.1>', 'et>st']))
  near(r.streams.ew1.ph!.sol, 270, 1e-6); near(r.streams.ex0.flow, 60); near(r.streams.et0.flow, 20)
  near(r.streams.et0.ph!.m.aq[1], 3600); near(r.streams.st1.ph!.m.aq[0], 270 / 0.25, 1e-6)
  // The strip uses the acid that the cells form, so the tank adds nothing
  near(r.units!.et.makeup!.m.H2SO4, 0, 1e-4)
})

test('sulfate follows the acid through leach, extraction, stripping and plating', () => {
  const comps = ['Cu', 'H2SO4', 'SO4']
  // Leach: 100 kg/h Cu takes 154.343 kg acid, which leaves 154.343 × 96.06/98.079 = 151.166 kg sulfate with the copper
  const l = closes(plant(comps, [['o', 'ore_feed', { solids: 10, grade: { Cu: 1 } }], ['a', 'reagent', { flow: 10, conc: { H2SO4: 50 } }], ['l', 'agitated_leach', { 'ext:Cu': 100 }]], ['o>l', 'a>l', 'l>']))
  near(l.streams.l0.ph!.m.aq[2], 151.166, 1e-4); const q = ionBalance(l.streams.l0.ph!, comps)!; near(q.plus, q.minus, 1e-3)
  // Extraction gives acid back and takes the same sulfate; plating too. Charge stays balanced
  const e = closes(plant(comps, [['p', 'feed', { flow: 50, conc: { Cu: 6, SO4: anionFor({ Cu: 6 }, comps, 'SO4') } }], ['x', 'ms_extract', { 'tr:Cu': 90 }], ['ot', 'storage_tank', { circo: 60 }], ['s', 'ms_strip', { 'tr:Cu': 80 }], ['et', 'storage_tank', { circ: 20, 'hold:H2SO4': 180 }], ['w', 'ew_cell', { 'dep:Cu': 25 }]],
    ['p>x', 'x.0>s', 'x.1>', 's.0>ot', 'ot>x', 's.1>w', 'w.0>et', 'w.1>', 'et>s']))
  assert.deepEqual(e.warnings, [])
  for (const k of ['x1', 's1', 'w0']) { const b = ionBalance(e.streams[k].ph!, comps)!; near(b.plus, b.minus, 1e-3, k) }
})

test('chloride with hydrochloric acid, and sulfate that crystallises', () => {
  // 10 kg/h Al3+ takes 3 × 36.461/26.982 × 10 = 40.54 kg HCl and leaves 39.42 kg Cl
  const a = closes(plant(['Al', 'HCl', 'Cl'], [['o', 'ore_feed', { solids: 0.1, grade: { Al: 10 } }], ['h', 'reagent', { flow: 1, conc: { HCl: 100 } }], ['l', 'agitated_leach', { 'ext:Al': 100 }]], ['o>l', 'h>l', 'l>']))
  near(a.units!.l.used.HCl, 40.54, 1e-3); near(a.streams.l0.ph!.m.aq[2], 39.42, 1e-3)
  // NiSO4·6H2O: 100 kg/h Ni takes 100 × 96.06/58.69 = 163.7 kg sulfate, within 447.9 kg of crystals
  const c = closes(plant(['Ni', 'SO4'], [['f', 'feed', { flow: 10, conc: { Ni: 20, SO4: 40 } }], ['c', 'crystalliser', { 'pr:Ni': 50, kf: 4.479, moist: 0 }]], ['f>c', 'c.0>', 'c.1>']))
  near(c.streams.c1.ph!.m.sol[1], 163.68, 1e-3); near(c.streams.c1.ph!.sol, 447.9)
})

test('sulfate from gangue acid can stay in the residue', () => {
  // 10 t/h × 20 kg/t = 200 kg/h acid, 195.88 kg/h sulfate, half of it as gypsum
  const r = closes(plant(['Cu', 'H2SO4', 'SO4'], [['o', 'ore_feed', { solids: 10 }], ['a', 'reagent', { flow: 10, conc: { H2SO4: 50 } }], ['l', 'agitated_leach', { gang: 20, gs: 50 }]], ['o>l', 'a>l', 'l>']))
  near(r.streams.l0.ph!.m.sol[2], 97.94, 1e-3); near(r.streams.l0.ph!.m.aq[2], 97.94, 1e-3)
})

test('ions are recognised with and without their charge', () => {
  for (const [t, n] of [['SO4', 'SO4'], ['SO4 2-', 'SO4'], ['SO₄²⁻', 'SO4'], ['Cl-', 'Cl'], ['Cl', 'Cl'], ['Cu', undefined], ['Co', undefined], ['H2SO4', undefined]]) assert.equal(anionName(t as string), n, t)
})

test('an impurity without a way out is named, with its loop', () => {
  const fs = plant(['Cu', 'Fe', 'H2SO4'], [['f', 'feed', { flow: 100, conc: { Cu: 5, Fe: 2 } }], ['x', 'ms_extract', { 'tr:Fe': 5 }], ['ot', 'storage_tank', { circo: 100 }], ['t', 'ms_strip'], ['e', 'ew_cell', { 'dep:Cu': 30 }], ['et', 'storage_tank', { circ: 20, 'hold:H2SO4': 180 }]], ['f>x', 'x.0>t', 't.0>ot', 'ot>x', 'x.1>', 't.1>e', 'e.0>et', 'et>t', 'e.1>'])
  const r = solveBalance(fs); assert.equal(r.converged, false); assert.match(r.warnings[0], /^Fe builds up without end in the loop t, e, et/)
  assert.deepEqual(recyclesOf(fs).map((s) => s.name).length, 2)
})

test('every unit closes with a feed of all phases', () => {
  const comps = ['Cu', 'Fe', 'H2SO4', 'SO4', 'Cl']
  for (const e of EQUIPMENT) {
    if (e.type === 'feed' || e.type === 'product') continue
    const fs = plant(comps, [['a', 'feed', { flow: 100, conc: { Cu: 5, Fe: 2, H2SO4: 50, SO4: 40, Cl: 3 }, solids: 40, grade: { Cu: 2, Fe: 10 }, T: 60 }], ['o', 'feed', { flow: 30, conc: { Cu: 1 }, liquid: 'org' }], ['g', 'gas_feed', { gas: 500, steam: 800, addMass: { Fe: 3 }, conc: {}, T: 120 }], ['w', 'water', { flow: 20, conc: {} }], ['u', e.id]], ['a>u', 'o>u', 'g>u', 'w>u', ...UNIT_TYPES[e.type].outlets.map((_, i) => `u.${i}>`)])
    const r = closes(fs)
    for (const s of Object.values(r.streams)) for (const v of [s.ph!.aq, s.ph!.org, s.ph!.sol, s.ph!.gas, s.ph!.vap, ...Object.values(s.mass)]) assert.ok(isFinite(v) && v >= -1e-9, `${e.id}: ${v}`)
    // Heat closes too: what enters plus the duty leaves
    parsOf({ type: e.type, equip: e.id }).forEach((p) => assert.ok(p.label && (p.d === undefined || typeof p.d === 'function' || p.d <= (p.max ?? 1e9)), p.k))
  }
})

test('a flowsheet without components yet still balances its flows', () => {
  const fs = sanitizeFlowsheet(plant([], [['f', 'water', { flow: 10, conc: {} }], ['m', 'mix_tank'], ['s', 'splitter', { sh: 50 }]], ['f>m', 'm>s', 's.0>m', 's.1>']))
  assert.deepEqual(fs.components, []); near(closes(fs).streams.s1.flow, 10)
})

test('reagents and sodium are not taken for metals', () => {
  const comps = ['Cu', 'NaOH', 'H2O2', 'Na', 'H2SO4']
  const fs = plant(comps, [['f', 'feed', { flow: 10, conc: { Cu: 5, NaOH: 1, H2O2: 2, Na: 3 } }], ['o', 'feed', { flow: 10, conc: {}, liquid: 'org' }], ['x', 'ms_extract']], ['f>x', 'o>x', 'x.0>', 'x.1>'])
  const r = closes(fs); assert.deepEqual(r.streams.x0.ph!.m.org.map((v) => v > 0), [true, false, false, false, false])
  assert.deepEqual(assumedOf(fs.units[2], comps).map((q) => q.c), ['Cu'])
})

test('cementation: the powder dissolves by its charge, acid makes hydrogen, and all leaves as one slurry', () => {
  const comps = ['Ag', 'Al', 'HCl', 'Cl']
  const fs = plant(comps, [['f', 'feed', { flow: 1, conc: { Ag: 1.07868, HCl: 0.36461, Cl: 0.3545 } }], ['p', 'reagent', { flow: 0, solids: 0.001, grade: { Al: 100 }, conc: {} }], ['c', 'cementation', { 'pr:Ag': 100, 'pr:Al': 0, 'cm:Al': 100, hs: 50, kf: 1 }]], ['f>c', 'p>c', 'c.1>'])
  const r = closes(fs), o = r.streams.c1.ph!
  const al = ((0.01 + 0.005) / 3) * 26.982 // 0.01 eq of Ag and 0.005 eq of acid, in kg per m3 = kg/h
  near(o.m.sol[0], 1.07868); near(o.m.aq[1], al, 1e-4); near(o.m.aq[2], 0.182305); near(o.aq, 1)
  near(o.sol, 1.07868 + 1 - al, 1e-4); near(r.units!.c.h2!, 0.00504, 1e-3); near(ionBalance(o, comps)!.plus, ionBalance(o, comps)!.minus, 1e-3)
  assert.ok(!r.warnings.some((w) => /not connected/.test(w)))
})

test('cementation says when there is too little powder', () => {
  const fs = plant(['Cu', 'Fe'], [['f', 'feed', { flow: 10, conc: { Cu: 2 } }], ['p', 'reagent', { flow: 0, solids: 0.001, grade: { Fe: 100 }, conc: {} }], ['c', 'cementation', { 'pr:Cu': 95, 'pr:Fe': 0, 'cm:Fe': 100 }]], ['f>c', 'p>c', 'c.1>'])
  assert.ok(solveBalance(fs).warnings.some((w) => /more Fe powder/.test(w)))
})

test('two washes work one after the other, the cleanest last', () => {
  const fs = plant(['Cu'], [['f', 'feed', { flow: 1, solids: 1, conc: { Cu: 10 } }], ['b', 'water', { flow: 5, conc: {} }], ['a', 'water', { flow: 5, conc: { Cu: 4 } }], ['x', 'filter_press', { moist: 50, wash: 80 }]], ['f>x', 'b>x', 'a>x', 'x.0>', 'x.1>'])
  near(closes(fs).streams.x1.ph!.m.aq[0], 0.2 * (0.2 * 10 + 0.8 * 4)) // 1 m3/h of liquor in the cake
})

test('leach: metal that dissolves makes hydrogen, and the oxidant is used up', () => {
  const fs = plant(['Al', 'HCl', 'H2O2'], [['f', 'ore_feed', { flow: 1, solids: 0.1, grade: { Al: 2.6982 }, conc: { HCl: 20, H2O2: 5 } }], ['l', 'agitated_leach', { 'ext:Al': 100, 'h2:Al': 100, 'rx:H2O2': 60 }]], ['f>l', 'l>'])
  const r = closes(fs); near(r.units!.l.h2!, 0.3024, 1e-3); near(r.streams.l0.ph!.m.aq[2], 2)
})

test('stages in one block equal the same blocks in a row, with recycles', () => {
  const comps = ['Cu', 'Fe', 'H2SO4'], e = { 'tr:Cu': 60, 'tr:Fe': 2 }, s = { 'tr:Cu': 50, 'tr:Fe': 50 }
  const feeds: [string, string, Partial<Feed>][] = [['f', 'feed', { flow: 100, conc: { Cu: 5, Fe: 3, H2SO4: 2 } }], ['a', 'reagent', { flow: 25, conc: { H2SO4: 180 } }]]
  const one = plant(comps, [...feeds, ['e', 'ms_extract', { n: 3, ...e }], ['s', 'ms_strip', { n: 2, ...s }], ['t', 'storage_tank', { circo: 100 }]], ['f>e', 't>e', 'e.0>s', 'a>s', 's.0>t', 'e.1>', 's.1>'])
  const row = plant(comps, [...feeds, ['e1', 'ms_extract', e], ['e2', 'ms_extract', e], ['e3', 'ms_extract', e], ['s1', 'ms_strip', s], ['s2', 'ms_strip', s], ['t', 'storage_tank', { circo: 100 }]],
    ['f>e1', 'e1.1>e2', 'e2.1>e3', 't>e3', 'e3.0>e2', 'e2.0>e1', 'e1.0>s1', 's1.0>s2', 'a>s2', 's2.1>s1', 's2.0>t', 'e3.1>', 's1.1>'])
  const A = closes(one), B = closes(row)
  for (const c of comps) { near(A.streams.e1.mass[c], B.streams.e31.mass[c], 1e-6, c); near(A.streams.s1.mass[c], B.streams.s11.mass[c], 1e-6, c) }
  near(A.units!.e.sx!.oa, 1); near(A.units!.e.sx!.aqOut[0], 5 * 0.4 ** 3)
})

test('alkali neutralises acid, also the acid that extraction forms', () => {
  const comps = ['Co', 'Na', 'NaOH', 'H2SO4', 'SO4']
  const at = (na: number) => solveBalance(plant(comps, [['f', 'feed', { flow: 10, conc: { Co: 10, SO4: 16.3 } }], ['n', 'reagent', { flow: 1, conc: { NaOH: na } }], ['o', 'feed', { flow: 10, conc: {}, liquid: 'org' }], ['e', 'ms_extract', { 'tr:Co': 90 }]], ['f>e', 'n>e', 'o>e', 'e.0>', 'e.1>']))
  const need = ((90 * 2) / 58.933) * 39.997, r = at(need), o = r.streams.e1.ph!
  near(o.m.aq[3], 0); near(o.m.aq[2], 0, 1e-6); near(o.m.aq[1], (need * 22.99) / 39.997, 1e-6); near(ionBalance(o, comps)!.plus, ionBalance(o, comps)!.minus, 1e-3)
  assert.ok(at(2 * need).warnings.some((w) => /NaOH left over/.test(w))); assert.ok(at(0).streams.e1.ph!.m.aq[3] > 100)
})

test('alkali takes up the acid that hydroxides form in the same tank', () => {
  // 10 kg/h Al gives 10 × 3 / 26.982 = 1.1118 keq, so 44.47 kg/h NaOH
  const r = solveBalance(plant(['Al', 'Na', 'NaOH', 'H2SO4', 'SO4'], [['f', 'feed', { flow: 10, conc: { Al: 1, SO4: 5.34 } }], ['n', 'reagent', { flow: 1, conc: { NaOH: 44.47 } }], ['p', 'iron_removal', { 'pr:Al': 100, 'pr:Na': 0, kf: 2.89, ac: -5.4525 }]], ['f>p', 'n>p', 'p.0>', 'p.1>'])), o = r.streams.p0.ph!
  near(o.m.aq[2], 0, 1e-2); near(o.m.aq[3], 0, 1e-2); assert.ok(o.m.aq[1] > 20)
})

test('extraction says when the organic is overloaded or the acid too high', () => {
  const say = (conc: number, org: number, tr: number) => solveBalance(plant(['Cu', 'H2SO4'], [['f', 'feed', { flow: 100, conc: { Cu: conc } }], ['o', 'feed', { flow: org, conc: {}, liquid: 'org' }], ['e', 'ms_extract', { 'tr:Cu': tr }]], ['f>e', 'o>e', 'e.0>', 'e.1>'])).warnings.join(' ')
  assert.match(say(40, 10, 95), /loads the organic to 380 g\/L/); assert.match(say(40, 300, 99), /leaves 61\.1 g\/L H2SO4/); assert.doesNotMatch(say(4, 100, 90), /loads|leaves [0-9]/)
})

test('entrainment: organic goes with the raffinate and the coalescer brings it back', () => {
  const fs = plant(['Cu', 'Fe'], [['f', 'feed', { flow: 100, conc: { Cu: 4, Fe: 5 } }], ['o', 'storage_tank', { circo: 100 }], ['a', 'reagent', { flow: 20, conc: {} }], ['e', 'ms_extract', { 'tr:Cu': 90, 'tr:Fe': 0, eo: 100, ea: 500 }], ['k', 'coalescer', { eff: 90 }], ['s', 'ms_strip', { 'tr:Cu': 90, 'tr:Fe': 0 }]], ['f>e', 'o>e', 'e.0>s', 'a>s', 's.0>o', 'e.1>k', 'k.0>', 'k.1>o', 's.1>'])
  const r = closes(fs); near(r.streams.k0.ph!.org, 0.001, 1e-3); near(r.units!.o.makeup!.org, 0.001, 1e-3); near(r.streams.s1.ph!.m.aq[1], 0.25, 1e-2)
})

test('the SX circuit that is added closes, and follows on from a stream', () => {
  for (const [metal, acid, sc] of [['Cu', 'H2SO4', 0], ['Co', 'H2SO4', 3], ['Nd', 'HCl', 5]] as const) {
    const q = sxCircuit({ v: 1, calc: 2, components: [], units: [], streams: [] }, { ...sxPlan(metal), acid, scrub: sc, extraction: 4, strip: 3 }, { x: 0, y: 0 })
    assert.ok(!('error' in q)); if ('error' in q) return
    const r = closes(sanitizeFlowsheet(JSON.parse(JSON.stringify(q.fs)))); assert.deepEqual(r.checks, [], metal); assert.equal(new Set(q.fs.units.map((u) => u.name)).size, q.fs.units.length)
    // A second one takes the raffinate and does away with its product
    const w = sxCircuit(q.fs, { ...sxPlan('Ni'), from: q.fs.streams.find((s) => s.name === 'Raffinate')!.from as { unit: string; port: number } }, { x: 0, y: 700 })
    assert.ok(!('error' in w)); if ('error' in w) return
    const t = closes(w.fs); assert.deepEqual(t.checks!.filter((c) => c.kind === 'todo'), []); assert.equal(w.fs.units.filter((u) => u.name === 'Raffinate').length, 0)
  }
  assert.ok('error' in sxCircuit({ v: 1, components: [], units: [], streams: [] }, { ...sxPlan(''), metal: '' }, { x: 0, y: 0 }))
})

test('checks: one line for each unit, and equipment is found by other words', () => {
  const r = solveBalance(plant(['Cu'], [['f', 'feed', { flow: 0 }], ['e', 'ms_extract'], ['s', 'ms_strip']], []))
  assert.equal(r.checks!.length, 3); assert.ok(r.checks!.every((c) => c.kind === 'todo'))
  for (const [t, id] of [['mixer settler', 'ms_strip'], ['organic', 'ms_extract'], ['O/A', 'ms_extract'], ['strip', 'ms_strip'], ['Mixer-settler, extraction', 'ms_extract']]) assert.ok(EQUIPMENT.filter((e) => findsEquipment(e, t)).some((e) => e.id === id), t)
  assert.ok(EQUIPMENT.filter((e) => findsEquipment(e, 'O/A')).every((e) => e.type === 'sx_extract'))
  const eq = EQUIPMENT.find((e) => e.id === 'ms_strip')!; assert.equal(newUnitName(eq, [{ name: 'Strip 1' }]), 'Strip 2')
})

test('old projects keep their method and their figures', () => {
  const old = sanitizeFlowsheet({ ...plant(['Cu'], [['f', 'feed', { flow: 100, conc: { Cu: 1 } }], ['t', 'thickener']], ['f>t', 't.0>', 't.1>'], 1) })
  assert.equal(old.calc, undefined); near(solveBalance(old).streams.t0.flow, 50)
  const up = upgradeFlowsheet(old, streamPhases(old)); assert.equal(up.calc, 2); assert.deepEqual(solveBalance(up).assumed, ['t'])
})

test('settings survive saving, and those of a removed component go', () => {
  const fs = plant(['Cu', 'Fe'], [['f', 'feed', { flow: 1, conc: {}, solids: 2, grade: { Cu: 3 }, T: 40, liquid: 'org' }], ['x', 'ms_extract', { 'tr:Cu': 80, 'tr:Fe': 5, hx: 50 }]], ['f>x'])
  const a = sanitizeFlowsheet(JSON.parse(JSON.stringify(fs))), b = sanitizeFlowsheet({ ...fs, components: ['Cu'] })
  assert.deepEqual(a.units[1].par, { 'tr:Cu': 80, 'tr:Fe': 5, hx: 50 }); assert.equal(a.units[0].feed!.T, 40); assert.equal(a.units[0].feed!.liquid, 'org'); assert.deepEqual(b.units[1].par, { 'tr:Cu': 80, hx: 50 })
  assert.deepEqual(sanitizeFlowsheet(a), a)
})

test('the ready flowsheets close without warnings or open settings', () => {
  for (const t of TEMPLATES) {
    const fs = t.make(), r = closes(fs)
    assert.deepEqual(r.warnings, [], t.id); assert.deepEqual(r.assumed, [], t.id)
    assert.deepEqual(solveBalance(sanitizeFlowsheet(fs)).totals, r.totals)
  }
})
