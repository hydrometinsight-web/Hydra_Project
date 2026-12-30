// Every input of a unit with explanations has one in both languages, with the same figures, and the examples are right.
import test from 'node:test'
import assert from 'node:assert/strict'
import { HELPED } from '../lib/hydrocore/fieldHelp'
import { EQUIPMENT } from '../lib/hydrocore/flowsheet'
import { acidPerKg, parsOf } from '../lib/hydrocore/unitPars'

const figures = (t: string, tr: boolean) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => (tr ? x.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.') : x.replace(/,(?=\d{3}\b)/g, ''))).map(Number).sort((a, b) => a - b)

test('no input is left without an explanation', () => {
  for (const [id, h] of Object.entries(HELPED)) {
    const e = EQUIPMENT.find((q) => q.id === id)!
    assert.deepEqual(Object.keys(h).sort(), ['name', 'inputs', ...parsOf({ type: e.type, equip: e.id }).map((p) => p.k)].sort(), id)
    for (const [k, t] of Object.entries(h)) { assert.deepEqual(figures(`${t.en.s} ${t.en.d} ${t.en.ex ?? ''}`, false), figures(`${t.tr.s} ${t.tr.d} ${t.tr.ex ?? ''}`, true), `${id} ${k}`); assert.equal(!!t.en.ex, !!t.tr.ex) }
  }
})

test('the figures in the leach explanations', () => {
  assert.equal(acidPerKg('Cu', 'H2SO4').toFixed(2), '1.54'); assert.equal(acidPerKg('Cu', 'HCl').toFixed(2), '1.15')
  assert.equal((9.2 * acidPerKg('Cu', 'HCl')).toFixed(1), '10.6')
  assert.equal(((1000 / 26.982) * 1.5 * 22.414 / 1000).toFixed(1), '1.2') // Nm³ of H2 per kg of Al
})
