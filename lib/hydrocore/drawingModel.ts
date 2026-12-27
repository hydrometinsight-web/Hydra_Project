// HydroCore drawing model for PFD and P&ID sheets.
// A drawing is a set of placed symbols (items) and polylines (lines) on an A3 landscape sheet,
// with a title block. Symbols follow ISO 10628 / ISA-5.1 conventions in a simplified form.
// No React here: this module is shared by the editor, the PFD generator and the API sanitiser.

export const SHEET_W = 1680 // A3 landscape, 4 units per mm
export const SHEET_H = 1188
export type PaperSize = 'A4' | 'A3' | 'A2' | 'A1'
/** Landscape sheets, 4 units per mm. */
export const PAPERS: Record<PaperSize, { w: number; h: number; mm: [number, number] }> = {
  A4: { w: 1188, h: 840, mm: [297, 210] }, A3: { w: SHEET_W, h: SHEET_H, mm: [420, 297] },
  A2: { w: 2376, h: 1680, mm: [594, 420] }, A1: { w: 3364, h: 2376, mm: [841, 594] },
}
export const sheetDims = (d?: { size?: PaperSize }) => PAPERS[d?.size ?? 'A3']
export const FRAME = 24 // drawing frame inset
export const TB_W = 400 // title block
export const TB_H = 120

export type DrawingKind = 'pfd' | 'pid'
import { HYDROMET, MORE_EQUIPMENT, type Art } from './symbolLib'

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
  shapes?: Shape[] // drawn by the user in the symbol editor
  portNames?: string[]
  sub?: string // heading inside the group
  art?: Art // path data; the older symbols are drawn in Symbols.tsx
}

/** Line work of a user's own symbol, in the symbol's local units. */
type ShapeStyle = { dash?: true; fill?: 'paper' | 'ink'; thin?: true }
export type Shape = ShapeStyle & (
  | { t: 'poly'; pts: Pt[]; closed?: true }
  | { t: 'curve'; pts: [Pt, Pt, Pt] } // start, control, end
  | { t: 'rect' | 'ellipse'; x: number; y: number; w: number; h: number }
  | { t: 'text'; x: number; y: number; text: string; size: number }
)
export type CustomSym = { id: string; label: string; cat: SymCat; w: number; h: number; ports: [number, number][]; portNames: string[]; prefix?: string; shapes: Shape[] }

const S = (id: string, label: string, cat: SymCat, w: number, h: number, ports: [number, number][], extra: Partial<SymDef> = {}): SymDef => ({ id, label, cat, w, h, ports, ...extra })

const BASE: SymDef[] = [
  // Vessels & tanks
  S('tank', 'Open tank', 'Vessels & tanks', 60, 70, [[0, 35], [60, 35], [30, 70], [30, 0]], { prefix: 'TK' }),
  S('tank_agitated', 'Agitated tank (leach / precipitation)', 'Vessels & tanks', 70, 96, [[0, 44], [70, 44], [35, 96], [70, 24]], { prefix: 'TK' }),
  S('vessel_v', 'Vertical vessel', 'Vessels & tanks', 50, 100, [[25, 0], [25, 100], [0, 50], [50, 50]], { prefix: 'V' }),
  S('vessel_h', 'Horizontal vessel', 'Vessels & tanks', 110, 50, [[0, 25], [110, 25], [55, 0], [55, 50]], { prefix: 'V' }),
  S('autoclave', 'Autoclave (multi-compartment)', 'Vessels & tanks', 150, 64, [[0, 40], [150, 40], [75, 64], [130, 0]], { prefix: 'AC' }),
  S('pond', 'Pond', 'Vessels & tanks', 120, 34, [[0, 4], [120, 4], [60, 34]], { prefix: 'PD' }),
  S('stockpile', 'Stockpile', 'Vessels & tanks', 100, 50, [[50, 0], [50, 50], [0, 50], [100, 50]], { prefix: 'SP' }),
  S('bin', 'Bin / silo', 'Vessels & tanks', 50, 80, [[25, 0], [25, 80]], { prefix: 'BN' }),
  S('reactor_jacketed', 'Jacketed reactor', 'Vessels & tanks', 70, 100, [[35, 0], [35, 100], [0, 70], [70, 30]], { prefix: 'R' }),
  S('tank_cone', 'Cone-bottom tank', 'Vessels & tanks', 60, 90, [[30, 0], [30, 90], [0, 20], [60, 20]], { prefix: 'TK' }),
  S('sphere', 'Spherical vessel', 'Vessels & tanks', 60, 70, [[30, 0], [30, 70]], { prefix: 'V' }),

  // Separation
  S('thickener', 'Thickener / CCD', 'Separation', 120, 60, [[0, 20], [120, 16], [60, 60]], { prefix: 'TH' }),
  S('cyclone', 'Hydrocyclone', 'Separation', 40, 80, [[0, 10], [20, 0], [20, 80]], { prefix: 'CY' }),
  S('screen', 'Vibrating screen', 'Separation', 100, 44, [[0, 8], [100, 30], [50, 44]], { prefix: 'SC' }),
  S('filter_press', 'Filter press', 'Separation', 110, 50, [[0, 25], [110, 25], [55, 50]], { prefix: 'FP' }),
  S('belt_filter', 'Belt filter', 'Separation', 130, 44, [[0, 10], [130, 22], [65, 44]], { prefix: 'FL' }),
  S('flotation', 'Flotation cell', 'Separation', 80, 70, [[0, 40], [80, 14], [40, 70]], { prefix: 'FC' }),
  S('magsep', 'Magnetic separator', 'Separation', 70, 60, [[0, 14], [20, 60], [60, 60]], { prefix: 'MS' }),
  S('centrifuge', 'Centrifuge / decanter', 'Separation', 110, 50, [[0, 25], [110, 18], [55, 50]], { prefix: 'CF' }),
  S('drum_filter', 'Rotary drum vacuum filter', 'Separation', 90, 64, [[0, 40], [90, 20], [45, 64]], { prefix: 'FL' }),
  S('cartridge_filter', 'Cartridge / bag filter', 'Separation', 40, 76, [[0, 20], [40, 56], [20, 76]], { prefix: 'F' }),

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
  S('pump_diaphragm', 'Diaphragm pump', 'Pumps & machines', 40, 40, [[0, 20], [40, 20]], { prefix: 'P' }),
  S('pump_peristaltic', 'Peristaltic (hose) pump', 'Pumps & machines', 40, 40, [[0, 30], [40, 30]], { prefix: 'P' }),
  S('pump_vacuum', 'Vacuum pump', 'Pumps & machines', 40, 40, [[0, 20], [40, 20]], { prefix: 'P' }),
  S('static_mixer', 'Static mixer', 'Pumps & machines', 60, 20, [[0, 10], [60, 10]], { prefix: 'MX' }),
  S('ejector', 'Ejector / eductor', 'Pumps & machines', 70, 30, [[0, 15], [70, 15], [24, 0]], { prefix: 'EJ' }),

  // Heat transfer
  S('hx', 'Heat exchanger', 'Heat transfer', 50, 50, [[0, 25], [50, 25], [25, 0], [25, 50]], { prefix: 'E' }),
  S('hx_shell', 'Shell & tube exchanger', 'Heat transfer', 120, 44, [[0, 22], [120, 22], [30, 0], [90, 44]], { prefix: 'E' }),
  S('plate_hx', 'Plate exchanger', 'Heat transfer', 40, 70, [[0, 10], [0, 60], [40, 10], [40, 60]], { prefix: 'E' }),
  S('air_cooler', 'Air cooler (fin-fan)', 'Heat transfer', 100, 44, [[0, 34], [100, 34]], { prefix: 'E' }),
  S('heater_electric', 'Electric heater', 'Heat transfer', 50, 50, [[0, 25], [50, 25]], { prefix: 'EH' }),
  S('fired_heater', 'Fired heater / furnace', 'Heat transfer', 70, 100, [[0, 80], [70, 40], [35, 0]], { prefix: 'H' }),
  S('cooling_tower', 'Cooling tower', 'Heat transfer', 80, 90, [[0, 30], [80, 80]], { prefix: 'CT' }),
  S('coil', 'Heating / cooling coil', 'Heat transfer', 50, 30, [[0, 6], [50, 6]], { prefix: 'E' }),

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
  S('v_diaphragm', 'Diaphragm valve', 'Valves', 30, 24, [[0, 16], [30, 16]], { pid: true }),
  S('v_pinch', 'Pinch valve', 'Valves', 30, 16, [[0, 8], [30, 8]], { pid: true }),
  S('v_knife', 'Knife gate valve', 'Valves', 30, 28, [[0, 20], [30, 20]], { pid: true }),
  S('v_needle', 'Needle valve', 'Valves', 30, 26, [[0, 18], [30, 18]], { pid: true }),
  S('v_angle', 'Angle valve', 'Valves', 24, 24, [[0, 8], [16, 24]], { pid: true }),
  S('v_solenoid', 'Solenoid valve', 'Valves', 30, 40, [[0, 32], [30, 32]], { pid: true, prefix: 'XV' }),
  S('v_motor', 'Motor-operated valve', 'Valves', 30, 42, [[0, 34], [30, 34]], { pid: true, prefix: 'MOV' }),
  S('rupture_disc', 'Rupture disc', 'Valves', 24, 30, [[12, 30], [12, 0]], { pid: true, prefix: 'PSE' }),

  // Instruments (ISA-5.1)
  S('i_field', 'Instrument, field mounted', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'FI' }),
  S('i_panel', 'Instrument, control room', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'FIC' }),
  S('i_dcs', 'DCS function (shared display)', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'FIC' }),
  S('i_aux', 'Instrument, local panel', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'PI' }),
  S('i_plc', 'PLC / logic function', 'Instruments', 36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]], { pid: true, inside: true, prefix: 'US' }),
  S('orifice', 'Orifice plate', 'Instruments', 20, 30, [[0, 15], [20, 15]], { pid: true, prefix: 'FE' }),
  S('rotameter', 'Variable-area flowmeter', 'Instruments', 24, 36, [[12, 0], [12, 36]], { pid: true, prefix: 'FI' }),
  S('magmeter', 'Magnetic flowmeter', 'Instruments', 36, 24, [[0, 12], [36, 12]], { pid: true, prefix: 'FE' }),
  S('coriolis', 'Coriolis flowmeter', 'Instruments', 36, 30, [[0, 24], [36, 24]], { pid: true, prefix: 'FE' }),
  S('ultrasonic', 'Ultrasonic / radar level', 'Instruments', 30, 30, [[15, 30]], { pid: true, prefix: 'LE' }),
  S('thermowell', 'Thermowell / temperature element', 'Instruments', 16, 34, [[8, 0]], { pid: true, prefix: 'TE' }),
  S('level_gauge', 'Level gauge glass', 'Instruments', 20, 64, [[10, 0], [10, 64]], { pid: true, prefix: 'LG' }),
  S('sample_point', 'Sample point', 'Instruments', 24, 30, [[12, 0]], { pid: true, prefix: 'SC' }),

  // Fittings
  S('reducer', 'Reducer', 'Fittings', 20, 20, [[0, 10], [20, 10]], { pid: true }),
  S('strainer', 'Y-strainer', 'Fittings', 30, 26, [[0, 6], [30, 6]], { pid: true }),
  S('blind', 'Spectacle blind', 'Fittings', 14, 34, [[7, 0], [7, 34]], { pid: true }),
  S('flange', 'Flange pair', 'Fittings', 12, 26, [[0, 13], [12, 13]], { pid: true }),
  S('hose', 'Flexible hose / expansion joint', 'Fittings', 34, 16, [[0, 8], [34, 8]], { pid: true }),
  S('vent', 'Vent', 'Fittings', 24, 30, [[12, 30]], { pid: true }),
  S('drain', 'Drain / funnel', 'Fittings', 24, 30, [[12, 0]], { pid: true }),
  S('spray', 'Spray nozzle', 'Fittings', 30, 30, [[15, 0]], { pid: true }),
  S('flame_arrestor', 'Flame arrestor', 'Fittings', 30, 20, [[0, 10], [30, 10]], { pid: true }),
  S('steam_trap', 'Steam trap', 'Fittings', 24, 24, [[0, 12], [24, 12]], { pid: true }),
  S('node', 'Junction / tee', 'Fittings', 10, 10, [[5, 5]]),

  // Annotation
  S('offpage', 'Off-page connector', 'Annotation', 76, 24, [[0, 12], [76, 12]], { inside: true }),
  S('stream_no', 'Stream number', 'Annotation', 26, 26, [[13, 13]], { inside: true }),
  S('text', 'Text note', 'Annotation', 120, 20, []),
  S('autotable', 'Table from the drawing', 'Annotation', 240, 40, []),
]

// The first symbols of the hydromet group, with the heading and nozzle names they now belong to
const GIVEN: Record<string, Partial<SymDef>> = {
  mixer_settler: { sub: 'Solvent extraction', portNames: ['Organic in', 'Aqueous in', 'Organic out', 'Aqueous out'] },
  column: { sub: 'Ion exchange and membranes' }, ew_cell: { sub: 'Electrowinning' }, crystalliser: { sub: 'Precipitation and crystallisation' },
}
export const HYDRO_SUBS = ['Solvent extraction', 'Leaching', 'Ion exchange and membranes', 'Precipitation and crystallisation', 'Electrowinning', 'Reagents and gas cleaning']
export const SYMBOLS: SymDef[] = [...BASE.map((s) => (GIVEN[s.id] ? { ...s, ...GIVEN[s.id] } : s)), ...HYDROMET, ...MORE_EQUIPMENT]
export const SYM: Record<string, SymDef> = Object.fromEntries(SYMBOLS.map((s) => [s.id, s]))
export const SYM_CATS: SymCat[] = ['Hydromet units', 'Vessels & tanks', 'Separation', 'Size reduction & handling', 'Pumps & machines', 'Heat transfer', 'Valves', 'Instruments', 'Fittings', 'Annotation']

/** Makes the user's own symbols known to this browser tab. Never called on the server, where users share the process. */
export function registerCustom(list: CustomSym[] | undefined) { for (const c of list ?? []) SYM[c.id] = { ...c } }
export const isCustomId = (id: string) => /^c_[a-z0-9]{4,20}$/.test(id)

/** Palette tab labels and the standard each group is drawn after (simplified). */
export const CAT_TAB: Record<SymCat, { short: string; std: string }> = {
  'Vessels & tanks': { short: 'Vessels', std: 'ISO 10628-2 · vessels, tanks, columns' },
  'Separation': { short: 'Separation', std: 'ISO 10628-2 · filters, centrifuges, separators; mineral-processing units after common industry practice' },
  'Size reduction & handling': { short: 'Solids', std: 'ISO 10628-2 · size reduction and conveying; mills and kilns after common industry practice' },
  'Hydromet units': { short: 'Hydromet', std: 'Hydrometallurgy units drawn after common industry practice, in ISO 10628 line style' },
  'Pumps & machines': { short: 'Pumps', std: 'ISO 10628-2 · pumps, compressors, fans, mixers' },
  'Heat transfer': { short: 'Heat', std: 'ISO 10628-2 · heat exchangers, heaters, cooling towers' },
  'Valves': { short: 'Valves', std: 'ISO 10628-2 and ANSI/ISA-5.1 · valve bodies and actuators' },
  'Instruments': { short: 'Instruments', std: 'ANSI/ISA-5.1 · instrument bubbles and identification letters; primary elements' },
  'Fittings': { short: 'Fittings', std: 'ISO 10628-2 · piping fittings and specials' },
  'Annotation': { short: 'Notes', std: 'Drawing practice (ISO 10628-1): connectors, stream numbers, notes' },
}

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
/** Data shown in the equipment, valve and instrument lists. */
export const PROP_KEYS = ['size', 'capacity', 'material', 'conditions', 'service', 'remark', 'setpoint', 'cause', 'action', 'flow', 'solids', 'temp', 'comps'] as const
export type PropKey = (typeof PROP_KEYS)[number]
export type Props = Partial<Record<PropKey, string>>
/** Parts of a line number: 100-PL-1001-SS316-H */
export type LineNo = { dn: string; fluid: string; seq: string; mat: string; ins: string }
export const lineNoText = (n: LineNo) => [n.dn, n.fluid, n.seq, n.mat, n.ins].filter(Boolean).join('-')

export type DItem = { id: string; sym: string; x: number; y: number; rot: Rot; tag: string; text?: string; link?: string; toSheet?: string; mirror?: true; g?: string; props?: Props
  /** Size on the sheet as a factor of the symbol's own width and height; left out when 1. */
  sx?: number; sy?: number
  /** Place of the tag, as an offset from its normal position; left out when the tag places itself. */
  tx?: number; ty?: number
  /** Connector at the battery limit: the flow comes from or goes to something outside these drawings. */
  ext?: true
  /** What a table shows, and whether it covers this sheet or all sheets. */
  tbl?: Tbl }
export const LIST_SRC = ['equipment', 'streams', 'lines', 'valves', 'instruments', 'interlocks', 'holds'] as const
/** Parts of a legend: what the drawing uses, on all its sheets */
export const LEGEND_SRC = ['symbols', 'bubbles', 'linetypes', 'letters', 'fluids', 'materials', 'sheets'] as const
export const TABLE_SRC = [...LIST_SRC, ...LEGEND_SRC] as const
export const isLegend = (s: string) => (LEGEND_SRC as readonly string[]).includes(s)
/** list: plain columns instead of a table, `per` rows in each. names: the user's own wording for a code */
export type Tbl = { src: TableSrc; all?: true; list?: true; per?: number; names?: Record<string, string> }
export type TableSrc = (typeof TABLE_SRC)[number]
/** End of a line: a nozzle by number, or a free place on the symbol as a fraction of its own width and height. */
export type LineEnd = { item: string; port: number; u?: number; v?: number }
export type MarkType = 'line' | 'arrow' | 'rect' | 'ellipse' | 'cloud' | 'pen' | 'delta'
export type MarkColor = 'ink' | 'red' | 'blue'
/** Free drawing and revision marks on top of the sheet. Shapes use two corner points, a pen stroke uses many. */
export type DMark = { id: string; t: MarkType; pts: Pt[]; color: MarkColor; dash?: true; text?: string; g?: string }
export type Revision = { rev: string; date: string; text: string; by: string; chk: string; app: string }
export const MAX_REVS = 8
export type DLine = { id: string; kind: LineKind; pts: Pt[]; from?: LineEnd; to?: LineEnd; label?: string; /** Place of the label, as an offset from where it would go by itself. */ lx?: number; ly?: number; arrow?: boolean; no?: LineNo; g?: string }
export type TitleBlock = { title: string; number: string; rev: string; date: string; drawn: string; checked: string; client: string }
export type Drawing = { v: 1; items: DItem[]; lines: DLine[]; title: TitleBlock; table?: boolean; marks?: DMark[]; revs?: Revision[]; size?: PaperSize }

export const emptyTitle = (kind: DrawingKind): TitleBlock => ({
  title: kind === 'pfd' ? 'Process flow diagram' : 'Piping and instrumentation diagram',
  number: kind === 'pfd' ? 'PFD-001' : 'PID-001', rev: 'A', date: '', drawn: '', checked: '', client: '',
})
export const emptyDrawing = (kind: DrawingKind): Drawing => ({ v: 1, items: [], lines: [], title: emptyTitle(kind), table: kind === 'pfd' })

/** A drawing can hold several sheets (process areas), linked by off-page connectors. */
export type Sheet = Drawing & { id: string; name: string }
/** `customs` holds the user symbols this drawing uses, so it stays complete when the library changes. */
export type DrawingDoc = { v: 2; sheets: Sheet[]; customs?: CustomSym[]; logo?: string }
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

// ---------- size on the sheet ----------
export const MIN_SIZE = 0.5, MAX_SIZE = 4
export const clampSize = (k: number) => Math.round(Math.max(MIN_SIZE, Math.min(MAX_SIZE, k)) * 1000) / 1000
/** Notes and junction dots have no size of their own. */
export const canSize = (sym: string) => sym !== 'text' && sym !== 'autotable' && sym !== 'node' && !!SYM[sym]
/** Equipment may be stretched; valves, instruments and other standard signs keep their proportions. */
export const canStretch = (sym: string) => canSize(sym) && !['Valves', 'Instruments', 'Fittings', 'Annotation'].includes(SYM[sym].cat)
/** Width and height of an item before rotation. */
/** Tables are as large as their content. The editor keeps the current sizes here. */
export const TABLE_BOX = new Map<string, { w: number; h: number }>()
export const dims = (it: DItem) => (it.sym === 'autotable' && TABLE_BOX.get(it.id)) || ({ w: SYM[it.sym].w * (it.sx ?? 1), h: SYM[it.sym].h * (it.sy ?? 1) })
/** The item with another size, around a fixed centre (its own when none is given). */
export function sized(it: DItem, sx: number, sy: number, centre?: Pt): DItem {
  if (!canSize(it.sym)) return it
  const b = itemBox(it), c = centre ?? { x: b.cx, y: b.cy }, { sx: _x, sy: _y, ...r } = it
  let kx = clampSize(sx), ky = clampSize(sy)
  if (!canStretch(it.sym)) kx = ky = Math.min(kx, ky)
  const s = SYM[it.sym]
  return { ...r, x: Math.round(c.x - (s.w * kx) / 2), y: Math.round(c.y - (s.h * ky) / 2), ...(kx !== 1 ? { sx: kx } : {}), ...(ky !== 1 ? { sy: ky } : {}) }
}

/** Port position in sheet coordinates, after the item's rotation about its centre. */
export function portXY(it: DItem, i: number): Pt {
  const s = SYM[it.sym]
  const p = s?.ports[i]
  if (!s || !p) return { x: it.x, y: it.y }
  return rotPt(it, p[0], p[1])
}
export function rotPt(it: DItem, px: number, py: number): Pt {
  const { w, h } = dims(it)
  const cx = w / 2, cy = h / 2
  const dx = (px * (it.sx ?? 1) - cx) * (it.mirror ? -1 : 1), dy = py * (it.sy ?? 1) - cy
  const [rx, ry] = it.rot === 90 ? [-dy, dx] : it.rot === 180 ? [-dx, -dy] : it.rot === 270 ? [dy, -dx] : [dx, dy]
  return { x: Math.round(it.x + cx + rx), y: Math.round(it.y + cy + ry) }
}
/** The other way round: a point on the sheet as a fraction of the symbol's own width and height. */
export function relAt(it: DItem, q: Pt): { u: number; v: number } {
  const { w, h } = dims(it), rx = q.x - it.x - w / 2, ry = q.y - it.y - h / 2
  const [dx, dy] = it.rot === 90 ? [ry, -rx] : it.rot === 180 ? [-rx, -ry] : it.rot === 270 ? [-ry, rx] : [rx, ry], f = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 10000) / 10000
  return { u: f((dx * (it.mirror ? -1 : 1) + w / 2) / w), v: f((dy + h / 2) / h) }
}
/** Outward direction of a port: the side of the symbol box it sits on, after rotation. */
export function portDir(it: DItem, i: number): Pt {
  const s = SYM[it.sym]
  const p = s?.ports[i]
  if (!s || !p || s.ports.length === 1 && s.w <= 12) return { x: 0, y: 0 }
  const [px, py] = p
  const dl = px, dr = s.w - px, dt = py, db = s.h - py
  const m = Math.min(dl, dr, dt, db)
  let d: Pt = m === dl ? { x: -1, y: 0 } : m === dr ? { x: 1, y: 0 } : m === dt ? { x: 0, y: -1 } : { x: 0, y: 1 }
  // a port inside the box (e.g. centre) has no preferred side
  if (m > Math.min(s.w, s.h) / 3) d = { x: 0, y: 0 }
  if (it.mirror) d = { x: -d.x, y: d.y }
  const r = it.rot
  return r === 90 ? { x: -d.y, y: d.x } : r === 180 ? { x: -d.x, y: -d.y } : r === 270 ? { x: d.y, y: -d.x } : d
}

/** Where a line end sits on the sheet, for nozzles and for free places alike. */
export const endXY = (it: DItem, e: LineEnd): Pt => (e.u === undefined || e.v === undefined ? portXY(it, e.port) : rotPt(it, e.u * SYM[it.sym].w, e.v * SYM[it.sym].h))
export function endDir(it: DItem, e: LineEnd): Pt {
  if (e.u === undefined || e.v === undefined) return portDir(it, e.port)
  const { w, h } = dims(it), l = e.u * w, r = w - l, t = e.v * h, b = h - t, m = Math.min(l, r, t, b)
  let d: Pt = m === l ? { x: -1, y: 0 } : m === r ? { x: 1, y: 0 } : m === t ? { x: 0, y: -1 } : { x: 0, y: 1 }
  if (it.mirror) d = { x: -d.x, y: d.y }
  return it.rot === 90 ? { x: -d.y, y: d.x } : it.rot === 180 ? { x: -d.x, y: -d.y } : it.rot === 270 ? { x: d.y, y: -d.x } : d
}

const STUB = 20
const simplify = (pts: Pt[]) => {
  const q = pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y)
  return q.filter((p, i) => i === 0 || i === q.length - 1 || !((q[i - 1].x === p.x && p.x === q[i + 1].x) || (q[i - 1].y === p.y && p.y === q[i + 1].y)))
}
const segDir = (a: Pt, b: Pt): Pt => ({ x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) })

/**
 * Orthogonal route from a to b that leaves and enters ports square to the side they sit on:
 * a port on the left of a symbol is reached from the left, a bottom port from below, and so on.
 * da / db are the ports' outward directions ({0,0} or undefined for a free end).
 */
export function routePorts(a: Pt, da: Pt | undefined, b: Pt, db: Pt | undefined): Pt[] {
  const A = da && (da.x || da.y) ? { x: a.x + da.x * STUB, y: a.y + da.y * STUB } : a
  const B = db && (db.x || db.y) ? { x: b.x + db.x * STUB, y: b.y + db.y * STUB } : b
  const mx = Math.round((A.x + B.x) / 20) * 10, my = Math.round((A.y + B.y) / 20) * 10
  const mids: Pt[][] = [
    [{ x: B.x, y: A.y }],
    [{ x: A.x, y: B.y }],
    [{ x: mx, y: A.y }, { x: mx, y: B.y }],
    [{ x: A.x, y: my }, { x: B.x, y: my }],
  ]
  let best: Pt[] = [a, b], bestScore = Infinity
  for (const mid of mids) {
    const pts = simplify([a, A, ...mid, B, b])
    let score = 0
    for (let i = 1; i < pts.length; i++) score += Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y)
    score += (pts.length - 2) * 30
    // leaving: the first segment must go out of the port, not back into the symbol
    if (da && (da.x || da.y)) { const d = segDir(pts[0], pts[1]); if (d.x !== da.x || d.y !== da.y) score += 10000 }
    // entering: the last segment must arrive from outside, i.e. travel opposite to the port's outward direction
    if (db && (db.x || db.y)) { const d = segDir(pts[pts.length - 2], pts[pts.length - 1]); if (d.x !== -db.x || d.y !== -db.y) score += 10000 }
    // no doubling back on itself
    for (let i = 2; i < pts.length; i++) { const d1 = segDir(pts[i - 2], pts[i - 1]), d2 = segDir(pts[i - 1], pts[i]); if (d1.x === -d2.x && d1.y === -d2.y) score += 5000 }
    if (score < bestScore) { bestScore = score; best = pts }
  }
  return best
}

/** Route a line between two (optional) item ports. */
export function routeLine(items: DItem[], a: Pt, from: LineEnd | undefined, b: Pt, to: LineEnd | undefined): Pt[] {
  const f = from && items.find((i) => i.id === from.item)
  const t = to && items.find((i) => i.id === to.item)
  return routePorts(a, f ? endDir(f, from!) : undefined, b, t ? endDir(t, to!) : undefined)
}

/** Axis-aligned box of an item after rotation. */
export function itemBox(it: DItem) {
  const s = dims(it)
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
const dec = (v: unknown, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, Number(v) || 0)) * 10) / 10
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const arr = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n) : [])
/** Only small embedded PNG or JPEG pictures; anything else is dropped. */
export const MAX_LOGO = 90_000
export const cleanLogo = (v: unknown) => (typeof v === 'string' && v.length <= MAX_LOGO && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : undefined)

export function sanitizeCustom(raw: unknown): CustomSym | undefined {
  const r = obj(raw), id = str(r.id, 30)
  if (!isCustomId(id)) return undefined
  const w = dec(r.w, 4, 400), h = dec(r.h, 4, 400)
  const pt = (v: unknown): Pt => { const p = obj(v); return { x: dec(p.x, -50, 450), y: dec(p.y, -50, 450) } }
  const shapes: Shape[] = arr(r.shapes, 200).flatMap((s0): Shape[] => {
    const s = obj(s0)
    const st: ShapeStyle = { ...(s.dash ? { dash: true as const } : {}), ...(s.fill === 'paper' || s.fill === 'ink' ? { fill: s.fill as 'paper' | 'ink' } : {}), ...(s.thin ? { thin: true as const } : {}) }
    if (s.t === 'poly') { const pts = arr(s.pts, 200).map(pt); return pts.length > 1 ? [{ t: 'poly', pts, ...(s.closed ? { closed: true as const } : {}), ...st }] : [] }
    if (s.t === 'curve') { const p = arr(s.pts, 3).map(pt); return p.length === 3 ? [{ t: 'curve', pts: [p[0], p[1], p[2]], ...st }] : [] }
    if (s.t === 'rect' || s.t === 'ellipse') return [{ t: s.t, x: dec(s.x, -50, 450), y: dec(s.y, -50, 450), w: dec(s.w, 0, 450), h: dec(s.h, 0, 450), ...st }]
    if (s.t === 'text' && str(s.text, 20)) return [{ t: 'text', x: dec(s.x, -50, 450), y: dec(s.y, -50, 450), text: str(s.text, 20), size: dec(s.size, 5, 40) }]
    return []
  })
  if (!shapes.length) return undefined
  const cat = SYM_CATS.includes(r.cat as SymCat) && r.cat !== 'Annotation' ? (r.cat as SymCat) : 'Vessels & tanks'
  const ports = arr(r.ports, 20).map((p): [number, number] => { const q = arr(p, 2); return [dec(q[0], 0, w), dec(q[1], 0, h)] })
  const prefix = str(r.prefix, 6).replace(/[^A-Za-z]/g, '').toUpperCase()
  return { id, label: str(r.label, 50).trim() || 'My symbol', cat, w, h, ports, portNames: ports.map((_, i) => str(arr(r.portNames, 20)[i], 24)), shapes, ...(prefix ? { prefix } : {}) }
}
const uniqueCustoms = (raw: unknown, max: number) => {
  const m = new Map<string, CustomSym>()
  for (const c of arr(raw, max)) { const s = sanitizeCustom(c); if (s) m.set(s.id, s) }
  return Array.from(m.values())
}

const ROTS: Rot[] = [0, 90, 180, 270]
const KINDS = new Set(LINE_KINDS.map((k) => k.id))

const FAR = PAPERS.A1
export const MAX_ITEMS = 600

export function sanitizeDrawing(raw: unknown, kind: DrawingKind, customs: CustomSym[] = []): Drawing | undefined {
  const own = new Set(customs.map((c) => c.id))
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const grp = (g: unknown) => (typeof g === 'string' && g ? { g: str(g, 40) } : {})
  const propsOf = (v: unknown) => { const o = obj(v); const e = PROP_KEYS.flatMap((k) => (str(o[k], 160) ? [[k, str(o[k], 160)]] : [])); return e.length ? { props: Object.fromEntries(e) as Props } : {} }
  const sizeOf = (sym: string, i: Record<string, unknown>) => {
    const k = (v: unknown) => (typeof v === 'number' && isFinite(v) ? clampSize(v) : 1), note = sym === 'text' || sym === 'node'
    const stretch = isCustomId(sym) || canStretch(sym), x = k(i.sx), y = stretch ? k(i.sy) : x
    return note ? {} : { ...(x !== 1 ? { sx: x } : {}), ...(y !== 1 ? { sy: y } : {}) }
  }
  const namesOf = (v: unknown) => { const e = Object.entries(obj(v)).slice(0, 60).map(([k, x]) => [str(k, 12), str(x, 80)] as const).filter(([k, x]) => /^[\w/]+$/.test(k) && x); return e.length ? { names: Object.fromEntries(e) } : {} }
  const tblOf = (v: unknown) => { const o = obj(v); return { src: TABLE_SRC.find((x) => x === o.src) ?? 'equipment', ...(o.all ? { all: true as const } : {}), ...(o.list ? { list: true as const } : {}), ...(o.per !== undefined ? { per: Math.round(dec(o.per, 3, 60)) } : {}), ...namesOf(o.names) } as DItem['tbl'] }
  const tagAt = (i: Record<string, unknown>) => (typeof i.tx === 'number' || typeof i.ty === 'number' ? { tx: num(i.tx, -600, 600), ty: num(i.ty, -600, 600) } : {})
  const items: DItem[] = (Array.isArray(r.items) ? r.items : []).slice(0, MAX_ITEMS).flatMap((i0) => {
    const i = i0 as Record<string, unknown>
    const sym = str(i.sym, 30)
    // An own property check, so names such as "constructor" are not taken for symbols
    if (isCustomId(sym) ? !own.has(sym) : !Object.prototype.hasOwnProperty.call(SYM, sym)) return []
    const rot = ROTS.includes(Number(i.rot) as Rot) ? (Number(i.rot) as Rot) : 0
    return [{
      id: str(i.id, 40) || dId('i'), sym, rot,
      x: num(i.x, -200, FAR.w + 200), y: num(i.y, -200, FAR.h + 200),
      tag: str(i.tag, 40),
      ...(typeof i.text === 'string' && i.text ? { text: str(i.text, 600) } : {}),
      ...(typeof i.link === 'string' && i.link ? { link: str(i.link, 40) } : {}),
      ...(sym === 'offpage' && typeof i.toSheet === 'string' && i.toSheet ? { toSheet: str(i.toSheet, 40) } : {}),
      ...(i.mirror ? { mirror: true as const } : {}), ...grp(i.g), ...propsOf(i.props), ...sizeOf(sym, i), ...tagAt(i), ...(sym === 'offpage' && i.ext && !i.toSheet ? { ext: true as const } : {}), ...(sym === 'autotable' ? { tbl: tblOf(i.tbl) } : {}),
    }]
  })
  // Two objects with one id would move together, so the second gets its own
  const own1 = <T extends { id: string }>(list: T[], p: string) => { const seen = new Set<string>(); for (const x of list) { if (seen.has(x.id)) x.id = dId(p); seen.add(x.id) } }
  own1(items, 'i')
  const ids = new Set(items.map((i) => i.id))
  const end = (e: unknown) => {
    const o = e as { item?: unknown; port?: unknown; u?: unknown; v?: unknown } | undefined
    const f = (x: unknown) => Math.round(Math.max(0, Math.min(1, Number(x) || 0)) * 10000) / 10000
    return o && typeof o.item === 'string' && ids.has(o.item) ? { item: o.item, port: num(o.port, 0, 19), ...(typeof o.u === 'number' && typeof o.v === 'number' ? { u: f(o.u), v: f(o.v) } : {}) } : undefined
  }
  const lineNo = (v: unknown) => { if (!v || typeof v !== 'object') return {}; const o = obj(v), c = (x: unknown, n: number) => str(x, n).replace(/[^\w./]/g, ''); return { no: { dn: c(o.dn, 6), fluid: c(o.fluid, 6), seq: c(o.seq, 8), mat: c(o.mat, 10), ins: c(o.ins, 6) } } }
  const lines: DLine[] = (Array.isArray(r.lines) ? r.lines : []).slice(0, 900).flatMap((l0) => {
    const l = l0 as Record<string, unknown>
    const pts = (Array.isArray(l.pts) ? l.pts : []).slice(0, 40).map((p0) => {
      const p = p0 as Record<string, unknown>
      return { x: num(p.x, -200, FAR.w + 200), y: num(p.y, -200, FAR.h + 200) }
    })
    if (pts.length < 2) return []
    const from = end(l.from), to = end(l.to)
    return [{
      id: str(l.id, 40) || dId('l'), kind: (KINDS.has(l.kind as LineKind) ? l.kind : 'process') as LineKind, pts,
      ...(from ? { from } : {}), ...(to ? { to } : {}),
      ...(typeof l.label === 'string' && l.label ? { label: str(l.label, 60) } : {}), ...(typeof l.lx === 'number' || typeof l.ly === 'number' ? { lx: num(l.lx, -2000, 2000), ly: num(l.ly, -2000, 2000) } : {}),
      ...(l.arrow ? { arrow: true } : {}), ...grp(l.g), ...lineNo(l.no),
    }]
  })
  own1(lines, 'l')
  const t = (r.title || {}) as Record<string, unknown>
  const d = emptyTitle(kind)
  const title: TitleBlock = {
    title: str(t.title, 80, d.title), number: str(t.number, 30, d.number), rev: str(t.rev, 6, d.rev), date: str(t.date, 20),
    drawn: str(t.drawn, 40), checked: str(t.checked, 40), client: str(t.client, 60),
  }
  const marks: DMark[] = arr(r.marks, 300).flatMap((m0) => {
    const m = obj(m0)
    const t = (['line', 'arrow', 'rect', 'ellipse', 'cloud', 'pen', 'delta'] as MarkType[]).find((x) => x === m.t)
    const pts = arr(m.pts, 400).map((p0) => { const p = obj(p0); return { x: num(p.x, -200, FAR.w + 200), y: num(p.y, -200, FAR.h + 200) } })
    if (!t || pts.length < (t === 'delta' ? 1 : 2)) return []
    return [{ id: str(m.id, 40) || dId('m'), t, pts, color: m.color === 'ink' || m.color === 'blue' ? m.color : 'red', ...(m.dash ? { dash: true as const } : {}), ...(str(m.text, 6) ? { text: str(m.text, 6) } : {}), ...grp(m.g) }]
  })
  const revs: Revision[] = arr(r.revs, MAX_REVS).map((v0) => { const v = obj(v0); return { rev: str(v.rev, 6), date: str(v.date, 20), text: str(v.text, 60), by: str(v.by, 12), chk: str(v.chk, 12), app: str(v.app, 12) } })
  const size = (Object.keys(PAPERS) as PaperSize[]).find((k) => k === r.size)
  return { v: 1, items, lines, title, ...(marks.length ? { marks } : {}), ...(revs.length ? { revs } : {}), ...(size && size !== 'A3' ? { size } : {}), ...(r.table !== undefined ? { table: !!r.table } : { table: kind === 'pfd' }) }
}

/** Accepts a stored v2 document or an older single-sheet drawing. */
export function sanitizeDoc(raw: unknown, kind: DrawingKind): DrawingDoc | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.sheets)) {
    const d = sanitizeDrawing(raw, kind)
    return d ? docFrom(d) : undefined
  }
  const customs = uniqueCustoms(r.customs, 60)
  const logo = cleanLogo(r.logo)
  const seen = new Set<string>()
  const sheets: Sheet[] = r.sheets.slice(0, MAX_SHEETS).flatMap((s0, i) => {
    const s = (s0 || {}) as Record<string, unknown>
    const d = sanitizeDrawing(s, kind, customs)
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
  const used = new Set(sheets.flatMap((x) => x.items.map((i) => i.sym)))
  const kept = customs.filter((c) => used.has(c.id))
  return { v: 2, sheets, ...(kept.length ? { customs: kept } : {}), ...(logo ? { logo } : {}) }
}

// ---------- the user's library: own symbols, own blocks and logo ----------
/** A group of items, lines and marks that can be pasted. Coordinates are relative to its top left corner. */
export type Clip = { items: DItem[]; lines: DLine[]; marks: DMark[]; customs?: CustomSym[] }
export type Block = { id: string; name: string; kind: DrawingKind; clip: Clip }
export type Library = { symbols: CustomSym[]; blocks: Block[]; logo?: string }
export const MAX_SYMBOLS = 60, MAX_BLOCKS = 40
export const EMPTY_LIBRARY: Library = { symbols: [], blocks: [] }

export function sanitizeLibrary(raw: unknown): Library {
  const r = obj(raw), logo = cleanLogo(r.logo)
  const blocks = arr(r.blocks, MAX_BLOCKS).flatMap((b0, n): Block[] => {
    const b = obj(b0), c = obj(b.clip), kind: DrawingKind = b.kind === 'pid' ? 'pid' : 'pfd'
    const customs = uniqueCustoms(c.customs, 20)
    const d = sanitizeDrawing(c, kind, customs)
    if (!d || !(d.items.length + d.lines.length)) return []
    return [{ id: str(b.id, 30) || `b_${n}`, name: str(b.name, 50).trim() || 'My block', kind, clip: { items: d.items, lines: d.lines, marks: d.marks ?? [], ...(customs.length ? { customs } : {}) } }]
  })
  return { symbols: uniqueCustoms(r.symbols, MAX_SYMBOLS), blocks, ...(logo ? { logo } : {}) }
}

export function sanitizeDrawings(raw: unknown): { pfd?: Drawing; pid?: Drawing } | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const pfd = sanitizeDrawing(r.pfd, 'pfd')
  const pid = sanitizeDrawing(r.pid, 'pid')
  if (!pfd && !pid) return undefined
  return { ...(pfd ? { pfd } : {}), ...(pid ? { pid } : {}) }
}
