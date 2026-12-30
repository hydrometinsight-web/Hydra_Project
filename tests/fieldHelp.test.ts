// The explanations of inputs in the guide: complete, with the same figures in both languages, and right.
import test from 'node:test'
import assert from 'node:assert/strict'
import { HELP, fieldHelp } from '../lib/hydrocore/fieldHelp'
import { EQUIPMENT } from '../lib/hydrocore/flowsheet'
import { REAGENTS, acidPerKg, eqPerKg, parsOf } from '../lib/hydrocore/unitPars'
import { withMoisture, withPacks } from '../lib/hydrocore/materials'

const figures = (t: string, tr: boolean) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => (tr ? x.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.') : x.replace(/,(?=\d{3}\b)/g, ''))).map(Number).sort((a, b) => a - b)
const near = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `got ${a}, expected ${b}`)

test('every input has an explanation in both languages', () => {
  for (const [id, h] of Object.entries(HELP)) {
    const e = EQUIPMENT.find((q) => q.id === id)!
    if (e.type !== 'feed') assert.deepEqual(Object.keys(h).filter((k) => /^(name|inputs)$/.test(k) || !h[k].label).sort(), ['name', 'inputs', ...parsOf({ type: e.type, equip: e.id }).map((p) => p.k)].sort(), id)
    for (const x of fieldHelp(e, 'en')) assert.notEqual(x.label, x.k, `${id} ${x.k}: no name`)
    for (const [k, t] of Object.entries(h)) { assert.deepEqual(figures(`${t.en.s} ${t.en.d} ${t.en.ex ?? ''}`, false), figures(`${t.tr.s} ${t.tr.d} ${t.tr.ex ?? ''}`, true), `${id} ${k}`); assert.equal(!!t.en.ex, !!t.tr.ex) }
  }
})

test('the figures in the explanations', () => {
  assert.equal(acidPerKg('Cu', 'H2SO4').toFixed(2), '1.54'); assert.equal((9.2 * acidPerKg('Cu', 'HCl')).toFixed(1), '10.6')
  near(((1000 / 26.982) * 1.5 * 22.414) / 1000, 1.2, 0.05)
  near((1000 * 0.3) / 0.7, 429)
  near(eqPerKg('Ag') / eqPerKg('Al'), 0.083); near(eqPerKg('Cu') / eqPerKg('Al'), 0.28, 0.02); near(eqPerKg('Cu') / eqPerKg('Zn'), 1.03); near((eqPerKg('Ag') + 9 * eqPerKg('Cu')) / eqPerKg('Al'), 2.63)
  assert.ok(eqPerKg('Fe2+') < eqPerKg('Fe') * 0.7)
  assert.equal(REAGENTS.find((r) => r.c === 'HCl')!.gl, 437); assert.equal(REAGENTS.find((r) => r.c === 'H2O2')!.gl, 333); near(10.6 / 437, 0.0243)
  near(withPacks(withMoisture({ flow: 0, conc: {}, solids: 1 }, 10), 3, 1000, 'kg').solids! * 1000, 112.5); near(withMoisture({ flow: 0, conc: {}, solids: 0.1 }, 10).flow * 1000, 11.1)
})
