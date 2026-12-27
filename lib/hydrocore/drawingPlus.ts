// Engineering functions on top of the drawing: pipe runs, stream data, balance, comparison of two drawings,
// extra checks, tables and label places. Pure functions, no React.
import { FRAME, LINE_KINDS, SYMBOLS, SYM_CATS, dId, isCustomId, isLegend, sheetDims, SYM, itemBox, type DItem, type DLine, type Drawing, type DrawingDoc, type DrawingKind, type LineEnd, type PropKey, type Pt, type LineKind, type Sheet, type TableSrc, type Tbl } from './drawingModel'
import { FLUIDS, INS, MATS, NONE, check, flowKind, groupOf, isInline, lists, type Issue, type ListId, type ListRow, type Sel, type TagSpot } from './drawingOps'
import { ELEMENTS } from './elements'

// ---------- pipe runs ----------
/** A run is one pipe from equipment to equipment, through valves, meters and plain bends. */
export type Run = { lines: DLine[]; from?: LineEnd; to?: LineEnd; parts: DItem[]; no?: DItem }
const isBubble = (i?: DItem) => !!i && SYM[i.sym].cat === 'Instruments' && !!SYM[i.sym].inside
/** Distance from a point to a polyline. */
export function farFrom(p: Pt, pts: Pt[]) {
  let m = Infinity
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], x = Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), p.x)), y = Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), p.y))
    m = Math.min(m, Math.hypot(x - p.x, y - p.y))
  }
  return m
}
/** The pipe lines of a sheet, without the thin connections to instruments. */
export function pipes(s: Drawing): DLine[] {
  const by = new Map(s.items.map((i) => [i.id, i]))
  return s.lines.filter((l) => flowKind(l.kind) && !isBubble(l.from && by.get(l.from.item)) && !isBubble(l.to && by.get(l.to.item)))
}
export function runsOf(s: Drawing): Run[] {
  const by = new Map(s.items.map((i) => [i.id, i])), all = pipes(s), at = new Map<string, DLine[]>()
  for (const l of all) for (const e of [l.from, l.to]) if (e) at.set(e.item, [...(at.get(e.item) ?? []), l])
  const through = (id?: string) => { const i = id ? by.get(id) : undefined; return !!i && isInline(i.sym) && at.get(id!)!.length === 2 }
  const next = (l: DLine) => (l.to && through(l.to.item) ? at.get(l.to.item)!.find((x) => x !== l && x.from?.item === l.to!.item) : undefined)
  const prev = (l: DLine) => (l.from && through(l.from.item) ? at.get(l.from.item)!.find((x) => x !== l && x.to?.item === l.from!.item) : undefined)
  const done = new Set<DLine>(), runs: Run[] = []
  for (const l of all) {
    if (done.has(l)) continue
    let a = l
    for (let p = prev(a), n = 0; p && p !== l && n < 500; p = prev(a), n++) a = p
    const lines = [a]
    done.add(a)
    for (let q = next(a); q && !done.has(q); q = next(q)) { lines.push(q); done.add(q) }
    const last = lines[lines.length - 1]
    runs.push({ lines, ...(a.from ? { from: a.from } : {}), ...(last.to ? { to: last.to } : {}), parts: lines.slice(1).map((x) => by.get(x.from!.item)!) })
  }
  for (const n of s.items) {
    if (n.sym !== 'stream_no') continue
    const b = itemBox(n), c = { x: b.cx, y: b.cy }
    let best: Run | undefined, dist = 10
    for (const r of runs) for (const l of r.lines) { const k = farFrom(c, l.pts); if (k < dist) { dist = k; best = r } }
    if (best && !best.no) best.no = n
  }
  return runs
}

// ---------- streams and balance ----------
/** A name for each stream number from where its pipe starts and ends: "R-103 to TK-102". */
export function streamNames(s: Drawing): Map<string, string> {
  const runs = runsOf(s), by = new Map(s.items.map((i) => [i.id, i])), out = new Map<string, string>()
  const ends = (e: LineEnd | undefined, down: boolean, seen: Set<string>): string[] => {
    const i = e && by.get(e.item)
    if (!i || seen.has(i.id)) return []
    if (i.sym !== 'node') return [i.tag.trim() || SYM[i.sym].label]
    seen.add(i.id)
    const on = runs.filter((r) => (down ? r.from : r.to)?.item === i.id)
    if (on.length) return on.flatMap((r) => ends(down ? r.to : r.from, down, seen))
    // A point on the wall of a unit is a nozzle of that unit
    const c = itemBox(i), u = s.items.find((x) => { if (groupOf(SYM[x.sym].cat) !== 'equipment') return false; const b = itemBox(x); return c.cx > b.x - 6 && c.cx < b.x + b.w + 6 && c.cy > b.y - 6 && c.cy < b.y + b.h + 6 })
    return u ? [u.tag.trim() || SYM[u.sym].label] : []
  }
  for (const r of runs) {
    if (!r.no) continue
    const a = uniq(ends(r.from, false, new Set())), b = uniq(ends(r.to, true, new Set())), few = (z: string[], l = [...z].sort((x, y) => x.localeCompare(y, 'en', { numeric: true }))) => (l.length > 3 ? `${l.slice(0, 2).join(', ')} and ${l.length - 2} more` : l.join(', '))
    if (a.length || b.length) out.set(r.no.id, [few(a), few(b)].filter(Boolean).join(' to '))
  }
  return out
}
const ELEMENT_SET = new Set(ELEMENTS.map((e) => e.sym))
const PD = new Set(['pump_pd', 'pu_metering', 'pu_cavity', 'pu_gear', 'pump_peristaltic'])
const isPump = (sym: string) => (sym.startsWith('pump') && sym !== 'pump_vacuum') || ['pu_metering', 'pu_sump', 'pu_cavity', 'pu_gear'].includes(sym)
/** Reads a number as people type it: 1150, 1,150, 1.150,5 or 0,5. A comma before exactly three digits separates thousands. */
export function readNumber(v: string): number | undefined {
  let s = v.replace(/\s/g, '')
  const c = s.lastIndexOf(','), p = s.lastIndexOf('.')
  if (c >= 0 && p >= 0) s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  else if (c >= 0) s = /^-?[1-9]\d{0,2}(,\d{3})+(?!\d)/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.')
  else if ((s.match(/\./g) ?? []).length > 1) s = s.replace(/\./g, '')
  const m = s.match(/^-?\d+(\.\d+)?/)
  return m ? Number(m[0]) : undefined
}
/** A flow in kg/h; t/h and g/h behind the number are converted. */
export function flowOf(v?: string): number | undefined {
  const n = readNumber(v ?? ''), u = (v ?? '').match(/(?<![a-z])(kg|t|g)\s*\/\s*h/i)?.[1].toLowerCase() ?? (v ?? '').match(/\d\s*(kg|t|g)\s*\/\s*h/i)?.[1].toLowerCase()
  return n === undefined ? undefined : u === 't' ? n * 1000 : u === 'g' ? n / 1000 : n
}
/** "Ag 1.2, Cu 3,4" → { Ag: 1.2, Cu: 3.4 } */
export function parseComps(v?: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const m of Array.from((v ?? '').matchAll(/([A-Za-z][A-Za-z0-9()]*)\s*[:=]?\s*(\d+(?:[.,]\d+)*)/g))) out[m[1]] = readNumber(m[2]) ?? 0
  return out
}
export type Balance = { name: string; sheet: string; sel: Sel; in: number; out: number; diff: number; state: 'ok' | 'off' | 'wait'; note: string; comps: string; loss: string[] }
const show = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.0+$|(\.\d*?)0+$/, '$1')
/** Mass balance around equipment. Units joined by a pipe without a stream number are balanced together. */
export function balance(s: Sheet): Balance[] {
  const runs = runsOf(s).filter((r) => !r.lines.every((l) => l.kind === 'utility')), by = new Map(s.items.map((i) => [i.id, i]))
  const isEnd = (e?: LineEnd) => { const i = e && by.get(e.item); return !i || i.sym === 'offpage' || SYM[i.sym].cat === 'Annotation' || !!SYM[i.sym].shapes && !groupOf(SYM[i.sym].cat) }
  const root = new Map<string, string>(), find = (x: string): string => { const p = root.get(x) ?? x; if (p === x) return x; const q = find(p); root.set(x, q); return q }
  for (const r of runs) if (!r.no && !isEnd(r.from) && !isEnd(r.to)) root.set(find(r.from!.item), find(r.to!.item))
  const groups = new Map<string, { units: Set<string>; ins: Run[]; outs: Run[]; bare: number }>()
  const g = (id: string) => { const k = find(id); if (!groups.has(k)) groups.set(k, { units: new Set(), ins: [], outs: [], bare: 0 }); const x = groups.get(k)!; x.units.add(id); return x }
  for (const r of runs) {
    const a = isEnd(r.from) ? undefined : r.from!.item, b = isEnd(r.to) ? undefined : r.to!.item
    if (a && b && find(a) === find(b)) { g(a); g(b); continue }
    if (a) { const x = g(a); if (r.no) x.outs.push(r); else x.bare++ }
    if (b) { const x = g(b); if (r.no) x.ins.push(r); else x.bare++ }
  }
  const row = (name: string, sel: Sel, ins: Run[], outs: Run[], bare: number): Balance => {
    const f = (r: Run) => flowOf(r.no!.props?.flow), miss = [...ins, ...outs].filter((r) => f(r) === undefined).map((r) => r.no!.tag), sum = (x: Run[]) => x.reduce((t, r) => t + (f(r) ?? 0), 0)
    const i = sum(ins), o = sum(outs), diff = i ? ((o - i) / i) * 100 : 0, wait = miss.length > 0 || bare > 0 || !ins.length || !outs.length
    const ci: Record<string, number> = {}, co: Record<string, number> = {}
    for (const [list, t] of [[ins, ci], [outs, co]] as const) for (const r of list) for (const [k, v] of Object.entries(parseComps(r.no!.props?.comps))) t[k] = (t[k] ?? 0) + v
    const comps = Array.from(new Set([...Object.keys(ci), ...Object.keys(co)])).map((k) => `${k} ${show(ci[k] ?? 0)} → ${show(co[k] ?? 0)}`).join(', ')
    // An element is neither made nor lost, whatever reacts
    const loss = wait || bare ? [] : Object.keys(ci).filter((k) => ELEMENT_SET.has(k) && k in co && Math.abs(co[k] - ci[k]) > 0.02 * Math.max(ci[k], co[k])).map((k) => `${k} ${show(ci[k])} in, ${show(co[k])} out`)
    const note = miss.length ? `Flow missing: stream ${miss.join(', ')}` : bare ? `${bare} ${bare === 1 ? 'line has' : 'lines have'} no stream number` : !ins.length || !outs.length ? 'No inlet or no outlet' : Math.abs(diff) > 1 ? 'In and out do not match' : loss.length ? `Elements do not match: ${loss.join('; ')}` : 'Balanced'
    return { name, sheet: s.id, sel, in: i, out: o, diff, state: wait ? 'wait' : Math.abs(diff) > 1 || loss.length ? 'off' : 'ok', note, comps, loss }
  }
  const out: Balance[] = []
  groups.forEach((x) => {
    const units = Array.from(x.units).map((id) => by.get(id)!).filter((i) => groupOf(SYM[i.sym].cat) === 'equipment'), names = units.map((i) => i.tag || SYM[i.sym].label).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    if (names.length) out.push(row(names.join(', '), { ...NONE, items: units.map((i) => i.id) }, x.ins, x.outs, x.bare))
  })
  const inp = runs.filter((r) => isEnd(r.from) && !isEnd(r.to)), outp = runs.filter((r) => isEnd(r.to) && !isEnd(r.from))
  if (out.length > 1 && (inp.length || outp.length)) out.unshift(row('Whole sheet', { ...NONE, items: [...inp, ...outp].flatMap((r) => (r.no ? [r.no.id] : [])) }, inp.filter((r) => r.no), outp.filter((r) => r.no), [...inp, ...outp].filter((r) => !r.no).length))
  return out.sort((a, b) => (a.name === 'Whole sheet' ? -1 : b.name === 'Whole sheet' ? 1 : a.name.localeCompare(b.name, 'en', { numeric: true })))
}

// ---------- lists ----------
export type MoreId = ListId | 'streams' | 'interlocks' | 'holds'
export type MoreList = { id: MoreId; title: string; head: string[]; rows: ListRow[]; hint?: string }
const isTrip = (i: DItem) => isBubble(i) && (/^(U[A-Z]|KS|Z[A-Z]|[A-Z]S[HL]{1,2})[-\s]?\d/i.test(i.tag.trim()) || !!i.props?.cause || !!i.props?.action)
const HOLD = /\bhold\b/i
const HEAD = /^\s*(open )?holds?( list)?:?\s*$/i
export function allLists(sheets: Sheet[]): MoreList[] {
  const dn = (s: Sheet) => s.title.number || s.name, pr = (i: DItem, k: PropKey) => i.props?.[k] ?? '', sort = (r: ListRow[]) => r.sort((a, b) => a.cells[0].localeCompare(b.cells[0], 'en', { numeric: true }))
  const streams = sheets.flatMap((s) => s.items.filter((i) => i.sym === 'stream_no').map((i): ListRow => ({ id: i.id, sheet: s.id, kind: 'item', cells: [i.tag, i.text ?? '', pr(i, 'flow'), pr(i, 'solids'), pr(i, 'temp'), pr(i, 'comps'), pr(i, 'remark'), dn(s)], edit: ['tag', 'text', 'flow', 'solids', 'temp', 'comps', 'remark', null] })))
  const trips = sheets.flatMap((s) => s.items.filter(isTrip).map((i): ListRow => ({ id: i.id, sheet: s.id, kind: 'item', cells: [i.tag, pr(i, 'cause'), pr(i, 'setpoint'), pr(i, 'action'), dn(s)], edit: ['tag', 'cause', 'setpoint', 'action', null] })))
  const holds = sheets.flatMap((s): ListRow[] => {
    // Lines written under a heading "HOLDS": the text notes below it, one after the other
    const under = new Set<string>(), notes = s.items.filter((i) => i.sym === 'text' && i.text)
    for (const h of notes.filter((i) => HEAD.test(i.text!))) {
      let y = h.y
      for (const n of notes.filter((i) => i.y > h.y && Math.abs(i.x - h.x) < 6).sort((p, q) => p.y - q.y)) {
        if (n.y - y > 36) break
        under.add(n.id)
        y = n.y
      }
    }
    const row = (id: string, kind: 'item' | 'line', at: string, t: string): ListRow => ({ id, sheet: s.id, kind, cells: [t.trim(), at, dn(s)], edit: [null, null, null] })
    return [
      ...s.items.flatMap((i) => [
        ...(under.has(i.id) && !HOLD.test(i.text!) ? [row(i.id, 'item', 'Note', i.text!)] : []),
        ...(i.text && HOLD.test(i.text) ? i.text.split('\n').filter((t) => HOLD.test(t) && t.trim().length > 6).map((t) => row(i.id, 'item', i.sym === 'text' ? 'Note' : i.tag, t)) : []),
        ...Object.values(i.props ?? {}).filter((v) => HOLD.test(v)).map((v) => row(i.id, 'item', i.tag || SYM[i.sym].label, v)),
      ]),
      ...s.lines.filter((l) => l.label && HOLD.test(l.label)).map((l) => row(l.id, 'line', 'Line', l.label!)),
    ]
  })
  return [
    ...lists(sheets),
    { id: 'streams', title: 'Streams', head: ['No.', 'Stream', 'Flow, kg/h', 'Solids, %', 'Temperature, °C', 'Components, kg/h', 'Remark', 'Drawing'], rows: sort(streams), hint: 'Components: write them as Ag 1.2, Cu 3.4' },
    { id: 'interlocks', title: 'Interlocks', head: ['Tag', 'Cause', 'Set point', 'Action', 'Drawing'], rows: sort(trips) },
    { id: 'holds', title: 'Holds', head: ['Open point', 'Where', 'Drawing'], rows: holds, hint: 'Every note, tag field and line label with the word HOLD, and the notes under a heading HOLDS' },
  ]
}

/** Content of a table on the sheet. Columns that are empty in every row are left out. */
export type Table = { title: string; head: string[]; rows: string[][]; list?: true; per?: number; syms?: string[]; kinds?: LineKind[] }
// Letters of an instrument tag, ANSI/ISA-5.1 in short form
const FIRST: Record<string, string> = { A: 'Analysis', B: 'Flame', C: 'Conductivity', D: 'Density', E: 'Voltage', F: 'Flow', G: 'Position', H: 'Hand', I: 'Current', J: 'Power', K: 'Time or sequence', L: 'Level', M: 'Motor', P: 'Pressure', Q: 'Quantity', R: 'Radiation', S: 'Speed', T: 'Temperature', U: 'Several variables', V: 'Vibration', W: 'Weight', X: 'Status', Y: 'Event', Z: 'Position' }
const NEXT: Record<string, string> = { A: 'alarm', C: 'controller', E: 'primary element', G: 'gauge', I: 'indicator', L: 'light', Q: 'total', R: 'recorder', S: 'switch', T: 'transmitter', V: 'valve', Y: 'relay or calculation', Z: 'actuator' }
const WHOLE: Record<string, string> = { PSV: 'Pressure safety valve', PRV: 'Pressure relief valve', MV: 'Motorised valve', TW: 'Thermowell', FO: 'Restriction orifice', ZSO: 'Position switch, open', ZSC: 'Position switch, closed', ZIO: 'Position indicator, open', ZIC: 'Position indicating controller', XV: 'On/off valve', HV: 'Hand valve', US: 'Interlock, several variables', KS: 'Sequence logic', PSE: 'Rupture disc' }
export function letterText(code: string) {
  if (WHOLE[code]) return WHOLE[code]
  const m = code.match(/^([A-Z]+?)(HH|LL|H|L)?$/)
  let c = m && m[1].length > 1 ? m[1] : code
  const lim = c === code ? '' : { HH: ', high-high', LL: ', low-low', H: ', high', L: ', low' }[code.slice(c.length)] ?? ''
  let first = FIRST[c[0]] ?? c[0]
  c = c.slice(1)
  if (c.length > 1 && c[0] === 'D') { first += ' difference'; c = c.slice(1) } else if (c.length > 1 && c[0] === 'F') { first += ' ratio'; c = c.slice(1) } else if (c.length > 1 && c[0] === 'Q') { first += ' total'; c = c.slice(1) }
  if (c === 'CV') return `${first} control valve`
  const w = c.split('').map((x) => NEXT[x] ?? x)
  if (w.length > 1 && w[0] === 'indicator') w[0] = 'indicating'
  return `${first} ${w.join(' ')}${lim}`.trim()
}
const uniq = (a: string[]) => Array.from(new Set(a))
function legendOf(sheets: Sheet[], tbl: Tbl): Table {
  const items = sheets.flatMap((s) => s.items), lines = sheets.flatMap((s) => s.lines), pid = items.some((i) => SYM[i.sym].cat === 'Instruments' || SYM[i.sym].cat === 'Valves')
  const code = (title: string, codes: string[], text: (c: string) => string): Table => ({ title, head: ['Code', 'Meaning'], rows: uniq(codes.filter(Boolean)).sort((a, b) => a.localeCompare(b)).map((c) => [c, tbl.names?.[c] ?? text(c)]) })
  // Connectors a user drew himself are kept as fittings: they are not symbols to explain
  const kinds = uniq(items.map((i) => i.sym)).filter((k) => k !== 'node' && SYM[k].cat !== 'Annotation' && !(isCustomId(k) && SYM[k].cat === 'Fittings'))
  const order = (k: string) => SYM_CATS.indexOf(SYM[k].cat) * 1000 + Math.max(0, SYMBOLS.findIndex((s) => s.id === k)), pics = (title: string, l: string[]): Table => { const syms = l.sort((a, b) => order(a) - order(b)); return { title, head: ['Symbol', 'Meaning'], rows: syms.map((k) => ['', SYM[k].label]), syms } }
  switch (tbl.src) {
    case 'symbols': return pics(pid ? 'Valves and fittings' : 'Equipment symbols', kinds.filter((k) => !SYM[k].inside && (!pid || ['Valves', 'Fittings', 'Instruments'].includes(SYM[k].cat))))
    case 'bubbles': return pics('Instruments', kinds.filter((k) => SYM[k].inside && SYM[k].cat === 'Instruments'))
    case 'linetypes': { const k = LINE_KINDS.filter((x) => lines.some((l) => l.kind === x.id)); return { title: 'Lines', head: ['Line', 'Meaning'], rows: k.map((x) => ['', x.label]), kinds: k.map((x) => x.id) } }
    case 'letters': return code('Instrument letters', items.filter((i) => SYM[i.sym].cat === 'Instruments' || SYM[i.sym].cat === 'Valves').map((i) => i.tag.trim().toUpperCase().match(/^([A-Z]{2,5})[-\s]?\d/)?.[1] ?? ''), letterText)
    case 'fluids': return code('Fluid codes', lines.map((l) => l.no?.fluid ?? ''), (c) => FLUIDS.find((x) => x[0] === c)?.[1] ?? '')
    case 'materials': return code('Pipe material codes', lines.flatMap((l) => [l.no?.mat ?? '', l.no?.ins ?? '']), (c) => [...MATS, ...INS].find((x) => x[0] === c)?.[1] ?? '')
    default: return { title: 'Sheets', head: ['Drawing', 'Title', 'Rev'], rows: sheets.map((s) => [s.title.number || s.name, s.title.title || s.name, s.title.rev]) }
  }
}
/** What a table on the sheet shows now. */
export function tableOf(sheets: Sheet[], sheetId: string, tbl: Tbl): Table {
  const look = { ...(tbl.list ? { list: true as const } : {}), ...(tbl.per ? { per: tbl.per } : {}) }
  if (isLegend(tbl.src)) return { ...legendOf(sheets, tbl), list: true, ...(tbl.per ? { per: tbl.per } : {}) }
  const l = allLists(tbl.all ? sheets : sheets.filter((s) => s.id === sheetId)).find((x) => x.id === tbl.src)!
  const skip = new Set([...(tbl.src === 'equipment' && tbl.all ? [] : ['Type']), 'Function', ...(tbl.all && sheets.length > 1 ? [] : ['Drawing'])])
  let rows = tbl.src === 'streams' ? l.rows.filter((r, i, z) => z.findIndex((x) => x.cells[0] === r.cells[0]) === i) : l.rows
  if (tbl.src === 'equipment') {
    // By area, 100, 200, 300, and by kind inside an area
    const area = (t: string) => Math.floor(Number(t.match(/\d+/)?.[0] ?? 0) / 100)
    const cat = new Map(sheets.flatMap((s) => s.items.map((i) => [i.id, ['Hydromet units', 'Heat transfer', 'Separation', 'Vessels & tanks', 'Size reduction & handling', 'Pumps & machines'].indexOf(SYM[i.sym].cat)] as const)))
    rows = [...rows].sort((a, b) => area(a.cells[0]) - area(b.cells[0]) || (cat.get(a.id) ?? 0) - (cat.get(b.id) ?? 0))
  }
  if (tbl.src === 'streams' && rows.some((r) => !r.cells[1])) {
    const auto = new Map(sheets.flatMap((s) => Array.from(streamNames(s))))
    rows = rows.map((r) => (r.cells[1] ? r : { ...r, cells: r.cells.map((c, i) => (i === 1 ? auto.get(r.id) ?? '' : c)) }))
  }
  if (tbl.list) {
    // A switch that only trips an interlock is explained by that interlock
    if (tbl.src === 'interlocks') rows = rows.filter((r) => !/^trips /i.test(r.cells[3]))
    const at = l.id === 'interlocks' ? [0, 1, 3] : l.id === 'holds' ? [0] : [0, 1]
    return { title: l.title, head: at.map((i) => l.head[i]), rows: rows.map((r) => at.map((i) => r.cells[i] || (i === 1 && l.id === 'equipment' ? r.cells[2] : ''))), ...look }
  }
  const cols = l.head.map((_, i) => i).filter((i) => !skip.has(l.head[i]) && (i === 0 || rows.some((r) => r.cells[i])))
  return { title: tbl.src === 'equipment' && tbl.all ? `Equipment, ${rows.length} in total` : l.title, head: cols.map((i) => l.head[i]), rows: rows.map((r) => cols.map((i) => r.cells[i])) }
}
export const TABLE_ROW = 17
export function tableWidths(t: { head: string[]; rows: string[][] }) { return t.head.map((h, i) => Math.round(Math.max(h.length * 6.1, ...t.rows.map((r) => Math.min(70, r[i].length) * 5.6)) + 14)) }
/** Places of a plain list: columns of `per` rows. */
export function listLayout(t: Table) {
  const big = !!t.syms?.some((k) => ['equipment'].includes(groupOf(SYM[k].cat) ?? '')), pic = big ? 90 : t.syms ? 62 : t.kinds ? 84 : 0, row = big ? 64 : t.syms ? 34 : t.kinds ? 24 : 16, n = t.rows.length, per = Math.max(1, t.per ?? (pic ? 60 : 10))
  const ws = t.head.map((_, i) => (pic && i === 0 ? pic : Math.round(Math.max(0, ...t.rows.map((r) => Math.min(90, r[i].length) * (i ? 5.7 : 7))) + 16)))
  const col = ws.reduce((a, b) => a + b, 0) + 14, cols = Math.max(1, Math.ceil(n / per))
  return { ws, row, col, per, big, w: Math.max(t.title.length * 8.5, cols * col - 14), h: 26 + row * Math.max(1, Math.min(n, per)) }
}
export const sizeOfTable = (t: Table) => (t.list ? (({ w, h }) => ({ w, h }))(listLayout(t)) : { w: Math.max(t.title.length * 8, tableWidths(t).reduce((a, b) => a + b, 0)), h: 22 + TABLE_ROW * (Math.max(1, t.rows.length) + 1) })

/** A list for a sheet, in a shape and a place where nothing is covered. full: there was no such place. */
export function listFor(sheets: Sheet[], s: Sheet, src: TableSrc, all: boolean): { item: DItem; full: boolean } {
  const { w: W, h: H } = sheetDims(s), base: Tbl = { src, list: true, ...(all ? { all: true as const } : {}) }, n = tableOf(sheets, s.id, base).rows.length, per0 = src === 'interlocks' || src === 'holds' ? 60 : Math.max(10, Math.ceil(n / 5))
  const boxes = [...s.items.map((i) => {
    if (i.sym === 'autotable') { const z = sizeOfTable(tableOf(sheets, s.id, i.tbl ?? { src: 'equipment' })); return { x: i.x, y: i.y, ...z } }
    const b = itemBox(i), l = (i.text ?? '').split('\n')
    return i.sym === 'text' ? { x: b.x, y: b.y, w: Math.max(...l.map((q) => q.length)) * 6.2, h: l.length * 15 + 4 } : { ...b, y: b.y - 6, h: b.h + (i.tag && !SYM[i.sym].inside ? 34 : 12) }
  }), ...s.lines.flatMap((l) => l.pts.slice(1).map((q, i) => ({ x: Math.min(q.x, l.pts[i].x), y: Math.min(q.y, l.pts[i].y), w: Math.abs(q.x - l.pts[i].x), h: Math.abs(q.y - l.pts[i].y) })))]
  const room = (w: number, h: number): Pt | null => {
    // From the bottom up: lists belong under the drawing
    const lined = uniq(s.items.filter((i) => i.sym === 'text' && i.y > H * 0.7).map((i) => String(i.x))).map(Number).sort((a, b) => a - b), all: number[] = []
    for (let x = FRAME + 30; x + w <= W - FRAME - 20; x += 20) all.push(x)
    // In line with the notes that are there, then anywhere
    for (const xs of [lined, all]) for (let y = H - FRAME - h - 24; y >= (xs === lined ? H * 0.7 : FRAME + 30); y -= 20) for (const x of xs) {
      if (x + w > W - 440 && y + h > H - 180) continue
      if (!boxes.some((b) => b.x < x + w + 14 && b.x + b.w > x - 14 && b.y < y + h + 14 && b.y + b.h > y - 14)) return { x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10 }
    }
    return null
  }
  // Other shapes when the usual one has no room: lower and wider, or higher and narrower
  let tbl: Tbl = { ...base, per: per0 }, p: Pt | null = null
  for (const per of uniq([per0, 8, 6, 15, 20, 30, 5].map(String)).map(Number)) { const z = sizeOfTable(tableOf(sheets, s.id, { ...base, per })); p = room(z.w, z.h); if (p) { tbl = { ...base, per }; break } }
  const at = p ?? { x: FRAME + 40, y: Math.max(FRAME + 40, H - FRAME - 40 - sizeOfTable(tableOf(sheets, s.id, tbl)).h) }
  return { item: { id: dId('i'), sym: 'autotable', rot: 0, ...at, tag: '', tbl }, full: !p }
}
const LEGEND_PARTS: TableSrc[] = ['symbols', 'bubbles', 'linetypes', 'letters', 'fluids', 'materials', 'sheets', 'equipment', 'streams', 'interlocks']
export const isLegendSheet = (s: Sheet) => s.items.some((i) => i.sym === 'autotable' && !!i.tbl && isLegend(i.tbl.src))
/** The parts of a legend, laid out in columns on an empty sheet. Parts with nothing to say are left out. */
export function legendItems(sheets: Sheet[], d: Drawing, names: Partial<Record<TableSrc, Record<string, string>>> = {}): DItem[] {
  const { w: W, h: H } = sheetDims(d), out: DItem[] = [], top = FRAME + 46, x0 = FRAME + 50
  let x = x0, y = top, wide = 0
  // Equipment and streams go on a PFD legend, unless a list of them is on a sheet already
  const pid = sheets.some((s) => s.items.some((i) => SYM[i.sym].cat === 'Instruments')), there = new Set(sheets.flatMap((s) => (isLegendSheet(s) ? [] : s.items.map((i) => i.tbl?.src))))
  for (const src of LEGEND_PARTS) {
    if ((src === 'equipment' || src === 'streams') && (pid || there.has(src))) continue
    const tbl: Tbl = { src, all: true, list: true, per: 60, ...(names[src] ? { names: names[src] } : {}) }
    let t = tableOf(sheets, '', tbl)
    if (!t.rows.length) continue
    let s = sizeOfTable(t)
    const room = () => H - FRAME - (x + s.w > W - FRAME - 440 ? 190 : 40)
    if (y > top && y + s.h > room()) { x += wide + 50; y = top; wide = 0 }
    // Too long for one column: split it
    if (y + s.h > room()) { tbl.per = Math.max(5, Math.floor((room() - y - 30) / listLayout(t).row)); t = tableOf(sheets, '', tbl); s = sizeOfTable(t) }
    out.push({ id: dId('i'), sym: 'autotable', rot: 0, x: Math.round(x), y: Math.round(y), tag: '', tbl })
    y += s.h + 40; wide = Math.max(wide, s.w)
  }
  return out
}

// ---------- comparison of a PFD and a P&ID ----------
export type Diff = { kind: 'missing' | 'extra' | 'type' | 'text' | 'link'; tag: string; text: string; here?: { sheet: string; sel: Sel }; item?: DItem }
/** `other` is the drawing to compare with; `mine` is the open one. */
export function compareDocs(mine: DrawingDoc, other: DrawingDoc): Diff[] {
  const list = (d: DrawingDoc) => new Map(d.sheets.flatMap((s) => s.items.filter((i) => groupOf(SYM[i.sym]?.cat) === 'equipment' && i.tag.trim()).map((i) => [i.tag.trim().toUpperCase(), { i, s }] as const)))
  const a = list(mine), b = list(other), out: Diff[] = []
  b.forEach(({ i }, t) => { if (!a.has(t)) out.push({ kind: 'missing', tag: i.tag, text: `${i.text || SYM[i.sym].label} is on the other drawing, not here`, item: i }) })
  a.forEach(({ i, s }, t) => {
    const o = b.get(t)?.i, here = { sheet: s.id, sel: { ...NONE, items: [i.id] } }
    if (!o) { out.push({ kind: 'extra', tag: i.tag, text: `${i.text || SYM[i.sym].label} is only on this drawing`, here }); return }
    if (o.sym !== i.sym) out.push({ kind: 'type', tag: i.tag, text: `Drawn as ${SYM[i.sym].label} here and as ${SYM[o.sym].label} there`, here })
    if (i.text && o.text && i.text.trim().toLowerCase() !== o.text.trim().toLowerCase()) out.push({ kind: 'text', tag: i.tag, text: `Called “${i.text}” here and “${o.text}” there`, here })
  })
  // What feeds what, from equipment to equipment
  const links = (d: DrawingDoc) => { const m = new Set<string>(); for (const e of flowsBetween(d)) m.add(e); return m }
  const la = links(mine), lb = links(other)
  lb.forEach((k) => { const [x, y] = k.split('>'); if (!la.has(k) && a.has(x) && a.has(y)) out.push({ kind: 'link', tag: `${x} → ${y}`, text: 'This connection is on the other drawing, not here', here: { sheet: a.get(x)!.s.id, sel: { ...NONE, items: [a.get(x)!.i.id] } } }) })
  const order = { missing: 0, extra: 1, link: 2, type: 3, text: 4 }
  return out.sort((p, q) => order[p.kind] - order[q.kind] || p.tag.localeCompare(q.tag, 'en', { numeric: true }))
}
/** Pairs of equipment tags joined by a pipe, also through tees and off-page connectors. */
export function flowsBetween(d: DrawingDoc): string[] {
  type N = string
  const next = new Map<N, Set<N>>(), tag = new Map<N, string>(), put = (a: N, b: N) => { if (!next.has(a)) next.set(a, new Set()); next.get(a)!.add(b) }
  for (const s of d.sheets) {
    const by = new Map(s.items.map((i) => [i.id, i])), key = (id: string) => `${s.id}/${id}`
    for (const i of s.items) if (groupOf(SYM[i.sym].cat) === 'equipment' && i.tag.trim()) tag.set(key(i.id), i.tag.trim().toUpperCase())
    for (const r of runsOf(s)) if (r.from && r.to && by.has(r.from.item) && by.has(r.to.item) && !r.lines.every((l) => l.kind === 'utility')) put(key(r.from.item), key(r.to.item))
    for (const i of s.items) if (i.sym === 'offpage' && i.toSheet) { const o = d.sheets.find((q) => q.id === i.toSheet)?.items.find((q) => q.sym === 'offpage' && q.tag === i.tag); if (o && s.lines.some((l) => l.to?.item === i.id)) put(key(i.id), `${i.toSheet}/${o.id}`) }
  }
  const out = new Set<string>()
  tag.forEach((t, start) => { const seen = new Set([start]), q = Array.from(next.get(start) ?? []); while (q.length) { const n = q.pop()!; if (seen.has(n)) continue; seen.add(n); const u = tag.get(n); if (u) { if (u !== t) out.add(`${t}>${u}`); continue } q.push(...Array.from(next.get(n) ?? [])) } })
  return Array.from(out)
}

// ---------- checks a process engineer would make ----------
export function checkAll(doc: DrawingDoc, kind: DrawingKind): Issue[] {
  const out: Issue[] = [], add = (level: Issue['level'], sheet: string, items: string[], text: string, note?: string) => out.push({ level, sheet, sel: { ...NONE, items }, text, note })
  const data = doc.sheets.map((s) => ({ s, by: new Map(s.items.map((i) => [i.id, i])), runs: runsOf(s) }))
  const pair = (s: Sheet, i?: DItem) => { if (i?.sym !== 'offpage' || !i.toSheet) return undefined; const q = data.find((x) => x.s.id === i.toSheet), o = q?.s.items.find((x) => x.sym === 'offpage' && x.tag === i.tag); return q && o ? { q, o } : undefined }
  const nm = (i: DItem) => i.tag || SYM[i.sym].label
  for (const { s, by, runs } of data) {
    if (kind === 'pid') for (const p of s.items) {
      if (!isPump(p.sym)) continue
      const ports = new Set(s.lines.flatMap((l) => [l.from, l.to]).filter((e) => e?.item === p.id).map((e) => e!.port))
      if (ports.size === 1) add('warn', s.id, [p.id], `${nm(p)} has no ${ports.has(0) ? 'discharge' : 'suction'} line`)
      const r = runs.find((x) => x.from?.item === p.id)
      if (r && !r.parts.some((i) => i.sym === 'v_check')) add('warn', s.id, [p.id], `${nm(p)} has no check valve in its discharge`, 'A stopped pump can run backwards')
      const u = runs.find((x) => x.to?.item === p.id)
      if (u && !u.parts.some((i) => SYM[i.sym].cat === 'Valves') && u.from && by.get(u.from.item)?.sym !== 'node') add('info', s.id, [p.id], `${nm(p)} has no valve in its suction`, 'It cannot be isolated for maintenance')
    }
    if (kind === 'pid') {
      const inline = (i?: DItem) => !!i && (SYM[i.sym].cat === 'Valves' || SYM[i.sym].cat === 'Fittings')
      /** Everything a pipe reaches from one side of a symbol, through valves, fittings and branches. */
      const reach = (r0: Run[], stop: (i: DItem) => boolean) => {
        const seen = new Set<Run>(), q = [...r0]
        while (q.length) {
          const r = q.pop()!
          if (seen.has(r)) continue
          seen.add(r)
          if (r.parts.some(stop)) return true
          for (const e of [r.from, r.to]) { const i = e && by.get(e.item); if (!i) continue; if (stop(i)) return true; if (inline(i)) q.push(...runs.filter((x) => x.from?.item === i.id || x.to?.item === i.id)) }
        }
        return false
      }
      const relief = (i: DItem) => i.sym === 'v_relief' || i.sym === 'rupture_disc'
      // A positive displacement pump builds pressure until something gives
      for (const p of s.items) {
        if (!PD.has(p.sym)) continue
        const out = runs.filter((r) => r.from?.item === p.id)
        if (out.length && !reach(out, relief)) add('info', s.id, [p.id], `${nm(p)} has no relief valve in its discharge`, 'A positive displacement pump keeps building pressure against a closed valve. Add one, or note that it is built in')
      }
      // Nothing may close the way to a safety valve
      for (const v of s.items) {
        if (!relief(v)) continue
        const r = runs.find((x) => x.to?.item === v.id || x.parts.includes(v)), up = r?.parts.slice(0, r.parts.includes(v) ? r.parts.indexOf(v) : undefined).filter((i) => SYM[i.sym].cat === 'Valves' && !relief(i)) ?? []
        const from = r?.from && by.get(r.from.item)
        // Only a pipe of its own counts: in a through pipe the valve sits beside the flow
        if (up.length && from && groupOf(SYM[from.sym].cat) === 'equipment' && !isPump(from.sym) && !up.some((i) => /\b(LO|CSO|LOCKED)\b/i.test(`${i.tag} ${i.text ?? ''} ${i.props?.remark ?? ''}`))) add('warn', s.id, [v.id, ...up.map((i) => i.id)], `${nm(v)} can be shut off by ${up.map(nm).join(' and ')}`, 'Remove the valve, or write LO (locked open) in its description')
      }
      // A controller needs something to measure
      for (const c of s.items) {
        const m = SYM[c.sym].inside && SYM[c.sym].cat === 'Instruments' && c.tag.trim().toUpperCase().match(/^([A-Z])[A-Z]*C[-\s]?(\d+)/)
        if (!m || m[1] === 'H' || m[1] === 'K' || m[1] === 'U') continue
        const wired = s.lines.some((l) => l.to?.item === c.id || (l.from?.item === c.id && !l.arrow))
        if (!wired && !doc.sheets.some((q) => q.items.some((x) => x.id !== c.id && new RegExp(`^${m[1]}[A-Z]*[TE][-\\s]?${m[2]}`, 'i').test(x.tag.trim())))) add('info', s.id, [c.id], `${nm(c)} has no measurement`, 'Connect a transmitter, or give it the same loop number')
      }
      // Acid in plain or stainless steel
      const acid = s.lines.filter((l) => l.no?.fluid === 'AC' && ['CS', 'SS304', 'SS316'].includes(l.no.mat))
      const names = uniq(acid.map((l) => l.label ?? ''))
      if (acid.length) out.push({ level: 'warn', sheet: s.id, sel: { ...NONE, lines: acid.map((l) => l.id) }, text: `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}: acid in ${acid.some((l) => l.no!.mat === 'CS') ? 'carbon' : 'stainless'} steel`, note: 'Confirm the material. Hydrochloric acid attacks both, dilute sulphuric acid attacks carbon steel' })
    }
    // Two control valves in one pipe work against each other
    if (kind === 'pid') for (const r of runs) {
      const here = r.parts.filter((i) => i.sym === 'v_control'), end = r.to && by.get(r.to.item), o = pair(s, end), more = o?.q.runs.find((x) => x.from?.item === o.o.id)?.parts.filter((i) => i.sym === 'v_control') ?? []
      if (here.length > 1) add('warn', s.id, here.map((i) => i.id), `${here.map(nm).join(' and ')} are in one pipe`, 'Two control valves in series work against each other')
      else if (here.length && more.length) add('warn', s.id, here.map((i) => i.id), `${nm(here[0])} and ${nm(more[0])} are in one pipe, across two sheets`, 'Two control valves in series work against each other')
    }
    // A press works in batches: something in front of it has to hold the feed
    for (const f of s.items) {
      if (!['filter_press', 'sp_leaf'].includes(f.sym)) continue
      let q = { s, by, runs }, r = runs.find((x) => x.to?.item === f.id && x.to.port === 0), src: DItem | undefined
      for (let n = 0; r && n < 12; n++) {
        const i: DItem | undefined = r.from && q.by.get(r.from.item)
        if (!i) break
        if (i.sym === 'offpage') { const o = pair(q.s, i); if (!o) break; q = o.q; r = q.runs.find((x) => x.to?.item === o.o.id); continue }
        if (i.sym === 'node' || SYM[i.sym].cat === 'Pumps & machines') { const id = i.id; r = q.runs.find((x) => x.to?.item === id); continue }
        src = i; break
      }
      if (src && SYM[src.sym].cat !== 'Vessels & tanks' && q.runs.some((x) => x.to?.item === src!.id)) add('info', s.id, [f.id], `${nm(f)} is fed straight from ${nm(src)}`, 'A filter press works in batches. Check where the feed goes while the press is emptied')
    }
    if (kind === 'pid') {
      // One number per pipe is enough, however many valves sit in it
      const bare = runs.filter((r) => r.lines.some((l) => l.kind === 'process') && !r.lines.some((l) => l.label) && !(r.from && by.get(r.from.item)?.sym === 'node' && r.to && by.get(r.to.item)?.sym === 'node'))
      if (bare.length) out.push({ level: 'info', sheet: s.id, sel: { ...NONE, lines: bare.flatMap((r) => r.lines.map((l) => l.id)) }, text: `${bare.length} process ${bare.length === 1 ? 'line has' : 'lines have'} no line number` })
      const empty = s.items.filter((i) => isBubble(i) && /^U[A-Z][-\s]?\d/i.test(i.tag) && !i.props?.action)
      if (empty.length) add('info', s.id, empty.map((i) => i.id), `${empty.length} ${empty.length === 1 ? 'interlock has' : 'interlocks have'} no action written`, 'Fill in cause and action under Interlocks')
    } else {
      for (const b of balance(s)) if (b.state === 'off') { if (Math.abs(b.diff) > 1) add('warn', s.id, b.sel.items, `${b.name}: in ${show(b.in)} and out ${show(b.out)} kg/h`, `Difference ${show(b.diff)} %`); else add('warn', s.id, b.sel.items, `${b.name}: elements do not match`, b.loss.join('; ')) }
      for (const i of s.items) {
        if (i.sym !== 'stream_no') continue
        const f = flowOf(i.props?.flow), t = Object.values(parseComps(i.props?.comps)).reduce((a, b) => a + b, 0)
        if (f !== undefined && t > f * 1.01) add('warn', s.id, [i.id], `Stream ${nm(i)}: components add up to ${show(t)} kg/h, the flow is ${show(f)}`)
      }
    }
  }
  const rank = { error: 0, warn: 1, info: 2 }
  return [...check(doc, kind).filter((i) => !/no line number$/.test(i.text)), ...out].sort((a, b) => rank[a.level] - rank[b.level])
}

// ---------- places for line labels ----------
/** Where each line label goes: along the longest free stretch, clear of symbols, tags, other lines and other labels. */
export function labelSpots(d: Drawing, tags: Map<string, TagSpot>): Map<string, TagSpot> {
  type B = { x0: number; y0: number; x1: number; y1: number }
  const out = new Map<string, TagSpot>(), S = 10, boxes: B[] = []
  if (!d.lines.some((l) => l.label)) return out
  for (const i of d.items) {
    if (i.sym === 'node') continue
    if (i.sym === 'text') { const t = (i.text ?? '').split('\n'); boxes.push({ x0: i.x, y0: i.y, x1: i.x + Math.max(...t.map((x) => x.length)) * 6, y1: i.y + 4 + t.length * 15 }); continue }
    const b = itemBox(i); boxes.push({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h })
    const t = tags.get(i.id)
    if (t) { const w = Math.max(i.tag.length * 7, (i.text ?? '').length * 5.2), x = t.anchor === 'middle' ? t.x - w / 2 : t.anchor === 'end' ? t.x - w : t.x; boxes.push({ x0: x, y0: t.y - 11, x1: x + w, y1: t.y + (i.text ? 15 : 3) }) }
  }
  const segs = d.lines.flatMap((l) => l.pts.slice(1).map((p, k): B => ({ x0: Math.min(p.x, l.pts[k].x), x1: Math.max(p.x, l.pts[k].x), y0: Math.min(p.y, l.pts[k].y), y1: Math.max(p.y, l.pts[k].y) })))
  const cross = (a: B, b: B) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
  for (const l of d.lines) {
    if (!l.label) continue
    const w = l.label.length * 5.7, runs = l.pts.slice(1).map((p, k) => ({ a: l.pts[k], b: p, n: Math.abs(p.x - l.pts[k].x) + Math.abs(p.y - l.pts[k].y) })).sort((p, q) => q.n - p.n).slice(0, 4)
    let best: TagSpot | undefined, least = Infinity
    const moved = l.lx !== undefined || l.ly !== undefined
    for (let k = 0; k < runs.length; k++) {
      const r = runs[k]
      const flat = r.a.y === r.b.y
      for (const f of moved ? [0.5] : [0.5, 0.35, 0.65, 0.2, 0.8]) for (const side of moved ? [0] : [0, 1]) {
        const x = r.a.x + (r.b.x - r.a.x) * f, y = r.a.y + (r.b.y - r.a.y) * f
        const t: TagSpot = flat ? { x, y: side ? y + S + 4 : y - 6, anchor: 'middle' } : { x: side ? x - 6 : x + 6, y: y + 4, anchor: side ? 'end' : 'start' }
        const x0 = t.anchor === 'middle' ? t.x - w / 2 : t.anchor === 'end' ? t.x - w : t.x, b = { x0: x0 - 1, y0: t.y - S + 1, x1: x0 + w + 1, y1: t.y + 2 }
        const hits = boxes.filter((q) => cross(b, q)).length * 3 + segs.filter((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0).length * 2 + (flat && r.n < w ? 1 : 0) + k * 0.4 + Math.abs(f - 0.5) + side * 0.2
        if (hits < least) { least = hits; best = t }
      }
      if (moved) break
    }
    if (!best) continue
    const t = moved ? { ...best, x: best.x + (l.lx ?? 0), y: best.y + (l.ly ?? 0) } : best, x0 = t.anchor === 'middle' ? t.x - w / 2 : t.anchor === 'end' ? t.x - w : t.x
    out.set(l.id, t); boxes.push({ x0, y0: t.y - S, x1: x0 + w, y1: t.y + 2 })
  }
  return out
}
