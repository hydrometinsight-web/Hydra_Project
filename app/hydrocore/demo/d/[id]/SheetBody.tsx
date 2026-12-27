'use client'

// Everything that is printed on a sheet. The editor adds its handles and highlights on top of the same parts.
import { useMemo } from 'react'
import { FRAME, SYM, itemBox, sheetDims, type DItem, type DLine, type Drawing, type DrawingDoc, type DrawingKind, type Sheet } from '@/lib/hydrocore/drawingModel'
import { linePaths, tagSpots, type TagSpot } from '@/lib/hydrocore/drawingOps'
import { TABLE_ROW, labelSpots, listLayout, sizeOfTable, tableOf, tableWidths, type Table } from '@/lib/hydrocore/drawingPlus'
import { Frame, LINE_STYLE, MarkView, RevTable, TitleBlockView, lineMarks } from './SheetParts'
import { INK, PAPER, PlacedSymbol } from './Symbols'

export const HALO = { stroke: PAPER, strokeWidth: 4, strokeLinejoin: 'round' as const, style: { paintOrder: 'stroke' } }
export const Defs = () => <marker id="dArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill={INK} /></marker>

export function LineInk({ l, path, spot }: { l: DLine; path?: string; spot?: TagSpot }) {
  const st = LINE_STYLE[l.kind]
  return (
    <>
      <path d={path} fill="none" stroke={INK} strokeWidth={st.w} strokeDasharray={st.dash} strokeLinejoin="round" markerEnd={l.arrow ? 'url(#dArr)' : undefined} />
      {st.mark && lineMarks(l.pts, st.mark)}
      {l.label && spot && <text data-label={l.id} {...HALO} strokeWidth={3} x={spot.x} y={spot.y} textAnchor={spot.anchor} fontSize={10} fill={INK}>{l.label}</text>}
    </>
  )
}

export type Tables = (it: DItem) => Table
export function ItemInk({ it, spot, sheetName, flowIn, table }: { it: DItem; spot?: TagSpot; sheetName?: string; flowIn?: boolean; table?: Table }) {
  const s = SYM[it.sym], b = itemBox(it), valve = s.cat === 'Valves' || s.cat === 'Fittings'
  if (it.sym === 'autotable') return table ? table.list ? <ListInk x={it.x} y={it.y} t={table} /> : <TableInk x={it.x} y={it.y} t={table} /> : null
  return (
    <>
      <PlacedSymbol it={it} />
      {it.sym === 'text'
        ? (it.text || '').split('\n').map((ln, i) => <text key={i} x={it.x} y={it.y + 14 + i * 15} fontSize={12} fill={INK}>{ln}</text>)
        : spot && (
          <g data-tag={it.id}>
            {it.tag && <text {...HALO} x={spot.x} y={spot.y} textAnchor={spot.anchor} fontSize={valve ? 9.5 : 11.5} fontWeight={700} fill={INK}>{it.tag}</text>}
            {it.text && !valve && <text {...HALO} x={spot.x} y={spot.y + (it.tag ? 13 : 0)} textAnchor={spot.anchor} fontSize={10} fill="#374151">{it.text.slice(0, 40)}</text>}
          </g>
        )}
      {it.sym === 'offpage' && sheetName && (
        <text {...HALO} x={b.cx} y={b.y + b.h + 13} textAnchor="middle" fontSize={9.5} fontStyle="italic" fill="#374151">{flowIn ? 'to ' : 'from '}{sheetName.slice(0, 26)}</text>
      )}
    </>
  )
}

export const tableSize = sizeOfTable
/** Plain columns, as in a legend: a picture or a code, then what it means. */
function ListInk({ x, y, t }: { x: number; y: number; t: Table }) {
  const { ws, row, col, per, big } = listLayout(t), at = (i: number) => ws.slice(0, i).reduce((a, b) => a + b, 0)
  return (
    <g>
      <text x={x} y={y + 12} fontSize={12} fill={INK}>{t.title.toUpperCase()}</text>
      {t.rows.map((r, k) => {
        const X = x + Math.floor(k / per) * col, Y = y + 26 + (k % per) * row, m = Y + row / 2, id = t.syms?.[k], kind = t.kinds?.[k]
        return (
          <g key={k}>
            {id && (() => { const s = SYM[id], [mw, mh] = big ? [72, 54] : [48, 30], z = Math.min(1, mw / s.w, mh / s.h); return <PlacedSymbol it={{ id: `lg${k}`, sym: id, rot: 0, x: X + mw / 2 - (s.w * z) / 2, y: m - (s.h * z) / 2, tag: '', sx: z, sy: z }} /> })()}
            {kind && <><path d={`M${X} ${m}H${X + 68}`} fill="none" stroke={INK} strokeWidth={LINE_STYLE[kind].w} strokeDasharray={LINE_STYLE[kind].dash} />{LINE_STYLE[kind].mark && lineMarks([{ x: X, y: m }, { x: X + 68, y: m }], LINE_STYLE[kind].mark!)}</>}
            {r.map((c, i) => c && <text key={i} x={X + at(i)} y={m + 4} fontSize={11} fill={INK}>{c.length > 90 ? `${c.slice(0, 89)}…` : c}</text>)}
          </g>
        )
      })}
      {!t.rows.length && <text x={x} y={y + 36} fontSize={11} fill="#6b7280">Nothing on the drawing for this list yet</text>}
    </g>
  )
}
function TableInk({ x, y, t }: { x: number; y: number; t: Table }) {
  const ws = tableWidths(t), { w, h } = tableSize(t), xs = ws.map((_, i) => x + ws.slice(0, i).reduce((a, b) => a + b, 0)), y0 = y + 20
  return (
    <g>
      <text x={x} y={y + 12} fontSize={12} fontWeight={700} fill={INK}>{t.title}</text>
      <rect x={x} y={y0} width={w} height={h - 20} fill={PAPER} stroke={INK} strokeWidth={1} />
      {t.head.map((c, i) => <text key={i} x={xs[i] + 6} y={y0 + 12.5} fontSize={10.5} fontWeight={700} fill={INK}>{c}</text>)}
      <path d={`M${x} ${y0 + TABLE_ROW}H${x + w}`} stroke={INK} strokeWidth={1} />
      {t.rows.map((r, k) => <g key={k}>{k > 0 && <path d={`M${x} ${y0 + TABLE_ROW * (k + 1)}H${x + w}`} stroke="#cbd5e1" strokeWidth={0.7} />}{r.map((c, i) => <text key={i} x={xs[i] + 6} y={y0 + TABLE_ROW * (k + 1) + 12.5} fontSize={10.5} fill={INK}>{c.length > 70 ? `${c.slice(0, 69)}…` : c}</text>)}</g>)}
      {!t.rows.length && <text x={x + 6} y={y0 + TABLE_ROW + 12.5} fontSize={10.5} fill="#6b7280">Nothing on the drawing for this table yet</text>}
      {xs.slice(1).map((v) => <path key={v} d={`M${v} ${y0}V${y + h}`} stroke="#cbd5e1" strokeWidth={0.7} />)}
    </g>
  )
}
/** Tables of a sheet, recalculated only when the drawing changes. */
export function useTables(sheets: Sheet[], d: Drawing, sheetId: string) {
  const has = d.items.some((i) => i.sym === 'autotable')
  return useMemo(() => new Map(has ? d.items.filter((i) => i.sym === 'autotable').map((i) => [i.id, tableOf(sheets, sheetId, i.tbl ?? { src: 'equipment' })]) : []), [has, sheets, d.items, sheetId])
}

/** One finished sheet, for printing all sheets at once. */
export function PrintSheet({ doc, sheet, kind, no, client, extra }: { doc: DrawingDoc; sheet: Sheet; kind: DrawingKind; no: string; client?: string; extra?: React.ReactNode }) {
  const { w, h } = sheetDims(sheet), tags = tagSpots(sheet), paths = linePaths(sheet.lines), labels = labelSpots(sheet, tags)
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} style={{ background: PAPER, fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <defs><Defs /></defs>
      <rect width={w} height={h} fill={PAPER} />
      <Frame w={w} h={h} />
      <TitleBlockView w={w} h={h} t={sheet.title} kind={kind} project={client} sheetNo={no} logo={doc.logo} size={sheet.size ?? 'A3'} />
      <RevTable w={w} h={h} revs={sheet.revs ?? []} />
      {extra}
      {sheet.lines.map((l) => <g key={l.id}><LineInk l={l} path={paths.get(l.id)} spot={labels.get(l.id)} /></g>)}
      {sheet.items.map((it) => <g key={it.id}><ItemInk it={it} spot={tags.get(it.id)} sheetName={it.toSheet ? doc.sheets.find((x) => x.id === it.toSheet)?.name : undefined} flowIn={sheet.lines.some((l) => l.to?.item === it.id)} table={it.sym === 'autotable' ? tableOf(doc.sheets, sheet.id, it.tbl ?? { src: 'equipment' }) : undefined} /></g>)}
      {(sheet.marks ?? []).map((m) => <MarkView key={m.id} m={m} />)}
    </svg>
  )
}
export { FRAME }
