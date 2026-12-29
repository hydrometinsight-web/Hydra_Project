import test from 'node:test'
import assert from 'node:assert/strict'
import { METALS_AQ, acidFor, atPH, equilibrium, feedBase, feedPH, type PhInput } from '../lib/hydrocore/aqueous'
import { phCurve, sulfurFor, toBlock, treat, window_ } from '../lib/hydrocore/precip'
import { neutralisation } from '../lib/hydrocore/calcs'

// Dissolved metal, mol/L, from PHREEQC 3 with minteq.v4.dat and the same solids
const REF = [["dilute sulfate", 2, {"Fe3": 0.002, "Al": 0.002, "Cu": 0.002, "Zn": 0.002, "Ni": 0.005, "Co": 0.002, "Mn": 0.002, "Mg": 0.002}],["dilute sulfate", 3, {"Fe3": 0.0004721, "Al": 0.002, "Cu": 0.002, "Zn": 0.002, "Ni": 0.005, "Co": 0.002, "Mn": 0.002, "Mg": 0.002}],["dilute sulfate", 4, {"Fe3": 5.788e-06, "Al": 0.002, "Cu": 0.002, "Zn": 0.002, "Ni": 0.005, "Co": 0.002, "Mn": 0.002, "Mg": 0.002}],["dilute sulfate", 5, {"Fe3": 5.129e-07, "Al": 0.002, "Cu": 0.002, "Zn": 0.002, "Ni": 0.005, "Co": 0.002, "Mn": 0.002, "Mg": 0.002}],["dilute sulfate", 6, {"Fe3": 5.149e-08, "Al": 2.178e-05, "Cu": 0.002, "Zn": 0.002, "Ni": 0.005, "Co": 0.002, "Mn": 0.002, "Mg": 0.002}],["dilute sulfate", 8, {"Fe3": 9.89e-10, "Al": 0.0001703, "Cu": 5.242e-07, "Zn": 0.002, "Ni": 0.00356, "Co": 0.002, "Mn": 0.002, "Mg": 0.002}],["dilute sulfate", 9, {"Fe3": 9.953e-10, "Al": 0.001699, "Cu": 5.421e-08, "Zn": 3.504e-05, "Ni": 3.862e-05, "Co": 0.0001093, "Mn": 0.002, "Mg": 0.002}],["hot 60C", 2, {"Fe3": 0.005, "Al": 0.005, "Cu": 0.005, "Zn": 0.005, "Ni": 0.01, "Mn": 0.005, "Ca": 0.01936}],["hot 60C", 3, {"Fe3": 5.927e-05, "Al": 0.005001, "Cu": 0.005001, "Zn": 0.005001, "Ni": 0.01, "Mn": 0.005001, "Ca": 0.01493}],["hot 60C", 4, {"Fe3": 3.783e-07, "Al": 0.005001, "Cu": 0.005001, "Zn": 0.005001, "Ni": 0.01, "Mn": 0.005001, "Ca": 0.01448}],["hot 60C", 5, {"Fe3": 2.629e-08, "Al": 0.0003271, "Cu": 0.005001, "Zn": 0.005001, "Ni": 0.01, "Mn": 0.005001, "Ca": 0.01416}],["hot 60C", 6, {"Fe3": 3.929e-09, "Al": 2.525e-05, "Cu": 0.0003848, "Zn": 0.005001, "Ni": 0.01, "Mn": 0.005001, "Ca": 0.01367}],["hot 60C", 8, {"Fe3": 1.579e-09, "Al": 0.002487, "Cu": 1.314e-07, "Zn": 0.0001399, "Ni": 8.409e-05, "Mn": 0.005001, "Ca": 0.01315}],["hot 60C", 9, {"Fe3": 1.579e-09, "Al": 0.005001, "Cu": 1.207e-08, "Zn": 3.185e-06, "Ni": 1.045e-06, "Mn": 0.0003296, "Ca": 0.01308}],["sulfide", 2, {"Cu": 3.501e-14, "Zn": 0.004351, "Ni": 0.02, "Co": 0.009998, "Mn": 0.009998, "Fe2": 0.009998, "Cd": 3.672e-08}],["sulfide", 3, {"Cu": 5.165e-16, "Zn": 0.002069, "Ni": 0.01999, "Co": 0.009996, "Mn": 0.009996, "Fe2": 0.009996, "Cd": 1.455e-08}],["sulfide", 4, {"Cu": 1.449e-15, "Zn": 0.002, "Ni": 0.01999, "Co": 0.009996, "Mn": 0.009996, "Fe2": 0.009996, "Cd": 1.342e-08}],["sulfide", 5, {"Cu": 1.391e-14, "Zn": 0.001999, "Ni": 0.01999, "Co": 0.009996, "Mn": 0.009996, "Fe2": 0.009996, "Cd": 1.335e-08}],["sulfide", 6, {"Cu": 1.385e-13, "Zn": 0.001999, "Ni": 0.01999, "Co": 0.009996, "Mn": 0.009996, "Fe2": 0.009996, "Cd": 1.334e-08}]] as [string, number, Record<string, number>][]
const CASES: Record<string, { tot: Record<string, number>; so4: number; na: number; s: number; tempC: number }> = {
  'dilute sulfate': { tot: { Fe3: 0.002, Al: 0.002, Cu: 0.002, Zn: 0.002, Ni: 0.005, Co: 0.002, Mn: 0.002, Mg: 0.002 }, so4: 0.05, na: 0.05, s: 0, tempC: 25 },
  'hot 60C': { tot: { Fe3: 0.005, Al: 0.005, Cu: 0.005, Zn: 0.005, Ni: 0.01, Mn: 0.005, Ca: 0.02 }, so4: 0.08, na: 0.05, s: 0, tempC: 60 },
  sulfide: { tot: { Cu: 0.01, Zn: 0.01, Ni: 0.02, Co: 0.01, Mn: 0.01, Fe2: 0.01, Cd: 0.002 }, so4: 0.1, na: 0.05, s: 0.02, tempC: 25 },
}
const LIQ: PhInput = { medium: 'sulfate', metals: [{ id: 'Fe3', gl: 1 }, { id: 'Al', gl: 2 }, { id: 'Cu', gl: 1.5 }, { id: 'Ni', gl: 20 }, { id: 'Co', gl: 7 }, { id: 'Mn', gl: 6 }], acidGL: 10, naGL: 0, tempC: 25, aged: false, alkali: 'NaOH', sulfide: 'NaHS', sGL: 0 }
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} ± ${tol}`)

test('agrees with PHREEQC', () => {
  for (const [name, pH, want] of REF) {
    const c = CASES[name], e = equilibrium({ ...c, cl: 0, aged: false, solids: true }, pH)
    assert.ok(e.ok, `${name} ${pH} converged`)
    for (const r of e.rows) near((r.aq / c.tot[r.id]) * 100, (want[r.id] / c.tot[r.id]) * 100, 5, `${name} pH ${pH} ${r.id}`)
  }
})
test('metal, sulfate and sulfide balances close', () => {
  for (const c of Object.values(CASES)) for (let pH = 0; pH <= 13; pH += 0.7) {
    const e = equilibrium({ ...c, cl: 0, aged: false, solids: true }, pH)
    for (const r of e.rows) near(r.aq + Object.values(r.ppt).reduce((a, b) => a + b, 0), c.tot[r.id], 1e-6 * c.tot[r.id] + 1e-12, `${r.id} at ${pH}`)
    if (c.s) near(e.hs + e.h2s + e.rows.reduce((a, r) => a + (r.ppt[METALS_AQ.find((m) => m.id === r.id)?.sulfide?.id ?? ''] ?? 0), 0), c.s, 1e-5 * c.s, `sulfide at ${pH}`)
  }
})
test('free acid and pH are inverse', () => {
  for (const g of [0.5, 5, 50, 150]) { near(acidFor(LIQ, feedPH({ ...LIQ, acidGL: g })), g, 0.01 * g) }
  near(feedPH({ ...LIQ, metals: [], acidGL: 4.904 }), 1.31, 0.06, 'pH of 0.05 M H2SO4')
  near(feedPH({ ...LIQ, metals: [], acidGL: 0 }), 7, 0.01)
})
test('plain acid gives the stoichiometric dose', () => {
  const t = treat({ ...LIQ, metals: [], alkali: 'CaCO3' }, { flow: 100, pH: 5, purity: 95, util: 90 }), s = neutralisation({ flowM3h: 100, acidGL: 10, reagent: 'CaCO3', purity: 95, utilisation: 90 })
  near(t.fedKgH, s.reagentKgH, 0.002 * s.reagentKgH); near(t.co2KgH, s.co2KgH, 0.002 * s.co2KgH)
  assert.ok(t.gypsum < s.gypsumKgH && t.gypsum > 0.75 * s.gypsumKgH, 'some gypsum stays dissolved')
})
test('alkali rises with pH and removal is what is missing from the liquor', () => {
  for (const a of ['CaCO3', 'Ca(OH)2', 'MgO', 'NaOH']) { const c = phCurve({ ...LIQ, alkali: a }); c.eq.forEach((v, i) => assert.ok(i === 0 || v >= c.eq[i - 1] - 1e-6, `${a} at pH ${c.pH[i]}`)) }
  const t = treat({ ...LIQ, strength: 10 }, { flow: 10, pH: 8, purity: 100, util: 100 })
  for (const m of t.metals) near(m.inGL * 10, m.outGL * t.outM3h + m.kgH, 1e-5 * m.inGL * 10, m.id)
})
test('charge: the cations out equal the anions out', () => {
  const b = feedBase(LIQ, 10, true)
  for (const pH of [2, 4, 5.5, 7.5, 9]) {
    const r = atPH(b, pH), pos = r.H + r.rows.reduce((a, x) => { const m = METALS_AQ.find((q) => q.id === x.id)!; return a + x.free * m.z + x.cx.reduce((p, c, i) => p + c.c * (m.z - m.cx[i][0] - 2 * m.cx[i][1] - m.cx[i][2]), 0) }, 0)
    // NaSO4- is part of the sulfate that is left over in the difference
    const na = Math.max(0, r.eq), so4 = b.st.so4 + Math.max(0, -r.eq) / 2, bound = r.rows.reduce((a, x) => { const m = METALS_AQ.find((q) => q.id === x.id)!; return a + x.cx.reduce((p, c, i) => p + c.c * m.cx[i][1], 0) }, 0)
    near(pos + na, r.OH + 2 * (so4 - bound - r.hso4) + r.hso4, 2e-3 * so4, `pH ${pH}`)
  }
})
test('window keeps nickel and removes iron and aluminium', () => {
  const w = window_(phCurve(LIQ), { Fe3: 'remove', Al: 'remove', Ni: 'keep', Co: 'keep' }, 99, 1)!
  assert.ok(w.ok && w.late === 'Al' && w.from > 5 && w.from < 6 && w.to > 6.5 && w.to < 7.5, JSON.stringify(w))
  const x = window_(phCurve(LIQ), { Ni: 'remove', Co: 'keep' }, 99, 1)!
  assert.equal(x.ok, false)
})
test('sulfide takes copper first and leaves nickel in acid', () => {
  const g = { Cu: 'remove' } as const, t = treat({ ...LIQ, sGL: sulfurFor(LIQ, g) * 1.05 }, { flow: 10, pH: 1.5, purity: 100, util: 100 })
  assert.ok(t.metals.find((m) => m.id === 'Cu')!.pct > 99.9 && t.metals.find((m) => m.id === 'Ni')!.pct < 0.1)
  assert.ok(t.h2sBar > 1e-4)
})
test('figures for a block of the mass balance', () => {
  const t = treat(LIQ, { flow: 10, pH: 5.6, purity: 100, util: 100 }), b = toBlock(t, ['Ni', 'Co', 'Fe', 'Al', 'H2SO4', 'Zn'])
  assert.deepEqual(b.missing.sort(), ['Cu', 'Mn']); assert.ok(b.par['pr:Fe'] > 99 && b.par['pr:Ni'] < 1)
  near(b.par.kf, (99.99 * 1 * 1.9137 + b.par['pr:Al'] * 2 * 2.8909) / (99.99 + b.par['pr:Al'] * 2), 0.01, 'solids per kg'); assert.ok(b.par.ac < -2.6 && b.par.ac > -5.5)
})
test('nothing breaks at the edges', () => {
  for (const p of [{ ...LIQ, metals: [] }, { ...LIQ, acidGL: 0 }, { ...LIQ, medium: 'chloride' as const }, { ...LIQ, acidGL: 400 }, { ...LIQ, metals: METALS_AQ.map((m) => ({ id: m.id, gl: 5 })) }, { ...LIQ, tempC: 90 }, { ...LIQ, naGL: 80, sGL: 3 }]) for (const a of ['CaO', 'NaOH']) for (const pH of [0.5, 3, 7, 12]) {
    const t = treat({ ...p, alkali: a }, { flow: 1, pH, purity: 90, util: 90 })
    assert.ok([t.fedKgH, t.solidsKgH, t.outM3h, t.feedPH, t.h2sBar, ...t.metals.flatMap((m) => [m.outGL, m.pct])].every((v) => isFinite(v) && v >= -2), `pH ${pH} ${a}`)
    assert.ok(t.point.ok, `converged: pH ${pH} ${a} ${p.medium} ${p.acidGL} ${p.metals.length} ${p.tempC}`)
  }
})
