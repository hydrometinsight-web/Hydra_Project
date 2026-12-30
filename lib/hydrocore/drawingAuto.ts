// Builds a PFD sheet from a HydroCore flowsheet, and a P&ID starting point from a PFD.
import { EQUIPMENT, UNIT_TYPES, type Flowsheet, type Unit } from './flowsheet'
import { sheetView } from './sheets'
import { SYM, FRAME, TB_H, dId, docFrom, type DrawingDoc, emptyDrawing, nextTag, portXY, routeLine, type DItem, type DLine, type Drawing, type Pt, sheetDims } from './drawingModel'

/** Which PFD symbol stands for a flowsheet unit. */
export function symbolFor(u: Unit): string {
  const e = u.equip || ''
  const own: Record<string, string> = {
    feeder: 'so_feeder', bagging: 'bin', hammer_mill: 'crusher', grizzly: 'screen', air_classifier: 'cyclone', eddy_current: 'magsep', electrostatic: 'magsep', isr: 'lx_isr', reagent_tank: 'rg_makeup', lime_slaker: 'rg_slaker', floc_plant: 'rg_floc', paste_thickener: 'sp_thickener_paste', tsf: 'pond', belt_press: 'belt_filter',
    acid_retardation: 'ix_column', diffusion_dialysis: 'ix_ed', merrill_crowe: 'px_cementation', cathode_stripping: 'ew_stripper', demin: 'ix_column', daf: 'sp_daf', wet_esp: 'rg_scrubber', gas_cyclone: 'cyclone', esp: 'sp_dust',
    steam_boiler: 'ut_boiler', electric_boiler: 'ut_boiler', waste_heat_boiler: 'ut_whb', steam_turbine: 'ut_turbine', acid_plant: 'ut_acid', oxygen_plant: 'ut_oxygen',
    heap_leach: 'lx_heap', vat_leach: 'lx_vat', ix_carousel: 'ix_carousel', cementation: 'px_cementation', coalescer: 'sx_coalescer', jaw_crusher: 'so_jaw', cone_crusher: 'so_cone', gyratory_crusher: 'so_cone',
    hpgr: 'so_hpgr', regrind_mill: 'so_stirred', roaster: 'so_fluid_bed', candle_filter: 'sp_leaf', polish_filter: 'sp_sand', drum_filter: 'drum_filter',
    pump: 'pump', scrubber_drum: 'mill', shredder: 'crusher', impact_crusher: 'crusher', spiral_classifier: 'sp_classifier', sieve_bend: 'screen', acid_bake: 'lx_acid_bake', spray_dryer: 'so_spray', h2_furnace: 'kiln', smelt_furnace: 'ew_molten',
    agglomerator: 'lx_agglomerator', bioleach: 'lx_bio', flash_vessel: 'lx_flash', centrifuge: 'centrifuge', centrifugal_contactor: 'sx_centrifugal', tricanter: 'sx_crud', carbon_filter: 'sp_sand', ix_column: 'ix_column', rip: 'ix_rip', elution_column: 'ix_elution', cic: 'ix_carbon',
    cooling_crystalliser: 'px_cooling', evaporator: 'px_mvr', ro: 'ix_membrane', nf: 'ix_membrane', electrodialysis: 'ix_ed', evap_pond: 'pond', heat_exchanger: 'hx', heater: 'fired_heater', blower: 'blower', cooling_tower: 'cooling_tower', condenser: 'hx', gas_scrubber: 'rg_scrubber', baghouse: 'sp_dust', column_extract: 'sx_pulsed', spiral: 'sp_spiral', shaking_table: 'sp_table',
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
    case 'ew': case 'er': return 'ew_cell'
    case 'cil': return 'tank_agitated'
    case 'mixer': return 'tank_agitated'
    case 'splitter': return 'node'
    default: return 'tank'
  }
}

/** Ports of a symbol for a unit: where its streams enter, and one port per outlet in the order of the flowsheet. */
type Wire = { in: number[]; out: number[] }
const WIRE: Record<string, Wire> = {
  so_feeder: { in: [0], out: [1] }, lx_isr: { in: [0], out: [1] }, rg_makeup: { in: [1, 0], out: [2] }, rg_slaker: { in: [1, 0], out: [2] }, rg_floc: { in: [1, 0], out: [2] }, sp_thickener_paste: { in: [0], out: [1, 2] }, ew_stripper: { in: [0], out: [1] }, sp_daf: { in: [0], out: [1, 2] },
  ut_boiler: { in: [0], out: [1, 2] }, ut_whb: { in: [0, 1], out: [2, 3, 4] }, ut_turbine: { in: [0], out: [1] }, ut_acid: { in: [0, 4], out: [1, 2, 3] }, ut_oxygen: { in: [0], out: [1, 2] },
  cyclone: { in: [0], out: [1, 2] }, sp_classifier: { in: [0], out: [1, 2] }, screen: { in: [0], out: [2, 1] }, flotation: { in: [0], out: [1, 2] }, sp_spiral: { in: [0], out: [1, 2] }, sp_table: { in: [0], out: [1, 2] }, magsep: { in: [0], out: [1, 2] },
  so_fluid_bed: { in: [0, 2], out: [3, 1] }, kiln: { in: [0], out: [1, 2] }, lx_acid_bake: { in: [0], out: [1, 2] }, so_spray: { in: [0, 1], out: [3, 2] }, ew_molten: { in: [0], out: [2, 1] },
  lx_bio: { in: [0, 2], out: [1] }, lx_agglomerator: { in: [0, 2], out: [1] }, lx_flash: { in: [0], out: [2, 1] }, thickener: { in: [0], out: [1, 2] },
  filter_press: { in: [0], out: [1, 2] }, belt_filter: { in: [0], out: [1, 2] }, drum_filter: { in: [0], out: [1, 2] }, centrifuge: { in: [0], out: [1, 2] }, sp_leaf: { in: [0], out: [1, 2] }, sp_sand: { in: [0], out: [1, 2] },
  sx_pulsed: { in: [2, 3], out: [0, 1] }, sx_centrifugal: { in: [1, 0], out: [2, 3] }, sx_coalescer: { in: [0], out: [1, 2] }, sx_crud: { in: [0], out: [1, 2, 2] },
  ix_column: { in: [0, 2], out: [3, 1] }, ix_carousel: { in: [0, 1], out: [3, 2] }, ix_rip: { in: [0, 2], out: [3, 1] }, ix_elution: { in: [0, 2], out: [3, 1] },
  crystalliser: { in: [0], out: [1, 2] }, px_mvr: { in: [0], out: [1, 2] }, px_cementation: { in: [0, 2], out: [1, 1] }, px_cooling: { in: [0], out: [1, 1] },
  ew_cell: { in: [0], out: [1, 2, 2] }, ix_membrane: { in: [0], out: [2, 1] }, ix_ed: { in: [0, 1], out: [3, 3, 2] }, cooling_tower: { in: [0], out: [1, 1] }, rg_scrubber: { in: [1, 2], out: [0, 3] }, sp_dust: { in: [0], out: [1, 2] },
}
function wireOf(sym: string, u: Unit | undefined): Wire | undefined {
  // Aqueous comes first in extraction, the loaded organic in scrubbing and stripping
  if (sym === 'mixer_settler') return { in: u?.type === 'sx_extract' ? [1, 0] : [0, 1], out: [2, 3] }
  if (sym === 'tank_agitated') return { in: [0], out: u?.type === 'cil' ? [1, 3] : [1, 2] }
  if (sym === 'ix_ed' && u?.type === 'acidrec') return { in: [0, 1], out: [3, 2] }
  if (sym === 'hx') return { in: [0], out: u?.type === 'condense' ? [3, 1] : [1] }
  return WIRE[sym]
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
export function pfdFromFlowsheet(fs: Flowsheet, prev?: Drawing, more?: { used: DItem[]; no: Record<string, number>; tags: Record<string, { tag: string; to: string }> }): Drawing {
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
    const tag = sym === 'offpage' ? u.name.slice(0, 16) : nextTag([...(more?.used ?? []), ...items], s.prefix || 'EQ')
    const label = EQUIPMENT.find((e) => e.id === u.equip)?.label ?? UNIT_TYPES[u.type].label
    const it: DItem = {
      id: dId('i'), sym, rot: 0, x: Math.round((cx - s.w / 2) / 10) * 10, y: Math.round((cy - s.h / 2) / 10) * 10,
      tag, text: sym === 'offpage' || sym === 'node' ? undefined : u.name !== label ? `${u.name}` : label, link: u.id,
    }
    if (it.text === undefined) delete it.text
    const pair = more?.tags[u.id]
    if (pair) { it.tag = pair.tag; it.toSheet = pair.to; delete it.link }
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
      const w = wireOf(src.sym, fs.units.find((x) => x.id === s.from!.unit))
      const pick = w ? w.out[Math.min(s.from!.port, w.out.length - 1)] : right.length ? right[Math.min(s.from!.port, right.length - 1)].i : near(sp, target)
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
      const w = wireOf(dst.sym, fs.units.find((x) => x.id === s.to)), nth = lines.filter((l) => l.to?.item === dst.id).length
      const pick = w ? w.in[Math.min(nth, w.in.length - 1)] : (left.length ? left : dp.map((p, i) => ({ p, i })))[0].i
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
    items.push({ id: dId('i'), sym: 'stream_no', rot: 0, x: mx - 13, y: my - 13 - 16, tag: String(more?.no[s.id] ?? n), link: s.id })
  }
  return { ...d, items, lines }
}

/** PFD of a flowsheet with sheets: one drawing sheet for each, joined by off-page connectors with the same tag. */
export function pfdDocFromFlowsheet(fs: Flowsheet): DrawingDoc {
  if (!fs.sheets) return docFrom(pfdFromFlowsheet(fs))
  const no = Object.fromEntries(fs.streams.map((s, i) => [s.id, i + 1])), used: DItem[] = []
  const sheets = fs.sheets.filter((s) => fs.units.some((u) => u.sheet === s.id)).map((s) => {
    const v = sheetView(fs, s.id), d = pfdFromFlowsheet(v.fs, undefined, { used, no, tags: Object.fromEntries(Object.entries(v.links).map(([id, l]) => [id, { tag: `${no[l.stream]} ${v.fs.units.find((u) => u.id === id)!.name}`.slice(0, 16), to: l.sheet }])) })
    used.push(...d.items)
    // With many components the stream table would cover the drawing; it can be switched on for each sheet
    return { ...d, ...(fs.components.length > 5 ? { table: false } : {}), id: s.id, name: s.name }
  })
  return sheets.length ? { v: 2, sheets } : docFrom(pfdFromFlowsheet(fs))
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
