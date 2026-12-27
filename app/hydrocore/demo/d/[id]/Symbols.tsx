// SVG shapes for the PFD / P&ID symbol library, drawn in each symbol's local box (see SYMBOLS in drawingModel).
// Black line work on white paper, so exports and prints look like ordinary engineering drawings.

import { Children, cloneElement, isValidElement, type ReactNode } from 'react'
import { SYM, dims, type DItem, type Shape } from '@/lib/hydrocore/drawingModel'

export const INK = '#111827'
// Not plain #fff: the light theme remaps svg [fill="#fff"] to dark ink, which would hide the symbols.
export const PAPER = '#fffffe'
const sw = 2

/** Instrument tag split for a bubble: letters on top, loop number below (FIC-101 -> FIC / 101). */
export function splitTag(tag: string) {
  const m = tag.trim().match(/^([A-Za-z]+)[\s-]*(.*)$/)
  return m ? [m[1].toUpperCase(), m[2]] : [tag, '']
}

export function SymbolShape({ id, tag = '', mirror }: { id: string; tag?: string; mirror?: boolean }) {
  const p = { fill: PAPER, stroke: INK, strokeWidth: sw, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  const n = { fill: 'none', stroke: INK, strokeWidth: sw, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  const thin = { ...n, strokeWidth: 1.2 }
  const bubble = (inner?: JSX.Element) => {
    const [a, b] = splitTag(tag)
    return (
      <g>
        {inner}
        <text x={18} y={b ? 16 : 22} textAnchor="middle" fontSize={a.length > 3 ? 8.5 : 10} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">{a}</text>
        {b && <text x={18} y={28} textAnchor="middle" fontSize={9} fill={INK} fontFamily="Arial, sans-serif">{b}</text>}
      </g>
    )
  }
  switch (id) {
    // ---- Vessels & tanks
    case 'tank':
      return <g><path d="M0 0V70H60V0" {...p} /><path d="M0 8H60" {...thin} strokeDasharray="4 3" /></g>
    case 'tank_agitated':
      return (
        <g>
          <path d="M0 16V96H70V16" {...p} />
          <rect x={27} y={0} width={16} height={11} {...p} />
          <path d="M35 11V74M20 70L35 74L50 70M20 78L35 74L50 78" {...n} />
          <path d="M0 24H70" {...thin} strokeDasharray="4 3" />
        </g>
      )
    case 'vessel_v':
      return <path d="M0 16A25 16 0 0 1 50 16V84A25 16 0 0 1 0 84Z" {...p} />
    case 'vessel_h':
      return <path d="M16 0H94A16 25 0 0 1 94 50H16A16 25 0 0 1 16 0Z" {...p} />
    case 'autoclave':
      return (
        <g>
          <path d="M20 14H130A20 25 0 0 1 130 64H20A20 25 0 0 1 20 14Z" {...p} />
          {[45, 75, 105].map((x) => <path key={x} d={`M${x} 14V64`} {...thin} />)}
          {[30, 60, 90, 120].map((x) => <g key={x}><rect x={x - 5} y={2} width={10} height={8} {...p} /><path d={`M${x} 10V48M${x - 8} 46H${x + 8}`} {...thin} /></g>)}
        </g>
      )
    case 'pond':
      return <g><path d="M0 4L16 34H104L120 4" {...p} /><path d="M10 14H110" {...thin} strokeDasharray="5 4" /></g>
    case 'stockpile':
      return <path d="M0 50L50 0L100 50Z" {...p} />
    case 'bin':
      return <path d="M0 0H50V50L32 80H18L0 50Z" {...p} />

    // ---- Separation
    case 'reactor_jacketed':
      return (
        <g>
          <path d="M4 18A31 14 0 0 1 66 18V82A31 14 0 0 1 4 82Z" {...p} />
          <path d="M10 30V80A25 10 0 0 0 60 80V30" {...thin} strokeDasharray="5 3" />
          <path d="M35 4V60M24 56L35 60L46 56" {...n} /><rect x={29} y={-6} width={12} height={10} {...p} />
        </g>
      )
    case 'tank_cone':
      return <path d="M0 0H60V58L30 90L0 58Z" {...p} />
    case 'sphere':
      return <g><circle cx={30} cy={32} r={30} {...p} /><path d="M10 54L6 70M50 54L54 70" {...n} /></g>

    case 'thickener':
      return (
        <g>
          <path d="M0 10V34L52 58H68L120 34V10" {...p} />
          <path d="M0 10H120" {...n} />
          <path d="M60 0V52M22 38L60 50L98 38" {...thin} />
          <path d="M112 10V16H120" {...thin} />
        </g>
      )
    case 'cyclone':
      return <g><path d="M0 0H40V22L24 80H16L0 22Z" {...p} /><rect x={14} y={0} width={12} height={16} {...p} /></g>
    case 'screen':
      return (
        <g>
          <path d="M0 4L100 26V36L0 14Z" {...p} />
          <path d="M8 10L92 28" {...thin} strokeDasharray="3 3" />
          <path d="M20 26L24 44M76 36L80 44" {...thin} />
        </g>
      )
    case 'filter_press':
      return (
        <g>
          <rect x={0} y={4} width={110} height={38} {...p} />
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${14 + i * 10} 4V42`} {...thin} />)}
          <path d="M40 42L55 50L70 42" {...thin} />
        </g>
      )
    case 'belt_filter':
      return (
        <g>
          <circle cx={12} cy={16} r={10} {...p} /><circle cx={118} cy={16} r={10} {...p} />
          <path d="M12 6H118M12 26H118" {...n} />
          <path d="M30 26V36H100V26" {...thin} />
        </g>
      )
    case 'flotation':
      return (
        <g>
          <path d="M0 6V70H70V14H80V6" {...p} />
          <path d="M40 0V54M30 56H50" {...thin} />
          {[[18, 26], [28, 34], [52, 30], [60, 22], [22, 44]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.5} {...thin} />)}
          <path d="M0 14H70" {...thin} strokeDasharray="4 3" />
        </g>
      )
    case 'magsep':
      return (
        <g>
          <circle cx={36} cy={28} r={22} {...p} />
          <path d="M18 14A22 22 0 0 1 54 14" {...n} strokeWidth={5} />
          <path d="M0 14H14M20 50V60M52 50V60" {...thin} />
        </g>
      )

    // ---- Size reduction & handling
    case 'centrifuge':
      return (
        <g>
          <path d="M6 10H86L104 20V30L86 40H6Z" {...p} />
          <path d="M0 25H104M14 10V40" {...thin} />
          <path d="M55 40V50" {...n} />
        </g>
      )
    case 'drum_filter':
      return (
        <g>
          <path d="M4 34V58H86V34" {...p} />
          <circle cx={45} cy={30} r={26} {...p} />
          <path d="M45 30L64 12" {...thin} /><circle cx={45} cy={30} r={3} fill={INK} />
          <path d="M4 42H86" {...thin} strokeDasharray="4 3" />
        </g>
      )
    case 'cartridge_filter':
      return (
        <g>
          <path d="M2 10A18 8 0 0 1 38 10V66H2Z" {...p} />
          {[12, 20, 28].map((x) => <path key={x} d={`M${x} 18V60`} {...thin} strokeDasharray="3 2" />)}
          <path d="M20 66V76" {...n} />
        </g>
      )

    case 'crusher':
      return <g><path d="M0 0H60L40 60H20Z" {...p} /><path d="M12 8L26 52M48 8L34 52" {...thin} /></g>
    case 'mill':
      return (
        <g>
          <rect x={14} y={4} width={102} height={52} rx={6} {...p} />
          <rect x={0} y={20} width={14} height={20} {...p} /><rect x={116} y={20} width={14} height={20} {...p} />
          {[[34, 40], [48, 46], [62, 42], [78, 46], [92, 40], [56, 32]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4} {...thin} />)}
        </g>
      )
    case 'conveyor':
      return (
        <g>
          <circle cx={10} cy={20} r={8} {...p} /><circle cx={130} cy={10} r={8} {...p} />
          <path d="M10 12L130 2M10 28L130 18" {...n} />
        </g>
      )
    case 'kiln':
      return (
        <g>
          <path d="M0 4L150 22V40L0 22Z" {...p} />
          <path d="M40 9V27M110 17V35" {...n} strokeWidth={4} />
        </g>
      )

    // ---- Hydromet units
    case 'mixer_settler':
      return (
        <g>
          <rect x={0} y={14} width={40} height={42} {...p} />
          <rect x={14} y={0} width={12} height={8} {...p} />
          <path d="M20 8V44M10 42L20 46L30 42" {...thin} />
          <rect x={40} y={26} width={110} height={30} {...p} />
          <path d="M44 36H146" {...thin} strokeDasharray="5 3" />
          <path d="M132 26V48" {...thin} />
        </g>
      )
    case 'column':
      return (
        <g>
          <path d="M0 12A22 12 0 0 1 44 12V98A22 12 0 0 1 0 98Z" {...p} />
          <path d="M0 34H44M0 76H44" {...thin} />
          <path d="M0 34L44 76M44 34L0 76" {...thin} strokeDasharray="3 3" />
        </g>
      )
    case 'ew_cell':
      return (
        <g>
          <path d="M0 6V54H120V6" {...p} />
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${16 + i * 11} 0V44`} {...n} strokeWidth={i % 2 ? 3 : 1.5} />)}
        </g>
      )
    case 'crystalliser':
      return (
        <g>
          <path d="M0 12A30 12 0 0 1 60 12V64L36 100H24L0 64Z" {...p} />
          <path d="M30 0V58M20 56H40" {...thin} />
        </g>
      )

    // ---- Pumps & machines
    case 'pump':
      return <g><path d="M6 33L0 40H40L34 33" {...p} /><circle cx={20} cy={20} r={17} {...p} /><path d="M20 3H40" {...n} /></g>
    case 'pump_pd':
      return <g><circle cx={20} cy={20} r={17} {...p} /><path d="M8 20H32M20 8L32 20L20 32" {...thin} /></g>
    case 'blower':
      return <g><circle cx={20} cy={20} r={17} {...p} /><path d="M8 9L34 15M8 31L34 25" {...n} /></g>
    case 'compressor':
      return <g><circle cx={22} cy={20} r={18} {...p} /><path d="M8 8L36 13V27L8 32" {...n} /></g>
    case 'agitator':
      return <g><rect x={7} y={0} width={16} height={12} {...p} /><path d="M15 12V54M2 50L15 56L28 50" {...n} /></g>

    // ---- Heat transfer
    case 'pump_diaphragm':
      return <g><circle cx={20} cy={20} r={17} {...p} /><path d="M20 4Q30 20 20 36" {...n} /><path d="M6 20H14M26 20H34" {...thin} /></g>
    case 'pump_peristaltic':
      return <g><circle cx={20} cy={20} r={17} {...p} /><path d="M0 30Q4 6 20 6Q36 6 40 30" {...n} /><circle cx={20} cy={20} r={3} fill={INK} /></g>
    case 'pump_vacuum':
      return <g><circle cx={20} cy={20} r={17} {...p} /><path d="M8 26L20 8L32 26" {...n} /><circle cx={20} cy={26} r={3} {...thin} /></g>
    case 'static_mixer':
      return <g><rect x={0} y={2} width={60} height={16} {...p} /><path d="M6 2L18 18L30 2L42 18L54 2" {...thin} /></g>
    case 'ejector':
      return <g><path d="M0 9H20L34 13V17L20 21H0ZM34 13L70 6V24L34 17Z" {...p} /><path d="M24 0V11" {...n} /></g>

    case 'hx':
      return <g><circle cx={25} cy={25} r={24} {...p} /><path d="M0 25H10L16 12L28 38L34 25H50" {...n} /></g>
    case 'hx_shell':
      return (
        <g>
          <path d="M14 4H106A14 18 0 0 1 106 40H14A14 18 0 0 1 14 4Z" {...p} />
          <path d="M14 4V40M106 4V40M20 16H100M20 28H100" {...thin} />
        </g>
      )
    case 'plate_hx':
      return <g><rect x={6} y={0} width={28} height={70} {...p} />{[12, 18, 24, 30].map((x) => <path key={x} d={`M${x - 2} 4L${x + 2} 66`} {...thin} />)}</g>

    // ---- Valves
    case 'air_cooler':
      return (
        <g>
          <rect x={0} y={24} width={100} height={20} {...p} />
          <path d="M4 34H96" {...thin} />
          {[30, 70].map((x) => <g key={x}><path d={`M${x - 14} 10L${x + 14} 18M${x - 14} 18L${x + 14} 10`} {...thin} /><path d={`M${x} 14V24`} {...thin} /></g>)}
        </g>
      )
    case 'heater_electric':
      return <g><rect x={1} y={1} width={48} height={48} rx={4} {...p} /><path d="M0 25H10L14 15L20 35L26 15L32 35L36 25H50" {...n} /></g>
    case 'fired_heater':
      return (
        <g>
          <path d="M2 100V40L18 24H52L68 40V100Z" {...p} />
          <path d="M28 24V0H42V24" {...p} />
          <path d="M0 80H20V50H50V40H70" {...thin} />
          <path d="M28 98Q22 88 30 82Q34 90 35 84Q40 90 36 98" {...thin} />
        </g>
      )
    case 'cooling_tower':
      return (
        <g>
          <path d="M10 90Q24 50 14 10H66Q56 50 70 90Z" {...p} />
          <path d="M0 30H20M60 80H80" {...n} />
          <path d="M22 22H58" {...thin} strokeDasharray="4 3" />
        </g>
      )
    case 'coil':
      return <g><path d="M0 6H8Q12 6 12 14Q12 24 18 24Q24 24 24 14Q24 6 30 6Q36 6 36 14Q36 24 42 24Q46 24 46 14V6H50" {...n} /></g>

    case 'v_gate':
      return <path d="M0 0L30 16V0L0 16Z" {...p} />
    case 'v_globe':
      return <g><path d="M0 0L30 16V0L0 16Z" {...p} /><circle cx={15} cy={8} r={4} fill={INK} /></g>
    case 'v_ball':
      return <g><path d="M0 0L30 16V0L0 16Z" {...p} /><circle cx={15} cy={8} r={5} {...p} /></g>
    case 'v_butterfly':
      return <g><path d="M0 0V20M30 0V20M0 10H30" {...n} /><path d="M8 18L22 2" {...n} /><circle cx={15} cy={10} r={2.5} fill={INK} /></g>
    case 'v_check':
      return <g><path d="M0 0L30 16V0L0 16Z" {...p} /><path d="M15 8L30 0V16Z" fill={INK} /></g>
    case 'v_plug':
      return <g><path d="M0 0L30 16V0L0 16Z" {...p} /><rect x={11} y={4} width={8} height={8} {...p} /></g>
    case 'v_3way':
      return <g><path d="M0 0L15 8L0 16ZM30 0L15 8L30 16ZM7 26L15 8L23 26Z" {...p} /></g>
    case 'v_control':
      return (
        <g>
          <path d="M0 24L30 40V24L0 40Z" {...p} />
          <path d="M15 32V14" {...n} />
          <path d="M3 14A12 10 0 0 1 27 14Z" {...p} />
        </g>
      )
    case 'v_relief':
      return (
        <g>
          <path d="M4 36L12 22L20 36Z" {...p} />
          <path d="M12 22L34 14V30Z" {...p} />
          <path d="M12 22V2M6 6L18 9L6 12L18 15" {...thin} />
        </g>
      )

    // ---- Instruments
    case 'v_diaphragm':
      return <g><path d="M0 8L30 24V8L0 24Z" {...p} /><path d="M5 8Q15 -2 25 8" {...n} /></g>
    case 'v_pinch':
      return <g><path d="M0 0L30 16V0L0 16Z" {...p} /><path d="M15 0V4M15 12V16" {...n} strokeWidth={3} /></g>
    case 'v_knife':
      return <g><path d="M0 12L30 28V12L0 28Z" {...p} /><path d="M15 20V2M9 2H21" {...n} /></g>
    case 'v_needle':
      return <g><path d="M0 10L30 26V10L0 26Z" {...p} /><path d="M10 0H20L15 18Z" fill={INK} stroke={INK} strokeWidth={1} /></g>
    case 'v_angle':
      return <g><path d="M0 0V16L8 8Z" {...p} /><path d="M0 16H16L8 8Z" {...p} transform="translate(0 0)" /><path d="M8 8L16 24H0Z" {...p} /></g>
    case 'v_solenoid':
      return <g><path d="M0 24L30 40V24L0 40Z" {...p} /><path d="M15 32V14" {...n} /><rect x={6} y={0} width={18} height={14} {...p} /><text x={15} y={11} textAnchor="middle" fontSize={10} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">S</text></g>
    case 'v_motor':
      return <g><path d="M0 26L30 42V26L0 42Z" {...p} /><path d="M15 34V16" {...n} /><circle cx={15} cy={9} r={8} {...p} /><text x={15} y={12.5} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">M</text></g>
    case 'rupture_disc':
      return <g><path d="M12 30V18M12 0V8" {...n} /><path d="M2 18H22M2 10Q12 0 22 10" {...n} /></g>

    case 'i_field':
      return bubble(<circle cx={18} cy={18} r={17} {...p} />)
    case 'i_panel':
      return bubble(<g><circle cx={18} cy={18} r={17} {...p} /><path d="M1 18H35" {...n} /></g>)
    case 'i_dcs':
      return bubble(<g><rect x={1} y={1} width={34} height={34} {...p} /><circle cx={18} cy={18} r={17} {...n} /><path d="M1 18H35" {...n} /></g>)
    case 'i_aux':
      return bubble(<g><circle cx={18} cy={18} r={17} {...p} /><path d="M1 16H35M1 20H35" {...n} strokeWidth={1.4} /></g>)
    case 'i_plc':
      return bubble(<g><rect x={1} y={1} width={34} height={34} {...p} /><path d="M18 1L35 18L18 35L1 18Z" {...n} /><path d="M1 18H35" {...n} /></g>)
    case 'orifice':
      return <g><path d="M0 15H20" {...n} /><path d="M7 0V30M13 0V30" {...n} strokeWidth={2.5} /></g>
    case 'rotameter':
      return <g><path d="M6 0H18L15 36H9Z" {...p} /><path d="M9 22H15" {...n} strokeWidth={3} /></g>

    // ---- Fittings
    case 'magmeter':
      return <g><path d="M0 12H6M30 12H36" {...n} /><rect x={6} y={2} width={24} height={20} {...p} /><text x={18} y={16} textAnchor="middle" fontSize={11} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">M</text></g>
    case 'coriolis':
      return <g><path d="M0 24H8V6Q18 -4 28 6V24H36" {...n} /><path d="M12 24V10Q18 4 24 10V24" {...thin} /></g>
    case 'ultrasonic':
      return <g><rect x={7} y={0} width={16} height={14} {...p} /><path d="M15 14V30M8 20Q15 26 22 20M5 25Q15 33 25 25" {...thin} /></g>
    case 'thermowell':
      return <g><path d="M8 0V8" {...n} /><path d="M4 8H12V30A4 4 0 0 1 4 30Z" {...p} /></g>
    case 'level_gauge':
      return <g><path d="M10 0V6M10 58V64M4 6H16M4 58H16" {...n} /><rect x={5} y={6} width={10} height={52} {...p} /><path d="M5 30H15" {...thin} /></g>
    case 'sample_point':
      return <g><path d="M12 0V12" {...n} /><path d="M2 12H22L18 30H6Z" {...p} /><text x={12} y={25} textAnchor="middle" fontSize={8} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">S</text></g>

    case 'reducer':
      return <path d="M0 0L20 6V14L0 20Z" {...p} />
    case 'strainer':
      return <g><path d="M0 6H30" {...n} /><path d="M8 6L18 22" {...n} /><rect x={14} y={18} width={10} height={8} transform="rotate(-30 19 22)" {...p} /></g>
    case 'blind':
      return <g><path d="M7 0V34" {...n} /><circle cx={7} cy={9} r={6} fill={INK} stroke={INK} /><circle cx={7} cy={25} r={6} {...p} /></g>
    case 'flange':
      return <g><path d="M0 13H12" {...n} /><path d="M4 0V26M8 0V26" {...n} strokeWidth={2.5} /></g>
    case 'hose':
      return <path d="M0 8H5Q8 0 11 8Q14 16 17 8Q20 0 23 8Q26 16 29 8H34" {...n} />
    case 'vent':
      return <path d="M12 30V8Q12 2 18 2Q24 2 24 8" {...n} />
    case 'drain':
      return <g><path d="M12 0V12" {...n} /><path d="M2 12H22L14 22V30H10V22Z" {...p} /></g>
    case 'spray':
      return <g><path d="M15 0V10" {...n} /><path d="M9 10H21L18 16H12Z" {...p} /><path d="M15 16V28M13 16L4 28M17 16L26 28" {...thin} strokeDasharray="2 2" /></g>
    case 'flame_arrestor':
      return <g><path d="M0 10H6M24 10H30" {...n} /><rect x={6} y={0} width={18} height={20} {...p} />{[10, 15, 20].map((x) => <path key={x} d={`M${x} 2V18`} {...thin} />)}</g>
    case 'steam_trap':
      return <g><path d="M0 12H2M22 12H24" {...n} /><circle cx={12} cy={12} r={10} {...p} /><text x={12} y={16} textAnchor="middle" fontSize={11} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">T</text></g>

    case 'node':
      return <circle cx={5} cy={5} r={4} fill={INK} />

    // ---- Annotation
    case 'offpage':
      return (
        <g>
          <path d={mirror ? 'M76 0H14L0 12L14 24H76Z' : 'M0 0H62L76 12L62 24H0Z'} {...p} />
          <text x={mirror ? 45 : 31} y={16} textAnchor="middle" fontSize={tag.length > 12 ? 7.5 : tag.length > 9 ? 8.5 : 10} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">{tag.slice(0, 16)}</text>
        </g>
      )
    case 'autotable':
      return <g><rect x={0} y={0} width={240} height={40} {...p} /><path d="M0 14H240M0 27H240M70 0V40M160 0V40" {...thin} /></g>
    case 'stream_no':
      return (
        <g>
          <path d="M13 0L26 13L13 26L0 13Z" {...p} strokeWidth={1.5} />
          <text x={13} y={17} textAnchor="middle" fontSize={tag.length > 2 ? 9 : 11} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">{tag}</text>
        </g>
      )
    case 'text':
      return <rect x={0} y={0} width={120} height={20} fill="transparent" />
    default: {
      const own = SYM[id]
      if (own?.art) return <g>{own.art.map(([k, d], i) => k === 'k' ? <path key={i} d={d} fill={INK} /> : <path key={i} d={d} {...(k === 'p' ? p : k === 'n' ? n : k === 'b' ? { ...n, strokeWidth: 3.5 } : thin)} strokeDasharray={k === 'd' ? '4 3' : undefined} />)}</g>
      return own?.shapes ? <OwnShapes shapes={own.shapes} mirror={mirror} /> : <rect x={0} y={0} width={30} height={30} {...p} />
    }
  }
}

/** Line work of a symbol drawn by the user. Text stays readable when the symbol is mirrored. */
export function OwnShapes({ shapes, mirror }: { shapes: Shape[]; mirror?: boolean }) {
  return <g>{shapes.map((s, i) => <OwnShape key={i} s={s} mirror={mirror} />)}</g>
}
export function OwnShape({ s, mirror }: { s: Shape; mirror?: boolean }) {
  const st = { fill: s.fill === 'ink' ? INK : s.fill === 'paper' ? PAPER : 'none', stroke: INK, strokeWidth: s.thin ? 1.2 : sw, strokeDasharray: s.dash ? '4 3' : undefined, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  if (s.t === 'rect') return <rect x={s.x} y={s.y} width={s.w} height={s.h} {...st} />
  if (s.t === 'poly') return <path d={s.pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('') + (s.closed ? 'Z' : '')} {...st} />
  if (s.t === 'curve') return <path d={`M${s.pts[0].x} ${s.pts[0].y}Q${s.pts[1].x} ${s.pts[1].y} ${s.pts[2].x} ${s.pts[2].y}`} {...st} />
  if (s.t === 'text') return <text x={s.x} y={s.y} textAnchor="middle" fontSize={s.size} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif" transform={mirror ? `matrix(-1 0 0 1 ${2 * s.x} 0)` : undefined}>{s.text}</text>
  return <ellipse cx={s.x + s.w / 2} cy={s.y + s.h / 2} rx={s.w / 2} ry={s.h / 2} {...st} />
}

// ---------- symbols at another size ----------
/** Scales path data. Every command used by the symbols is linear in x and y, and arcs are never turned. */
export function scalePath(d: string, kx: number, ky: number) {
  const r = (v: number) => String(Math.round(v * 100) / 100)
  return (d.match(/[A-Za-z][^A-Za-z]*/g) ?? []).map((part) => {
    const c = part[0], v = (part.slice(1).match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? []).map(Number), C = c.toUpperCase()
    const f = C === 'H' ? () => kx : C === 'V' ? () => ky : C === 'A' ? (i: number) => [kx, ky, 1, 1, 1, kx, ky][i % 7] : (i: number) => (i % 2 ? ky : kx)
    return c + v.map((n, i) => r(n * f(i))).join(' ')
  }).join('')
}
/** Moves the geometry of drawn elements to another size. Line widths stay, so all symbols on a sheet keep the same line weight. */
function rescale(node: ReactNode, kx: number, ky: number): ReactNode {
  return Children.map(node, (c) => {
    if (!isValidElement(c)) return c
    const e = c as React.ReactElement<Record<string, any>>, p = e.props
    if (typeof e.type === 'function') return rescale((e.type as (q: unknown) => ReactNode)(p), kx, ky)
    const n = (k: string, f: number) => (p[k] === undefined ? {} : { [k]: Number(p[k]) * f }), m = Math.min(kx, ky)
    const turn = typeof p.transform === 'string' ? { transform: p.transform.replace(/rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/, (_: string, a: string, x: string, y: string) => `rotate(${a} ${+x * kx} ${+y * ky})`).replace(/matrix\(-1 0 0 1 ([-\d.]+) 0\)/, (_: string, x: string) => `matrix(-1 0 0 1 ${+x * kx} 0)`) } : {}
    switch (e.type) {
      case 'path': return cloneElement(e, { d: scalePath(p.d, kx, ky), ...turn })
      case 'rect': return cloneElement(e, { ...n('x', kx), ...n('width', kx), ...n('y', ky), ...n('height', ky), ...n('rx', m), ...n('ry', m), ...turn })
      case 'line': return cloneElement(e, { ...n('x1', kx), ...n('x2', kx), ...n('y1', ky), ...n('y2', ky) })
      case 'ellipse': return cloneElement(e, { ...n('cx', kx), ...n('rx', kx), ...n('cy', ky), ...n('ry', ky) })
      case 'circle': { if (kx === ky) return cloneElement(e, { ...n('cx', kx), ...n('cy', ky), ...n('r', kx) }); const { r, ...q } = p; return <ellipse key={e.key} {...q} cx={p.cx * kx} cy={p.cy * ky} rx={r * kx} ry={r * ky} /> }
      case 'text': return cloneElement(e, { ...n('x', kx), ...n('y', ky), fontSize: Math.round(Number(p.fontSize) * m * 10) / 10, ...turn })
      default: return p.children === undefined ? e : cloneElement(e, {}, rescale(p.children, kx, ky))
    }
  })
}
/** A symbol as placed on the sheet: position, rotation, mirror image and size. */
export function PlacedSymbol({ it }: { it: DItem }) {
  const s = SYM[it.sym], { w, h } = dims(it), flip = it.mirror && !s.inside, kx = it.sx ?? 1, ky = it.sy ?? 1
  // Text in connectors and instrument bubbles stays upright: a connector turned by half a turn points the other way, a bubble looks the same from every side
  const half = it.sym === 'offpage' && it.rot === 180, rot = half || (s.inside && it.sym !== 'offpage') ? 0 : it.rot
  const shape = s.inside ? { id: it.sym, tag: it.tag, ...(it.sym === 'offpage' ? { mirror: !!it.mirror !== half } : {}) } : { id: it.sym, mirror: flip }
  return (
    <g transform={`translate(${it.x} ${it.y})${rot ? ` rotate(${rot} ${w / 2} ${h / 2})` : ''}${flip ? ` matrix(-1 0 0 1 ${w} 0)` : ''}`}>
      {kx === 1 && ky === 1 ? <SymbolShape {...shape} /> : rescale(SymbolShape(shape), kx, ky)}
    </g>
  )
}
