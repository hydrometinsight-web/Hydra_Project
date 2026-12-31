// Conditions a leach tank is kept at: solids at the start, chloride, free acid and oxidant.
import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeFlowsheet, solveBalance, unusedComponents } from '../lib/hydrocore/flowsheet'
import { SALTS, aimStates, holdAfter, holdAims, silverLimit, type Aims } from '../lib/hydrocore/leachDesign'

const near = (a: number | undefined, b: number, tol = 1e-4) => assert.ok(a !== undefined && Math.abs(a - b) <= tol * Math.abs(b), `got ${a}, expected ${b}`)
const feed = (id: string, equip: string, f: object) => ({ id, type: 'feed', equip, name: id, x: 0, y: 0, feed: { flow: 0, conc: {}, ...f } })
const plant = (aims: Aims, par: Record<string, number> = {}, acid = 0.5) => sanitizeFlowsheet({
  v: 1, calc: 2, components: ['Cu', 'Ag', 'HCl', 'Cl', 'H2O2', 'Ca'],
  units: [feed('scrap', 'feed_bigbag', { solids: 1, grade: { Cu: 1, Ag: 0.05 } }), feed('hcl', 'reagent', { flow: acid, conc: { HCl: 437 } }), feed('perox', 'reagent', { flow: 0.05, conc: { H2O2: 333 } }), feed('salt', 'reagent', { flow: 0.1, conc: SALTS[1].set }), feed('water', 'water', {}),
    { id: 'L', type: 'leach', equip: 'agitated_leach', name: 'Leach', x: 300, y: 0, par: { 'ext:Cu': 100, 'ext:Ag': 90, gang: 20, ...par }, aims }],
  streams: [...['scrap', 'hcl', 'perox', 'salt', 'water'].map((f, i) => ({ id: `s${i}`, name: f, from: { unit: f, port: 0 }, to: 'L' })), { id: 'out', name: 'Slurry', from: { unit: 'L', port: 0 }, to: null }],
})
const flow = (f: ReturnType<typeof plant>, id: string) => f.units.find((u) => u.id === id)!.feed!.flow
const states = (f: ReturnType<typeof plant>) => aimStates(f, solveBalance(f), f.units.find((u) => u.id === 'L')!)

test('the solids at the start set the water, given in three ways', () => {
  near(flow(holdAims(plant({ solids: { v: 25, by: 'water', as: 'pct' } })), 'water'), 3 - 0.65)
  near(flow(holdAims(plant({ solids: { v: 3, by: 'water', as: 'ls' } })), 'water'), 3 - 0.65)
  near(flow(holdAims(plant({ solids: { v: 200, by: 'water', as: 'gl' } })), 'water'), 5 - 0.65)
  near(flow(holdAims(plant({ solids: { v: 25, by: 'water', as: 'pct' } }, { rl: 1.2 })), 'water'), 2.5 - 0.65)
})

test('solids, chloride, free acid and oxidant are held together', () => {
  const f = holdAims(plant({ solids: { v: 20, by: 'water', as: 'pct' }, ion: { v: 150, by: 'salt' }, acid: { v: 20, by: 'hcl' }, ox: { v: 1.5, by: 'perox' } }, { tau: 4, nt: 2 })), s = states(f), l = solveBalance(f)
  for (const k of ['solids', 'ion', 'acid', 'ox'] as const) assert.ok(s[k]!.ok, `${k}: ${s[k]!.text}`)
  // By hand: Cu 10 kg/h and Ag 0.45 kg/h ask for this much H2O2; the acid is what is used plus 20 g/L in 4 m³/h
  near(flow(f, 'perox') * 333, 1.5 * 34.015 * (10 / 63.546 + 0.45 / 107.868 / 2), 2e-3)
  const used = 36.461 * ((2 * 10) / 63.546 + 0.45 / 107.868) + 20
  near(flow(f, 'hcl') * 437, used + 20 * 4, 2e-3)
  near(flow(f, 'salt') * 300 + (flow(f, 'hcl') * 437 * 35.45) / 36.461, 150 * 4, 3e-3)
  const more = Object.fromEntries(l.units!.L.more!.map(([a, v]) => [a, v]))
  assert.ok(more['Pulp in the tanks'] > 16 && more['Pulp in the tanks'] < 18); near(more['Volume of each of 2 tanks'], more['Pulp in the tanks'] / 2 / 0.8)
  assert.deepEqual(unusedComponents(f), [])
  assert.equal(holdAims(f), f)
})

test('acid and H2O2 per tonne, and chloride at the start', () => {
  const f = holdAims(plant({ solids: { v: 25, by: 'water', as: 'pct' }, acid: { v: 120, by: 'hcl', as: 'kgt' }, ox: { v: 12, by: 'perox', as: 'kgt' }, ion: { v: 3, by: 'salt', as: 'mol' } })), s = states(f)
  for (const k of ['solids', 'ion', 'acid', 'ox'] as const) assert.ok(s[k]!.ok, `${k}: ${s[k]!.text}`)
  // 1 t/h of solids: 120 kg/h HCl, 12 kg/h H2O2, 3 m3/h of liquor with 3 mol/L Cl
  near(flow(f, 'hcl') * 437, 120); near(flow(f, 'perox') * 333, 12)
  near(flow(f, 'salt') * 300 + (120 * 35.45) / 36.461, 3 * 3 * 35.45, 1e-3)
  near(flow(f, 'water') + flow(f, 'salt') + flow(f, 'hcl') + flow(f, 'perox'), 3, 1e-3)
  const kgt = holdAims(plant({ solids: { v: 25, by: 'water', as: 'pct' }, ox: { v: 8, by: 'perox', as: 'kgt' }, acid: { v: 2, by: 'hcl', as: 'need' }, ion: { v: 100, by: 'salt', as: 'gls' } }))
  near(flow(kgt, 'perox') * 333, 8); near(flow(kgt, 'hcl') * 437, 2 * (36.461 * ((2 * 10) / 63.546 + 0.45 / 107.868) + 20), 1e-3); assert.ok(states(kgt).ion!.ok)
  // The way it is given is kept when saved; a figure from before there was a choice keeps its meaning
  assert.equal(sanitizeFlowsheet(JSON.parse(JSON.stringify(f))).units.find((u) => u.id === 'L')!.aims!.ox!.as, 'kgt')
  assert.ok(Math.abs(states(holdAims(plant({ acid: { v: 20, by: 'hcl' } }))).acid!.now! - 20) < 0.05)
})

test('an acid feed that starts from nothing is found, and what cannot be held is said', () => {
  assert.ok(states(holdAims(plant({ acid: { v: 20, by: 'hcl' } }, {}, 0))).acid!.ok)
  assert.match(states(holdAims(plant({ solids: { v: 70, by: 'water', as: 'pct' } }))).solids!.text!, /Too much liquor: 0.65 m³\/h enters without water, and only 0.429 fits/)
  assert.match(states(holdAims(plant({ ion: { v: 150, by: 'water' } }))).ion!.text!, /weaker/)
  assert.match(states(holdAims(plant({ solids: { v: 20, by: 'hcl', as: 'pct' }, acid: { v: 20, by: 'hcl' } }))).acid!.text!, /already sets/)
  assert.match(states(holdAims(plant({ acid: { v: 20, by: 'gone' } }))).acid!.text!, /Choose the feed/)
})

test('one condition out of reach does not spoil the others', () => {
  const s = states(holdAims(plant({ solids: { v: 93, by: 'water', as: 'pct' }, acid: { v: 20, by: 'hcl' } })))
  assert.ok(!s.solids!.ok); assert.ok(s.acid!.ok, s.acid!.text)
})

test('moving a unit does not change the flows, another tonnage does', () => {
  const a = holdAims(plant({ solids: { v: 25, by: 'water', as: 'pct' } })), moved = { ...a, units: a.units.map((u) => ({ ...u, x: u.x + 10 })) }
  assert.equal(holdAfter(a, moved), moved)
  near(flow(holdAfter(a, { ...a, units: a.units.map((u) => (u.id === 'scrap' ? { ...u, feed: { ...u.feed!, solids: 2 } } : u)) }), 'water'), 6 - 0.65)
})

test('silver limit goes through the measured points and stays silent outside them', () => {
  near(silverLimit(35.45), 107.868 * 10 ** -2.88); near(silverLimit(3 * 35.45), 107.868 * 10 ** -2.23)
  assert.equal(silverLimit(5), undefined); assert.equal(silverLimit(150), undefined)
})
