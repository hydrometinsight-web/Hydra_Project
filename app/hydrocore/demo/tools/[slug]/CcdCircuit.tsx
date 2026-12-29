import type { CcdResult } from '@/lib/hydrocore/ccd'

/** Drawing of the thickeners in series: solids left to right, wash right to left, colour by the metal left in the liquor. */
const W = 118, PITCH = 186, TOP = 104, BODY = 46, CONE = 34, PUMP = 226
const FLOW = '#38bdf8', MUD = '#b07a4a', LINE = '#94a3b8', TXT = '#e2e8f0', SUB = '#94a3b8'
const mix = (a: string, b: string, t: number) => { const h = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16); return `#${[1, 3, 5].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16).padStart(2, '0')).join('')}` }

/** Long rows show the first three and the last two. */
const shown = (n: number): (number | null)[] => (n <= 7 ? Array.from({ length: n }, (_, i) => i + 1) : [1, 2, 3, null, n - 1, n])

export default function CcdCircuit({ r, sym, num, solids, feedGL, washGL, diameters }: { r: CcdResult; sym: string; num: (v: number, d?: number) => string; solids: number; feedGL: number; washGL: number; diameters: number[] }) {
  const n = r.stages.length, ids = shown(n), last = ids.length - 1
  const need = 172 + last * PITCH + W + 172, w = Math.max(need, 640), X0 = 172 + (w - need) / 2
  const x = (i: number) => X0 + i * PITCH, H = 316
  const conc = (v: number) => (v > 0 && v < 0.05 ? `${v * 1000 < 0.01 ? '< 0.01' : num(v * 1000, v < 0.001 ? 2 : 1)} mg/L` : `${num(v)} g/L`)
  const tint = (gl: number) => mix('#dcebf3', '#1583c4', Math.sqrt(Math.min(1, Math.max(0, gl / Math.max(feedGL, 1e-9)))))
  const tip = (px: number, py: number, d: 'l' | 'r' | 'd', c: string) => <path d={{ l: 'M0 0l10 -5v10z', r: 'M0 0l-10 -5v10z', d: 'M0 0l-5 -10h10z' }[d]} transform={`translate(${px} ${py})`} fill={c} />
  const pipe = (d: string, c: string) => <path d={d} fill="none" stroke={c} strokeWidth="3" strokeLinejoin="round" />
  const label = (px: number, py: number, name: string, lines: string[], a: 'start' | 'middle' | 'end' = 'middle') => (
    <text x={px} y={py} textAnchor={a} fontSize="13"><tspan fontWeight="700" fill={TXT}>{name}</tspan>{lines.map((t, i) => <tspan key={i} x={px} dy="17" fill={SUB} fontSize="12.5">{t}</tspan>)}</text>
  )
  return (
    <svg data-ccd role="img" aria-label={`${n} thickeners in series. ${sym} in the overflow falls from ${num(r.plsGL)} to ${num(r.stages[n - 1].overflowGL)} g/L`} viewBox={`0 0 ${w} ${H}`} className="block h-auto w-full" style={{ maxWidth: w * 1.15, minWidth: Math.min(w, 1000), margin: '0 auto' }}>
      {ids.map((id, i) => {
        const l = x(i), c = l + W / 2
const toNext = <>{pipe(`M${id === null ? l + W - 6 : c + 11} ${PUMP}H${l + PITCH - 26}V70H${l + PITCH + W / 2 - 21}V${TOP - 9}`, MUD)}{tip(l + PITCH + W / 2 - 21, TOP + 1, 'd', MUD)}</>
        const toPrev = <>{pipe(`M${l} ${TOP + 13}H${l - 18}a8 8 0 0 0 -16 0H${l - PITCH + W + 13}V84H${l - PITCH + W / 2 + 21}V${TOP - 9}`, FLOW)}{tip(l - PITCH + W / 2 + 21, TOP + 1, 'd', FLOW)}</>
        if (id === null) return <g key={i}>{toPrev}{toNext}<text x={c} y={TOP + 52} textAnchor="middle" fontSize="30" fontWeight="700" fill={SUB}>···</text><text x={c} y={TOP + 72} textAnchor="middle" fontSize="12" fill={SUB}>{n - 5} more</text></g>
        const s = r.stages[id - 1], col = tint(s.overflowGL)
        return (
          <g key={i}>
            <title>{`Thickener ${id}: overflow ${num(s.overflowM3h, 0)} m³/h at ${num(s.overflowGL, 3)} g/L, underflow liquor ${num(s.underflowM3h, 0)} m³/h at ${num(s.underflowGL, 3)} g/L`}</title>
            {/* legs, liquor, mud, tank */}
            <path d={`M${l + 14} ${TOP + BODY}V206M${l + W - 14} ${TOP + BODY}V206`} stroke={LINE} strokeWidth="2.5" />
            <path d={`M${l + 2} ${TOP + 9}H${l + W - 2}V${TOP + BODY}L${c + 9} ${TOP + BODY + CONE}H${c - 9}L${l + 2} ${TOP + BODY}z`} fill={col} />
            <path d={`M${l + 2} ${TOP + BODY - 7}Q${c} ${TOP + BODY + 9} ${l + W - 2} ${TOP + BODY - 7}V${TOP + BODY}L${c + 9} ${TOP + BODY + CONE}H${c - 9}L${l + 2} ${TOP + BODY}z`} fill={MUD} />
            <path d={`M${l} ${TOP}V${TOP + BODY}L${c - 9} ${TOP + BODY + CONE}H${c + 9}L${l + W} ${TOP + BODY}V${TOP}`} fill="none" stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
            {/* bridge, drive, rake */}
            <path d={`M${l - 5} ${TOP - 5}H${l + W + 5}`} stroke={LINE} strokeWidth="4" /><rect x={c - 8} y={TOP - 21} width="16" height="14" rx="3" fill="#64748b" />
            <path d={`M${c} ${TOP - 3}V${TOP + BODY + 18}M${c - 42} ${TOP + BODY - 2}L${c} ${TOP + BODY + 18}L${c + 42} ${TOP + BODY - 2}`} fill="none" stroke="#475569" strokeWidth="2.5" />
            {/* values */}
            <rect x={c - 41} y={TOP + 11} width="82" height="22" rx="5" fill="#0b1220" fillOpacity=".9" /><text x={c} y={TOP + 26.5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">{conc(s.overflowGL)}</text>
            <text x={c} y="30" textAnchor="middle" fontSize="14" fontWeight="700" fill={TXT}>CCD {id}</text>
            <text x={c} y="47" textAnchor="middle" fontSize="12" fill={SUB}>{num(diameters[id - 1], 0)} m diameter</text>
            {/* underflow through its pump */}
            {pipe(`M${c} ${TOP + BODY + CONE + 1}V${PUMP - 11}`, MUD)}
            {i < last ? toNext
              : <>{pipe(`M${c + 11} ${PUMP}H${l + W + 40}`, MUD)}{tip(l + W + 50, PUMP, 'r', MUD)}</>}
            <circle cx={c} cy={PUMP} r="11" fill="#93D419" stroke={LINE} strokeWidth="1.5" /><path d={`M${c - 4} ${PUMP - 5}l9 5 -9 5z`} fill="#0b1220" />
            <text x={c} y={PUMP + 30} textAnchor="middle" fontSize="12.5" fill={SUB}>underflow <tspan fontWeight="700" fill={TXT}>{conc(s.underflowGL)}</tspan></text>
            {/* overflow to the thickener before; it hops over the underflow riser */}
            {i > 0 && toPrev}
          </g>
        )
      })}
      {/* leach slurry in, PLS out */}
      {pipe(`M${X0 - 146} 70H${x(0) + W / 2 - 21}V${TOP - 9}`, MUD)}{tip(x(0) + W / 2 - 21, TOP + 1, 'd', MUD)}
      {label(X0 - 158, 24, 'Leach slurry', [`${num(solids, 0)} t/h solids`, `${num(feedGL)} g/L ${sym}`], 'start')}
      {pipe(`M${x(0)} ${TOP + 13}H${x(0) - 46}V178`, FLOW)}{tip(x(0) - 46, 190, 'd', FLOW)}
      {label(x(0) - 46, 210, 'PLS', [`${num(r.plsFlow, 0)} m³/h`, `${num(r.plsGL)} g/L ${sym}`])}
      {/* wash in, residue out */}
      {pipe(`M${x(last) + W + 152} 84H${x(last) + W / 2 + 21}V${TOP - 9}`, FLOW)}{tip(x(last) + W / 2 + 21, TOP + 1, 'd', FLOW)}
      {label(x(last) + W + 158, 38, 'Wash', [`${num(r.wash, 0)} m³/h${washGL > 0 ? `, ${num(washGL)} g/L` : ''}`], 'end')}
      {label(x(last) + W + 58, PUMP - 4, 'Washed residue', [`${num(r.ufLiquor, 0)} m³/h liquor`, `${num(r.lossKgH, 1)} kg/h ${sym}`], 'start')}
      {/* key */}
      <g fontSize="12" fill={SUB}>
        <path d={`M14 ${H - 14}h26`} stroke={MUD} strokeWidth="3" /><text x="48" y={H - 10}>Underflow slurry</text>
        <path d={`M164 ${H - 14}h26`} stroke={FLOW} strokeWidth="3" /><text x="198" y={H - 10}>Overflow and wash</text>
        <defs><linearGradient id="ccd-key"><stop offset="0" stopColor="#1583c4" /><stop offset="1" stopColor="#dcebf3" /></linearGradient></defs>
        <rect x="336" y={H - 21} width="70" height="13" rx="3" fill="url(#ccd-key)" /><text x="414" y={H - 10}>{sym} in liquor, high to low</text>
      </g>
    </svg>
  )
}
