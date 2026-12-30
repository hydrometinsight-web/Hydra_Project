// More equipment for the drawing library, with hydrometallurgy first. Each symbol is plain path data in its own box,
// drawn after ISO 10628 line style and common industry practice. Nozzles carry names, so a line lands on the right one.
import type { SymCat, SymDef } from './drawingModel'

/** p: outline on paper, n: line, t: thin line, d: thin dashed line, k: solid, b: bold line */
export type Art = ['p' | 'n' | 't' | 'd' | 'k' | 'b', string][]
type Port = [number, number, string]

const c = (x: number, y: number, r: number) => `M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}Z`
const r = (x: number, y: number, w: number, h: number) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`
/** Motor, shaft and impeller. */
const mix = (x: number, top: number, bottom: number, half = 10, motor = 14): Art => [['p', r(x - motor / 2, top, motor, 8)], ['t', `M${x} ${top + 8}V${bottom}M${x - half} ${bottom - 3}L${x} ${bottom}L${x + half} ${bottom - 3}M${x - half} ${bottom + 3}L${x} ${bottom}L${x + half} ${bottom + 3}`]]
const dots = (pts: [number, number][], q = 1.6): Art => [['t', pts.map(([x, y]) => c(x, y, q)).join('')]]
const grid = (x: number, y: number, w: number, h: number, dx: number, dy: number) => { const o: [number, number][] = []; for (let j = 0; y + j * dy <= y + h; j++) for (let i = 0; x + i * dx + (j % 2 ? dx / 2 : 0) <= x + w; i++) o.push([x + i * dx + (j % 2 ? dx / 2 : 0), y + j * dy]); return o }
const each = (from: number, to: number, step: number, f: (v: number) => string) => { let s = ''; for (let v = from; v <= to + 0.01; v += step) s += f(Math.round(v * 10) / 10); return s }
/** Vertical vessel with dished ends. */
const vessel = (x: number, y: number, w: number, h: number, e = 10) => `M${x} ${y + e}A${w / 2} ${e} 0 0 1 ${x + w} ${y + e}V${y + h - e}A${w / 2} ${e} 0 0 1 ${x} ${y + h - e}Z`
const drum = (x: number, y: number, w: number, h: number, e = 10) => `M${x + e} ${y}H${x + w - e}A${e} ${h / 2} 0 0 1 ${x + w - e} ${y + h}H${x + e}A${e} ${h / 2} 0 0 1 ${x + e} ${y}Z`

const def = (cat: SymCat, sub?: string) => (id: string, label: string, prefix: string, w: number, h: number, ports: Port[], art: Art, extra: Partial<SymDef> = {}): SymDef =>
  ({ id, label, cat, ...(sub ? { sub } : {}), w, h, prefix, ports: ports.map((q) => [q[0], q[1]]), portNames: ports.map((q) => q[2]), art, ...extra })

const SX = def('Hydromet units', 'Solvent extraction'), LX = def('Hydromet units', 'Leaching'), IX = def('Hydromet units', 'Ion exchange and membranes')
const PX = def('Hydromet units', 'Precipitation and crystallisation'), EW = def('Hydromet units', 'Electrowinning'), RG = def('Hydromet units', 'Reagents and gas cleaning')
const UT = def('Heat transfer', 'Steam, power and gases')
const SEP = def('Separation'), SOL = def('Size reduction & handling'), VES = def('Vessels & tanks'), PMP = def('Pumps & machines'), INS = def('Instruments'), FIT = def('Fittings')

/** Settler side view: box, interface, picket fence and the two weirs at the far end. */
const settler = (x: number, y: number, w: number, h: number): Art => [['p', r(x, y, w, h)], ['d', `M${x + 14} ${y + h * 0.45}H${x + w - 14}M${x + 10} ${y + 3}V${y + h - 3}`], ['t', `M${x + w - 22} ${y}V${y + h - 9}M${x + w - 12} ${y + h}V${y + 7}`]]
const SETTLER_OUT = (x: number, y: number, h: number): Port[] => [[x, y + 8, 'Organic out'], [x, y + h - 8, 'Aqueous out']]

export const HYDROMET: SymDef[] = [
  // ---- Solvent extraction
  SX('ms_pump', 'Pump-mixer settler', 'SX', 160, 64, [[0, 30, 'Organic in'], [0, 56, 'Aqueous in'], ...SETTLER_OUT(160, 26, 38)],
    [['p', r(0, 14, 44, 50)], ...settler(44, 26, 116, 38), ['p', r(14, 0, 16, 9)], ['t', 'M22 9V44M10 42H34M13 42V48M22 44V49M31 42V48'], ['n', 'M0 53H15M29 53H44']]),
  SX('ms_2', 'Mixer-settler, 2 mixers in series', 'SX', 200, 64, [[0, 30, 'Organic in'], [0, 52, 'Aqueous in'], ...SETTLER_OUT(200, 26, 38)],
    [['p', r(0, 14, 40, 50) + r(40, 14, 40, 50)], ...mix(20, 0, 50), ...mix(60, 0, 50), ['n', 'M40 14V26'], ...settler(80, 26, 120, 38)]),
  SX('ms_3', 'Mixer-settler, 3 mixers in series', 'SX', 230, 64, [[0, 30, 'Organic in'], [0, 52, 'Aqueous in'], ...SETTLER_OUT(230, 26, 38)],
    [['p', r(0, 14, 36, 50) + r(36, 14, 36, 50) + r(72, 14, 36, 50)], ...mix(18, 0, 50, 9), ...mix(54, 0, 50, 9), ...mix(90, 0, 50, 9), ...settler(108, 26, 122, 38)]),
  SX('ms_plan', 'Mixer-settler, plan view', 'SX', 180, 76, [[0, 28, 'Organic in'], [0, 48, 'Aqueous in'], [155, 0, 'Organic out'], [171, 76, 'Aqueous out']],
    [['p', r(0, 18, 40, 40) + r(40, 0, 140, 76)], ['t', `${c(20, 38, 14)}M10 28L30 48M30 28L10 48M147 0V76M163 0V76`], ['d', 'M52 4V72M60 4V72'], ['t', 'M72 38H132M126 34L132 38L126 42']]),
  SX('ms_reverse', 'Reverse-flow mixer-settler, plan', 'SX', 190, 96, [[0, 66, 'Organic in'], [0, 84, 'Aqueous in'], [48, 0, 'Organic out'], [64, 0, 'Aqueous out']],
    [['p', r(0, 56, 40, 40) + r(40, 0, 150, 72) + r(40, 72, 150, 24)], ['t', `${c(20, 76, 14)}M10 66L30 86M30 66L10 86M56 0V72M72 0V72M50 84H172V62M168 67L172 62L176 67M160 36H86M92 32L86 36L92 40`], ['d', 'M150 4V68M142 4V68']]),
  SX('ms_bank', 'Mixer-settler bank, 3 stages', 'SX', 222, 60, [[0, 48, 'Aqueous in'], [222, 22, 'Organic in'], [0, 22, 'Organic out'], [222, 48, 'Aqueous out']],
    [0, 74, 148].flatMap((x): Art => [['p', r(x, 12, 22, 48) + r(x + 22, 18, 52, 42)], ...mix(x + 11, 0, 48, 6, 10), ['d', `M${x + 27} 38H${x + 69}`]])),
  SX('sx_mixer', 'SX mixer (separate)', 'MX', 54, 70, [[0, 34, 'Organic in'], [0, 56, 'Aqueous in'], [54, 26, 'Emulsion out']], [['p', r(0, 14, 54, 56)], ...mix(27, 0, 54, 13, 16), ['t', 'M46 14V22H54']]),
  SX('sx_settler', 'SX settler (separate)', 'ST', 140, 44, [[0, 20, 'Emulsion in'], [140, 10, 'Organic out'], [140, 34, 'Aqueous out']], settler(0, 0, 140, 44)),
  SX('ms_box', 'Mixer-settler, lab or pilot', 'SX', 96, 66, [[0, 28, 'Light phase in'], [0, 54, 'Heavy phase in'], [96, 26, 'Light phase out'], [96, 56, 'Heavy phase out']],
    [['p', r(0, 14, 96, 52)], ...mix(17, 0, 50, 9), ['n', 'M34 14V24M34 34V66'], ['d', 'M40 42H80'], ['t', 'M84 14V58']]),
  SX('sx_pulsed', 'Pulsed column (sieve plates)', 'C', 60, 160, [[30, 0, 'Light phase out'], [30, 160, 'Heavy phase out'], [60, 38, 'Heavy phase in'], [0, 122, 'Light phase in'], [60, 142, 'Pulse air']],
    [['p', 'M12 8A18 8 0 0 1 48 8V26L42 34V126L48 134V152A18 8 0 0 1 12 152V134L18 126V34L12 26Z'], ['n', 'M42 38H60M0 122H18M48 142H60'], ['d', each(48, 114, 11, (y) => `M18 ${y}H42`)], ['t', 'M12 18H48']]),
  SX('sx_rdc', 'Agitated column (rotating disc)', 'C', 60, 170, [[60, 14, 'Light phase out'], [30, 170, 'Heavy phase out'], [60, 46, 'Heavy phase in'], [0, 132, 'Light phase in']],
    [['p', 'M12 18H48V34L42 42V136L48 144V162A18 8 0 0 1 12 162V144L18 136V42L12 34Z'], ['p', r(22, 0, 16, 10)], ['n', 'M48 24H54V14H60M42 46H60M0 132H18'], ['t', `M30 10V130${each(56, 128, 12, (y) => `M24 ${y}H36`)}${each(50, 134, 12, (y) => `M18 ${y}H22M38 ${y}H42`)}`]]),
  SX('sx_centrifugal', 'Centrifugal contactor', 'CC', 64, 76, [[0, 28, 'Light phase in'], [0, 50, 'Heavy phase in'], [64, 28, 'Light phase out'], [64, 50, 'Heavy phase out']],
    [['p', r(12, 16, 40, 50)], ['p', r(22, 0, 20, 12)], ['t', `M32 12V22${r(20, 22, 24, 34)}M20 56L32 62L44 56`], ['n', 'M0 28H12M0 50H12M52 28H64M52 50H64M12 66L8 76M52 66L56 76']]),
  SX('sx_coalescer', 'Organic / aqueous coalescer', 'CO', 120, 60, [[0, 22, 'Feed'], [104, 0, 'Clean phase out'], [60, 60, 'Coalesced phase out']],
    [['p', drum(0, 0, 120, 44, 12)], ['p', r(50, 44, 20, 16)], ['t', `${r(34, 0, 18, 44)}${each(6, 38, 8, (y) => `M34 ${y}L52 ${y + 6}`)}`], ['d', 'M56 30H106']]),
  SX('sx_organic_tank', 'Loaded organic tank', 'TK', 100, 70, [[0, 28, 'Organic in'], [100, 22, 'Organic out'], [100, 60, 'Aqueous drain']],
    [['p', 'M0 12L50 0L100 12V70H0Z'], ['n', 'M0 12H100'], ['d', 'M6 50H94'], ['t', 'M88 12V40M14 12V36H26']]),
  SX('sx_crud', 'Crud treatment tank', 'TK', 60, 96, [[0, 28, 'Crud in'], [60, 34, 'Organic out'], [30, 96, 'Solids and aqueous out']], [['p', 'M0 14H60V66L34 92V96H26V92L0 66Z'], ...mix(30, 0, 58, 13, 16), ['d', 'M4 44H56']]),
  SX('sx_wash', 'Organic scrubber (wash stage)', 'SX', 130, 60, [[0, 28, 'Loaded organic in'], [0, 48, 'Wash solution in'], ...SETTLER_OUT(130, 24, 36)],
    [['p', r(0, 14, 34, 46)], ...mix(17, 0, 48, 9), ...settler(34, 24, 96, 36), ['t', 'M56 14H112M62 14V20M74 14V20M86 14V20M98 14V20M110 14V20']]),

  // ---- Leaching
  LX('lx_sparged', 'Leach tank with gas sparger', 'TK', 76, 104, [[0, 40, 'Slurry in'], [76, 32, 'Slurry out'], [0, 94, 'Air or oxygen'], [38, 104, 'Drain']],
    [['p', 'M0 16V104H76V16'], ...mix(38, 0, 72, 15, 18), ['d', 'M0 24H76'], ['n', 'M0 94H60'], ['t', 'M20 94V90M32 94V90M44 94V90M56 94V90'], ...dots([[20, 84], [32, 80], [46, 84], [57, 80], [24, 60], [54, 58]], 2)]),
  LX('lx_cascade', 'Leach cascade, 3 tanks', 'TK', 214, 104, [[0, 34, 'Slurry in'], [214, 58, 'Slurry out']],
    [0, 74, 148].flatMap((x, i): Art => { const y = 14 + i * 11; return [['p', `M${x} ${y}V${y + 68}H${x + 60}V${y}`], ...mix(x + 30, y - 14, y + 52, 12, 14), ['d', `M${x} ${y + 9}H${x + 60}`], ['n', i < 2 ? `M${x + 60} ${y + 15}H${x + 74}` : `M208 58H214`]] })),
  LX('lx_bio', 'Bioleach reactor', 'BR', 84, 110, [[0, 40, 'Slurry in'], [84, 32, 'Slurry out'], [0, 98, 'Air'], [84, 84, 'Cooling water in'], [84, 56, 'Cooling water out'], [66, 14, 'Off-gas']],
    [['p', 'M0 24L20 14H64L84 24V110H0Z'], ['n', 'M0 24H84'], ...mix(42, 0, 80, 14, 16), ['n', 'M0 98H66'], ['t', 'M20 98V94M34 98V94M48 98V94M62 98V94M84 84H66V80H78V76H66V72H78V68H66V64H78V60H66V56H84'], ...dots([[18, 86], [30, 84], [52, 88], [22, 62]], 2)]),
  LX('lx_pachuca', 'Pachuca tank (air-agitated)', 'TK', 60, 130, [[0, 28, 'Slurry in'], [60, 22, 'Slurry out'], [30, 130, 'Air']],
    [['p', 'M0 8V88L26 124V130H34V124L60 88V8'], ['d', 'M0 16H60'], ['t', 'M23 32V96M37 32V96M30 118V104M26 109L30 104L34 109'], ...dots([[30, 92], [29, 74], [31, 56], [30, 40]], 2)]),
  LX('lx_heap', 'Heap leach pad', 'HL', 170, 60, [[85, 0, 'Leach solution'], [170, 60, 'Pregnant solution']],
    [['p', 'M0 54L30 16H140L170 54Z'], ['n', 'M85 0V8M34 8H136M0 60H170'], ['t', `${each(40, 130, 15, (x) => `M${x} 8V13`)}M0 54V60M170 54V60`], ...dots([[36, 42], [52, 30], [66, 44], [84, 32], [100, 45], [116, 31], [134, 43]], 3)]),
  LX('lx_vat', 'Vat leach', 'VT', 120, 60, [[0, 14, 'Solution in'], [120, 54, 'Solution out']], [['p', 'M0 0V60H120V0'], ['d', 'M0 8H120M0 48H120'], ...dots(grid(12, 18, 98, 24, 16, 11), 3)]),
  LX('lx_agglomerator', 'Agglomeration drum', 'AD', 130, 60, [[0, 14, 'Ore in'], [130, 56, 'Agglomerate out'], [24, 0, 'Acid and water']],
    [['p', 'M10 4L122 26V60L10 38Z'], ['n', 'M0 14H10M122 56H130M24 0V7'], ['b', 'M40 10V44M92 20V54'], ...dots([[24, 32], [54, 38], [68, 42], [78, 38], [108, 50]], 2.5), ['t', 'M24 7L20 14M24 7L28 15']]),
  LX('lx_pug', 'Acid cure mixer (paddle)', 'MX', 130, 46, [[14, 0, 'Solids in'], [40, 0, 'Acid in'], [116, 46, 'Mixture out']],
    [['p', 'M14 0V8M8 8H122V38H8Z'], ['n', 'M14 0V8M40 0V8M116 38V46'], ['p', r(122, 16, 8, 14)], ['t', `M8 23H122${each(18, 108, 15, (x) => `M${x} 13L${x + 8} 33`)}`]]),
  LX('lx_acid_bake', 'Acid bake kiln', 'KL', 160, 56, [[0, 14, 'Feed and acid'], [160, 48, 'Baked product'], [10, 0, 'Off-gas']],
    [['p', r(0, 2, 18, 30)], ['p', 'M18 6L142 22V46L18 30Z'], ['p', r(142, 16, 18, 38)], ['n', 'M10 0V2'], ['b', 'M48 10V34M112 18V42'], ['t', 'M60 48Q63 42 60 38M72 50Q75 44 72 40M84 52Q87 46 84 42']]),
  LX('lx_preheater', 'Slurry preheater (direct steam)', 'E', 54, 120, [[0, 26, 'Slurry in'], [54, 88, 'Steam in'], [27, 120, 'Hot slurry out'], [27, 0, 'Vent']], [['p', vessel(0, 0, 54, 120, 12)], ['t', 'M0 36H34M54 50H20M0 64H34M54 78H20'], ['d', 'M4 100H50']]),
  LX('lx_autoclave', 'Autoclave, agitated, with gas sparge', 'AC', 200, 84, [[0, 44, 'Slurry in'], [200, 50, 'Slurry out'], [176, 14, 'Vent'], [0, 72, 'Oxygen or steam']],
    [['p', drum(0, 14, 200, 62, 22)], ['t', 'M56 14V60M100 14V60M144 14V60'], ...[32, 78, 122, 166].flatMap((x): Art => mix(x, 0, 52, 8, 10)), ['d', 'M8 30H192'], ['n', 'M0 72H6V84H170M32 84V70M78 84V70M122 84V70M166 84V70']]),
  LX('lx_flash', 'Flash vessel', 'V', 64, 110, [[0, 40, 'Slurry in'], [32, 0, 'Flash steam'], [32, 110, 'Slurry out']], [['p', 'M0 14A32 14 0 0 1 64 14V70L38 104V110H26V104L0 70Z'], ['d', 'M0 22H64M0 27H64'], ['t', 'M0 40H26M20 36L26 40L20 44'], ['d', 'M6 72H58']]),
  LX('lx_isr', 'In-situ recovery wells', 'WL', 130, 82, [[30, 0, 'Lixiviant in'], [100, 0, 'Pregnant solution out']],
    [['n', 'M0 20H130M30 0V74M100 0V74'], ['p', r(26, 10, 8, 10) + r(96, 10, 8, 10)], ['t', 'M0 54H130M0 82H130M10 20L4 27M54 20L48 27M74 20L68 27M124 20L118 27M42 68H86M80 64L86 68L80 72'], ['d', 'M26 58V78M34 58V78M96 58V78M104 58V78']]),

  // ---- Ion exchange and membranes
  IX('ix_column', 'IX column (resin bed)', 'IX', 50, 120, [[25, 0, 'Feed'], [25, 120, 'Outlet'], [0, 30, 'Regenerant in'], [50, 96, 'Regenerant out']], [['p', vessel(0, 0, 50, 120, 12)], ['t', 'M0 44H50M0 90H50M12 20H38M16 20V24M25 20V24M34 20V24'], ...dots(grid(8, 52, 34, 32, 9, 8), 2)]),
  IX('ix_carousel', 'Continuous IX carousel', 'IX', 150, 90, [[0, 24, 'Feed'], [0, 72, 'Eluent'], [150, 24, 'Raffinate'], [150, 72, 'Eluate']],
    [['p', r(10, 0, 130, 90)], ['n', 'M0 24H10M0 72H10M140 24H150M140 72H150'], ['t', each(24, 126, 17, (x) => r(x - 5, 12, 10, 24)) + each(24, 126, 17, (x) => r(x - 5, 54, 10, 24)) + 'M24 45H126M120 41L126 45L120 49']]),
  IX('ix_rip', 'Resin-in-pulp / carbon-in-pulp tank', 'TK', 84, 100, [[0, 38, 'Pulp in'], [84, 26, 'Pulp out'], [84, 70, 'Resin in'], [0, 70, 'Loaded resin out']],
    [['p', 'M0 16V100H84V16'], ...mix(36, 0, 78, 14, 16), ['d', 'M0 22H84'], ['p', r(60, 26, 16, 34)], ['t', 'M60 32H76M60 38H76M60 44H76M60 50H76M76 26H84'], ...dots([[12, 50], [20, 62], [14, 82], [52, 88], [66, 84], [52, 58], [24, 44], [72, 72]], 2.2)]),
  IX('ix_elution', 'Elution column', 'C', 40, 140, [[20, 0, 'Loaded resin in'], [20, 140, 'Stripped resin out'], [40, 110, 'Eluent in'], [0, 24, 'Eluate out']], [['p', 'M0 12A20 12 0 0 1 40 12V112L24 134V140H16V134L0 112Z'], ['d', 'M0 34H40M4 114H36'], ...dots(grid(8, 44, 26, 62, 9, 9), 2)]),
  IX('ix_carbon', 'Activated carbon column', 'C', 50, 110, [[25, 0, 'Feed'], [25, 110, 'Outlet']], [['p', vessel(0, 0, 50, 110, 12)], ['t', `M0 28H50M0 84H50${each(4, 44, 8, (x) => `M${x} 28L${Math.min(50, x + 14)} ${28 + (Math.min(50, x + 14) - x) * 4}`)}${each(6, 46, 8, (x) => `M${x} 28L${Math.max(0, x - 14)} ${28 + (x - Math.max(0, x - 14)) * 4}`)}`]]),
  IX('ix_membrane', 'Membrane unit (RO / NF / UF)', 'MB', 100, 44, [[0, 22, 'Feed'], [100, 10, 'Concentrate'], [100, 34, 'Permeate']], [['p', r(0, 0, 100, 44)], ['d', 'M0 44L100 0'], ['t', 'M62 26V38M58 33L62 38L66 33']]),
  IX('ix_ed', 'Electrodialysis stack', 'ED', 120, 62, [[0, 20, 'Feed in'], [0, 50, 'Concentrate in'], [120, 20, 'Diluate out'], [120, 50, 'Concentrate out']],
    [['p', r(8, 8, 104, 54)], ['n', 'M0 20H8M0 50H8M112 20H120M112 50H120M14 0V8M106 0V8'], ['b', 'M14 8V62M106 8V62'], ['t', 'M28 8V62M48 8V62M68 8V62M88 8V62M10 3H18M102 3H110M14 -0V6'], ['d', 'M38 8V62M58 8V62M78 8V62M97 8V62']]),

  // ---- Precipitation and crystallisation
  PX('px_draft', 'Precipitation reactor (draft tube)', 'R', 80, 116, [[0, 34, 'Solution in'], [80, 34, 'Slurry out'], [16, 14, 'Reagent in'], [40, 116, 'Drain']],
    [['p', 'M0 14H80V88A40 28 0 0 1 0 88Z'], ['n', 'M16 14V30'], ...mix(40, 0, 78, 10, 18), ['t', 'M26 42V92M54 42V92'], ['d', 'M0 26H80']]),
  PX('px_reactor_clarifier', 'Reactor-clarifier', 'CL', 140, 74, [[0, 28, 'Feed'], [140, 22, 'Clear overflow'], [70, 74, 'Sludge']], [['p', 'M0 14V40L62 70V74H78V70L140 40V14'], ['p', r(62, 0, 16, 9)], ['t', 'M70 9V58M52 14V32L42 46M88 14V32L98 46M28 47L70 64L112 47M0 28H52M60 28H80'], ['d', 'M0 18H140']]),
  PX('px_fluidised', 'Fluidised-bed crystalliser', 'CZ', 70, 140, [[35, 140, 'Solution in'], [0, 18, 'Overflow'], [70, 118, 'Reagent in'], [0, 118, 'Pellets out']], [['p', 'M0 10H70V34L50 56V132L40 140H30L20 132V56L0 34Z'], ['n', 'M50 118H70M0 118H20'], ['d', 'M0 18H70'], ...dots(grid(26, 66, 18, 56, 9, 8), 2)]),
  PX('px_dtb', 'Draft-tube baffle crystalliser', 'CZ', 80, 140, [[40, 0, 'Vapour'], [0, 50, 'Feed'], [80, 62, 'Mother liquor out'], [40, 140, 'Crystal slurry']], [['p', 'M10 14A30 14 0 0 1 70 14V44H80V92L46 136V140H34V136L0 92V44H10Z'], ['t', 'M10 44V84M70 44V84M28 46V96M52 46V96M40 110V88M32 91L40 88L48 91M32 85L40 88L48 85'], ['d', 'M10 34H70']]),
  PX('px_cooling', 'Cooling crystalliser (jacketed)', 'CZ', 84, 110, [[0, 36, 'Solution in'], [42, 110, 'Crystal slurry'], [84, 84, 'Coolant in'], [84, 40, 'Coolant out']], [['p', 'M8 16H76V76L48 104V110H36V104L8 76Z'], ...mix(42, 0, 74, 14, 18), ['n', 'M76 34H84V84H70M0 36H8M8 36H0V84H14'], ['d', 'M8 26H76']]),
  PX('px_fc', 'Forced-circulation evaporator', 'EV', 150, 140, [[92, 0, 'Vapour'], [150, 116, 'Concentrate'], [44, 140, 'Feed'], [0, 44, 'Steam in'], [0, 84, 'Condensate']],
    [['p', 'M62 14A30 14 0 0 1 122 14V68L98 100H86L62 68Z'], ['p', r(10, 32, 24, 64)], ['n', 'M22 32V20H48V44H62M92 100V122H72M58 122H22V96M44 140V122M0 44H10M0 84H10M92 116H150'], ['p', c(65, 122, 10)], ['t', 'M65 112L74 122L65 132M16 32V96M22 32V96M28 32V96'], ['d', 'M64 52H120']]),
  PX('px_ff', 'Falling-film evaporator', 'EV', 96, 140, [[18, 0, 'Feed'], [84, 40, 'Vapour'], [18, 140, 'Concentrate'], [0, 36, 'Steam in'], [0, 92, 'Condensate']], [['p', vessel(0, 0, 36, 106, 9)], ['p', 'M0 106H36V126L22 136V140H14V136L0 126Z'], ['p', 'M60 48A18 8 0 0 1 96 48V106A18 8 0 0 1 60 106Z'], ['n', 'M36 116H48V84H60M84 40V42M78 114V122H36'], ['t', 'M0 22H36M0 98H36M8 22V98M15 22V98M22 22V98M29 22V98']]),
  PX('px_mvr', 'MVR evaporator', 'EV', 170, 130, [[0, 96, 'Feed'], [68, 130, 'Concentrate'], [170, 96, 'Condensate']], [['p', 'M38 38A30 14 0 0 1 98 38V84L74 118V130H62V118L38 84Z'], ['p', r(124, 40, 28, 70)], ['p', c(104, 14, 13)], ['n', 'M68 24V14H91M117 14H138V40M0 96H46M152 96H170M124 56H98M124 100H114V74H98'], ['t', 'M95 7L114 10V18L95 21M131 40V110M138 40V110M145 40V110'], ['d', 'M40 64H96']]),
  PX('px_cementation', 'Cementation cone', 'CM', 80, 100, [[40, 100, 'Solution in'], [80, 14, 'Solution out'], [40, 0, 'Metal scrap']], [['p', 'M0 6H80V24L46 92V100H34V92L0 24Z'], ['n', 'M40 0V6'], ['d', 'M0 14H80'], ['t', 'M20 32L30 28M36 40L46 34M54 30L62 36M30 52L38 48M46 54L54 50M36 66L44 62']]),

  // ---- Electrowinning
  EW('ew_rectified', 'EW cell with rectifier', 'EW', 130, 90, [[0, 50, 'Electrolyte in'], [130, 50, 'Spent electrolyte'], [65, 0, 'Power supply']], [['p', 'M0 40V90H130V40'], ['p', r(50, 0, 30, 20)], ['n', 'M50 10H14V34H116V10H80'], ['t', 'M58 5V15L70 10ZM70 5V15'], ['n', each(18, 112, 23.5, (x) => `M${x} 34V78`)], ['b', each(29.8, 101, 23.5, (x) => `M${x} 38V78`)], ['d', 'M0 48H130']]),
  EW('ew_bank', 'EW tankhouse bank, plan', 'EW', 150, 76, [[0, 38, 'Electrolyte in'], [150, 38, 'Spent electrolyte']], [['p', [0, 1, 2, 3, 4].map((i) => r(10 + i * 26, 8, 26, 60)).join('')], ['n', 'M0 38H10M140 38H150'], ['t', [0, 1, 2, 3, 4].map((i) => each(16, 60, 8, (y) => `M${15 + i * 26} ${y}H${31 + i * 26}`)).join('')], ['b', 'M10 3H140M10 73H140']]),
  EW('ew_diaphragm', 'Membrane electrolysis cell', 'EC', 100, 66, [[0, 24, 'Anolyte in'], [0, 52, 'Anolyte out'], [100, 24, 'Catholyte in'], [100, 52, 'Catholyte out']], [['p', 'M0 12V66H100V12'], ['b', 'M22 4V54M78 4V54'], ['d', 'M50 12V66'], ['n', 'M22 4V0H40M78 4V0H60'], ['t', 'M0 18H100M36 -0V0M14 32H8M11 29V35M86 32H92']]),
  EW('ew_molten', 'Molten salt electrolysis cell', 'EC', 110, 76, [[0, 34, 'Oxide feed'], [55, 0, 'Off-gas'], [110, 66, 'Metal tap']], [['p', 'M0 18V76H110V18Z'], ['p', 'M12 26V60L20 68H90L98 60V26Z'], ['n', 'M55 0V18M0 34H12M98 66H110'], ['p', r(28, 10, 14, 36) + r(68, 10, 14, 36)], ['d', 'M12 34H98'], ['n', 'M18 60H92']]),
  EW('ew_rectifier', 'Transformer-rectifier', 'RF', 60, 50, [[0, 25, 'AC supply'], [60, 14, 'DC +'], [60, 36, 'DC −']], [['p', r(0, 0, 60, 50)], ['t', `${c(16, 25, 8)}${c(25, 25, 8)}M40 15V35L54 25ZM54 15V35`]]),
  EW('ew_stripper', 'Cathode stripping machine', 'CS', 120, 56, [[0, 30, 'Cathodes in'], [120, 40, 'Metal sheets'], [60, 0, 'Wash water']], [['p', r(0, 14, 120, 34)], ['n', 'M60 0V14M10 48V56M110 48V56'], ['b', each(12, 52, 10, (x) => `M${x} 20V42`)], ['t', 'M62 20L74 42M86 20L74 42M90 40H114M90 36H114M90 32H114']]),

  // ---- Reagents and gas cleaning
  RG('rg_makeup', 'Reagent make-up tank', 'TK', 76, 110, [[14, 0, 'Solids in'], [0, 50, 'Water in'], [76, 100, 'Reagent out']], [['p', 'M0 24V110H76V24Z'], ['p', 'M2 0H26L18 18V24H10V18Z'], ...mix(46, 10, 88, 14, 16), ['d', 'M0 40H76']]),
  RG('rg_bag', 'Bulk bag unloader', 'BU', 60, 110, [[30, 110, 'Solids out']], [['p', r(10, 10, 40, 44)], ['p', 'M10 62H50L36 92V104H24V92Z'], ['n', 'M4 110V4H56V110M30 104V110M10 10L18 4M50 10L42 4M24 54V62M36 54V62']]),
  RG('rg_slaker', 'Lime slaker', 'LS', 130, 64, [[14, 0, 'Quicklime in'], [0, 34, 'Water in'], [128, 34, 'Milk of lime'], [124, 0, 'Grit out']], [['p', r(0, 14, 60, 50)], ['p', 'M60 24H96L130 4V30L112 64H60Z'], ['n', 'M14 0V14M124 0V7'], ...mix(34, 2, 50, 12), ['t', 'M72 58L124 12M78 56L74 50M88 47L84 41M98 38L94 32M108 29L104 23']]),
  RG('rg_floc', 'Flocculant plant', 'FM', 140, 84, [[16, 0, 'Powder in'], [0, 50, 'Water in'], [140, 76, 'Solution out']], [['p', r(0, 24, 62, 60)], ['p', r(78, 24, 62, 60)], ['p', 'M4 0H28L20 14V24H12V14Z'], ...mix(40, 6, 68, 12), ...mix(109, 6, 68, 12), ['n', 'M62 36H78'], ['d', 'M0 34H62M78 40H140']]),
  RG('rg_acid', 'Acid storage tank with bund', 'TK', 110, 84, [[55, 0, 'Acid in'], [110, 66, 'Acid out']], [['p', 'M16 12A39 12 0 0 1 94 12V76H16Z'], ['n', 'M0 54V84H110V54M94 66H110M16 12H94']]),
  RG('rg_gas', 'Liquid oxygen / gas tank', 'V', 50, 130, [[0, 100, 'Liquid out'], [50, 100, 'Gas out'], [25, 0, 'Vent']], [['p', vessel(0, 0, 50, 114, 12)], ['t', vessel(6, 6, 38, 102, 9)], ['n', 'M10 110V130M40 110V130M4 130H16M34 130H46']]),
  RG('rg_scrubber', 'Packed gas scrubber', 'SB', 60, 150, [[30, 0, 'Clean gas'], [0, 98, 'Gas in'], [60, 24, 'Liquid in'], [30, 150, 'Liquid out']], [['p', vessel(0, 0, 60, 150, 12)], ['t', `M0 44H60M0 84H60${each(0, 40, 10, (x) => `M${x} 44L${x + 20} 84M${x + 20} 44L${x} 84`)}M60 24H14M20 24L15 34M20 24L25 34M40 24L35 34M40 24L45 34`], ['d', 'M0 116H60M4 14H56']]),
  RG('rg_venturi', 'Venturi scrubber', 'SB', 100, 110, [[20, 0, 'Gas in'], [0, 22, 'Liquid in'], [78, 0, 'Clean gas'], [78, 110, 'Liquid out']], [['p', 'M6 0H34V12L24 34V46L32 70V88H56V74H8V70L16 46V34L6 12Z'], ['p', vessel(56, 14, 44, 88, 10)], ['n', 'M0 22H11M78 0V14M78 102V110'], ['d', 'M56 90H100M60 30H96']]),
]

export const MORE_EQUIPMENT: SymDef[] = [
  // ---- Separation
  SEP('sp_thickener_rake', 'High-rate thickener', 'TH', 140, 80, [[0, 24, 'Feed'], [140, 20, 'Overflow'], [70, 80, 'Underflow']], [['p', 'M0 12V42L60 74V80H80V74L140 42V12'], ['p', r(62, 0, 16, 9)], ['t', 'M70 9V64M22 50L70 70L118 50M56 14V32M84 14V32M0 24H56M36 56V50M52 62V56M88 62V56M104 56V50'], ['d', 'M0 18H140M4 38H136']]),
  SEP('sp_thickener_paste', 'Paste thickener', 'TH', 90, 120, [[0, 24, 'Feed'], [90, 20, 'Overflow'], [45, 120, 'Paste underflow']], [['p', 'M0 12V66L36 112V120H54V112L90 66V12'], ['p', r(37, 0, 16, 9)], ['t', 'M45 9V104M14 74L45 104L76 74M34 14V36M56 14V36M0 24H34M26 80V70M64 80V70'], ['d', 'M0 18H90']]),
  SEP('sp_lamella', 'Lamella clarifier', 'CL', 90, 100, [[0, 30, 'Feed'], [90, 14, 'Clear overflow'], [45, 100, 'Sludge']], [['p', 'M0 6H90V58L54 94V100H36V94L0 58Z'], ['t', each(20, 68, 8, (x) => `M${x} 52L${x + 16} 18`)], ['d', 'M0 14H90']]),
  SEP('sp_daf', 'Dissolved air flotation', 'FC', 130, 56, [[0, 30, 'Feed'], [130, 40, 'Clean water'], [118, 0, 'Float out']], [['p', 'M0 10V56H130V10'], ['t', 'M20 6H104M36 6V12M54 6V12M72 6V12M90 6V12M26 56V24M112 56V22M112 22L118 14V0'], ...dots([[32, 44], [42, 36], [52, 46], [62, 34], [74, 44], [86, 36], [98, 44]], 2), ['d', 'M0 14H106']]),
  SEP('sp_disc', 'Vacuum disc filter', 'FL', 110, 74, [[0, 50, 'Slurry in'], [55, 74, 'Cake out'], [110, 34, 'Filtrate']], [['p', 'M4 42V74H106V42'], ['t', 'M0 34H110M0 50H4'], ['p', [22, 38, 54, 70, 86].map((x) => `M${x - 4} 34A4 30 0 1 0 ${x + 4} 34A4 30 0 1 0 ${x - 4} 34Z`).join('')], ['d', 'M4 50H106']]),
  SEP('sp_leaf', 'Candle / leaf pressure filter', 'F', 56, 110, [[0, 74, 'Slurry in'], [56, 14, 'Filtrate'], [28, 110, 'Cake out']], [['p', 'M0 12A28 12 0 0 1 56 12V76L36 104V110H20V104L0 76Z'], ['n', 'M0 22H56'], ['t', each(10, 46, 9, (x) => `${r(x - 2, 22, 4, 46)}`)]]),
  SEP('sp_sand', 'Multimedia / sand filter', 'F', 60, 100, [[30, 0, 'Feed'], [30, 100, 'Filtrate'], [60, 18, 'Backwash out']], [['p', vessel(0, 0, 60, 100, 13)], ['t', 'M0 34H60M0 54H60M0 78H60'], ...dots(grid(6, 40, 50, 9, 9, 8), 1.6), ...dots(grid(9, 63, 44, 9, 14, 9), 3)]),
  SEP('sp_spiral', 'Spiral concentrator', 'SL', 50, 104, [[25, 0, 'Feed'], [0, 104, 'Concentrate'], [50, 104, 'Tailings']], [['n', 'M25 0V96'], ['p', 'M4 14L46 24V30L4 20ZM4 40L46 50V56L4 46ZM4 66L46 76V82L4 72Z'], ['n', 'M46 27L4 43M46 53L4 69M46 79L10 92'], ['p', r(8, 92, 34, 12)], ['n', 'M0 104H50M25 92V104']]),
  SEP('sp_table', 'Shaking table', 'ST', 120, 56, [[0, 8, 'Feed'], [120, 24, 'Concentrate'], [60, 56, 'Tailings']], [['p', 'M0 0H104L120 40H16Z'], ['t', 'M10 8H92M13 16H82M16 24H72M19 32H62'], ['n', 'M22 40V50M112 40V50M60 40V56M0 8H3M114 24H120']]),
  SEP('sp_classifier', 'Spiral classifier', 'CL', 140, 74, [[20, 0, 'Feed'], [0, 44, 'Fines overflow'], [140, 10, 'Coarse out']], [['p', 'M0 40V66L26 74L134 28V6L30 44Z'], ['n', 'M20 0V38M134 10H140'], ['t', 'M20 62L132 14M36 62L32 46M54 54L50 38M72 47L68 31M90 39L86 23M108 31L104 16']]),
  SEP('sp_dust', 'Bag filter / dust collector', 'DC', 70, 110, [[0, 56, 'Dusty gas in'], [70, 12, 'Clean gas'], [35, 110, 'Dust out']], [['p', 'M0 0H70V70L42 104V110H28V104L0 70Z'], ['n', 'M0 22H70'], ['t', each(10, 60, 12.5, (x) => `M${x - 3} 22V58H${x + 3}V22`)]]),
  // ---- Size reduction & handling
  SOL('so_jaw', 'Jaw crusher', 'CR', 64, 60, [[32, 0, 'Feed'], [36, 60, 'Product']], [['p', 'M0 0H64V60H0Z'], ['b', 'M12 4L28 54M54 4L42 54'], ['t', `${c(50, 14, 7)}M22 20L30 24M38 16L44 20M30 36L36 38`]]),
  SOL('so_cone', 'Cone / gyratory crusher', 'CR', 70, 64, [[35, 0, 'Feed'], [35, 64, 'Product']], [['p', 'M0 0H70L58 36H12Z'], ['p', 'M35 8L54 42H16Z'], ['p', r(16, 42, 38, 14)], ['n', 'M35 56V64']]),
  SOL('so_hpgr', 'High-pressure grinding rolls', 'CR', 80, 64, [[40, 0, 'Feed'], [40, 64, 'Product']], [['p', 'M24 0H56L46 16H34Z'], ['p', c(20, 34, 18) + c(60, 34, 18)], ['t', 'M20 34H20.1M60 34H60.1M12 24A12 12 0 0 1 27 24M68 24A12 12 0 0 0 53 24'], ['n', 'M40 52V64']]),
  SOL('so_stirred', 'Stirred / regrind mill', 'ML', 50, 110, [[0, 92, 'Feed'], [50, 28, 'Product']], [['p', r(0, 18, 50, 92)], ['p', r(15, 0, 20, 12)], ['t', `M25 12V96${each(40, 96, 14, (y) => `M12 ${y}H38`)}`], ...dots([[8, 60], [42, 74], [9, 82], [42, 48], [8, 102], [40, 103]], 2)]),
  UT('ut_boiler', 'Steam boiler', 'SB', 110, 96, [[0, 70, 'Feed water'], [60, 0, 'Steam'], [82, 96, 'Blowdown'], [0, 86, 'Fuel and air']], [['p', r(10, 30, 84, 58)], ['p', drum(22, 8, 66, 22, 9)], ['p', 'M94 88V0H106V88Z'], ['n', 'M60 0V8M0 70H10M0 86H10M82 88V96'], ['t', 'M34 30V44M46 30V44M64 30V44M76 30V44M22 82Q14 68 24 58Q34 68 26 82M40 82Q32 68 42 58Q52 68 44 82M66 48V82M76 48V82M86 48V82'], ['d', 'M28 20H82']]),
  UT('ut_whb', 'Waste-heat boiler', 'WB', 130, 78, [[0, 54, 'Hot gas in'], [20, 0, 'Feed water'], [84, 0, 'Steam'], [108, 14, 'Blowdown'], [130, 54, 'Cooled gas']], [['p', 'M0 44L14 32H116L130 44V64L116 76H14L0 64Z'], ['p', drum(12, 6, 90, 18, 8)], ['n', 'M20 0V6M84 0V6M102 14H108'], ['t', each(28, 104, 12, (x) => `M${x} 24V70`)], ['d', 'M18 16H96']]),
  UT('ut_turbine', 'Steam turbine and generator', 'TG', 130, 80, [[8, 0, 'Steam in'], [56, 80, 'Exhaust steam']], [['p', 'M8 28L60 8V72L8 52Z'], ['p', c(102, 40, 24)], ['n', 'M8 0V28M60 40H78M56 71V80'], ['t', 'M112 32A13 13 0 1 0 112 48V41H103'], ['b', 'M66 34V46']]),
  UT('ut_acid', 'Sulfuric acid plant', 'AP', 150, 106, [[0, 78, 'Sulfur or SO2 gas'], [150, 92, 'Acid'], [40, 40, 'Steam'], [136, 0, 'Tail gas'], [0, 92, 'Water']], [['p', drum(4, 64, 44, 34, 10)], ['p', vessel(56, 20, 30, 84, 9)], ['p', vessel(96, 34, 20, 70, 7)], ['p', vessel(126, 34, 20, 70, 7)], ['n', 'M40 40V65M48 80H56M71 20V10H106V34M136 34V0M146 92H150M0 78H4M0 92H7M116 92H126'], ['t', 'M56 42H86M56 58H86M56 74H86M96 52L116 66M116 52L96 66M126 52L146 66M146 52L126 66M16 90Q12 78 20 70Q28 78 24 90']]),
  UT('ut_oxygen', 'Oxygen plant (VPSA / cryogenic)', 'OX', 120, 96, [[0, 86, 'Air'], [120, 46, 'Oxygen'], [36, 0, 'Waste gas']], [['p', vessel(8, 16, 22, 78, 8)], ['p', vessel(42, 16, 22, 78, 8)], ['p', vessel(78, 8, 34, 86, 12)], ['n', 'M19 16V8H53V16M36 8V0M0 86H8M64 80H78M112 46H120'], ['t', 'M8 36H30M8 76H30M42 36H64M42 76H64M92 40A8 8 0 1 0 92 56A8 8 0 1 0 92 40M102 52H108L102 60H108']]),
  SOL('so_screw', 'Screw conveyor', 'CV', 140, 36, [[16, 0, 'In'], [124, 36, 'Out']], [['p', r(8, 8, 124, 20)], ['p', r(132, 11, 8, 14)], ['n', 'M16 0V8M124 28V36'], ['t', `M8 18H132${each(14, 118, 13, (x) => `M${x} 27L${x + 8} 9`)}`]]),
  SOL('so_feeder', 'Vibrating feeder', 'FD', 90, 44, [[18, 0, 'In'], [90, 26, 'Out']], [['p', 'M0 6H10V18H90V26L0 30Z'], ['n', 'M18 0V6'], ['t', 'M16 29L12 34L20 37L14 44M70 27L66 33L74 37L68 44']]),
  SOL('so_elevator', 'Bucket elevator', 'BE', 44, 140, [[0, 122, 'In'], [44, 24, 'Out']], [['p', 'M6 0H38V16H44V32H38V140H6V130H0V114H6Z'], ['t', `${c(22, 14, 8)}${c(22, 126, 8)}M14 14V126M30 14V126${each(28, 108, 16, (y) => `M14 ${y}H8V${y + 7}L14 ${y + 9}M30 ${y}H36V${y + 7}L30 ${y + 9}`)}`]]),
  SOL('so_fluid_bed', 'Fluidised-bed roaster / calciner', 'RO', 80, 130, [[0, 72, 'Feed'], [40, 0, 'Off-gas'], [40, 130, 'Air'], [80, 82, 'Product']], [['p', 'M0 14A40 14 0 0 1 80 14V48L68 62V98L46 124V130H34V124L12 98V62L0 48Z'], ['n', 'M0 72H12M68 82H80'], ['d', 'M12 96H68'], ...dots(grid(20, 74, 42, 16, 10, 8), 2)]),
  SOL('so_hearth', 'Multiple-hearth furnace', 'RO', 74, 120, [[16, 0, 'Feed'], [56, 0, 'Off-gas'], [37, 120, 'Product']], [['p', 'M0 12A37 10 0 0 1 74 12V108H0Z'], ['n', 'M16 0V7M56 0V7M37 108V120M0 30H28M46 30H74M10 48H64M0 66H28M46 66H74M10 84H64'], ['t', 'M37 16V108M20 24H54M20 42H54M20 60H54M20 78H54M20 96H54']]),
  SOL('so_spray', 'Spray dryer', 'DR', 90, 130, [[45, 0, 'Feed'], [0, 26, 'Hot air'], [90, 78, 'Exhaust'], [45, 130, 'Powder']], [['p', 'M0 12H90V74L52 122V130H38V122L0 74Z'], ['n', 'M45 0V20'], ['t', 'M39 20H51M45 22L22 48M45 22L34 54M45 22V56M45 22L56 54M45 22L68 48M90 78H76V70']]),
  // ---- Vessels & tanks
  VES('ve_roof', 'Covered tank', 'TK', 80, 80, [[0, 30, 'In'], [80, 70, 'Out'], [40, 0, 'Vent'], [40, 80, 'Drain']], [['p', 'M0 14L40 0L80 14V80H0Z'], ['n', 'M0 14H80'], ['d', 'M0 26H80']]),
  VES('ve_sump', 'Sump with pump', 'SU', 90, 80, [[0, 22, 'In'], [90, 6, 'Out']], [['p', 'M0 16V80H78V16'], ['p', r(38, 0, 14, 12)], ['n', 'M45 12V58M56 64V6H90'], ['p', c(45, 64, 9)], ['d', 'M0 32H78'], ['n', 'M54 64H56']]),
  VES('ve_ibc', 'IBC / tote', 'IB', 50, 60, [[25, 0, 'Fill'], [50, 48, 'Out']], [['p', r(0, 6, 50, 46)], ['n', 'M19 6V0H31V6M4 52V60M46 52V60M0 60H50'], ['t', 'M12 6V52M25 6V52M38 6V52M0 21H50M0 37H50']]),
  // ---- Pumps & machines
  PMP('pu_metering', 'Metering / dosing pump', 'P', 44, 50, [[22, 50, 'Suction'], [22, 0, 'Discharge']], [['p', r(26, 14, 18, 22)], ['p', c(20, 25, 14)], ['n', 'M22 0V11M22 39V50'], ['t', 'M8 33L32 17M26 17H32V23']]),
  PMP('pu_sump', 'Vertical sump pump', 'P', 40, 90, [[20, 90, 'Suction'], [40, 22, 'Discharge']], [['p', r(10, 0, 16, 14)], ['n', 'M4 20H40M18 14V62M32 74V22H40'], ['p', c(18, 74, 12)], ['n', 'M20 86V90M30 74H32']]),
  PMP('pu_cavity', 'Progressive cavity pump', 'P', 100, 34, [[34, 0, 'Suction'], [100, 20, 'Discharge']], [['p', r(0, 11, 22, 18)], ['p', r(22, 8, 24, 24)], ['p', r(46, 11, 46, 18)], ['n', 'M34 0V8M92 20H100'], ['t', 'M46 20Q52 12 58 20Q64 28 70 20Q76 12 82 20Q87 27 92 20']]),
  PMP('pu_gear', 'Gear pump', 'P', 40, 40, [[0, 20, 'Suction'], [40, 20, 'Discharge']], [['p', c(20, 20, 17)], ['t', `${c(20, 13, 6.5)}${c(20, 27, 6.5)}M0 20H3M37 20H40`]]),
  // ---- Instruments and fittings
  INS('in_ph', 'pH / ORP probe', 'AE', 20, 38, [[10, 0, 'Signal']], [['n', 'M10 0V8'], ['p', r(4, 8, 12, 10)], ['p', 'M6 18H14V34A4 4 0 0 1 6 34Z'], ['k', c(10, 34, 2.5)]], { pid: true }),
  INS('in_density', 'Nuclear density gauge', 'DE', 40, 34, [[0, 17, 'In'], [40, 17, 'Out'], [20, 0, 'Signal']], [['n', 'M0 17H40'], ['p', r(12, 0, 16, 10) + r(12, 24, 16, 10)], ['d', 'M20 10V24']], { pid: true }),
  FIT('ft_splitter', 'Distribution / splitter box', 'DB', 70, 44, [[35, 0, 'In'], [12, 44, 'Out 1'], [35, 44, 'Out 2'], [58, 44, 'Out 3']], [['p', 'M0 6V36H70V6'], ['n', 'M35 0V14M12 36V44M35 36V44M58 36V44M23 36V20M47 36V20'], ['d', 'M0 12H70']]),
  FIT('ft_sight', 'Sight glass', 'SG', 34, 24, [[0, 12, 'In'], [34, 12, 'Out']], [['n', 'M0 12H5M29 12H34'], ['p', c(17, 12, 11)], ['t', c(17, 12, 6)]], { pid: true }),
]
