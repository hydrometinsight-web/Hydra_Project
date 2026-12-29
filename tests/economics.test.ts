import test from 'node:test'
import assert from 'node:assert/strict'
import { CLASSES, DELIVERABLES, LINES, capex, cashFlow, classOf, gapsFor, irr, monteCarlo, opexOf, supported, tornado, type EconInput } from '../lib/hydrocore/economics'

const near = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`)
const P: EconInput = {
  cls: 5, cur: '$', feedTpy: 10000, feedCost: 0, products: [{ name: 'A', tpy: 1000, price: 30000, pay: 100 }], opex: [{ name: 'Acid', kind: 'feed', use: 2, price: 100 }, { name: 'Rent', kind: 'year', use: 1, price: 0 }], people: 0, perPerson: 0, maint: 0, ga: 7,
  method: 'scale', ref: { cost: 100, cap: 10000, exp: 0.6, i0: 100, i1: 100, loc: 1 }, equipment: [{ name: 'Tank', n: 2, price: 500, basis: 'budget' }], freight: 10, lines: LINES, owner: 0, contingency: 0,
  build: 1, life: 10, ramp: [], sustain: 0, closure: 0, wcMonths: 0, royalty: 0, tax: 0, depr: 10, rate: 10,
}
test('capital: scaling and factors by hand', () => {
  near(capex(P).total, 100); near(capex({ ...P, feedTpy: 20000 }).total, 100 * 2 ** 0.6, 1e-9)
  near(capex({ ...P, ref: { ...P.ref, i1: 110, loc: 1.2 }, contingency: 25 }).total, 100 * 1.1 * 1.2 * 1.25, 1e-9)
  const c = capex({ ...P, method: 'equipment', owner: 5, contingency: 10 }) // 1.1 M delivered, direct 302%, indirect 89%
  near(c.direct, 1.1 * 3.02, 1e-9); near(c.indirect, 1.1 * 0.89, 1e-9); near(c.total, 1.1 * 3.91 * 1.05 * 1.1, 1e-9)
  near(c.lines.reduce((a, l) => a + l.cost, 0) + c.owner + c.contingency, c.total, 1e-9)
})
test('cash flow against the annuity formula', () => {
  const o = opexOf(P, capex(P)); near(o.total, 10) // 2 acid, 1 rent, 7 administration
  const r = cashFlow(P), a = (1 - 1.1 ** -10) / 0.1 // 20 a year for 10 years, capital 100 in year 0
  near(r.npv, -100 + 20 * a, 1e-9); near(r.irr!, 0.15098, 1e-4); near(r.payback!, 5, 1e-9)
  near(r.years.reduce((x, y) => x + y.net, 0), r.years[r.years.length - 1].cum, 1e-9)
})
test('tax with depreciation and losses carried forward', () => {
  const r = cashFlow({ ...P, tax: 25 }); near(r.years[1].tax, 0.25 * (20 - 10)); near(r.npv, -100 + 17.5 * ((1 - 1.1 ** -10) / 0.1), 1e-9)
  const l = cashFlow({ ...P, tax: 25, ramp: [40] }) // first year: 12 sales, 8.8 cost, 10 written off = 6.8 lost
  near(l.years[1].tax, 0); near(l.years[2].tax, 0.25 * (10 - 6.8), 1e-9)
})
test('working capital comes back and closure is paid', () => {
  const r = cashFlow({ ...P, wcMonths: 3, closure: 10 }); near(r.years.reduce((a, y) => a + y.working, 0), 0, 1e-9); near(r.years[10].capital, 10)
})
test('irr edges', () => { assert.equal(irr([1, 2]), null); assert.equal(irr([-1, -2]), null); near(irr([-100, 110])!, 0.1, 1e-9); assert.ok(irr([-100, 10, 10])! < 0) })
test('no feed cost, no sales, nothing breaks', () => {
  for (const q of [{ products: [] }, { feedCost: -300 }, { opex: [] }, { method: 'equipment' as const, equipment: [] }, { life: 1, build: 5 }, { feedTpy: 1 }]) { const p = { ...P, ...q }, r = cashFlow(p); assert.ok(isFinite(r.npv)); assert.ok(monteCarlo(p, classOf(5), { price: 20, output: 5 }, 200).bins.length === 24) }
})
test('a better class means a tighter result', () => {
  const s = { price: 0, output: 0 }, w = CLASSES.map((c) => { const r = monteCarlo(P, c, s); return r.p90 - r.p10 })
  for (let i = 1; i < 5; i++) assert.ok(w[i] < w[i - 1], w.join(' '))
  const r = monteCarlo(P, classOf(3), s); assert.deepEqual(r, monteCarlo(P, classOf(3), s)); assert.ok(r.p10 < r.p50 && r.p50 < r.p90)
  for (const b of tornado(P, classOf(4), { price: 20, output: 5 })) assert.ok(b.low <= b.high, b.key)
  const fee = tornado({ ...P, feedCost: -500 }, classOf(4), { price: 20, output: 5 }).find((b) => b.key === 'feed')!; assert.ok(fee.low < fee.high)
})
test('the class follows from the information', () => {
  const all = (i: number) => Object.fromEntries(DELIVERABLES.map((d) => [d.id, d.need[i]]))
  assert.equal(supported({}, P, capex(P)), undefined); assert.equal(supported(all(0), P, capex(P)), 5)
  assert.equal(supported(all(4), P, capex(P)), 5) // scaling never gives more than Class 5
  const e = { ...P, method: 'equipment' as const }; assert.equal(supported(all(1), e, capex(e)), 4)
  assert.equal(supported(all(4), e, capex(e)), 4); assert.ok(gapsFor(3, all(4), e, capex(e)).some((g) => /in place of factors/.test(g.text)))
  const own = { ...e, lines: LINES.map((l) => ({ ...l, own: true, amount: 1, basis: 'budget' })) }; assert.equal(supported(all(4), own, capex(own)), 3)
  const firm = { ...own, equipment: [{ name: 'T', n: 1, price: 10, basis: 'firm' }] }; assert.equal(supported(all(4), firm, capex(firm)), 1)
  DELIVERABLES.forEach((d) => d.need.forEach((v, i) => assert.ok(i === 0 || v >= d.need[i - 1], d.id)))
})
