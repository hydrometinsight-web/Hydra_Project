'use client'

import { useMemo } from 'react'
import { type Flowsheet, type Phase, type StreamResult, type Unit } from '@/lib/hydrocore/flowsheet'
import { PHASES, drawStreams, labelSpot, routeStreams, type Box, type Wire } from '@/lib/hydrocore/flowLines'
import { overviewOf } from '@/lib/hydrocore/sheets'
import { UNIT_ICON_DEFS, unitIcon } from '@/lib/hydrocore/unitIcons'

const BW = 356, GX = 140, GY = 130, LINE = 17, MAX_LINES = 6
const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + '…' : t)

/** The sheets as blocks, with what enters and leaves the plant at each and the streams that join them. */
export default function Overview({ fs, streams, phases, amount, onOpen }: { fs: Flowsheet; streams: Record<string, StreamResult>; phases: Record<string, Phase>; amount: (l: StreamResult[]) => string; onOpen: (sheet: string, stream?: string) => void }) {
  const v = useMemo(() => {
    const o = overviewOf(fs), n = o.blocks.length, cols = n <= 4 ? Math.max(1, n) : Math.ceil(n / 2) > 4 ? 4 : Math.ceil(n / 2)
    const lines = (l: Unit[]) => Math.min(MAX_LINES, l.length), h = o.blocks.map((b) => 98 + Math.max(1, lines(b.feeds), lines(b.products)) * LINE + 26)
    let y = 70
    const blocks = o.blocks.map((b, i) => {
      if (i && i % cols === 0) y += Math.max(...h.slice(i - cols, i)) + GY
      return { ...b, x: 70 + (i % cols) * (BW + GX), y, h: h[i] }
    })
    const at = Object.fromEntries(blocks.map((b) => [b.id, b])), boxes: Box[] = blocks.map((b) => ({ id: b.id, x0: b.x, x1: b.x + BW, y0: b.y, y1: b.y + b.h }))
    const place = (list: typeof o.links, l: (typeof o.links)[number], b: { y: number; h: number }) => Math.round(b.y + 46 + ((list.indexOf(l) + 1) * (b.h - 60)) / (list.length + 1))
    const wires = o.links.map((l): Wire => {
      const a = at[l.from], b = at[l.to]
      return { id: `${l.from}>${l.to}`, from: a.id, to: b.id, a: { x: a.x + BW + 4, y: place(o.links.filter((q) => q.from === l.from), l, a) }, b: { x: b.x - 4, y: place(o.links.filter((q) => q.to === l.to), l, b) } }
    })
    const paths = routeStreams(wires, boxes), all = Object.values(paths)
    return { blocks, links: o.links, d: drawStreams(paths), spots: Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, labelSpot(p, all)])), w: 70 + cols * (BW + GX), h: Math.max(...blocks.map((b) => b.y + b.h), 200) + 120 }
  }, [fs])
  const through = (u: Unit) => amount(fs.streams.filter((s) => s.from?.unit === u.id || s.to === u.id).flatMap((s) => streams[s.id] ?? []))
  const list = (l: Unit[], x: number, y: number, css: string) => (
    <>
      {l.slice(0, l.length > MAX_LINES ? MAX_LINES - 1 : MAX_LINES).map((u, k) => <text key={u.id} x={x} y={y + k * LINE} fontSize="10.5" fill="#cbd5e1"><title>{`${u.name}, ${through(u)}`}</title>{cut(u.name, 15)}<tspan x={x + 152} textAnchor="end" fontFamily="ui-monospace, monospace" fontWeight="600" fontSize="10" style={{ fill: css }}>{cut(through(u), 11)}</tspan></text>)}
      {l.length > MAX_LINES && <text x={x} y={y + (MAX_LINES - 1) * LINE} fontSize="10.5" fill="#94a3b8">and {l.length - MAX_LINES + 1} more</text>}
      {!l.length && <text x={x} y={y} fontSize="10.5" fill="#64748b">none</text>}
    </>
  )
  return (
    <svg data-overview viewBox={`0 0 ${v.w} ${v.h}`} role="group" aria-label="Plant overview" className="mx-auto block h-full w-full select-none" style={{ maxWidth: v.w * 1.15 }}>
      <defs dangerouslySetInnerHTML={{ __html: UNIT_ICON_DEFS }} />
      <defs>{(Object.keys(PHASES) as Phase[]).map((p) => <marker key={p} id={`arr-${p}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" style={{ fill: PHASES[p].css }} /></marker>)}</defs>
      {v.links.map((l) => { const k = `${l.from}>${l.to}`, ph = phases[l.streams[0].id]; return <path key={k} d={v.d[k]} fill="none" strokeWidth="2.2" style={{ stroke: PHASES[ph].css }} strokeDasharray={ph === 'gas' ? '7 4' : undefined} markerEnd={`url(#arr-${ph})`} /> })}
      {v.links.map((l) => {
        const k = `${l.from}>${l.to}`, s = v.spots[k], n = l.streams.length, room = Math.floor((s.room - 10) / 6)
        const text = n > 1 ? `${n} streams` : l.streams[0].name, more = n > 1 ? '' : ` · ${amount([streams[l.streams[0].id]].filter(Boolean))}`
        return s.room > 40 && <text key={k} x={s.x + 6} y={s.y - 6} fontSize="11" fill="#cbd5e1" className="cursor-pointer" onClick={() => onOpen(l.from, l.streams[0].id)}><title>{l.streams.map((q) => `${q.name} · ${amount([streams[q.id]].filter(Boolean))}`).join('\n')}</title>{(text + more).length <= room ? text + more : cut(text, room)}</text>
      })}
      {v.blocks.map((b) => (
        <g key={b.id} role="button" tabIndex={0} aria-label={`Open ${b.name}`} className="cursor-pointer" onClick={() => onOpen(b.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(b.id) } }}>
          <rect x={b.x} y={b.y} width={BW} height={b.h} rx="8" fill="#111c33" stroke="#3b4d73" strokeWidth="1.5" />
          <text x={b.x + 14} y={b.y + 26} fontSize="15" fontWeight="700" fill="#fff">{cut(b.name, 22)}</text>
          <text x={b.x + 14} y={b.y + 44} fontSize="11" fill="#94a3b8">{b.units.length} {b.units.length === 1 ? 'unit' : 'units'}</text>
          {b.units.filter((u, i) => b.units.findIndex((q) => q.equip === u.equip) === i).slice(0, 3).map((u, i) => <g key={u.id} transform={`translate(${b.x + BW - 58 - i * 54} ${b.y + 8}) scale(0.32)`} dangerouslySetInnerHTML={{ __html: unitIcon(u.type, u.equip) ?? '' }} />)}
          <path d={`M${b.x + 14} ${b.y + 58}H${b.x + BW - 14}`} stroke="#1f2b45" />
          <text x={b.x + 14} y={b.y + 76} fontSize="10.5" fontWeight="600" fill="#94a3b8">Feeds in</text><text x={b.x + 190} y={b.y + 76} fontSize="10.5" fontWeight="600" fill="#94a3b8">Products out</text>
          {list(b.feeds, b.x + 14, b.y + 95, 'var(--io-feed)')}{list(b.products, b.x + 190, b.y + 95, 'var(--io-product)')}
        </g>
      ))}
    </svg>
  )
}
