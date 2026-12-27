'use client'

// Two rows. The first always holds the same tools. The second shows the choices for what is being done:
// line types, drawing shapes, actions for the selection, or how to start the sheet.
import { useEffect, useState } from 'react'
import { LINE_KINDS, type DrawingKind, type LineKind, type MarkColor, type MarkType } from '@/lib/hydrocore/drawingModel'
import type { AlignTo } from '@/lib/hydrocore/drawingOps'
import { Icon, type IconName } from './icons'
import { LINE_STYLE, MARK_COLOR } from './SheetParts'

export type Tool = 'select' | 'hand' | 'line' | 'text' | 'mark'
const LINE_NAME: Record<LineKind, string> = { process: 'Process', secondary: 'Secondary', utility: 'Utility', signal: 'Electric', pneumatic: 'Pneumatic', data: 'Data', capillary: 'Capillary' }
const MARKS: [MarkType, string, IconName][] = [['arrow', 'Arrow', 'arrow'], ['line', 'Line', 'mline'], ['rect', 'Box', 'rect'], ['ellipse', 'Ellipse', 'ellipse'], ['pen', 'Freehand', 'pen'], ['cloud', 'Revision cloud', 'cloud'], ['delta', 'Revision triangle', 'delta']]
const ALIGN: [AlignTo, string][] = [['left', 'Align left'], ['centre', 'Align centres'], ['right', 'Align right'], ['top', 'Align top'], ['middle', 'Align middles'], ['bottom', 'Align bottom'], ['spreadH', 'Space evenly across'], ['spreadV', 'Space evenly down']]

function B({ icon, on, off, onClick, title, danger, accent, children }: { icon?: IconName; on?: boolean; off?: boolean; onClick: () => void; title: string; danger?: boolean; accent?: boolean; children?: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-label={children ? undefined : title} aria-pressed={on} disabled={off} onClick={onClick}
      className={`flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md font-semibold disabled:opacity-40 ${children ? 'px-2' : 'w-7 justify-center'} ${on ? 'bg-[#93D419] text-[#0b1220]' : accent ? 'border border-[#93D419]/60 text-[#93D419] hover:bg-[#93D419]/10' : danger ? 'text-red-300 hover:bg-red-500/10' : 'text-slate-300 hover:bg-white/10'}`}>
      {icon && <Icon n={icon} />}{children}
    </button>
  )
}
const Sep = () => <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-[#1f2b45]" />
const Lead = ({ children }: { children: React.ReactNode }) => <span className="mr-1 shrink-0 truncate pl-1 text-[11px] font-semibold text-slate-400">{children}</span>

export type ToolbarProps = {
  kind: DrawingKind
  tool: Tool; onTool: (t: Tool) => void
  lineKind: LineKind; onLineKind: (k: LineKind) => void
  markType: MarkType; onMarkType: (m: MarkType) => void
  markColor: MarkColor; onMarkColor: (c: MarkColor) => void
  canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void
  lists: boolean; checking: boolean; findings: number; onLists: () => void; onCheck: () => void
  zoom: number; onZoom: (f: number) => void; onFit: () => void; onFitWidth: () => void; onFitDrawing: () => void; empty: boolean
  paper: string; sheets: number; onPdf: () => void; onPdfAll: () => void; onDxf: () => void; onSvg: () => void; onPng: () => void
  /** Selection */
  count: number; items: number; title: string; isLine: boolean; grouped: boolean; canMirror: boolean; canSize: boolean
  onRotate: () => void; onMirror: () => void; onScale: (step: number) => void; onAlign: (a: AlignTo) => void; onGroup: (on: boolean) => void
  onRoute: () => void; onDuplicate: () => void; onDelete: () => void
  /** Sheet start */
  sources: { id: string; name: string }[]; source: string; onSource: (id: string) => void; onStart: () => void; busy: boolean
  table: boolean; onTable: (on: boolean) => void
}

export default function Toolbar(p: ToolbarProps) {
  const [menu, setMenu] = useState<'' | 'fit' | 'export'>('')
  useEffect(() => {
    if (!menu) return
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('[data-menu]')) setMenu('') }
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off)
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off) }
  }, [menu])
  const Item = ({ run, children, note }: { run: () => void; children: React.ReactNode; note?: string }) => <button type="button" onClick={() => { setMenu(''); run() }} className="block w-full rounded-md px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-white/10">{children}{note && <span className="block text-[10.5px] text-slate-400">{note}</span>}</button>
  const drop = 'absolute right-0 top-8 z-30 w-60 rounded-lg border border-[#2a3a5c] bg-[#111c33] p-1 shadow-xl'
  const T = ({ t, icon, name, title }: { t: Tool; icon: IconName; name: string; title: string }) => <B icon={icon} on={p.tool === t} onClick={() => p.onTool(t)} title={title}>{name}</B>
  const field = 'h-7 rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-slate-200'
  return (
    <div className="border-b border-[#1f2b45] bg-[#111c33] text-xs">
      <div data-row="tools" className="flex h-10 items-center gap-0.5 px-2">
        <T t="select" icon="select" name="Select" title="Select, move and resize (V). Drag a box to select several, Shift+click to add" />
        <T t="hand" icon="hand" name="Hand" title="Move the sheet (H), or hold Space and drag" />
        <Sep />
        <T t="line" icon="line" name="Line" title="Draw a line (L). Click to add bends, click a port or press Enter to finish" />
        <T t="text" icon="text" name="Text" title="Add a text note (T)" />
        <T t="mark" icon="draw" name="Draw" title="Arrows, boxes, freehand and revision marks (D)" />
        <Sep />
        <B icon="undo" onClick={p.onUndo} off={!p.canUndo} title="Undo (Ctrl+Z)" />
        <B icon="redo" onClick={p.onRedo} off={!p.canRedo} title="Redo (Ctrl+Shift+Z)" />
        <Sep />
        <B icon="lists" on={p.lists} onClick={p.onLists} title="Equipment, line, valve and instrument lists">Lists</B>
        <B icon="check" on={p.checking} onClick={p.onCheck} title="Find duplicate tags, open line ends and other mistakes">{`Check${p.findings ? ` ${p.findings}` : ''}`}</B>
        <span className="min-w-0 flex-1" />
        <B onClick={() => p.onZoom(1 / 1.15)} title="Zoom out"><span className="text-sm leading-none">−</span></B>
        <span className="w-10 shrink-0 text-center font-mono text-slate-300">{Math.round(p.zoom * 100)}%</span>
        <B onClick={() => p.onZoom(1.15)} title="Zoom in"><span className="text-sm leading-none">+</span></B>
        <div className="relative" data-menu><B icon="fit" on={menu === 'fit'} onClick={() => setMenu(menu === 'fit' ? '' : 'fit')} title="Fit to the window">Fit ▾</B>
          {menu === 'fit' && <div className={drop}><Item run={p.onFit} note="The whole paper with its frame">Fit sheet</Item><Item run={p.onFitWidth} note="Larger; scroll to see the rest">Fit width</Item><button type="button" disabled={p.empty} onClick={() => { setMenu(''); p.onFitDrawing() }} className="block w-full rounded-md px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-white/10 disabled:opacity-40">Fit drawing<span className="block text-[10.5px] text-slate-400">Only the part that is drawn, as large as possible</span></button></div>}</div>
        <Sep />
        <div className="relative" data-menu><B icon="export" on={menu === 'export'} onClick={() => setMenu(menu === 'export' ? '' : 'export')} title="Export the sheet">Export ▾</B>
          {menu === 'export' && <div className={drop}>{p.sheets > 1 && <Item run={p.onPdfAll} note="One document, each sheet on its own page">Print / PDF, all {p.sheets} sheets</Item>}<Item run={p.onPdf}>Print / PDF{p.sheets > 1 ? ', this sheet' : ''} ({p.paper})</Item><Item run={p.onDxf}>DXF for AutoCAD and other CAD</Item><Item run={p.onSvg}>SVG (vector)</Item><Item run={p.onPng}>PNG image</Item></div>}</div>
      </div>

      <div data-row="options" className="flex h-9 items-center gap-0.5 overflow-x-auto border-t border-[#1f2b45] bg-[#0b1220] px-2" style={{ scrollbarWidth: 'none' }}>
        {p.tool === 'line' ? <><Lead>Line type</Lead>{LINE_KINDS.filter((k) => p.kind === 'pid' || !k.pid).map((k) => { const s = LINE_STYLE[k.id]; return (
          <B key={k.id} on={p.lineKind === k.id} onClick={() => p.onLineKind(k.id)} title={k.label}><svg aria-hidden="true" width={24} height={8} className="shrink-0"><path d="M1 4H23" stroke="currentColor" strokeWidth={s.w} strokeDasharray={s.dash} />{s.mark && <path d={{ pneu: 'M9 7L11 1M13 7L15 1', data: 'M10 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0', cap: 'M9.5 1.5l5 5M14.5 1.5l-5 5' }[s.mark]} fill="none" stroke="currentColor" strokeWidth={1.2} />}</svg>{LINE_NAME[k.id]}</B>) })}</>
        : p.tool === 'mark' ? <><Lead>Shape</Lead>{MARKS.map(([m, l, ic]) => <B key={m} icon={ic} on={p.markType === m} onClick={() => p.onMarkType(m)} title={l}>{l}</B>)}<Sep /><Lead>Colour</Lead>
          {(['red', 'blue', 'ink'] as const).map((c) => <button key={c} type="button" title={{ red: 'Red', blue: 'Blue', ink: 'Black' }[c]} aria-label={{ red: 'Red', blue: 'Blue', ink: 'Black' }[c]} aria-pressed={p.markColor === c} onClick={() => p.onMarkColor(c)} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${p.markColor === c ? 'bg-[#93D419]' : 'hover:bg-white/10'}`}><span className="h-4 w-4 rounded-full border-2 border-white" style={{ background: MARK_COLOR[c] }} /></button>)}</>
        : p.count > 0 ? <><Lead>{p.title}</Lead>
          {p.items > 0 && <><B icon="rotate" onClick={p.onRotate} title="Rotate 90° (R)">Rotate</B><B icon="mirror" off={!p.canMirror} onClick={p.onMirror} title="Mirror (M)">Mirror</B></>}
          {p.canSize && <><Sep /><Lead>Size</Lead><B onClick={() => p.onScale(-0.1)} title="Smaller"><span className="text-sm leading-none">−</span></B><B onClick={() => p.onScale(0.1)} title="Larger"><span className="text-sm leading-none">+</span></B></>}
          {p.items > 1 && <><Sep />{ALIGN.map(([a, l]) => <B key={a} icon={a} off={a.startsWith('spread') && p.items < 3} onClick={() => p.onAlign(a)} title={l} />)}</>}
          {p.isLine && <B icon="route" onClick={p.onRoute} title="Route the line again, square to the symbols">Re-route</B>}
          {(p.count > 1 || p.grouped) && <><Sep />{p.grouped ? <B icon="ungroup" onClick={() => p.onGroup(false)} title="Ungroup (Ctrl+Shift+G)">Ungroup</B> : <B icon="group" onClick={() => p.onGroup(true)} title="Group (Ctrl+G)">Group</B>}</>}
          <Sep /><B icon="copy" onClick={p.onDuplicate} title="Duplicate (Ctrl+D)">Duplicate</B><B icon="bin" danger onClick={p.onDelete} title="Delete (Del)">Delete</B></>
        : <><Lead>{p.kind === 'pfd' ? 'Build from a project' : 'Start from a PFD'}</Lead>
          <select aria-label={p.kind === 'pfd' ? 'Flowsheet project' : 'PFD to start from'} value={p.source} onChange={(e) => p.onSource(e.target.value)} className={`${field} w-48`}><option value="">{p.kind === 'pfd' ? 'Choose a project…' : 'Choose a PFD…'}</option>{p.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <span className="w-1" /><B accent off={p.busy} onClick={p.onStart} title={p.kind === 'pfd' ? 'Build the PFD from the units and streams of the project, and link the stream table to its mass balance' : 'Copy the equipment and process lines from the chosen PFD'}>{p.kind === 'pfd' ? 'Generate PFD' : 'Copy to this sheet'}</B>
          {p.kind === 'pfd' && <><Sep /><label className="flex shrink-0 items-center gap-1.5 px-1 text-slate-300"><input type="checkbox" checked={p.table} onChange={(e) => p.onTable(e.target.checked)} className="accent-[#93D419]" /> Stream table</label></>}</>}
      </div>
    </div>
  )
}
