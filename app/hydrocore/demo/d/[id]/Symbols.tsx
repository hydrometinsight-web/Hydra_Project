// SVG shapes for the PFD / P&ID symbol library, drawn in each symbol's local box (see SYMBOLS in drawingModel).
// Black line work on white paper, so exports and prints look like ordinary engineering drawings.

export const INK = '#111827'
// Not plain #fff: the light theme remaps svg [fill="#fff"] to dark ink, which would hide the symbols.
export const PAPER = '#fffffe'
const sw = 2

/** Instrument tag split for a bubble: letters on top, loop number below (FIC-101 -> FIC / 101). */
export function splitTag(tag: string) {
  const m = tag.trim().match(/^([A-Za-z]+)[\s-]*(.*)$/)
  return m ? [m[1].toUpperCase(), m[2]] : [tag, '']
}

export function SymbolShape({ id, tag = '' }: { id: string; tag?: string }) {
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
    case 'i_field':
      return bubble(<circle cx={18} cy={18} r={17} {...p} />)
    case 'i_panel':
      return bubble(<g><circle cx={18} cy={18} r={17} {...p} /><path d="M1 18H35" {...n} /></g>)
    case 'i_dcs':
      return bubble(<g><rect x={1} y={1} width={34} height={34} {...p} /><circle cx={18} cy={18} r={17} {...n} /><path d="M1 18H35" {...n} /></g>)
    case 'i_plc':
      return bubble(<g><rect x={1} y={1} width={34} height={34} {...p} /><path d="M18 1L35 18L18 35L1 18Z" {...n} /><path d="M1 18H35" {...n} /></g>)
    case 'orifice':
      return <g><path d="M0 15H20" {...n} /><path d="M7 0V30M13 0V30" {...n} strokeWidth={2.5} /></g>
    case 'rotameter':
      return <g><path d="M6 0H18L15 36H9Z" {...p} /><path d="M9 22H15" {...n} strokeWidth={3} /></g>

    // ---- Fittings
    case 'reducer':
      return <path d="M0 0L20 6V14L0 20Z" {...p} />
    case 'strainer':
      return <g><path d="M0 6H30" {...n} /><path d="M8 6L18 22" {...n} /><rect x={14} y={18} width={10} height={8} transform="rotate(-30 19 22)" {...p} /></g>
    case 'blind':
      return <g><path d="M7 0V34" {...n} /><circle cx={7} cy={9} r={6} fill={INK} stroke={INK} /><circle cx={7} cy={25} r={6} {...p} /></g>
    case 'node':
      return <circle cx={5} cy={5} r={4} fill={INK} />

    // ---- Annotation
    case 'offpage':
      return (
        <g>
          <path d="M0 0H62L76 12L62 24H0Z" {...p} />
          <text x={31} y={16} textAnchor="middle" fontSize={tag.length > 12 ? 7.5 : tag.length > 9 ? 8.5 : 10} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">{tag.slice(0, 16)}</text>
        </g>
      )
    case 'stream_no':
      return (
        <g>
          <path d="M13 0L26 13L13 26L0 13Z" {...p} strokeWidth={1.5} />
          <text x={13} y={17} textAnchor="middle" fontSize={tag.length > 2 ? 9 : 11} fontWeight={700} fill={INK} fontFamily="Arial, sans-serif">{tag}</text>
        </g>
      )
    case 'text':
      return <rect x={0} y={0} width={120} height={20} fill="transparent" />
    default:
      return <rect x={0} y={0} width={30} height={30} {...p} />
  }
}
