// Engineering functions on top of the drawing: pipe runs, stream data, balance, comparison of two drawings,
// extra checks, tables and label places. Pure functions, no React.
import { SYM, itemBox, type DItem, type DLine, type Drawing, type DrawingDoc, type DrawingKind, type LineEnd, type PropKey, type Pt, type Sheet, type TableSrc } from './drawingModel'
import { NONE, check, flowKind, groupOf, isInline, lists, type Issue, type ListId, type ListRow, type Sel, type TagSpot } from './drawingOps'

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
const num = (v?: string) => { const m = (v ?? '').replace(/\s/g, '').replace(',', '.').match(/^-?\d+(\.\d+)?/); return m ? Number(m[0]) : undefined }
/** "Ag 1.2, Cu 3,4" → { Ag: 1.2, Cu: 3.4 } */
export function parseComps(v?: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const m of Array.from((v ?? '').matchAll(/([A-Za-z][A-Za-z0-9()]*)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/g))) out[m[1]] = Number(m[2].replace(',', '.'))
  return out
}
export type Balance = { name: string; sheet: string; sel: Sel; in: number; out: number; diff: number; state: 'ok' | 'off' | 'wait'; note: string; comps: string }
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
    const f = (r: Run) => num(r.no!.props?.flow), miss = [...ins, ...outs].filter((r) => f(r) === undefined).map((r) => r.no!.tag), sum = (x: Run[]) => x.reduce((t, r) => t + (f(r) ?? 0), 0)
    const i = sum(ins), o = sum(outs), diff = i ? ((o - i) / i) * 100 : 0, wait = miss.length > 0 || bare > 0 || !ins.length || !outs.length
    const ci: Record<string, number> = {}, co: Record<string, number> = {}
    for (const [list, t] of [[ins, ci], [outs, co]] as const) for (const r of list) for (const [k, v] of Object.entries(parseComps(r.no!.props?.comps))) t[k] = (t[k] ?? 0) + v
    const comps = Array.from(new Set([...Object.keys(ci), ...Object.keys(co)])).map((k) => `${k} ${show(ci[k] ?? 0)} → ${show(co[k] ?? 0)}`).join(', ')
    const note = miss.length ? `Flow missing: stream ${miss.join(', ')}` : bare ? `${bare} ${bare === 1 ? 'line has' : 'lines have'} no stream number` : !ins.length || !outs.length ? 'No inlet or no outlet' : Math.abs(diff) > 1 ? 'In and out do not match' : 'Balanced'
    return { name, sheet: s.id, sel, in: i, out: o, diff, state: wait ? 'wait' : Math.abs(diff) > 1 ? 'off' : 'ok', note, comps }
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
export function tableOf(sheets: Sheet[], sheetId: string, tbl: { src: TableSrc; all?: true }): { title: string; head: string[]; rows: string[][] } {
  const l = allLists(tbl.all ? sheets : sheets.filter((s) => s.id === sheetId)).find((x) => x.id === tbl.src)!
  const skip = new Set(['Type', 'Function', ...(tbl.all && sheets.length > 1 ? [] : ['Drawing'])]), rows = tbl.src === 'streams' ? l.rows.filter((r, i, z) => z.findIndex((x) => x.cells[0] === r.cells[0]) === i) : l.rows
  const cols = l.head.map((_, i) => i).filter((i) => !skip.has(l.head[i]) && (i === 0 || rows.some((r) => r.cells[i])))
  return { title: l.title, head: cols.map((i) => l.head[i]), rows: rows.map((r) => cols.map((i) => r.cells[i])) }
}
export const TABLE_ROW = 17
export function tableWidths(t: { head: string[]; rows: string[][] }) { return t.head.map((h, i) => Math.round(Math.max(h.length * 6.1, ...t.rows.map((r) => Math.min(70, r[i].length) * 5.6)) + 14)) }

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
      if (!p.sym.startsWith('pump') || p.sym === 'pump_vacuum') continue
      const r = runs.find((x) => x.from?.item === p.id)
      if (r && !r.parts.some((i) => i.sym === 'v_check')) add('warn', s.id, [p.id], `${nm(p)} has no check valve in its discharge`, 'A stopped pump can run backwards')
      const u = runs.find((x) => x.to?.item === p.id)
      if (u && !u.parts.some((i) => SYM[i.sym].cat === 'Valves') && u.from && by.get(u.from.item)?.sym !== 'node') add('info', s.id, [p.id], `${nm(p)} has no valve in its suction`, 'It cannot be isolated for maintenance')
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
    } else for (const b of balance(s)) if (b.state === 'off') add('warn', s.id, b.sel.items, `${b.name}: in ${show(b.in)} and out ${show(b.out)} kg/h`, `Difference ${show(b.diff)} %`)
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
