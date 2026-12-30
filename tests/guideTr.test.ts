// The Turkish guide covers the same equipment and gives the same figures as the English one.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EQUIPMENT } from '../lib/hydrocore/flowsheet'
import { ENTERS, EQUIP_GUIDE } from '../lib/hydrocore/equipGuide'
import { ENTERS_TR, GUIDE_TR, searchTr } from '../lib/hydrocore/equipGuideTr'

// Numbers of a sentence, whatever the decimal mark; digits inside formulas such as H2SO4 count too
const figures = (t: string, tr: boolean) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => (tr ? x.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.') : x.replace(/,(?=\d{3}\b)/g, ''))).map(Number).sort((a, b) => a - b)

test('every piece of equipment has Turkish text', () => {
  assert.deepEqual(Object.keys(GUIDE_TR).sort(), EQUIPMENT.map((e) => e.id).sort())
  assert.deepEqual(Object.keys(ENTERS_TR).sort(), Object.keys(ENTERS).sort())
  for (const e of EQUIPMENT) { const g = GUIDE_TR[e.id], x = EQUIP_GUIDE[e.id].ex; assert.ok(g.use && g.tip, e.id); assert.equal(!!g.shows, typeof x !== 'string', `${e.id}: example`) }
})

test('figures agree between the languages', () => {
  const off: string[] = []
  for (const e of EQUIPMENT) { const g = GUIDE_TR[e.id], n = EQUIP_GUIDE[e.id]; for (const [k, a, b] of [['use', n.use, g.use], ['tip', n.tip, g.tip], ['shows', typeof n.ex === 'string' ? '' : n.ex.shows, g.shows]] as const) { const p = figures(a, false).join(' '), q = figures(b, true).join(' '); if (p !== q) off.push(`${e.id} ${k}: ${p} | ${q}`) } }
  assert.deepEqual(off, [])
})

test('both guides have the same sections; search works without Turkish letters', () => {
  const ids = (f: string) => Array.from(readFileSync(new URL(`../app/hydrocore/demo/help/${f}.tsx`, import.meta.url), 'utf8').matchAll(/<Sec id="(\w+)"/g)).map((m) => m[1])
  assert.deepEqual(ids('MassBalanceGuideTr'), ids('MassBalanceGuide'))
  assert.ok(searchTr('gumus').includes('merrill_crowe')); assert.deepEqual(searchTr('  '), [])
})
