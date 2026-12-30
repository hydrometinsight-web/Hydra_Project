// Everything on a sheet that is not a symbol: frame, title block, revision table, stream table, line marks and free drawing.
import { concOf, type BalanceResult, type Flowsheet } from '@/lib/hydrocore/flowsheet'
import { FRAME, TB_H, TB_W, type DMark, type DrawingKind, type LineKind, type MarkColor, type Pt, type Revision, type TitleBlock } from '@/lib/hydrocore/drawingModel'
import { ptsBox } from '@/lib/hydrocore/drawingOps'
import { INK, PAPER } from './Symbols'

export type Fmt = { num: (v: number) => string; flowOut: (v: number) => number; massOut: (v: number) => number; flowUnit: string; massUnit: string }
type Dim = { w: number; h: number }

export const LINE_STYLE: Record<LineKind, { w: number; dash?: string; mark?: 'pneu' | 'data' | 'cap' }> = {
  process: { w: 2.4 }, secondary: { w: 1.5 }, utility: { w: 1.4, dash: '14 4 3 4' }, signal: { w: 1.1, dash: '7 4' },
  pneumatic: { w: 1.1, mark: 'pneu' }, data: { w: 1.1, mark: 'data' }, capillary: { w: 1.1, mark: 'cap' },
}
export const pathOf = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')

/** Small marks along a polyline for pneumatic (//), data link (o) and capillary (x) signal lines. */
export function lineMarks(pts: Pt[], mark: 'pneu' | 'data' | 'cap') {
  const out: JSX.Element[] = []
  let key = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / (len || 1), uy = (b.y - a.y) / (len || 1)
    for (let s = 18; s < len - 10; s += 30) {
      const x = a.x + ux * s, y = a.y + uy * s
      if (mark === 'data') out.push(<circle key={key++} cx={x} cy={y} r={3} fill={PAPER} stroke={INK} strokeWidth={1} />)
      else if (mark === 'cap') out.push(<path key={key++} d={`M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x - 4} ${y + 4}L${x + 4} ${y - 4}`} stroke={INK} strokeWidth={1} />)
      else {
        const nx = -uy, ny = ux
        for (const o of [-3, 3]) {
          const cx = x + ux * o, cy = y + uy * o
          out.push(<path key={key++} d={`M${cx - nx * 5 - ux * 3} ${cy - ny * 5 - uy * 3}L${cx + nx * 5 + ux * 3} ${cy + ny * 5 + uy * 3}`} stroke={INK} strokeWidth={1} />)
        }
      }
    }
  }
  return out
}

export function labelPos(pts: Pt[]) {
  let best = 1, len = -1
  for (let i = 1; i < pts.length; i++) {
    const l = Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y)
    if (l > len) { len = l; best = i }
  }
  const a = pts[best - 1], b = pts[best], horiz = a.y === b.y
  return { x: (a.x + b.x) / 2 + (horiz ? 0 : 6), y: (a.y + b.y) / 2 + (horiz ? -6 : 4), anchor: (horiz ? 'middle' : 'start') as 'middle' | 'start' }
}

export const MARK_COLOR: Record<MarkColor, string> = { ink: INK, red: '#dc2626', blue: '#1d4ed8' }
/** Outline of a revision cloud around a box. */
export function cloudPath(a: Pt, b: Pt) {
  const q = ptsBox([a, b]), w = q.x1 - q.x0, h = q.y1 - q.y0
  if (w < 4 || h < 4) return `M${q.x0} ${q.y0}H${q.x1}V${q.y1}H${q.x0}Z`
  const nx = Math.max(2, Math.round(w / 26)), ny = Math.max(2, Math.round(h / 26)), sx = w / nx, sy = h / ny
  const pts: Pt[] = []
  for (let i = 1; i <= nx; i++) pts.push({ x: q.x0 + sx * i, y: q.y0 })
  for (let i = 1; i <= ny; i++) pts.push({ x: q.x1, y: q.y0 + sy * i })
  for (let i = 1; i <= nx; i++) pts.push({ x: q.x1 - sx * i, y: q.y1 })
  for (let i = 1; i <= ny; i++) pts.push({ x: q.x0, y: q.y1 - sy * i })
  let last = { x: q.x0, y: q.y0 }
  return `M${last.x} ${last.y}` + pts.map((p) => { const r = Math.hypot(p.x - last.x, p.y - last.y) * 0.56; last = p; return `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p.x.toFixed(1)} ${p.y.toFixed(1)}` }).join('') + 'Z'
}
export function MarkView({ m }: { m: DMark }) {
  const c = MARK_COLOR[m.color], st = { fill: 'none', stroke: c, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const, strokeDasharray: m.dash ? '8 5' : undefined }
  const [a, b] = m.pts, q = ptsBox(m.pts)
  switch (m.t) {
    case 'pen': case 'line': return <path d={pathOf(m.pts)} {...st} />
    case 'arrow': {
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, k = Math.min(16, L * 0.6), f = (n: number) => n.toFixed(1)
      const bx = b.x - ux * k, by = b.y - uy * k
      return <g><path d={`M${a.x} ${a.y}L${f(bx)} ${f(by)}`} {...st} /><path d={`M${b.x} ${b.y}L${f(bx - uy * 5.5)} ${f(by + ux * 5.5)}L${f(bx + uy * 5.5)} ${f(by - ux * 5.5)}Z`} fill={c} stroke={c} strokeWidth={1} /></g>
    }
    case 'rect': return <rect x={q.x0} y={q.y0} width={q.x1 - q.x0} height={q.y1 - q.y0} {...st} />
    case 'ellipse': return <ellipse cx={(q.x0 + q.x1) / 2} cy={(q.y0 + q.y1) / 2} rx={(q.x1 - q.x0) / 2} ry={(q.y1 - q.y0) / 2} {...st} />
    case 'cloud': return <path d={cloudPath(a, b)} {...st} />
    default: return <g><path d={`M${a.x} ${a.y - 16}L${a.x + 16} ${a.y + 12}H${a.x - 16}Z`} {...st} fill={PAPER} /><text x={a.x} y={a.y + 8} textAnchor="middle" fontSize={12} fontWeight={700} fill={c}>{(m.text ?? '').slice(0, 2)}</text></g>
  }
}

export function Frame({ w, h }: Dim) {
  const zones = Math.max(4, Math.round(w / 210)), rows = Math.max(4, Math.round(h / 198))
  const zw = (w - 2 * FRAME) / zones, zh = (h - 2 * FRAME) / rows
  return (
    <g data-layer="FRAME">
      <rect x={FRAME} y={FRAME} width={w - 2 * FRAME} height={h - 2 * FRAME} fill="none" stroke={INK} strokeWidth={2} />
      <rect x={6} y={6} width={w - 12} height={h - 12} fill="none" stroke={INK} strokeWidth={0.8} />
      {Array.from({ length: zones }, (_, i) => (
        <g key={i}>
          <text x={FRAME + zw * (i + 0.5)} y={18} textAnchor="middle" fontSize={10} fill={INK}>{i + 1}</text>
          <text x={FRAME + zw * (i + 0.5)} y={h - 9} textAnchor="middle" fontSize={10} fill={INK}>{i + 1}</text>
          {i > 0 && <path d={`M${FRAME + zw * i} 6V${FRAME}M${FRAME + zw * i} ${h - FRAME}V${h - 6}`} stroke={INK} strokeWidth={0.8} />}
        </g>
      ))}
      {Array.from({ length: rows }, (_, i) => (
        <g key={i}>
          <text x={15} y={FRAME + zh * (i + 0.5) + 4} textAnchor="middle" fontSize={10} fill={INK}>{String.fromCharCode(65 + i)}</text>
          <text x={w - 15} y={FRAME + zh * (i + 0.5) + 4} textAnchor="middle" fontSize={10} fill={INK}>{String.fromCharCode(65 + i)}</text>
          {i > 0 && <path d={`M6 ${FRAME + zh * i}H${FRAME}M${w - FRAME} ${FRAME + zh * i}H${w - 6}`} stroke={INK} strokeWidth={0.8} />}
        </g>
      ))}
    </g>
  )
}

const LOGO_W = 92
export function TitleBlockView({ w, h, t, kind, project, sheetNo, logo, size }: Dim & { t: TitleBlock; kind: DrawingKind; project?: string; sheetNo?: string; logo?: string; size: string }) {
  const x = w - FRAME - TB_W, y = h - FRAME - TB_H, lx = logo ? LOGO_W : 0, x1 = x + lx, w1 = TB_W - lx
  const cell = (cx: number, cy: number, cw: number, ch: number, label: string, value: string, big = false) => (
    <g>
      <rect x={cx} y={cy} width={cw} height={ch} fill={PAPER} stroke={INK} strokeWidth={1} />
      <text x={cx + 5} y={cy + 10} fontSize={7.5} fill="#6b7280">{label}</text>
      <text x={cx + 5} y={cy + ch - 7} fontSize={big ? (value.length > 30 && logo ? 12 : 15) : 11} fontWeight={big ? 700 : 400} fill={INK}>{value}</text>
    </g>
  )
  return (
    <g data-layer="FRAME">
      {logo && <><rect x={x} y={y} width={LOGO_W} height={64} fill={PAPER} stroke={INK} strokeWidth={1} /><image href={logo} x={x + 6} y={y + 6} width={LOGO_W - 12} height={52} preserveAspectRatio="xMidYMid meet" /></>}
      {cell(x1, y, w1 * 0.55, 26, 'PREPARED WITH', '')}
      {cell(x1 + w1 * 0.55, y, w1 * 0.45, 26, 'CLIENT', (t.client || project || '').slice(0, logo ? 21 : 28))}
      {cell(x1, y + 26, w1, 38, kind === 'pfd' ? 'TITLE · PROCESS FLOW DIAGRAM' : 'TITLE · PIPING AND INSTRUMENTATION DIAGRAM', t.title.slice(0, 40), true)}
      {cell(x, y + 64, TB_W * 0.42, 28, 'DRAWING NO.', t.number)}
      {cell(x + TB_W * 0.42, y + 64, TB_W * 0.13, 28, 'REV', t.rev)}
      {cell(x + TB_W * 0.55, y + 64, TB_W * 0.27, 28, 'DATE', t.date)}
      {cell(x + TB_W * 0.82, y + 64, TB_W * 0.18, 28, 'SIZE', size)}
      {cell(x, y + 92, TB_W * 0.4, 28, 'DRAWN', t.drawn.slice(0, 22))}
      {cell(x + TB_W * 0.4, y + 92, TB_W * 0.42, 28, 'CHECKED', t.checked.slice(0, 22))}
      {cell(x + TB_W * 0.82, y + 92, TB_W * 0.18, 28, 'SHEET', sheetNo || '1 of 1')}
    </g>
  )
}

/** Revisions above the title block, the newest on top as is usual on engineering drawings. */
export function RevTable({ w, h, revs }: Dim & { revs: Revision[] }) {
  if (!revs.length) return null
  const RH = 16, x = w - FRAME - TB_W, bottom = h - FRAME - TB_H, top = bottom - RH * (revs.length + 1)
  const cols: [string, number, (r: Revision) => string][] = [['REV', 34, (r) => r.rev], ['DATE', 68, (r) => r.date], ['DESCRIPTION', 166, (r) => r.text.slice(0, 34)], ['BY', 44, (r) => r.by.slice(0, 7)], ['CHK', 44, (r) => r.chk.slice(0, 7)], ['APP', 44, (r) => r.app.slice(0, 7)]]
  const xs = cols.map((_, i) => x + cols.slice(0, i).reduce((a, c) => a + c[1], 0))
  return (
    <g data-layer="FRAME">
      <rect x={x} y={top} width={TB_W} height={RH * (revs.length + 1)} fill={PAPER} stroke={INK} strokeWidth={1} />
      {revs.map((_, i) => <path key={i} d={`M${x} ${top + RH * (i + 1)}h${TB_W}`} stroke={INK} strokeWidth={0.7} />)}
      {xs.slice(1).map((v) => <path key={v} d={`M${v} ${top}V${bottom}`} stroke={INK} strokeWidth={0.7} />)}
      {cols.map((c, i) => <text key={c[0]} x={xs[i] + 4} y={bottom - 5} fontSize={7.5} fill="#6b7280">{c[0]}</text>)}
      {[...revs].reverse().map((r, k) => cols.map((c, i) => <text key={`${k}${c[0]}`} x={xs[i] + 4} y={top + RH * (k + 1) - 5} fontSize={9} fill={INK}>{c[2](r)}</text>))}
    </g>
  )
}

export function StreamTable({ w, h, cols, fs, result, fmt }: Dim & { cols: { no: string; s: Flowsheet['streams'][number] }[]; fs?: Flowsheet; result?: BalanceResult; fmt: Fmt }) {
  if (!fs || !result || cols.length === 0) {
    return <text data-ui="1" x={FRAME + 12} y={h - FRAME - 16} fontSize={11} fill="#6b7280">Stream table: pick a flowsheet project and press Generate PFD to number the streams and read them from the mass balance.</text>
  }
  const fsx: Flowsheet = fs, res: BalanceResult = result
  const left = FRAME + 12, right = w - FRAME - TB_W - 16
  const LW = 128, CW = 74, RH = 15
  const perRow = Math.max(1, Math.floor((right - left - LW) / CW))
  const rows: { label: string; val: (s: Flowsheet['streams'][number]) => string }[] = [
    { label: 'Stream name', val: (s) => s.name.slice(0, 11) },
    { label: `Flow, ${fmt.flowUnit}`, val: (s) => fmt.num(fmt.flowOut(res.streams[s.id]?.flow ?? 0)) },
    ...(Object.values(res.streams).some((r) => r.ph && r.ph.sol > 0) ? [{ label: 'Dry solids, t/h', val: (s: Flowsheet['streams'][number]) => fmt.num((res.streams[s.id]?.ph?.sol ?? 0) / 1000) }] : []),
    ...(Object.values(res.streams).some((r) => r.ph && r.ph.gas + r.ph.vap > 0) ? [{ label: 'Gas and steam, kg/h', val: (s: Flowsheet['streams'][number]) => { const p = res.streams[s.id]?.ph; return fmt.num(p ? p.gas + p.vap : 0) } }] : []),
    ...fsx.components.map((c) => ({ label: `${c}, ${fmt.massUnit}`, val: (s: Flowsheet['streams'][number]) => fmt.num(fmt.massOut(res.streams[s.id]?.mass[c] ?? 0)) })),
    ...fsx.components.map((c) => ({ label: `${c}, g/L`, val: (s: Flowsheet['streams'][number]) => { const r = res.streams[s.id]; return r && r.flow > 0 ? fmt.num(concOf(r, c)) : '–' } })),
  ]
  // Loops that do not settle have no figures to show
  if (res.phases && !res.converged) for (const q of rows.slice(1)) q.val = () => '–'
  const blocks: (typeof cols)[] = []
  for (let i = 0; i < cols.length; i += perRow) blocks.push(cols.slice(i, i + perRow))
  const bh = (rows.length + 1) * RH, bottom = h - FRAME - 12
  return (
    <g data-layer="TABLE">
      {blocks.map((blk, bi) => {
        const top = bottom - (blocks.length - bi) * (bh + 10) + 10
        return (
          <g key={bi}>
            <rect x={left} y={top} width={LW + blk.length * CW} height={bh} fill={PAPER} stroke={INK} strokeWidth={1} />
            <rect x={left} y={top} width={LW + blk.length * CW} height={RH} fill="#eef2f7" stroke={INK} strokeWidth={1} />
            <text x={left + 5} y={top + 11} fontSize={9.5} fontWeight={700} fill={INK}>Stream no.</text>
            {blk.map((c, ci) => (
              <g key={c.s.id}>
                <path d={`M${left + LW + ci * CW} ${top}V${top + bh}`} stroke={INK} strokeWidth={0.8} />
                <text x={left + LW + ci * CW + CW / 2} y={top + 11} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={INK}>{c.no}</text>
              </g>
            ))}
            {rows.map((r, ri) => (
              <g key={r.label}>
                <path d={`M${left} ${top + RH * (ri + 1)}H${left + LW + blk.length * CW}`} stroke="#9ca3af" strokeWidth={0.6} />
                <text x={left + 5} y={top + RH * (ri + 2) - 4} fontSize={9} fill={INK}>{r.label.slice(0, 22)}</text>
                {blk.map((c, ci) => <text key={c.s.id} x={left + LW + (ci + 1) * CW - 5} y={top + RH * (ri + 2) - 4} textAnchor="end" fontSize={9} fill={INK}>{r.val(c.s)}</text>)}
              </g>
            ))}
          </g>
        )
      })}
    </g>
  )
}
