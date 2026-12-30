// Feeds by big bag, drum, truck or tanker, and the materials that can be picked.
import test from 'node:test'
import assert from 'node:assert/strict'
import { EQUIPMENT, MAX_COMPONENTS, sanitizeFlowsheet, solveBalance, type Flowsheet } from '../lib/hydrocore/flowsheet'
import { MATERIALS, PACKS, SOLID_FEEDS, moistureOf, perDay, withMoisture, withPacks } from '../lib/hydrocore/materials'
import { UNIT_ICONS } from '../lib/hydrocore/unitIcons'
import { streamPhases } from '../lib/hydrocore/flowLines'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${a} is not ${b}`)

test('materials add up to no more than all of the solids and fit in a flowsheet', () => {
  assert.equal(new Set(MATERIALS.map((m) => m.id)).size, MATERIALS.length)
  for (const m of MATERIALS) { const t = Object.values(m.grade).reduce((a, b) => a + b, 0); assert.ok(t > 0 && t <= 100, m.id); assert.ok(Object.keys(m.grade).length <= MAX_COMPONENTS && (m.moist ?? 0) < 60, m.id) }
})

test('every kind of delivery is a block with its own picture', () => {
  for (const id of [...SOLID_FEEDS, ...Object.keys(PACKS)]) { const e = EQUIPMENT.find((q) => q.id === id); assert.ok(e, id); assert.ok(UNIT_ICONS[id], id); assert.equal(e!.type, id.startsWith('product_') ? 'product' : 'feed') }
})

test('bags and moisture give the tonnage', () => {
  const f = withPacks({ flow: 0, conc: {}, solids: 1 }, 24, 1000, 'kg')
  near(f.solids!, 1); near(f.flow, 0)
  const w = withPacks(withMoisture(f, 20), 12, 500, 'kg')          // 6 t a day at 20% moisture
  near(w.solids!, 0.2); near(w.flow, 0.05); near(moistureOf(w), 20); near(perDay((w.solids! + w.flow) * 1000, 500), 12)
  near(withPacks({ flow: 0, conc: {} }, 2, 24, 'm³').flow, 2)
  const d = withMoisture({ flow: 0, conc: {}, solids: 1 }, 50, 1.25); near(d.flow, 0.8); near(moistureOf(d, 1.25), 50)
})

test('a solar cell feed by big bag is stored and balanced', () => {
  const m = MATERIALS.find((q) => q.id === 'cells')!, fs: Flowsheet = { v: 1, calc: 2, components: ['Ag', 'Al'], units: [
    { id: 'f', type: 'feed', equip: 'feed_bigbag', name: m.name, x: 0, y: 0, splits: [{ flow: 1, comps: { Ag: 1, Al: 1 } }], par: { pack: 800 }, feed: withPacks({ flow: 0, conc: {}, solids: 1, grade: m.grade }, 3, 800, 'kg') },
    { id: 'p', type: 'product', equip: 'product_bigbag', name: 'Out', x: 300, y: 0, splits: [] },
  ], streams: [{ id: 's', name: 'Cells', from: { unit: 'f', port: 0 }, to: 'p' }] }
  const c = sanitizeFlowsheet(JSON.parse(JSON.stringify(fs)))
  assert.equal(c.units[0].equip, 'feed_bigbag'); assert.equal(c.units[0].par?.pack, 800); assert.equal(c.units[1].equip, 'product_bigbag')
  const r = solveBalance(c); assert.deepEqual(r.checks, []); near(r.streams.s.ph!.sol, 100); near(r.streams.s.ph!.m.sol[0], 0.5); assert.equal(streamPhases(c).s, 'solid')
})
