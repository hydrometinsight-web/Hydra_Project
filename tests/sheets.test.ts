// Sheets of a flowsheet: the balance does not change, places stay apart, streams stay connected.
import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeFlowsheet, solveBalance, type Flowsheet } from '../lib/hydrocore/flowsheet'
import { addSheet, backFrom, moveToSheet, overviewOf, removeSheet, sheetView, viewOf } from '../lib/hydrocore/sheets'
import { pfdDocFromFlowsheet } from '../lib/hydrocore/drawingAuto'
import { sanitizeDoc } from '../lib/hydrocore/drawingModel'
import { sxCircuit, sxPlan } from '../lib/hydrocore/sxCircuit'

const base = (): Flowsheet => { const q = sxCircuit({ v: 1, calc: 2, components: [], units: [], streams: [] }, { ...sxPlan('Cu'), scrub: 2 }, { x: 60, y: 60 }); if ('error' in q) throw q.error; return q.fs }
const idOf = (fs: Flowsheet, name: string) => fs.units.find((u) => u.name === name)!.id
const split = () => { const fs = base(), p = addSheet(fs, 'Strip')!; return { fs, id: p.id, two: moveToSheet(p.fs, [idOf(fs, 'Cu strip'), idOf(fs, 'Strip acid'), idOf(fs, 'Cu strip liquor')], p.id) } }

test('moving units to a sheet changes no figure, no stream and no place in the whole plant', () => {
  const { fs, id, two } = split()
  assert.deepEqual(solveBalance(two).streams, solveBalance(fs).streams); assert.deepEqual(two.streams, fs.streams)
  assert.deepEqual(two.units.map((u) => [u.x, u.y]), fs.units.map((u) => [u.x, u.y])); assert.equal(two.units.filter((u) => u.sheet === id).length, 3)
  assert.deepEqual(sanitizeFlowsheet(JSON.parse(JSON.stringify(two))), sanitizeFlowsheet(JSON.parse(JSON.stringify(sanitizeFlowsheet(two)))))
  assert.equal(sanitizeFlowsheet(two).sheets!.length, 2); assert.equal('sheets' in sanitizeFlowsheet(fs), false)
})

test('each stream between sheets has a tag on both, and nothing overlaps', () => {
  const { two, id } = split(), a = sheetView(two, two.sheets![0].id), b = sheetView(two, id)
  const cross = two.streams.filter((s) => { const f = (q?: string | null) => two.units.find((u) => u.id === q)?.sheet; return f(s.from?.unit) !== f(s.to) })
  assert.equal(cross.length, 2); assert.equal(Object.keys(a.links).length, 2); assert.equal(Object.keys(b.links).length, 2)
  assert.equal(a.fs.streams.length + b.fs.streams.length, two.streams.length + 2)
  for (const v of [a.fs, b.fs]) { for (const s of v.streams) assert.ok(v.units.some((u) => u.id === s.from?.unit) && v.units.some((u) => u.id === s.to)); v.units.forEach((u, i) => v.units.slice(i + 1).forEach((q) => assert.ok(Math.abs(u.x - q.x) >= 150 || Math.abs(u.y - q.y) >= 58, `${u.name} / ${q.name}`))) }
})

test('an edit on a sheet keeps to that sheet', () => {
  const { two, id } = split(), v = viewOf(two, id), strip = v.units.find((u) => u.name === 'Cu strip')!
  const now = backFrom(two, { ...v, units: [...v.units.map((u) => (u.id === strip.id ? { ...u, x: u.x + 100 } : u)), { ...strip, id: 'new', name: 'New', x: 900, y: 700 }] }, id)
  const o = two.units.find((u) => u.id === strip.id)!, s = now.units.find((u) => u.id === strip.id)!, n = now.units.find((u) => u.id === 'new')!
  assert.deepEqual([s.x, s.y], [o.x, o.y]); assert.deepEqual(s.on, [o.on![0] + 100, o.on![1]])
  assert.equal(n.sheet, id); assert.deepEqual(n.on, [900, 700]); assert.ok(n.x >= 0 && !two.units.some((u) => Math.abs(u.x - n.x) < 150 && Math.abs(u.y - n.y) < 72))
  assert.ok(now.units.every((u) => u.x >= 0 && u.on![0] >= 0))
  // Drawn on the whole plant, it gets a place on a sheet too
  const w = backFrom(two, { ...two, units: [...two.units, { ...o, id: 'new2', sheet: undefined, on: undefined }] }, ''); assert.equal(w.units.at(-1)!.sheet, two.sheets![0].id); assert.ok(w.units.at(-1)!.on)
})

test('taking a sheet away deletes nothing', () => {
  const { fs, two, id } = split(), three = addSheet(two)!
  assert.equal(removeSheet(three.fs, id).units.length, fs.units.length); assert.ok(removeSheet(three.fs, id).units.every((u) => u.sheet === two.sheets![0].id))
  assert.deepEqual(removeSheet(two, id), fs)
})

test('the overview shows feeds, products and the streams between the sheets', () => {
  const { two, id } = split(), o = overviewOf(two), b = o.blocks.find((q) => q.id === id)!
  assert.deepEqual([b.units.length, b.feeds.length, b.products.length], [1, 1, 1]); assert.equal(o.links.length, 2); assert.equal(o.links.reduce((a, l) => a + l.streams.length, 0), 2)
})

test('the PFD has a sheet for each, with paired connectors and plant-wide numbers', () => {
  const { two, id, fs } = split(), d = sanitizeDoc(JSON.parse(JSON.stringify(pfdDocFromFlowsheet(two))), 'pfd')!
  assert.deepEqual(d.sheets.map((s) => s.name), ['Sheet 1', 'Strip']); const pair = (i: number) => d.sheets[i].items.filter((x) => x.toSheet)
  assert.equal(pair(0).length, 2); assert.ok(pair(0).every((x) => x.toSheet === id)); assert.deepEqual(pair(0).map((x) => x.tag).sort(), pair(1).map((x) => x.tag).sort())
  const eq = d.sheets.flatMap((s) => s.items.filter((x) => x.link && x.sym !== 'stream_no' && x.sym !== 'offpage').map((x) => x.tag)); assert.equal(new Set(eq).size, eq.length)
  for (const s of d.sheets) for (const x of s.items) if (x.sym === 'stream_no') assert.equal(x.tag, String(two.streams.findIndex((q) => q.id === x.link) + 1))
  assert.equal(pfdDocFromFlowsheet(fs).sheets.length, 1)
})
