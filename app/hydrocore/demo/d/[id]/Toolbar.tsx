'use client'

// A ribbon: tabs, and under them the commands of the open tab in named groups. What does not depend on the tab
// (undo, zoom, export) stays at the right of the tabs. Double-click a tab to fold the ribbon; then a tab opens it over the sheet.
import { useEffect, useRef, useState } from 'react'
import { LINE_KINDS, SYM, type DrawingKind, type LineKind, type LineNo, type MarkColor, type MarkType, type TableSrc } from '@/lib/hydrocore/drawingModel'
import { FLUIDS, MATS, isInline, type AlignTo } from '@/lib/hydrocore/drawingOps'
import { Icon, type IconName } from './icons'
import type { PanelTab } from './ListsPanel'
import { Thumb } from './Palette'
import { LINE_STYLE, MARK_COLOR } from './SheetParts'

export type Tool = 'select' | 'hand' | 'line' | 'text' | 'mark'
type Tab = 'Home' | 'Insert' | 'Lines' | 'Draw' | 'Lists' | 'Review' | 'View'
const TABS: Tab[] = ['Home', 'Insert', 'Lines', 'Draw', 'Lists', 'Review', 'View']
const LINE_NAME: Record<LineKind, string> = { process: 'Process', secondary: 'Secondary', utility: 'Utility', signal: 'Electric', pneumatic: 'Pneumatic', data: 'Data', capillary: 'Capillary' }
const MARKS: [MarkType, string, IconName][] = [['arrow', 'Arrow', 'arrow'], ['line', 'Line', 'mline'], ['rect', 'Box', 'rect'], ['ellipse', 'Ellipse', 'ellipse'], ['pen', 'Freehand', 'pen'], ['cloud', 'Rev. cloud', 'cloud'], ['delta', 'Rev. triangle', 'delta']]
const ALIGN: [AlignTo, string][] = [['left', 'Align left'], ['centre', 'Align centres'], ['right', 'Align right'], ['spreadH', 'Space evenly across'], ['top', 'Align top'], ['middle', 'Align middles'], ['bottom', 'Align bottom'], ['spreadV', 'Space evenly down']]
const IN_LINE = ['v_ball', 'v_gate', 'v_check', 'v_control', 'magmeter', 'v_butterfly', 'v_knife', 'v_solenoid']
/** Symbols of the ribbon by group: the first ones on Home, all of them on Insert. */
const HOME: Record<DrawingKind, [string, string[]][]> = {
  pid: [['Valves', ['v_ball', 'v_gate', 'v_check', 'v_control']], ['Instruments', ['i_field', 'i_dcs', 'magmeter']], ['Equipment', ['pump', 'tank_agitated', 'tank', 'filter_press']]],
  pfd: [['Equipment', ['tank_agitated', 'tank', 'pump', 'filter_press', 'hx', 'thickener']], ['Connections', ['stream_no', 'offpage']]],
}
const INSERT: Record<DrawingKind, [string, string[]][]> = {
  pid: [['Valves', ['v_ball', 'v_gate', 'v_check', 'v_control', 'v_relief', 'v_solenoid']], ['Instruments', ['i_field', 'i_dcs', 'i_plc', 'magmeter']], ['Equipment', ['pump', 'tank_agitated', 'tank', 'filter_press', 'hx']]],
  pfd: [['Equipment', ['tank_agitated', 'tank', 'pump', 'filter_press', 'hx', 'thickener', 'tank_cone', 'hx_shell']]],
}
const SHORT: Record<string, string> = { v_ball: 'Ball', v_gate: 'Gate', v_check: 'Check', v_control: 'Control', v_butterfly: 'Butterfly', v_knife: 'Knife gate', v_solenoid: 'Solenoid', v_relief: 'Relief', magmeter: 'Flowmeter', i_field: 'Field', i_dcs: 'DCS', i_plc: 'PLC', pump: 'Pump', tank_agitated: 'Agitated', filter_press: 'Press', hx: 'Exchanger', hx_shell: 'Shell & tube', tank: 'Tank', tank_cone: 'Cone tank', thickener: 'Thickener', stream_no: 'Stream', offpage: 'Connector' }
export const RIBBON_SYMBOLS = (k: DrawingKind) => [...HOME[k], ...INSERT[k]].flatMap((g) => g[1])

/** Small button: in the tab row, or one of up to three in a stack. */
function B({ icon, on, off, onClick, title, danger, label, children }: { label?: string; icon?: IconName; on?: boolean; off?: boolean; onClick: () => void; title: string; danger?: boolean; children?: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-label={label ?? (children ? undefined : title)} aria-pressed={on} disabled={off} onClick={onClick}
      className={`flex h-[23px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md text-[11.5px] font-semibold disabled:opacity-35 ${children ? 'px-1.5' : 'w-7 justify-center'} ${on ? 'bg-[#93D419] text-[#0b1220]' : danger ? 'text-red-300 hover:bg-red-500/10' : 'text-slate-300 hover:bg-white/10'}`}>
      {icon && <Icon n={icon} />}{children}
    </button>
  )
}
/** Large button: picture above its name. */
function Big({ icon, on, off, onClick, title, name, label, children }: { label?: string; icon?: IconName; on?: boolean; off?: boolean; onClick: () => void; title: string; name: string; children?: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-label={label ?? name} aria-pressed={on} disabled={off} onClick={onClick}
      className={`flex h-[70px] min-w-[50px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-md px-1.5 text-[11px] font-semibold leading-tight disabled:opacity-35 ${on ? 'bg-[#93D419] text-[#0b1220]' : 'text-slate-200 hover:bg-white/10'}`}>
      {icon ? <Icon n={icon} s={23} /> : children}<span className={`max-w-[74px] text-center ${icon === 'check' ? 'w-min' : ''}`}>{name}</span>
    </button>
  )
}
const Stack = ({ children }: { children: React.ReactNode }) => <div className="flex shrink-0 flex-col justify-center">{children}</div>
const Group = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div role="group" aria-label={name} className="flex shrink-0 flex-col border-r border-[#1f2b45] px-2 pt-1">
    <div className="flex h-[72px] items-center gap-0.5">{children}</div>
    <div className="pb-0.5 text-center text-[10.5px] leading-4 text-slate-400">{name}</div>
  </div>
)
function Tiles({ ids, inLine, off, onAdd }: { ids: string[]; inLine?: boolean; off?: boolean; onAdd: (id: string) => void }) {
  return <>{ids.filter((id) => SYM[id] && (!inLine || isInline(id))).map((id) => { const s = SYM[id]; return (
    <button key={id} type="button" disabled={off} draggable={!inLine} onDragStart={(e) => { e.dataTransfer.setData('text/hc-sym', id); e.dataTransfer.effectAllowed = 'copy' }} onClick={() => onAdd(id)} aria-label={s.label}
      title={inLine ? (off ? 'Select a pipe first' : `Insert: ${s.label}`) : `${s.label}: click to place, or drag onto the sheet`}
      className="flex h-[70px] w-[54px] shrink-0 flex-col items-center justify-center gap-1 rounded-md text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-35">
      <span className="flex h-9 w-[46px] items-center justify-center rounded-md border border-[#1f2b45] bg-white [&>svg]:!h-7 [&>svg]:!w-10"><Thumb s={s} /></span>
      <span className="max-w-[54px] truncate text-[10.5px] font-semibold">{SHORT[id] ?? s.label.replace(/[(,/].*$/, '').trim()}</span>
    </button>) })}</>
}

export type StartProps = { sources: { id: string; name: string }[]; source: string; onSource: (id: string) => void; onStart: () => void; busy: boolean }
export type ToolbarProps = {
  kind: DrawingKind
  tool: Tool; onTool: (t: Tool) => void
  lineKind: LineKind; onLineKind: (k: LineKind) => void
  markType: MarkType; onMarkType: (m: MarkType) => void
  markColor: MarkColor; onMarkColor: (c: MarkColor) => void
  canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void
  panel: PanelTab | null; onPanel: (t: PanelTab | null) => void; findings: number; onVersions: () => void
  zoom: number; onZoom: (f: number) => void; onFit: () => void; onFitWidth: () => void; onFitDrawing: () => void; empty: boolean
  symbolsOpen: boolean; onSymbols: () => void; sideOpen: boolean; onSide: () => void; onOwnSymbol: () => void
  paper: string; sheets: number; onPdf: () => void; onPdfAll: () => void; onDxf: () => void; onSvg: () => void; onPng: () => void
  inserts: { id: TableSrc; name: string; here: number; all: number }[]; onInsert: (src: TableSrc, all: boolean) => void; legend: boolean; onLegend: () => void; everywhere: boolean; onEverywhere: () => void; onTotal: () => void
  /** Selection */
  count: number; items: number; grouped: boolean; canMirror: boolean; canSize: boolean
  onRotate: () => void; onMirror: () => void; onScale: (step: number) => void; onAlign: (a: AlignTo) => void; onGroup: (on: boolean) => void
  onRoute: () => void; onDuplicate: () => void; onDelete: () => void
  /** The selected line: its type, and its number when it is a pipe */
  line: { kind: LineKind; pipe: boolean; no?: LineNo; label?: string } | null; onSetLine: (k: LineKind) => void; onNo: (c: Partial<LineNo>) => void
  /** What to do next, or what just happened */
  tip: string; said: boolean
  /** Symbols placed lately that are not in the ribbon */
  recent: string[]; onAdd: (id: string) => void
} & StartProps

// Another sheet mounts the editor again: the ribbon stays as it was
const kept: { tab: Tab; back: Tab | null } = { tab: 'Home', back: null }
const readMin = () => { try { return localStorage.getItem('hc-draw-ribbon') === '0' } catch { return false } }

export default function Toolbar(p: ToolbarProps) {
  const [menu, setMenu] = useState<'' | 'fit' | 'export'>('')
  const [tab, setTabState] = useState<Tab>(kept.tab), [min, setMin] = useState(readMin), [peek, setPeek] = useState(false)
  const setTab = (t: Tab, back: Tab | null = null) => { kept.tab = t; kept.back = back; setTabState(t) }
  const fold = (on: boolean) => { setMin(on); setPeek(false); try { localStorage.setItem('hc-draw-ribbon', on ? '0' : '1') } catch { /* not kept */ } }
  const root = useRef<HTMLDivElement>(null), [width, setWidth] = useState(1400)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setWidth(el.clientWidth)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // The line and drawing tools bring their own tab, and give the earlier one back afterwards
  const { tool } = p
  useEffect(() => {
    const own: Tab | null = tool === 'line' ? 'Lines' : tool === 'mark' ? 'Draw' : null
    if (own && kept.tab !== own) setTab(own, kept.back ?? kept.tab)
    else if (!own && kept.back) setTab(kept.back)
  }, [tool])
  useEffect(() => {
    if (!menu && !peek) return
    const off = (e: Event) => { const t = e.target as Element; if (e instanceof KeyboardEvent ? e.key === 'Escape' : !t.closest?.('[data-menu]')) setMenu(''); if (e instanceof KeyboardEvent ? e.key === 'Escape' : !root.current?.contains(t)) setPeek(false) }
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off)
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off) }
  }, [menu, peek])
  const Item = ({ run, children, note }: { run: () => void; children: React.ReactNode; note?: string }) => <button type="button" onClick={() => { setMenu(''); run() }} className="block w-full rounded-md px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-white/10">{children}{note && <span className="block text-[10.5px] text-slate-400">{note}</span>}</button>
  const drop = 'absolute right-0 top-7 z-40 w-60 rounded-lg border border-[#2a3a5c] bg-[#111c33] p-1 shadow-xl'
  const T = ({ t, icon, name, title, small }: { t: Tool; icon: IconName; name: string; title: string; small?: boolean }) => small ? <B icon={icon} on={p.tool === t} onClick={() => p.onTool(t)} title={title}>{name}</B> : <Big icon={icon} on={p.tool === t} onClick={() => p.onTool(t)} title={title} name={name} />
  /** As many symbols as there is room for. Each group keeps at least one. */
  const fitTiles = (groups: [string, string[]][], room: number) => {
    let n = Math.floor((room - groups.length * 17) / 56)
    const take = groups.map(() => 0)
    for (let k = 0; n > 0 && k < 12; k++) groups.forEach((g, i) => { if (n > 0 && k < g[1].length) { take[i]++; n-- } })
    return groups.map((g, i) => [g[0], g[1].slice(0, take[i])] as [string, string[]]).filter((g) => g[1].length)
  }
  const symbolGroups = (groups: [string, string[]][], room: number) => fitTiles(p.recent.length ? [...groups, ['Recent', p.recent]] : groups, room).map(([n, ids]) => <Group key={n} name={n}><Tiles ids={ids} onAdd={p.onAdd} /></Group>)
  const lineTypes = () => { const l = LINE_KINDS.filter((k) => p.kind === 'pid' || !k.pid), cols = [l.slice(0, 3), l.slice(3, 6), l.slice(6)].filter((c) => c.length), cur = p.tool !== 'line' && p.line ? p.line.kind : p.lineKind
    return <Group name={p.tool !== 'line' && p.line ? 'Type of the selected line' : 'Line type'}>{cols.map((c, i) => <Stack key={i}>{c.map((k) => { const s = LINE_STYLE[k.id]; return (
      <B key={k.id} on={cur === k.id} onClick={() => { if (p.tool !== 'line' && p.line) p.onSetLine(k.id); else { p.onLineKind(k.id); p.onTool('line') } }} title={k.label}><svg aria-hidden="true" width={24} height={8} className="shrink-0"><path d="M1 4H23" stroke="currentColor" strokeWidth={s.w} strokeDasharray={s.dash} />{s.mark && <path d={{ pneu: 'M9 7L11 1M13 7L15 1', data: 'M10 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0', cap: 'M9.5 1.5l5 5M14.5 1.5l-5 5' }[s.mark]} fill="none" stroke="currentColor" strokeWidth={1.2} />}</svg>{LINE_NAME[k.id]}</B>) })}</Stack>)}</Group> }
  const narrow = width < 960, tight = width < 640
  const show = (t: PanelTab) => p.onPanel(p.panel === t ? null : t)
  const field = 'h-[22px] rounded border border-[#1f2b45] bg-[#0b1220] px-1 text-[11.5px] text-slate-200 disabled:opacity-40'
  const no = p.line?.pipe ? p.line.no : undefined, pipe = !!p.line?.pipe
  const codes = (v: string | undefined, l: [string, string][]) => <>{!l.some((x) => !x[0]) && <option value="">–</option>}{v && !l.some((x) => x[0] === v) && <option value={v}>{v}</option>}{l.map(([a, b]) => <option key={a || '-'} value={a}>{a ? `${a} · ${b}` : '–'}</option>)}</>
  const Free = ({ k, name, w }: { k: 'seq' | 'dn'; name: string; w: string }) => <label className="flex h-[24px] items-center justify-between gap-1.5 text-[11px] text-slate-400">{name}<input key={no?.[k] ?? ''} disabled={!pipe} aria-label={`Line ${name.toLowerCase()}`} defaultValue={no?.[k] ?? ''} maxLength={12} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (no?.[k] ?? '')) p.onNo({ [k]: v }) }} className={`${field} ${w}`} /></label>

  const edit = <Group name="Edit">
    <Stack><B icon="copy" off={!p.count} onClick={p.onDuplicate} title="Duplicate (Ctrl+D)">Duplicate</B><B icon="rotate" off={!p.items} onClick={p.onRotate} title="Rotate 90° (R)">Rotate</B><B icon="mirror" off={!p.canMirror} onClick={p.onMirror} title="Mirror (M)">Mirror</B></Stack>
    <Stack><B icon="larger" off={!p.canSize} onClick={() => p.onScale(0.1)} title="Larger">Larger</B><B icon="smaller" off={!p.canSize} onClick={() => p.onScale(-0.1)} title="Smaller">Smaller</B><B icon="bin" danger off={!p.count} onClick={p.onDelete} title="Delete (Del)">Delete</B></Stack>
  </Group>
  const lists = <Group name="Lists"><Big icon="lists" on={!!p.panel && p.panel !== 'check'} onClick={() => p.onPanel(p.panel && p.panel !== 'check' ? null : 'equipment')} title="Equipment, line, valve and instrument lists" name="Lists" /></Group>
  const check = <Big icon="check" on={p.panel === 'check'} onClick={() => show('check')} title="Find duplicate tags, open line ends and other mistakes" name={`Check drawing${p.findings ? `\u00a0${p.findings}` : ''}`} />
  const roomInLine = Math.floor((width - 765 + (p.kind === 'pfd' ? 200 : 0)) / 56)
  const insertLine = (n: number) => <Group name="Insert in the line"><Tiles ids={IN_LINE.slice(0, n)} inLine off={!pipe} onAdd={p.onAdd} /></Group>

  const body = tab === 'Home' ? <>
    <Group name="Tools">
      <T t="select" icon="select" name="Select" title="Select, move and resize (V). Drag a box to select several, Shift+click to add" />
      <T t="hand" icon="hand" name="Hand" title="Move the sheet (H), or hold Space and drag" />
      <T t="line" icon="line" name="Line" title="Draw a line (L). Click to add bends, click a port or press Enter to finish" />
      <Stack><T small t="text" icon="text" name="Text" title="Add a text note (T)" /><T small t="mark" icon="draw" name="Draw" title="Arrows, boxes, freehand and revision marks (D)" /></Stack>
    </Group>
    {edit}
    {p.empty && <Group name={p.kind === 'pfd' ? 'Build from a project' : 'Start from a PFD'}><StartFrom {...p} /></Group>}
    {p.items > 1 ? <Group name="Arrange"><div className="grid grid-cols-4 gap-y-1">{ALIGN.map(([a, l]) => <B key={a} icon={a} off={a.startsWith('spread') && p.items < 3} onClick={() => p.onAlign(a)} title={l} />)}</div>
      {p.grouped ? <Big icon="ungroup" onClick={() => p.onGroup(false)} title="Ungroup (Ctrl+Shift+G)" name="Ungroup" /> : <Big icon="group" onClick={() => p.onGroup(true)} title="Group (Ctrl+G)" name="Group" />}</Group>
      : pipe ? <>{insertLine(width < 1000 ? 4 : 5)}<Group name="Line"><Big icon="route" onClick={p.onRoute} title="Route the line again, square to the symbols" name="Re-route" /></Group></>
      : symbolGroups(HOME[p.kind], width - 556 - (p.empty ? 330 : 0))}
    {lists}<Group name="Review">{check}</Group>
  </> : tab === 'Insert' ? <>
    {symbolGroups(INSERT[p.kind], width - (p.kind === 'pfd' ? 400 : 330))}
    <Group name="Notes and links">
      <Big icon="text" on={p.tool === 'text'} onClick={() => p.onTool('text')} title="Add a text note (T)" name="Text" />
      <Tiles ids={p.kind === 'pfd' ? ['offpage', 'stream_no'] : ['offpage']} onAdd={p.onAdd} />
    </Group>
    <Group name="More"><Big icon="blocks" on={p.symbolsOpen} onClick={p.onSymbols} title="All symbols and ready blocks, in the panel on the left" name="All symbols" /><Big icon="draw" onClick={p.onOwnSymbol} title="Draw a symbol of your own" name="Own symbol" /></Group>
  </> : tab === 'Lines' ? <>
    <Group name="Line"><T t="line" icon="line" name="Line" title="Draw a line (L). Click to add bends, click a port or press Enter to finish" /><Big icon="route" off={!p.line} onClick={p.onRoute} title="Route the selected line again, square to the symbols" name="Re-route" /></Group>
    {lineTypes()}
    {roomInLine > 1 && insertLine(Math.min(8, roomInLine))}
    <Group name={pipe ? 'Line number' : 'Line number: select a pipe'}>
      <Stack><label className="flex h-[24px] items-center justify-between gap-1.5 text-[11px] text-slate-400">Fluid<select disabled={!pipe} aria-label="Line fluid" value={no?.fluid ?? ''} onChange={(e) => p.onNo({ fluid: e.target.value })} className={`${field} w-20`}>{codes(no?.fluid, FLUIDS)}</select></label>
        <label className="flex h-[24px] items-center justify-between gap-1.5 text-[11px] text-slate-400">Material<select disabled={!pipe} aria-label="Line material" value={no?.mat ?? ''} onChange={(e) => p.onNo({ mat: e.target.value })} className={`${field} w-20`}>{codes(no?.mat, MATS)}</select></label></Stack>
      <span className="w-2" /><Stack>{Free({ k: 'seq', name: 'Number', w: 'w-14' })}{Free({ k: 'dn', name: 'Size', w: 'w-14' })}</Stack>
    </Group>
  </> : tab === 'Draw' ? <>
    <Group name="Shapes">{MARKS.map(([m, l, ic]) => <Big key={m} icon={ic} on={p.tool === 'mark' && p.markType === m} onClick={() => { p.onMarkType(m); p.onTool('mark') }} title={l.replace('Rev.', 'Revision')} label={l.replace('Rev.', 'Revision')} name={l} />)}</Group>
    <Group name="Colour">{(['red', 'blue', 'ink'] as const).map((c) => { const n = { red: 'Red', blue: 'Blue', ink: 'Black' }[c]; return <Big key={c} on={p.markColor === c} onClick={() => p.onMarkColor(c)} title={n} name={n}><span className="h-6 w-6 rounded-full border-2 border-white" style={{ background: MARK_COLOR[c] }} /></Big> })}</Group>
    <Group name="Done"><T t="select" icon="select" name="Select" title="Back to select (V)" /></Group>
  </> : tab === 'Lists' ? <>
    <Group name="Open a list">{([['equipment', 'Equipment', 'vessels'], ...(p.kind === 'pfd' ? [['streams', 'Streams', 'line']] : [['valves', 'Valves', 'valves'], ['instruments', 'Instruments', 'instruments']])] as [PanelTab, string, IconName][]).map(([t, n, ic]) => <Big key={t} icon={ic} on={p.panel === t} onClick={() => show(t)} title={`${n} of all sheets, below the drawing. Excel is there too`} name={n} />)}
      {!narrow && <Stack><B icon="line" on={p.panel === 'lines'} onClick={() => show('lines')} title="All lines">Lines</B>{p.kind === 'pid' && <B icon="check" on={p.panel === 'interlocks'} onClick={() => show('interlocks')} title="Cause, set point and action of each trip">Interlocks</B>}<B icon="notes" on={p.panel === 'holds'} onClick={() => show('holds')} title="Everything that is still open">Holds</B></Stack>}</Group>
    <Group name={p.sheets > 1 ? 'Put on this sheet: its own list, or of all sheets' : 'Put on the sheet'}><div className="grid grid-flow-col grid-rows-3 gap-x-3">{p.inserts.map((x) => <div key={x.id} className="flex h-[23px] items-center gap-1 text-[11.5px] font-semibold text-slate-300"><span className="w-[68px]">{x.name}</span>{([['this sheet', x.here, false, 'This'], ...(p.sheets > 1 ? [['all sheets', x.all, true, 'All']] : [])] as [string, number, boolean, string][]).map(([w, n, all, s]) => <button key={w} type="button" disabled={!n} aria-label={`${x.name}, ${w}`} title={n ? `Put the list on this sheet: ${n} from ${w}` : 'Nothing for this list yet'} onClick={() => p.onInsert(x.id, all)} className={`h-5 ${narrow ? 'w-8' : 'w-[52px]'} rounded border border-[#1f2b45] text-[10.5px] text-slate-200 hover:border-[#93D419] hover:text-white disabled:opacity-35`}>{narrow ? s : `${s} ${n}`}</button>)}</div>)}</div></Group>
    <Group name="Sheets made for you">
      {p.sheets > 1 && <Big icon="copy" on={p.everywhere} onClick={p.onEverywhere} title={p.everywhere ? 'Takes the equipment list off each sheet' : 'Each sheet gets the list of its own equipment'} name={p.everywhere ? 'Remove from sheets' : 'Equipment on every sheet'} />}
      <Big icon="lists" onClick={p.onTotal} title="All equipment of the drawing, with its data, on a sheet of its own" name="Total list" />
      <Big icon="form" onClick={p.onLegend} title={p.legend ? 'Lays out the legend again with everything the drawing uses now' : 'Symbols, lines, letters, codes and sheets that the drawing uses'} name={p.legend ? 'Arrange the legend' : 'New legend sheet'} />
    </Group>
  </> : tab === 'Review' ? <>
    <Group name="Check">{check}<Big icon="mirror" on={p.panel === 'compare'} onClick={() => show('compare')} title={p.kind === 'pid' ? 'What is only on the PFD or only here' : 'What is only on the P&ID or only here'} name={p.kind === 'pid' ? 'Compare with PFD' : 'Compare with P&ID'} />{p.kind === 'pfd' && <Big icon="lists" on={p.panel === 'balance'} onClick={() => show('balance')} title="In and out of each unit, from the stream flows" name="Mass balance" />}</Group>
    <Group name="Still open"><Big icon="notes" on={p.panel === 'holds'} onClick={() => show('holds')} title="Everything that is still open" name="Holds" />{p.kind === 'pid' && <Big icon="instruments" on={p.panel === 'interlocks'} onClick={() => show('interlocks')} title="Cause, set point and action of each trip" name="Interlocks" />}</Group>
    <Group name="Revision marks">{MARKS.slice(5).map(([m, l, ic]) => <Big key={m} icon={ic} onClick={() => { p.onMarkType(m); p.onTool('mark') }} title={l.replace('Rev.', 'Revision')} label={l.replace('Rev.', 'Revision')} name={l} />)}</Group>
    <Group name="History"><Big icon="undo" onClick={p.onVersions} title="Go back to an earlier version, or name this one" name="Version history" /></Group>
  </> : <>
    <Group name="Zoom"><Big onClick={() => p.onZoom(1.15)} title="Zoom in" name="Zoom in"><span className="text-xl leading-6">+</span></Big><Big onClick={() => p.onZoom(1 / 1.15)} title="Zoom out" name="Zoom out"><span className="text-xl leading-6">−</span></Big><Big onClick={() => p.onZoom(1 / p.zoom)} title="Actual size" name="Actual size"><span className="font-mono text-sm leading-6">100%</span></Big></Group>
    <Group name="Fit"><Big icon="fit" onClick={p.onFit} title="The whole paper with its frame" name="Sheet" /><Big icon="spreadH" onClick={p.onFitWidth} title="Larger; scroll to see the rest" name="Width" /><Big icon="rect" off={p.empty} onClick={p.onFitDrawing} title="Only the part that is drawn, as large as possible" name="Drawing" /></Group>
    <Group name="Panels"><Big icon="blocks" on={p.symbolsOpen} onClick={p.onSymbols} title="Symbols on the left" name="Symbols" /><Big icon="form" on={p.sideOpen} onClick={p.onSide} title="Properties on the right" name="Properties" /><Big icon="lists" on={!!p.panel} onClick={() => p.onPanel(p.panel ? null : 'equipment')} title="Lists below the drawing" name="Lists" /></Group>
  </>
  return (
    <div ref={root} onClick={(e) => { if (e.detail > 0) { const b = document.activeElement; if (b instanceof HTMLButtonElement && root.current?.contains(b)) b.blur() } }} className="relative z-20 border-b border-[#1f2b45] bg-[#0b1220] text-xs">
      <div data-row="tools" className="flex h-[30px] items-end gap-0.5 px-1.5">
        <div role="tablist" aria-label="Ribbon" className="flex">{TABS.map((t) => { const on = tab === t && (!min || peek); return (
          <button key={t} type="button" role="tab" aria-selected={on} title={min ? undefined : 'Double-click to fold the ribbon'} onClick={() => { if (min) setPeek(!(peek && tab === t)); setTab(t) }} onDoubleClick={() => fold(!min)}
            className={`h-[29px] select-none border-b-2 text-xs font-semibold ${tight ? 'px-1.5' : narrow ? 'px-2' : 'px-3.5'} ${on ? 'border-[#93D419] bg-[#111c33] text-white' : 'border-transparent text-slate-400 hover:text-white'}`}>{t}</button>) })}</div>
        <div className="ml-auto flex h-[29px] items-center gap-0.5">
          <B icon="undo" onClick={p.onUndo} off={!p.canUndo} title="Undo (Ctrl+Z)" />
          <B icon="redo" onClick={p.onRedo} off={!p.canRedo} title="Redo (Ctrl+Shift+Z)" />
          {!tight && <><span aria-hidden="true" className="mx-1 h-4 w-px bg-[#1f2b45]" />
          <B onClick={() => p.onZoom(1 / 1.15)} title="Zoom out"><span className="text-sm leading-none">−</span></B>
          <span className="w-9 shrink-0 text-center font-mono text-[11px] text-slate-300">{Math.round(p.zoom * 100)}%</span>
          <B onClick={() => p.onZoom(1.15)} title="Zoom in"><span className="text-sm leading-none">+</span></B></>}
          <div className="relative" data-menu><B icon="fit" on={menu === 'fit'} onClick={() => setMenu(menu === 'fit' ? '' : 'fit')} label={tight ? 'Fit' : undefined} title="Fit to the window">{tight ? undefined : 'Fit ▾'}</B>
            {menu === 'fit' && <div className={drop}><Item run={p.onFit} note="The whole paper with its frame">Fit sheet</Item><Item run={p.onFitWidth} note="Larger; scroll to see the rest">Fit width</Item><button type="button" disabled={p.empty} onClick={() => { setMenu(''); p.onFitDrawing() }} className="block w-full rounded-md px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-white/10 disabled:opacity-40">Fit drawing<span className="block text-[10.5px] text-slate-400">Only the part that is drawn, as large as possible</span></button></div>}</div>
          <div className="relative" data-menu><B icon="export" on={menu === 'export'} onClick={() => setMenu(menu === 'export' ? '' : 'export')} label={tight ? 'Export' : undefined} title="Export the sheet">{tight ? undefined : 'Export ▾'}</B>
            {menu === 'export' && <div className={drop}>{p.sheets > 1 && <Item run={p.onPdfAll} note="One document, each sheet on its own page">Print / PDF, all {p.sheets} sheets</Item>}<Item run={p.onPdf}>Print / PDF{p.sheets > 1 ? ', this sheet' : ''} ({p.paper})</Item><Item run={p.onDxf}>DXF for AutoCAD and other CAD</Item><Item run={p.onSvg}>SVG (vector)</Item><Item run={p.onPng}>PNG image</Item></div>}</div>
          <button type="button" onClick={() => fold(!min)} title={min ? 'Keep the ribbon open' : 'Fold the ribbon'} aria-label={min ? 'Keep the ribbon open' : 'Fold the ribbon'} className="h-[23px] w-6 rounded-md text-slate-400 hover:bg-white/10 hover:text-white">{min ? '▾' : '▴'}</button>
        </div>
      </div>
      {(!min || peek) && <div data-row="options" role="tabpanel" aria-label={tab} className={`flex overflow-x-auto border-t border-[#1f2b45] bg-[#111c33] ${min ? 'absolute left-0 right-0 top-full border-b shadow-xl' : ''}`} style={{ scrollbarWidth: 'none' }}>{body}</div>}
      <p role="status" className={`pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 truncate rounded-full border border-[#2a3a5c] bg-[#111c33] px-3 py-1 text-[11px] font-semibold text-slate-200 shadow-xl ${(p.said || (p.tool !== 'select' && p.tool !== 'hand')) && !peek ? '' : 'sr-only'}`}>{p.tip}</p>
    </div>
  )
}

/** Fills the sheet from a flowsheet project or a PFD. In the ribbon on an empty sheet, in the side panel later on. */
export function StartFrom({ kind, sources, source, onSource, onStart, busy, stacked }: StartProps & { kind: DrawingKind; stacked?: boolean }) {
  const pfd = kind === 'pfd'
  return (
    <div className={stacked ? 'space-y-2' : 'flex shrink-0 items-center gap-1.5'}>
      <select aria-label={pfd ? 'Flowsheet project' : 'PFD to start from'} value={source} onChange={(e) => onSource(e.target.value)} className={`rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-slate-200 ${stacked ? 'h-8 w-full' : 'h-7 w-48'}`}><option value="">{pfd ? 'Choose a project…' : 'Choose a PFD…'}</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <button type="button" disabled={busy} onClick={onStart} title={pfd ? 'Build the PFD from the units and streams of the project, and link the stream table to its mass balance' : 'Copy the equipment and process lines from the chosen PFD'}
        className={`rounded-md border border-[#93D419]/60 px-2 text-xs font-semibold text-[#93D419] hover:bg-[#93D419]/10 disabled:opacity-40 ${stacked ? 'h-8 w-full' : 'h-7'}`}>{pfd ? 'Generate PFD' : 'Copy to this sheet'}</button>
    </div>
  )
}
