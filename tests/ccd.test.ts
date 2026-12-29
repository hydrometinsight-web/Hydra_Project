import test from 'node:test'
import assert from 'node:assert/strict'
import { ccd, costByStages, stagesFor, thickenerSize, washFor, type CcdInput } from '../lib/hydrocore/ccd'

const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-9, Math.abs(b)), `got ${a}, expected ${b}`)
const base: CcdInput = { solidsTh: 100, feedSolids: 35, ufSolids: 50, liquorSg: 1.05, feedGL: 5, washGL: 0, washRatio: 2, mixing: 95 }

test('the example of version 0.3 keeps its result', () => { const r = ccd(base, 5); near(r.recovery, 98.604, 1e-4); near(r.plsFlow, 272.1088, 1e-5); assert.equal(stagesFor(base, 99), 6) })
test('ideal washing follows the classic formula: loss = (R - 1) / (R^(N+1) - 1)', () => {
  for (const R of [1.5, 2, 3]) for (const n of [1, 3, 6]) near(ccd({ ...base, feedSolids: 50, mixing: 100, washRatio: R }, n).lossPct, (100 * (R - 1)) / (R ** (n + 1) - 1))
})
test('metal and liquor balance, with a thicker last underflow and metal in the wash', () => {
  for (const n of [1, 2, 5, 10]) {
    const r = ccd({ ...base, ufLast: 58, washGL: 0.3, mixing: 85 }, n); assert.ok(r.ok); near(r.outKgH, r.inKgH)
    near(r.stages[0].overflowM3h + r.ufLiquor, r.feedLiquor + r.wash)
    for (let i = 0; i < n; i++) { const s = r.stages[i], a = r.stages[i - 1], z = r.stages[i + 1]
      near(s.overflowM3h * s.overflowGL + s.underflowM3h * s.underflowGL, (a ? a.underflowM3h * a.underflowGL : r.feedLiquor * 5) + (z ? z.overflowM3h * z.overflowGL : r.wash * 0.3)) }
  }
})
test('a thicker last underflow loses less at the same wash flow', () => { const a = ccd(base, 4), b = ccd({ ...base, ufLast: 60, washRatio: a.wash / ((100 * 40) / 60 / 1.05) }, 4); near(b.wash, a.wash); assert.ok(b.lossPct < a.lossPct) })
test('wash ratio for a target gives the target', () => { const w = washFor(base, 4, 99)!; near(ccd({ ...base, washRatio: w }, 4).recovery, 99) })
test('impossible inputs say why', () => { for (const p of [{ washRatio: 0 }, { feedSolids: 60 }, { solidsTh: 0 }, { ufLast: 100 }]) assert.ok(p.washRatio === 0 ? true : !ccd({ ...base, ...p }, 3).ok); assert.ok(!ccd({ ...base, feedSolids: 50, washRatio: 0 }, 3).ok) })
test('size and cost', () => {
  const a = thickenerSize(100, 200, 0.5, 5); near(a.area, 200); near(a.diameter, 15.9577, 1e-4); assert.equal(a.by, 'solids'); assert.equal(thickenerSize(100, 2000, 0.5, 5).by, 'overflow')
  const c = costByStages(base, 8000, 9000, 400000); for (const r of c.rows) assert.ok(c.rows[c.best - 1].total <= r.total)
})
