// HydroCore drawing model for PFD and P&ID sheets.
// A drawing is a set of placed symbols (items) and polylines (lines) on an A3 landscape sheet,
// with a title block. Symbols follow ISO 10628 / ISA-5.1 conventions in a simplified form.
// No React here: this module is shared by the editor, the PFD generator and the API sanitiser.

export const SHEET_W = 1680 // A3 landscape, 4 units per mm
export const SHEET_H = 1188
export const FRAME = 24 // drawing frame inset
export const TB_W = 400 // title block
export const TB_H = 120

export type DrawingKind = 'pfd' | 'pid'
export type Pt = { x: number; y: number }
export type Rot = 0 | 90 | 180 | 270

export type SymCat = 'Vessels & tanks' | 'Separation' | 'Size reduction & handling' | 'Hydromet units' | 'Pumps & machines' | 'Heat transfer' | 'Valves' | 'Instruments' | 'Fittings' | 'Annotation'

export type SymDef = {
  id: string
  label: string
  cat: SymCat
  w: number
  h: number
  ports: [number, number][]
  prefix?: string // tag prefix used when the symbol is placed, e.g. P for pumps
  pid?: true // only offered on P&IDs
  inside?: true // tag is drawn inside the symbol (instrument bubbles, connectors)
}

const S = (id: string, label: string, cat: SymCat, w: number, h: number, ports: [number, number][], extra: Partial<SymDef> = {}): SymDef => ({ id, label, cat, w, h, ports, ...extra })

export const SYMBOLS: SymDef[] = [
  // Vessels & tanks
  S('tank', 'Open tank', 'Vessels & tanks', 60, 70, [[0, 35], [60, 35], [30, 70], [30, 0]], { prefix: 'TK' }),
  S('tank_agitated', 'Agitated tank (leach / precipitation)', 'Vessels & tanks', 70, 96, [[0, 44], [70, 44], [35, 96], [70, 24]], { prefix: 'TK' }),
  S('vessel_v', 'Vertical vessel', 'Vessels & tanks', 50, 100, [[25, 0], [25, 100], [0, 50], [50, 50]], { prefix: 'V' }),
  S('vessel_h', 'Horizontal vessel', 'Vessels & tanks', 110, 50, [[0, 25], [110, 25], [55, 0], [55, 50]], { prefix: 'V' }),
  S('autoclave', 'Autoclave (multi-compartment)', 'Vessels & tanks', 150, 64, [[0, 40], [150, 40], [75, 64], [130, 0]], { prefix: 'AC' }),
  S('pond', 'Pond', 'Vessels & tanks', 120, 34, [[0, 4], [120, 4], [60, 34]], { prefix: 'PD' }),
  S('stockpile', 'Stockpile', 'Vessels & tanks', 100, 50, [[50, 0], [50, 50], [0, 50], [100, 50]], { prefix: 'SP' }),
  S('bin', 'Bin / silo', 'Vessels & tanks', 50, 80, [[25, 0], [25, 80]], { prefix: 'BN' }),

  // Separation
  S('thickener', 'Thickener / CCD', 'Separation', 120, 60, [[0, 20], [120, 16], [60, 60]], { prefix: 'TH' }),
  S('cyclone', 'Hydrocyclone', 'Separation', 40, 80, [[0, 10], [20, 0], [20, 80]], { prefix: 'CY' }),
  S('screen', 'Vibrating screen', 'Separation', 100, 44, [[0, 8], [100, 30], [50, 44]], { prefix: 'SC' }),
  S('filter_press', 'Filter press', 'Separation', 110, 50, [[0, 25], [110, 25], [55, 50]], { prefix: 'FP' }),
  S('belt_filter', 'Belt filter', 'Separation', 130, 44, [[0, 10], [130, 22], [65, 44]], { prefix: 'FL' }),
  S('flotation', 'Flotation cell', 'Separation', 80, 70, [[0, 40], [80, 14], [40, 70]], { prefix: 'FC' }),
  S('magsep', 'Magnetic separator', 'Separation', 70, 60, [[0, 14], [20, 60], [60, 60]], { prefix: 'MS' }),

  // Size reduction & handling
  S('crusher', 'Crusher', 'Size reduction & handling', 60, 60, [[30, 0], [30, 60]], { prefix: 'CR' }),
  S('mill', 'Grinding mill (SAG / ball)', 'Size reduction & handling', 130, 60, [[0, 30], [130, 30]], { prefix: 'ML' }),
  S('conveyor', 'Belt conveyor', 'Size reduction & handling', 140, 30, [[10, 0], [132, 18]], { prefix: 'CV' }),
  S('kiln', 'Rotary kiln / dryer', 'Size reduction & handling', 150, 44, [[0, 10], [150, 34], [140, 0]], { prefix: 'KL' }),

  // Hydromet units
  S('mixer_settler', 'SX mixer-settler', 'Hydromet units', 150, 56, [[0, 24], [0, 40], [150, 30], [150, 48]], { prefix: 'SX' }),
  S('column', 'Column (IX / SX / scrubber)', 'Hydromet units', 44, 110, [[22, 0], [22, 110], [0, 30], [44, 80]], { prefix: 'C' }),
  S('ew_cell', 'Electrowinning / refining cell', 'Hydromet units', 120, 54, [[0, 20], [120, 20], [60, 54]], { prefix: 'EW' }),
  S('crystalliser', 'Crystalliser', 'Hydromet units', 60, 100, [[0, 30], [60, 30], [30, 100], [30, 0]], { prefix: 'CZ' }),

  // Pumps & machines
  S('pump', 'Centrifugal pump', 'Pumps & machines', 40, 40, [[0, 20], [40, 3]], { prefix: 'P' }),
  S('pump_pd', 'Positive-displacement pump', 'Pumps & machines', 40, 40, [[0, 20], [40, 20]], { prefix: 'P' }),
  S('blower', 'Blower / fan', 'Pumps & machines', 40, 40, [[0, 20], [40, 20]], { prefix: 'B' }),
  S('compressor', 'Compressor', 'Pumps & machines', 44, 40, [[0, 20], [44, 20]], { prefix: 'K' }),
  S('agitator', 'Agitator', 'Pumps & machines', 30, 60, [[15, 0]], { prefix: 'AG' }),

  // Heat transfer
  S('hx', 'Heat exchanger', 'Heat transfer', 50, 50, [[0, 25], [50, 25], [25, 0], [25, 50]], { prefix: 'E' }),
  S('hx_shell', 'Shell & tube exchanger', 'Heat transfer', 120, 44, [[0, 22], [120, 22], [30, 0], [90, 44]], { prefix: 'E' }),
  S('plate_hx', 'Plate exchanger', 'Heat transfer', 40, 70, [[0, 10], [0, 60], [40, 10], [40, 60]], { prefix: 'E' }),

  // Valves
  S('v_gate', 'Gate valve', 'Valves', 30, 16, [[0, 8], [30, 8]], { pid: true }),
  S('v_globe', 'Globe valve', 'Valves', 30, 16, [[0, 8], [30, 8]], { pid: true }),
  S('v_ball', 'Ball valve', 'Valves', 30, 16, [[0, 8], [30, 8]], { pid: true }),
  S('v_butterfly', 'Butterfly valve', 'Valves', 30, 20, [[0, 10], [30, 10]], { pid: true }),
  S('v_check', 'Check valve', 'Valves', 30, 16, [[0, 8], [30, 8]], { pid: true }),
  S('v_plug', 'Plug valve', 'Valves', 30, 16, [[0, 8], [30, 8]], { pid: true }),
  S('v_3way', 'Three-way valve', 'Valves', 30, 26, [[0, 8], [30, 8], [15, 26]], { pid: true }),
  S('v_control', 'Control valve (diaphragm)', 'Valves', 30, 40, [[0, 32], [30, 32], [15, 4]], { pid: true, prefix: 'FV' }),
  S('v_relief', 'Relief valve (PSV)', 'Valves', 34, 36, [[12, 36], [34, 22]], { pid: true, prefix: 'PSV' }),

  // Instruments (ISA-5.1)
  S('i_field', 'Instrument, field mounted', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'FI' }),
  S('i_panel', 'Instrument, control room', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'FIC' }),
  S('i_dcs', 'DCS function (shared display)', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'FIC' }),
  S('i_plc', 'PLC / logic function', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'US' }),
  S('orifice', 'Orifice plate', 'Instruments', 20, 30, [[0, 15], [20, 15]], { pid: true, prefix: 'FE' }),
  S('rotameter', 'Variable-area flowmeter', 'Instruments', 24, 36, [[12, 0], [12, 36]], { pid: true, prefix: 'FI' }),

  // Fittings
  S('reducer', 'Reducer', 'Fittings', 20, 20, [[0, 10], [20, 10]], { pid: true }),
  S('strainer', 'Y-strainer', 'Fittings', 30, 26, [[0, 6], [30, 6]], { pid: true }),
  S('blind', 'Spectacle blind', 'Fittings', 14, 34, [[7, 0], [7, 34]], { pid: true }),
  S('node', 'Junction / tee', 'Fittings', 10, 10, [[5, 5]]),

  // Annotation
  S('offpage', 'Off-page connector', 'Annotation', 76, 24, [[0, 12], [76, 12]], { inside: true }),
  S('stream_no', 'Stream number', 'Annotation', 26, 26, [[13, 13]], { inside: true }),
  S('text', 'Text note', 'Annotation', 120, 20, []),
]

export const SYM: Record<string, SymDef> = Object.fromEntries(SYMBOLS.map((s) => [s.id, s]))
export const SYM_CATS: SymCat[] = ['Vessels & tanks', 'Separation', 'Size reduction & handling', 'Hydromet units', 'Pumps & machines', 'Heat transfer', 'Valves', 'Instruments', 'Fittings', 'Annotation']

export type LineKind = 'process' | 'secondary' | 'utility' | 'signal' | 'pneumatic' | 'data' | 'capillary'
export const LINE_KINDS: { id: LineKind; label: string; pid?: true }[] = [
  { id: 'process', label: 'Main process line' },
  { id: 'secondary', label: 'Secondary process line' },
  { id: 'utility', label: 'Utility (water, air, steam)' },
  { id: 'signal', label: 'Electric signal', pid: true },
  { id: 'pneumatic', label: 'Pneumatic signal', pid: true },
  { id: 'data', label: 'Data link (DCS / software)', pid: true },
  { id: 'capillary', label: 'Capillary tube', pid: true },
]

/** `toSheet`: for off-page connectors, the id of the sheet the flow continues on (paired by the same tag). */
export type DItem = { id: string; sym: string; x: number; y: number; rot: Rot; tag: string; text?: string; link?: string; toSheet?: string }
export type DLine = { id: string; kind: LineKind; pts: Pt[]; from?: { item: string; port: number }; to?: { item: string; port: number }; label?: string; arrow?: boolean }
export type TitleBlock = { title: string; number: string; rev: string; date: string; drawn: string; checked: string; client: string }
export type Drawing = { v: 1; items: DItem[]; lines: DLine[]; title: TitleBlock; table?: boolean }

export const emptyTitle = (kind: DrawingKind): TitleBlock => ({
  title: kind === 'pfd' ? 'Process flow diagram' : 'Piping and instrumentation diagram',
  number: kind === 'pfd' ? 'PFD-001' : 'PID-001', rev: 'A', date: '', drawn: '', checked: '', client: '',
})
export const emptyDrawing = (kind: DrawingKind): Drawing => ({ v: 1, items: [], lines: [], title: emptyTitle(kind), table: kind === 'pfd' })

/** A drawing can hold several sheets (process areas), linked by off-page connectors. */
export type Sheet = Drawing & { id: string; name: string }
export type DrawingDoc = { v: 2; sheets: Sheet[] }
export const MAX_SHEETS = 12
export const emptyDoc = (kind: DrawingKind): DrawingDoc => ({ v: 2, sheets: [{ ...emptyDrawing(kind), id: 's1', name: 'Sheet 1' }] })
export const docFrom = (d: Drawing, name = 'Sheet 1'): DrawingDoc => ({ v: 2, sheets: [{ ...d, id: 's1', name }] })
/** Next drawing number for a new sheet: PID-001 -> PID-002. */
export function nextNumber(n: string, used: string[]) {
  const m = n.match(/^(.*?)(\d+)$/)
  if (!m) return `${n}-2`
  for (let k = Number(m[2]) + 1; k < 10000; k++) {
    const c = m[1] + String(k).padStart(m[2].length, '0')
    if (!used.includes(c)) return c
  }
  return n
}

export const dId = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`

/** Port position in sheet coordinates, after the item's rotation about its centre. */
export function portXY(it: DItem, i: number): Pt {
  const s = SYM[it.sym]
  const p = s?.ports[i]
  if (!s || !p) return { x: it.x, y: it.y }
  return rotPt(it, p[0], p[1])
}
export function rotPt(it: DItem, px: number, py: number): Pt {
  const s = SYM[it.sym]
  const cx = s.w / 2, cy = s.h / 2
  const dx = px - cx, dy = py - cy
  const [rx, ry] = it.rot === 90 ? [-dy, dx] : it.rot === 180 ? [-dx, -dy] : it.rot === 270 ? [dy, -dx] : [dx, dy]
  return { x: Math.round(it.x + cx + rx), y: Math.round(it.y + cy + ry) }
}
/** Axis-aligned box of an item after rotation. */
export function itemBox(it: DItem) {
  const s = SYM[it.sym]
  const swap = it.rot === 90 || it.rot === 270
  const w = swap ? s.h : s.w, h = swap ? s.w : s.h
  const cx = it.x + s.w / 2, cy = it.y + s.h / 2
  return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy }
}

/** Next free tag for a prefix, e.g. P-101, P-102. */
export function nextTag(items: DItem[], prefix: string) {
  const used = new Set(items.map((i) => i.tag))
  for (let n = 101; n < 1000; n++) if (!used.has(`${prefix}-${n}`)) return `${prefix}-${n}`
  return `${prefix}-999`
}

// ---------- sanitising (API and load) ----------
const str = (v: unknown, n: number, d = '') => (typeof v === 'string' ? v.slice(0, n) : d)
const num = (v: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)))
const ROTS: Rot[] = [0, 90, 180, 270]
const KINDS = new Set(LINE_KINDS.map((k) => k.id))

export function sanitizeDrawing(raw: unknown, kind: DrawingKind): Drawing | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const items: DItem[] = (Array.isArray(r.items) ? r.items : []).slice(0, 400).flatMap((i0) => {
    const i = i0 as Record<string, unknown>
    const sym = str(i.sym, 30)
    if (!SYM[sym]) return []
    const rot = ROTS.includes(Number(i.rot) as Rot) ? (Number(i.rot) as Rot) : 0
    return [{
      id: str(i.id, 40) || dId('i'), sym, rot,
      x: num(i.x, -200, SHEET_W + 200), y: num(i.y, -200, SHEET_H + 200),
      tag: str(i.tag, 40),
      ...(typeof i.text === 'string' && i.text ? { text: str(i.text, 300) } : {}),
      ...(typeof i.link === 'string' && i.link ? { link: str(i.link, 40) } : {}),
      ...(sym === 'offpage' && typeof i.toSheet === 'string' && i.toSheet ? { toSheet: str(i.toSheet, 40) } : {}),
    }]
  })
  const ids = new Set(items.map((i) => i.id))
  const end = (e: unknown) => {
    const o = e as { item?: unknown; port?: unknown } | undefined
    return o && typeof o.item === 'string' && ids.has(o.item) ? { item: o.item, port: num(o.port, 0, 9) } : undefined
  }
  const lines: DLine[] = (Array.isArray(r.lines) ? r.lines : []).slice(0, 600).flatMap((l0) => {
    const l = l0 as Record<string, unknown>
    const pts = (Array.isArray(l.pts) ? l.pts : []).slice(0, 40).map((p0) => {
      const p = p0 as Record<string, unknown>
      return { x: num(p.x, -200, SHEET_W + 200), y: num(p.y, -200, SHEET_H + 200) }
    })
    if (pts.length < 2) return []
    const from = end(l.from), to = end(l.to)
    return [{
      id: str(l.id, 40) || dId('l'), kind: (KINDS.has(l.kind as LineKind) ? l.kind : 'process') as LineKind, pts,
      ...(from ? { from } : {}), ...(to ? { to } : {}),
      ...(typeof l.label === 'string' && l.label ? { label: str(l.label, 60) } : {}),
      ...(l.arrow ? { arrow: true } : {}),
    }]
  })
  const t = (r.title || {}) as Record<string, unknown>
  const d = emptyTitle(kind)
  const title: TitleBlock = {
    title: str(t.title, 80, d.title), number: str(t.number, 30, d.number), rev: str(t.rev, 6, d.rev), date: str(t.date, 20),
    drawn: str(t.drawn, 40), checked: str(t.checked, 40), client: str(t.client, 60),
  }
  return { v: 1, items, lines, title, ...(r.table !== undefined ? { table: !!r.table } : { table: kind === 'pfd' }) }
}

/** Accepts a stored v2 document or an older single-sheet drawing. */
export function sanitizeDoc(raw: unknown, kind: DrawingKind): DrawingDoc | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.sheets)) {
    const d = sanitizeDrawing(raw, kind)
    return d ? docFrom(d) : undefined
  }
  const seen = new Set<string>()
  const sheets: Sheet[] = r.sheets.slice(0, MAX_SHEETS).flatMap((s0, i) => {
    const s = (s0 || {}) as Record<string, unknown>
    const d = sanitizeDrawing(s, kind)
    if (!d) return []
    let id = str(s.id, 40) || `s${i + 1}`
    if (seen.has(id)) id = dId('s')
    seen.add(id)
    return [{ ...d, id, name: str(s.name, 40).trim() || `Sheet ${i + 1}` }]
  })
  if (!sheets.length) return undefined
  // Drop connector links to sheets that no longer exist, or to the connector's own sheet
  for (const sh of sheets) sh.items = sh.items.map((it) => (it.toSheet && (!seen.has(it.toSheet) || it.toSheet === sh.id) ? { ...it, toSheet: undefined } : it))
    .map((it) => { if (it.toSheet === undefined) delete it.toSheet; return it })
  return { v: 2, sheets }
}

export function sanitizeDrawings(raw: unknown): { pfd?: Drawing; pid?: Drawing } | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const pfd = sanitizeDrawing(r.pfd, 'pfd')
  const pid = sanitizeDrawing(r.pid, 'pid')
  if (!pfd && !pid) return undefined
  return { ...(pfd ? { pfd } : {}), ...(pid ? { pid } : {}) }
}
