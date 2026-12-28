import test from 'node:test'
import assert from 'node:assert/strict'
import { cementation, ionOf, kSphere, left, needKat, reductantsFor, stoich, type CemInput } from '../lib/hydrocore/cementation'

const near = (a: number, b: number, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-9, Math.abs(b)), `got ${a}, expected ${b}`)
const base: CemInput = { system: 'simple', ligand: 0, reductant: 'Fe', target: 'Cu', feedGL: 2, others: [], redGL: 0, flow: 10, pH: 2, tempC: 25, dose: 1.5, purity: 98, size: 100, tanks: 3, minutes: 60, recovery: 95, fe3: 0, oxygen: 0, acidShare: 0, factor: 1.5, kLab: 0 }
const run = (p: Partial<CemInput> = {}) => { const r = cementation({ ...base, ...p }); assert.ok(r.ok, r.ok ? '' : r.error); return r as Extract<typeof r, { ok: true }> }
const red = (id: string) => reductantsFor('simple').find((r) => r.id === id)!

test('stoichiometry', () => {
  near(stoich(ionOf('Cu')!, red('Fe')), 0.8788); near(stoich(ionOf('Ag')!, red('Cu')), 0.29455); near(stoich(ionOf('Cu')!, red('Al')), 0.28308)
  near(stoich(ionOf('AuCN')!, reductantsFor('cyanide')[0]), 0.16597)
})
test('thermodynamics of copper on iron', () => { const r = run(); near(r.dE0, 0.7889); near(r.dG0, -152.23); near(r.logK, 26.67) })
test('at equilibrium both couples sit at the same potential', () => {
  const r = run({ target: 'Cd', feedGL: 1, minutes: 1e6 }), c = r.ions[0].ceq / 112.414, f = (8.314462 * 298.15) / 96485.33212
  near(-0.403 + (f / 2) * Math.log(c), -0.447 + (f / 2) * Math.log(r.redOut / 55.845), 1e-4)
})
test('metal and electrons balance', () => {
  const r = run({ others: [{ id: 'Ag', gl: 0.1 }, { id: 'Ni', gl: 1 }], fe3: 0.3, oxygen: 8, acidShare: 5 })
  near(r.redOut, r.usedKg / 10); near(r.usedKg + r.leftKg, r.pureFed); near(r.solids, r.ions.reduce((a, i) => a + i.kgH, 0) + r.leftKg + r.fed - r.pureFed)
  for (const i of r.ions) near(i.kgH, (i.c0 - i.c) * 10)
})
test('too little powder: the noble metal first and nothing below zero', () => {
  const r = run({ dose: 0.3, others: [{ id: 'Ag', gl: 0.2 }], minutes: 5000 })
  assert.ok(r.short); near(r.leftKg, 0, 1); assert.ok(r.ions[1].recovery > 99 && r.ions[0].recovery < 35)
})
test('the time for a recovery gives that recovery', () => {
  for (const tanks of [1, 3, 6]) { const t = run({ tanks }).time; near(run({ tanks, minutes: t, dose: 1.5 }).ions[0].recovery, 95) }
  assert.ok(run({ tanks: 1 }).time > run({ tanks: 3 }).time && run({ tanks: 3 }).time > run().batch); near(left(needKat(0.05, 0), 0), 0.05)
})
test('no reaction against the series, and no self cementation', () => {
  const r = run({ target: 'Ni', reductant: 'Cu' }); near(r.ions[0].recovery + 1, 1); assert.ok(!r.ions[0].reacts && isNaN(r.time))
  assert.ok(!cementation({ ...base, reductant: 'Cu' }).ok)
})
test('mass transfer: pure diffusion for fine powder, faster when hot', () => {
  const k = kSphere(0.714, 2e-6, 7874, 25); near(k, (2 * 0.714e-9) / 2e-6, 0.03); assert.ok(kSphere(0.714, 1e-4, 7874, 60) > 1.5 * kSphere(0.714, 1e-4, 7874, 25))
})
test('gold on zinc in cyanide runs to a trace', () => { const r = run({ system: 'cyanide', ligand: 0.005, target: 'AuCN', reductant: 'Zn', feedGL: 0.005, pH: 10.5, size: 8, dose: 20 }); assert.ok(r.ions[0].ceq < 1e-7 && r.dE > 0.3) })
