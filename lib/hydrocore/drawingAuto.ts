// Builds a PFD sheet from a HydroCore flowsheet, and a P&ID starting point from a PFD.
import { EQUIPMENT, UNIT_TYPES, type Flowsheet, type Unit } from './flowsheet'
import { SYM, FRAME, TB_H, dId, emptyDrawing, nextTag, portXY, routeLine, type DItem, type DLine, type Drawing, type Pt, sheetDims } from './drawingModel'

/** Which PFD symbol stands for a flowsheet unit. */
export function symbolFor(u: Unit): string {
  const e = u.equip || ''
  const own: Record<string, string> = {
    heap_leach: 'lx_heap', vat_leach: 'lx_vat', ix_carousel: 'ix_carousel', cementation: 'px_cementation', coalescer: 'sx_coalescer', jaw_crusher: 'so_jaw', cone_crusher: 'so_cone', gyratory_crusher: 'so_cone',
    hpgr: 'so_hpgr', regrind_mill: 'so_stirred', roaster: 'so_fluid_bed', candle_filter: 'sp_leaf', polish_filter: 'sp_sand', drum_filter: 'drum_filter', spiral: 'sp_spiral', shaking_table: 'sp_table',
  }
  if (own[e]) return own[e]
  switch (u.type) {
    case 'feed': case 'product': return 'offpage'
    case 'storage': return e === 'stockpile' ? 'stockpile' : e === 'bin' ? 'bin' : e === 'conveyor' ? 'conveyor' : e === 'pond' ? 'pond' : 'tank'
    case 'size_red': return /crusher/.test(e) ? 'crusher' : 'mill'
    case 'conc': return 'flotation'
    case 'magsep': return 'magsep'
    case 'thermal': return 'kiln'
    case 'leach': return /autoclave|pox|hpal/.test(e) ? 'autoclave' : /heap|vat/.test(e) ? 'pond' : 'tank_agitated'
    case 'thickener': return 'thickener'
    case 'filter': return /belt/.test(e) ? 'belt_filter' : 'filter_press'
    case 'cyclone': return 'cyclone'
    case 'screen': return 'screen'
    case 'sx_extract': case 'sx_scrub': case 'sx_strip': return /column|pulsed/.test(e) ? 'column' : 'mixer_settler'
    case 'ix': return 'column'
    case 'precip': return 'tank_agitated'
    case 'crystal': return 'crystalliser'
    case 'ew': return 'ew_cell'
    case 'mixer': return 'tank_agitated'
    case 'splitter': return 'node'
    default: return 'tank'
  }
}

const near = (pts: Pt[], target: Pt) => {
  let best = 0, d = Infinity
  pts.forEach((p, i) => { const k = (p.x - target.x) ** 2 + (p.y - target.y) ** 2; if (k < d) { d = k; best = i } })
  return best
}

/** Orthogonal route between two points: across, then down/up, then across. */
export function orthoRoute(a: Pt, b: Pt): Pt[] {
  if (a.x === b.x || a.y === b.y) return [a, b]
  if (b.x > a.x + 20) {
    const mx = Math.round((a.x + b.x) / 2 / 10) * 10
    return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b]
  }
  const low = Math.max(a.y, b.y) + 60
  return [a, { x: a.x + 20, y: a.y }, { x: a.x + 20, y: low }, { x: b.x - 20, y: low }, { x: b.x - 20, y: b.y }, b]
}

/** PFD from the flowsheet: one symbol per unit, process lines for each stream, numbered stream diamonds. */
export function pfdFromFlowsheet(fs: Flowsheet, prev?: Drawing): Drawing {
  const keepOf = prev ? { ...(prev.size ? { size: prev.size } : {}), ...(prev.revs ? { revs: prev.revs } : {}) } : {}
  const d: Drawing = { ...emptyDrawing('pfd'), ...(prev ? { title: prev.title, table: prev.table ?? true } : {}), ...keepOf }
  const { w: SHEET_W, h: SHEET_H } = sheetDims(prev)
  if (fs.units.length === 0) return d
  // fit the flowsheet layout into the drawing area above the stream table
  const minX = Math.min(...fs.units.map((u) => u.x)), minY = Math.min(...fs.units.map((u) => u.y))
  const maxX = Math.max(...fs.units.map((u) => u.x + 150)), maxY = Math.max(...fs.units.map((u) => u.y + 72))
  const areaW = SHEET_W - 2 * FRAME - 160, areaH = SHEET_H - 2 * FRAME - TB_H - 300
  const k = Math.min(1.5, areaW / Math.max(1, maxX - minX), areaH / Math.max(1, maxY - minY))
  const ox = FRAME + 110, oy = FRAME + 70

  const itemOf: Record<string, DItem> = {}
  const items: DItem[] = []
  for (const u of fs.units) {
    const sym = symbolFor(u)
    const s = SYM[sym]
    const cx = ox + (u.x - minX + 75) * k, cy = oy + (u.y - minY + 36) * k
    const tag = sym === 'offpage' ? u.name.slice(0, 16) : nextTag(items, s.prefix || 'EQ')
    const label = EQUIPMENT.find((e) => e.id === u.equip)?.label ?? UNIT_TYPES[u.type].label
    const it: DItem = {
      id: dId('i'), sym, rot: 0, x: Math.round((cx - s.w / 2) / 10) * 10, y: Math.round((cy - s.h / 2) / 10) * 10,
      tag, text: sym === 'offpage' || sym === 'node' ? undefined : u.name !== label ? `${u.name}` : label, link: u.id,
    }
    if (it.text === undefined) delete it.text
    items.push(it)
    itemOf[u.id] = it
  }

  const lines: DLine[] = []
  let n = 0
  for (const s of fs.streams) {
    const src = s.from ? itemOf[s.from.unit] : undefined
    const dst = s.to ? itemOf[s.to] : undefined
    let a: Pt, b: Pt
    let from: DLine['from'], to: DLine['to']
    if (src) {
      const sp = SYM[src.sym].ports.map((_, i) => portXY(src, i))
      const target = dst ? { x: dst.x, y: dst.y + SYM[dst.sym].h / 2 } : { x: src.x + 400, y: src.y }
      // prefer a port on the right for outlets; spread outlets over the available ports
      const right = sp.map((p, i) => ({ p, i })).filter((o) => o.p.x >= src.x + SYM[src.sym].w / 2 || sp.length === 1)
      const pick = right.length ? right[Math.min(s.from!.port, right.length - 1)].i : near(sp, target)
      a = sp[pick]; from = { item: src.id, port: pick }
    } else {
      // external feed stream without a feed unit: start from an off-page connector on the left
      const t = itemOf[s.to!]
      const conn: DItem = { id: dId('i'), sym: 'offpage', rot: 0, x: Math.max(FRAME + 10, t.x - 180), y: t.y - 30 - 26 * lines.filter((l) => l.to?.item === t.id).length, tag: s.name.slice(0, 16) }
      items.push(conn)
      a = portXY(conn, 1); from = { item: conn.id, port: 1 }
    }
    if (dst) {
      const dp = SYM[dst.sym].ports.map((_, i) => portXY(dst, i))
      const left = dp.map((p, i) => ({ p, i })).filter((o) => o.p.x <= dst.x + SYM[dst.sym].w / 2)
      const pick = (left.length ? left : dp.map((p, i) => ({ p, i })))[0].i
      b = dp[pick]; to = { item: dst.id, port: pick }
    } else {
      const conn: DItem = { id: dId('i'), sym: 'offpage', rot: 0, x: a.x + 140, y: a.y - 12, tag: s.name.slice(0, 16) }
      items.push(conn)
      b = portXY(conn, 0); to = { item: conn.id, port: 0 }
    }
    lines.push({ id: dId('l'), kind: 'process', pts: routeLine(items, a, from, b, to), from, to, arrow: true })
    n++
    // stream number diamond on the first horizontal run
    const pts = lines[lines.length - 1].pts
    const p0 = pts[0], p1 = pts[1]
    const mx = Math.round((p0.x + p1.x) / 2), my = Math.round((p0.y + p1.y) / 2)
    items.push({ id: dId('i'), sym: 'stream_no', rot: 0, x: mx - 13, y: my - 13 - 16, tag: String(n), link: s.id })
  }
  return { ...d, items, lines }
}

/** P&ID starting point: the PFD's equipment and process lines, without stream numbers, ready for valves and instruments. */
export function pidFromPfd(pfd: Drawing, prev?: Drawing): Drawing {
  const size = prev?.size ?? pfd.size
  const d: Drawing = { ...emptyDrawing('pid'), ...(prev ? { title: prev.title, ...(prev.revs ? { revs: prev.revs } : {}) } : {}), ...(size ? { size } : {}), table: false }
  const keep = pfd.items.filter((i) => i.sym !== 'stream_no')
  const ids = new Set(keep.map((i) => i.id))
  const lines = pfd.lines
    .filter((l) => (!l.from || ids.has(l.from.item)) && (!l.to || ids.has(l.to.item)))
    .map((l) => ({ ...l, id: dId('l'), label: l.label }))
  return { ...d, items: keep.map((i) => ({ ...i })), lines }
}
