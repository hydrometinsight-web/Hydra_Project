/** Block drawing of the SX circuit: one mixer-settler per stage, organic left to right, aqueous right to left. */
export type CircuitStream = { name: string; lines: string[] }
/** One bank of stages after extraction. stages 0 = does not solve. */
export type CircuitBank = { title: string; prefix: string; stages: number; recycle: boolean; fresh: CircuitStream; spent: CircuitStream; org: CircuitStream | null }
export type SxCircuitProps = {
  theme: 'screen' | 'print'
  extraction: number
  /** Scrub, wash and strip banks in the order the organic meets them; org is the organic leaving the bank. */
  banks: CircuitBank[]
  /** Label on the organic loop back to extraction, or null when the drawing stops before stripping. */
  loop: string | null
  pls: CircuitStream; raffinate: CircuitStream; barren: CircuitStream; loaded: CircuitStream
}

const C = {
  screen: { org: '#fbbf24', aq: '#38bdf8', text: '#cbd5e1', sub: '#94a3b8', box: '#475569', bg: 'none', orgFill: '#fbbf24', aqFill: '#38bdf8', head: '#ffffff' },
  print: { org: '#b45309', aq: '#0369a1', text: '#111827', sub: '#4b5563', box: '#6b7280', bg: '#ffffff', orgFill: '#fbbf24', aqFill: '#38bdf8', head: '#111827' },
}
const U = 84, PITCH = 106, GAP = 200, SIDE = 130, Y = 128, OY = 150, AY = 174, BOT = 262
const FONT = 'Inter, Arial, sans-serif'

/** Long banks are shortened to the first three and last two stages. */
const shown = (n: number): (number | null)[] => (n <= 7 ? Array.from({ length: n }, (_, i) => i + 1) : [1, 2, 3, null, n - 1, n])

export default function SxCircuit(p: SxCircuitProps) {
  const c = C[p.theme]
  // Stage 1 is the loaded-organic end of every bank, so extraction is drawn last stage first
  const banks = [
    { prefix: 'E', title: 'Extraction', n: p.extraction, ids: shown(p.extraction).reverse() },
    ...p.banks.map((b) => ({ prefix: b.prefix, title: b.title, n: b.stages, ids: b.stages ? shown(b.stages) : [0] })),
  ]
  let x = SIDE
  const placed = banks.map((b) => { const left = x, right = x + (b.ids.length - 1) * PITCH + U; x = right + GAP; return { ...b, left, right } })
  const last = placed[placed.length - 1]
  const W = last.right + SIDE, H = p.loop !== null ? 372 : 330
  const ext = placed[0]

  const arrow = (ax: number, ay: number, dir: 'l' | 'r' | 'u' | 'd', color: string) => {
    const d = { l: 'M0 0l10 -5v10z', r: 'M0 0l-10 -5v10z', u: 'M0 0l-5 10h10z', d: 'M0 0l-5 -10h10z' }[dir]
    return <path key={`${ax}-${ay}-${dir}`} d={d} transform={`translate(${ax} ${ay})`} fill={color} />
  }
  const line = (d: string, color: string) => <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
  const label = (lx: number, ly: number, s: CircuitStream, color: string) => (
    <text x={lx} y={ly} textAnchor="middle" fontFamily={FONT} fontSize="13">
      <tspan fontWeight="700" fill={color}>{s.name}</tspan>
      {s.lines.map((t, i) => <tspan key={i} x={lx} dy="17" fill={c.text}>{t}</tspan>)}
    </text>
  )
  /** Aqueous feed rising into the right end of a bank, and aqueous product falling from its left end. */
  const aqIn = (right: number, s: CircuitStream) => <g>{line(`M${right + 26} ${BOT}V${AY}H${right + 8}`, c.aq)}{arrow(right + 1, AY, 'l', c.aq)}{label(right + 26, BOT + 18, s, c.aq)}</g>
  const aqOut = (left: number, s: CircuitStream) => <g>{line(`M${left} ${AY}H${left - 26}V${BOT - 6}`, c.aq)}{arrow(left - 26, BOT, 'd', c.aq)}{label(left - 26, BOT + 18, s, c.aq)}</g>

  return (
    <svg role="img" aria-label={`SX circuit: ${banks.map((b) => `${b.n || 'unsolved'} ${b.title.toLowerCase()}`).join(', ')} stages`} viewBox={`0 0 ${W} ${H}`} className="hc-circuit block h-auto w-full" style={{ background: c.bg, maxWidth: W * 1.15, minWidth: p.theme === 'screen' ? Math.min(W, 1100) : undefined, margin: '0 auto' }} xmlns="http://www.w3.org/2000/svg">
      {placed.map((b, bi) => (
        <g key={bi}>
          <text x={(b.left + b.right) / 2} y={30} textAnchor="middle" fontFamily={FONT} fontSize="16" fontWeight="700" fill={c.head}>{b.title}</text>
          <text x={(b.left + b.right) / 2} y={49} textAnchor="middle" fontFamily={FONT} fontSize="13" fill={c.sub}>{b.n ? `${b.n} stage${b.n > 1 ? 's' : ''}` : 'does not solve'}</text>
          <path d={`M${b.left} 68V60H${b.right}V68`} fill="none" stroke={c.box} strokeWidth="1.5" />
          {b.ids.map((id, i) => {
            const ux = b.left + i * PITCH
            return (
              <g key={i}>
                {i > 0 && <>
                  {line(`M${ux - PITCH + U} ${OY}H${ux - 8}`, c.org)}{arrow(ux - 1, OY, 'r', c.org)}
                  {line(`M${ux} ${AY}H${ux - PITCH + U + 8}`, c.aq)}{arrow(ux - PITCH + U + 1, AY, 'l', c.aq)}
                </>}
                {id === null
                  ? <text x={ux + U / 2} y={Y + 42} textAnchor="middle" fontSize="28" fontWeight="700" fill={c.sub}>···</text>
                  : <>
                    <text x={ux + U / 2} y={Y - 10} textAnchor="middle" fontFamily={FONT} fontSize="14" fontWeight="700" fill={c.head}>{id ? `${b.prefix}${id}` : '?'}</text>
                    {/* mixer box with impeller, then settler with the two phases */}
                    <rect x={ux + 24} y={Y + 10} width={U - 24} height={24} fill={c.orgFill} opacity={id ? 0.35 : 0.1} />
                    <rect x={ux + 24} y={Y + 34} width={U - 24} height={30} fill={c.aqFill} opacity={id ? 0.35 : 0.1} />
                    <rect x={ux} y={Y} width={U} height={64} rx="4" fill="none" stroke={c.box} strokeWidth="2" strokeDasharray={id ? undefined : '5 4'} />
                    <path d={`M${ux + 24} ${Y}V${Y + 64}M${ux + 12} ${Y - 6}V${Y + 44}M${ux + 5} ${Y + 44}H${ux + 19}`} fill="none" stroke={c.box} strokeWidth="2" />
                  </>}
              </g>
            )
          })}
        </g>
      ))}

      {/* organic between banks */}
      {placed.slice(1).map((b, i) => {
        const a = placed[i], mid = (a.right + b.left) / 2
        return <g key={i}>{line(`M${a.right} ${OY}H${b.left - 8}`, c.org)}{arrow(b.left - 1, OY, 'r', c.org)}{label(mid, OY - 45, (i ? p.banks[i - 1].org : null) ?? p.loaded, c.org)}</g>
      })}

      {/* extraction ends */}
      {aqOut(ext.left, p.raffinate)}
      {aqIn(ext.right, p.pls)}

      {/* each bank: fresh liquor in at the far end, spent liquor out at the loaded-organic end */}
      {p.banks.map((b, i) => {
        const at = placed[i + 1]
        return (
          <g key={i}>
            {aqIn(at.right, b.fresh)}
            {b.recycle && i === 0
              ? <>{line(`M${at.left} ${AY}H${at.left - 26}V${AY + 44}H${ext.right + 34}`, c.aq)}{arrow(ext.right + 28, AY + 44, 'l', c.aq)}{label(at.left - 44, AY + 64, b.spent, c.aq)}</>
              : aqOut(at.left, b.spent)}
          </g>
        )
      })}

      {/* organic loop */}
      {p.loop !== null ? <>
        {line(`M${last.right} ${OY}H${last.right + 100}V${H - 26}H${ext.left - 100}V${OY}H${ext.left - 8}`, c.org)}
        {arrow(ext.left - 1, OY, 'r', c.org)}{arrow(W / 2 - 6, H - 26, 'l', c.org)}
        <text x={W / 2} y={H - 6} textAnchor="middle" fontFamily={FONT} fontSize="13" fontWeight="700" fill={c.org}>{p.loop}</text>
      </> : <>
        {line(`M${ext.left - 100} ${OY}H${ext.left - 8}`, c.org)}{arrow(ext.left - 1, OY, 'r', c.org)}{label(ext.left - 66, OY - 45, p.barren, c.org)}
        {line(`M${last.right} ${OY}H${last.right + 80}`, c.org)}{arrow(last.right + 90, OY, 'r', c.org)}{label(last.right + 64, OY - 45, p.banks[p.banks.length - 1]?.org ?? p.loaded, c.org)}
      </>}
    </svg>
  )
}
