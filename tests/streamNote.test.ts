// The boxes with figures next to the lines of a flowsheet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { solveBalance, sanitizeFlowsheet, type Flowsheet } from '../lib/hydrocore/flowsheet'
import { DENS } from '../lib/hydrocore/balance'
import { cleanNote, noteRows, noteSpot } from '../lib/hydrocore/streamNote'

const fmt = { num: (v: number) => v.toFixed(2), U: { flowUnit: 'm³/h', massUnit: 'kg/h', flowOut: (v: number) => v, massOut: (v: number) => v } }
const fs = (note: unknown): Flowsheet => sanitizeFlowsheet({ v: 1, calc: 2, components: ['Cu', 'HCl', 'Cl'],
  units: [{ id: 'a', type: 'feed', equip: 'ore_feed', name: 'Ore', x: 0, y: 0, feed: { flow: 4, solids: 1, sg: 2.5, grade: { Cu: 2 }, conc: { HCl: 36.461, Cu: 5 } } }, { id: 'p', type: 'product', name: 'P', x: 400, y: 0 }],
  streams: [{ id: 's', name: 'Slurry', from: { unit: 'a', port: 0 }, to: 'p', note }] })

test('a box shows the chosen figures in a fixed order, and leaves out what the stream lacks', () => {
  const f = fs({ show: ['gr:Cu', 'kg:Cu', 'gl:Cu', 'pct', 'liq', 'ls', 'sg', 'ion', 'gas', 'T'], text: 'DN50\n24 h/day' }), s = f.streams[0]
  const rows = noteRows(s.note!, solveBalance(f).streams.s.ph, f.components, DENS, fmt)
  assert.deepEqual(rows, [['DN50', ''], ['24 h/day', ''], ['Liquid', '4.00 m³/h'], ['Solids', '20.00 wt %'], ['L/S', '4.00 m³/t'], ['SG', '1.14'], ['Temperature', '25 °C'], ['Total Cl or SO4', '35.45 g/L Cl, 1.00 M'], ['Cu', '5.00 g/L'], ['Cu', '40.00 kg/h'], ['Cu in solids', '2.00 %']])
  assert.deepEqual(noteRows(s.note!, undefined, f.components, DENS, fmt), [['DN50', ''], ['24 h/day', '']])
})

test('a box is kept when saved, without what it cannot show', () => {
  assert.deepEqual(fs({ show: ['liq', 'liq', 'nonsense', 'gl:Ag', 'gl:Cu', 7], at: [12.4, -30] }).streams[0].note, { show: ['liq', 'gl:Cu'], at: [12, -30] })
  assert.equal(cleanNote({ show: [], text: '  ' }, ['Cu']), undefined); assert.equal(cleanNote(null, []), undefined)
})

test('a box finds room beside the equipment', () => {
  const unit = { x: 80, y: 105, w: 200, h: 90 }, [dx, dy] = noteSpot({ x: 100, y: 100 }, 90, 40, [unit], [[{ x: 0, y: 100 }, { x: 300, y: 100 }]])
  const r = { x: 100 + dx, y: 100 + dy }
  assert.ok(r.y + 40 < 100, `box at ${r.x}, ${r.y}`)
})
