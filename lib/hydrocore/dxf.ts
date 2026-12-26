// Writes a drawing as DXF (AutoCAD R12 ASCII), which every CAD program opens. Units are millimetres.
import type { Pt } from './drawingModel'

export type Ent = { layer: string } & (
  | { t: 'poly'; pts: Pt[]; closed?: boolean }
  | { t: 'circle'; c: Pt; r: number }
  | { t: 'solid'; pts: Pt[] } // triangle
  | { t: 'text'; p: Pt; h: number; text: string; align: 'start' | 'middle' | 'end'; angle: number }
)
/** AutoCAD colour index and line type per layer. */
const LAYERS: Record<string, [number, string]> = {
  FRAME: [8, 'CONTINUOUS'], EQUIPMENT: [7, 'CONTINUOUS'], VALVES: [4, 'CONTINUOUS'], INSTRUMENTS: [3, 'CONTINUOUS'], PROCESS: [5, 'CONTINUOUS'],
  UTILITY: [6, 'DASHDOT'], SIGNAL: [2, 'DASHED'], MARKUP: [1, 'CONTINUOUS'], TEXT: [7, 'CONTINUOUS'], TABLE: [8, 'CONTINUOUS'],
}
const esc = (s: string) => Array.from(s).map((c) => { const n = c.codePointAt(0)!; return n < 32 ? ' ' : n < 127 ? c : n <= 0xffff ? `\\U+${n.toString(16).toUpperCase().padStart(4, '0')}` : '?' }).join('')

/** Coordinates come in as sheet units (4 per mm, y down) and leave as mm with y up. */
export function toDxf(ents: Ent[], sheet: { w: number; h: number }): string {
  const K = 4, o: string[] = []
  const g = (code: number, v: string | number) => o.push(String(code), typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(4)) : v)
  const at = (p: Pt, k = 0) => { g(10 + k, p.x / K); g(20 + k, (sheet.h - p.y) / K); g(30 + k, 0) }
  const sec = (n: string) => { g(0, 'SECTION'); g(2, n) }
  sec('HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 4)
  g(9, '$EXTMIN'); g(10, 0); g(20, 0); g(30, 0); g(9, '$EXTMAX'); g(10, sheet.w / K); g(20, sheet.h / K); g(30, 0); g(0, 'ENDSEC')
  sec('TABLES')
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 3)
  for (const [n, d, pat] of [['CONTINUOUS', 'Solid line', []], ['DASHED', '__ __ __', [2, -1]], ['DASHDOT', '__ . __ .', [3.5, -1, 0.75, -1]]] as [string, string, number[]][]) {
    g(0, 'LTYPE'); g(2, n); g(70, 0); g(3, d); g(72, 65); g(73, pat.length); g(40, pat.reduce((a, v) => a + Math.abs(v), 0)); for (const v of pat) g(49, v)
  }
  g(0, 'ENDTAB')
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, Object.keys(LAYERS).length + 1)
  for (const [n, [c, lt]] of [['0', [7, 'CONTINUOUS']] as [string, [number, string]], ...Object.entries(LAYERS)]) { g(0, 'LAYER'); g(2, n); g(70, 0); g(62, c); g(6, lt) }
  g(0, 'ENDTAB')
  g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1); g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, 0); g(41, 1); g(50, 0); g(71, 0); g(42, 2.5); g(3, 'arial.ttf'); g(4, ''); g(0, 'ENDTAB')
  g(0, 'ENDSEC')
  sec('ENTITIES')
  for (const e of ents) {
    const L = LAYERS[e.layer] ? e.layer : '0'
    if (e.t === 'poly') {
      if (e.pts.length === 2 && !e.closed) { g(0, 'LINE'); g(8, L); at(e.pts[0]); at(e.pts[1], 1); continue }
      g(0, 'POLYLINE'); g(8, L); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, e.closed ? 1 : 0)
      for (const p of e.pts) { g(0, 'VERTEX'); g(8, L); at(p) }
      g(0, 'SEQEND'); g(8, L)
    } else if (e.t === 'circle') { g(0, 'CIRCLE'); g(8, L); at(e.c); g(40, e.r / K) }
    else if (e.t === 'solid') { g(0, 'SOLID'); g(8, L); at(e.pts[0]); at(e.pts[1], 1); at(e.pts[2], 2); at(e.pts[2], 3) }
    else if (e.text.trim()) {
      g(0, 'TEXT'); g(8, L); at(e.p); g(40, e.h / K); g(1, esc(e.text)); if (e.angle) g(50, e.angle); g(7, 'STANDARD')
      if (e.align !== 'start') { g(72, e.align === 'middle' ? 1 : 2); at(e.p, 1) }
    }
  }
  g(0, 'ENDSEC'); g(0, 'EOF')
  return o.join('\r\n') + '\r\n'
}
