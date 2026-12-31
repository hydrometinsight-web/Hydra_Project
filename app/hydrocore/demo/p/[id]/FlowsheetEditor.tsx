'use client'

import { openDoc } from '@/lib/hydrocore/tabs'
import AppBar from '../../file/AppBar'
import { useDocument } from '../../file/useDocument'
import '../../hc-light.css'
import { DEFAULT_SETTINGS, makeNum, units, type HcSettings } from '@/lib/hydrocore/settings'
import { COMMODITIES, STAGES, CAPACITY_UNITS, emptyInfo, type ProjectInfo } from '@/lib/hydrocore/projectInfo'
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  MAX_UNITS, MAX_PLANT_SHEETS, MAX_COMPONENTS, MAX_EXTRA_INLETS, EXTRA_INLET, UNIT_TYPES, CATEGORIES, EQUIPMENT, equipmentLabel, newUnitName, findsEquipment, emptyFeed, defaultSplits, effectiveSplits, newId, solveBalance, upgradeFlowsheet, concOf,
  type Equipment, type Feed, type Flowsheet, type InletSpot, type Phase, type PlantSheet, type Stream, type StreamResult, type Unit,
  unusedComponents,
} from '@/lib/hydrocore/flowsheet'
import { PHASES, drawStreams, labelSpot, productEquip, routeStreams, streamPhases, type Box, type Pt, type Wire } from '@/lib/hydrocore/flowLines'
import { DENS, recyclesOf } from '@/lib/hydrocore/balance'
import { MATERIALS, PACKS, SOLID_FEEDS, moistureOf, perDay, withMoisture, withPacks, type Material } from '@/lib/hydrocore/materials'
import { toolVersion } from '@/lib/hydrocore/tools'
import HowTo from '../../help/HowTo'
import { useSidePanel } from './useSidePanel'
import EquipmentGuide, { openEquipment, type EquipHost } from '../../help/EquipmentGuide'
import { LangSwitch, useLang } from '../../help/lang'
import { addExample, exampleOf, fitsIn, searchGuide } from '@/lib/hydrocore/equipGuide'
import SheetBar from './SheetBar'
import Overview from './Overview'
import { OVERVIEW, WHOLE, addSheet, backFrom, moveToSheet, removeSheet, sheetView, viewOf } from '@/lib/hydrocore/sheets'
import { adjustFlows, offGoal } from '@/lib/hydrocore/goals'
import { AIM_KINDS, aimStates, heldBy, holdAfter, isLeachTank, type Aim, type AimKind, type Aims } from '@/lib/hydrocore/leachDesign'
import { noteRows, noteSpot, type Rect, type StreamNote } from '@/lib/hydrocore/streamNote'
import { StreamNotePanel } from './StreamNotePanel'
import { HeldFlow, LeachDesign, type NewFeed } from './LeachPanel'
import SxCircuitDialog from './SxCircuitDialog'
import FromPh from './FromPh'
import { sxCircuit, type SxPlan } from '@/lib/hydrocore/sxCircuit'
import { isMetal } from '@/lib/hydrocore/unitPars'
import { Checks, Compare, FlowGoal, FeedPhases, FeedSupply, ProductPacks, Opt, PhaseTable, Recycles, StreamPhases, UnitResults, UnitSettings, Utilities, type Fmt } from './parts'
import { picture, printReport, workbook } from './report'
import { UNIT_ICON_DEFS, unitIcon, unitIconEdges, unitPorts } from '@/lib/hydrocore/unitIcons'

const UW = 150
const UH = 72
/** Width of the arrow tag of a feed or product. */
const TW = 184
const HEAD = 20 // coloured top of a box with figures of a stream
const isTag = (u: Unit) => u.type === 'feed' || u.type === 'product'
const widthOf = (u: Unit) => (isTag(u) ? TW : UW)
/** Size of the equipment pictures on the canvas. */
const ICON_K = 0.94
/** Smallest drawing area, and how far units can be moved; the area grows with the flowsheet. */
const CANVAS_W = 1800
const CANVAS_H = 1000
const MAX_W = 6000
const MAX_H = 4000
const ZOOM: [number, number] = [0.2, 3]
const HISTORY = 100
const C = { bg: '#0b1220', panel: '#111c33', line: '#1f2b45', mut: '#94a3b8', lime: '#93D419', blue: '#38bdf8' }

type Sel = { kind: 'unit' | 'stream'; id: string } | null
type Drag =
  | { kind: 'move'; id: string; dx: number; dy: number; moved: boolean }
  | { kind: 'connect'; unit: string; port: number; x: number; y: number }
  | { kind: 'note'; id: string; dx: number; dy: number }
  | null

// Number format and display units come from the user's settings; set at the top of each editor render.
let num = makeNum(DEFAULT_SETTINGS)
let U = units('metric')
const r6 = (v: number) => Number(v.toPrecision(6))
const pct = (v: number) => Math.round(v * 1000) / 10

function portPos(u: Unit, i: number) {
  const n = UNIT_TYPES[u.type].outlets.length
  return { x: u.x + widthOf(u), y: Math.round(u.y + (UH * (i + 1)) / (n + 1)) }
}
const inPos = (u: Unit) => ({ x: u.x, y: u.y + UH / 2 })

const SHORTCUTS = [
  ['Ctrl+Z', 'Undo'], ['Ctrl+Y', 'Redo, also Ctrl+Shift+Z'], ['Mouse wheel', 'Zoom at the pointer'], ['+ and −', 'Zoom in and out'], ['0', 'Show the whole flowsheet'],
  ['Drag background', 'Move the view. Over equipment: hold the space bar or the middle button.'], ['Shift+click', 'Select several units. Shift+drag on the background draws a frame; Ctrl+A selects all.'], ['Ctrl+C, Ctrl+V', 'Copy and paste units, with the streams between them'], ['Ctrl+D', 'Duplicate'],
  ['Arrow keys', 'Move the selection. With Shift: five steps.'], ['Delete', 'Delete the selection'], ['Ctrl+S', 'Save now'],
]

/** First grid slot, scanning rows top to bottom, that does not overlap an existing unit or its labels. */
function freeSpot(units: Unit[]) {
  for (let y = 60; y < MAX_H - UH; y += 180)
    for (let x = 60; x < CANVAS_W - UW; x += 230)
      if (!units.some((u) => Math.abs(u.x - x) < UW + 60 && Math.abs(u.y - y) < UH + 60)) return { x, y }
  return { x: 60, y: 60 }
}

/** Cuts a label to the width available on its line (monospace, about 6.6 px per character at 11 px). */
function fit(text: string, room: number) {
  const n = Math.max(4, Math.floor(room / 6.6))
  return text.length > n ? text.slice(0, n - 1) + '…' : text
}

/** Heights tried for a connection point the user adds, in picture units: the middle of the body first. */
const EXTRA_Y = [60, 72, 84, 96, 48, 108, 36, 24]
type Inlet = { n: number; takes: string; at?: readonly [number, number, string?]; own?: boolean } // own: placed on the picture by the user
/** Connection points of a unit: those drawn on its picture, then the ones the user added. */
function inletList(u: Unit): Inlet[] {
  const p = isTag(u) ? undefined : unitPorts(u.type, u.equip)?.in
  return [...(p ?? [undefined]).map((q, n): Inlet => ({ n, takes: q?.[2] ?? '', at: q })), ...(u.inlets ?? []).map((q, k): Inlet => ({ n: EXTRA_INLET + k, takes: '', ...(q ? { at: q, own: true } : {}) }))]
}
/** The same list with a place for every point: added ones without a place go to the left side, where there is room. */
function placedInlets(u: Unit): (Inlet & { at: readonly [number, number, string?] })[] {
  const edge = unitIconEdges(u.type, u.equip)?.[0] ?? 20, list = inletList(u), ys = list.flatMap((q) => (q.at ? [q.at[1]] : []))
  return list.map((q, k) => {
    if (q.at) return { ...q, at: q.at }
    const y = q.n < EXTRA_INLET ? 68 : EXTRA_Y.find((v) => ys.every((w) => Math.abs(v - w) >= 12)) ?? 60 + k * 6
    ys.push(y)
    return { ...q, at: [edge, y] as const }
  })
}
/** Side of the picture a stream comes in from to reach a placed point; from above and around it needs room over the unit. */
const sideOf = (u: Unit, at: readonly [number, number, string?]): 'left' | 'top' | 'right' => (u.y >= 56 && (at[2] === 'top' || at[2] === 'right') ? at[2] : 'left')
/** The point a stream enters at: the one the user chose, or the one that takes its phase. */
function inletFor(list: Inlet[], s: Stream, src: Unit | undefined, phase: Phase): number {
  if (s.inlet !== undefined && list.some((q) => q.n === s.inlet)) return s.inlet
  const by = (k: string) => list.find((q) => q.takes.includes(k))
  return ((src?.type === 'feed' && src.equip === 'reagent' ? by('r') : undefined) ?? by(phase[0]) ?? list[0]).n
}

/** Name of a tag on one or two lines. */
function twoLines(name: string, max: number): string[] {
  if (name.length <= max) return [name]
  const cut = name.lastIndexOf(' ', max), at = cut > 3 ? cut : max
  const rest = name.slice(at).trim()
  return [name.slice(0, at).trim(), rest.length > max ? rest.slice(0, max - 1) + '…' : rest]
}

/** Moves units together; the group stops as one at the edge. */
function shift(units: Unit[], ids: string[], dx: number, dy: number): Unit[] {
  const g = units.filter((u) => ids.includes(u.id))
  const x = Math.max(-Math.min(...g.map((u) => u.x)), Math.min(MAX_W - TW - Math.max(...g.map((u) => u.x)), dx)), y = Math.max(-Math.min(...g.map((u) => u.y)), Math.min(MAX_H - UH - 60 - Math.max(...g.map((u) => u.y)), dy))
  return units.map((u) => (ids.includes(u.id) ? { ...u, x: u.x + x, y: u.y + y } : u))
}

/** What a stream or a sum of streams mainly is, for a short label. */
function amount(list: StreamResult[]): string {
  const p = list.map((x) => x.ph), sum = (f: (q: NonNullable<StreamResult['ph']>) => number) => p.reduce((a, q) => a + (q ? f(q) : 0), 0)
  const flow = list.reduce((a, x) => a + x.flow, 0), sol = sum((q) => q.sol) / 1000, gas = sum((q) => q.gas + q.vap)
  if (sol > 0 && flow < sol * 1.5) return sol < 0.1 ? `${num(sol * 1000)} kg/h` : `${num(sol)} t/h`
  if (gas > 0 && flow === 0) return `${num(gas)} kg/h`
  return `${num(U.flowOut(flow))} ${U.flowUnit}`
}
const feedOf = (equip: string, components: string[]): Feed => ({ ...emptyFeed(components), ...(equip === 'gas_feed' ? { gas: 0, steam: 0 } : { liquid: 'aq' as const }) })

export default function FlowsheetEditor({ id, initialName, initial, settings = DEFAULT_SETTINGS }: { id: string; initialName: string; initial: Flowsheet; settings?: HcSettings }) {
  num = makeNum(settings)
  U = units(settings.units)
  // doc: the whole flowsheet. fs: the same with the places units have on the open sheet; every edit goes through it
  const [doc, setRaw] = useState<Flowsheet>(initial), [tabOpen, setSheet] = useState<string>(initial.sheets ? OVERVIEW : WHOLE)
  // Leach tanks that are kept at a condition: after every edit the feeds that hold it are set again
  const setDoc = useCallback((x: Flowsheet | ((d: Flowsheet) => Flowsheet)) => setRaw((d) => holdAfter(d, typeof x === 'function' ? x(d) : x)), [])
  const sheets = useMemo(() => doc.sheets ?? [], [doc.sheets]), sheet = tabOpen === WHOLE || (sheets.length && (tabOpen === OVERVIEW || sheets.some((s) => s.id === tabOpen))) ? tabOpen : WHOLE
  const onSheet = sheet !== WHOLE && sheet !== OVERVIEW, sid = onSheet ? sheet : WHOLE, sidRef = useRef(sid)
  sidRef.current = sid
  const fs = useMemo(() => viewOf(doc, sid), [doc, sid]), { fs: vs, links } = useMemo(() => sheetView(doc, sid), [doc, sid])
  const no = useMemo(() => Object.fromEntries(doc.streams.map((s, i) => [s.id, i])), [doc.streams])
  const setFs = useCallback((fn: (f: Flowsheet) => Flowsheet) => { const at = sidRef.current; setDoc((d) => backFrom(d, fn(viewOf(d, at)), at)) }, [setDoc])
  const [naming, setNaming] = useState<string | null>(null), [only, setOnly] = useState(false)
  const [name, setName] = useState(initialName)
  const [sel, setSel] = useState<Sel>(null)
  const [drag, setDrag] = useState<Drag>(null)
  const [tab, setTab] = useState<'table' | 'loops' | 'warn'>('table')
  const [zoom, setZoom] = useState(1)
  // Units selected together, by Shift+click or a frame; empty when one thing or nothing is selected
  const [group, setGroup] = useState<string[]>([]), [frame, setFrame] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null)
  const [comparing, setComparing] = useState(false)
  const [panel, setPanel] = useState<{ kind: 'item' | 'project' | 'group' } | null>(null)
  const side = useSidePanel()
  /** The panel stays open while you work and shows what is selected. */
  const keepPanel = () => setPanel((p) => p && { kind: 'item' })
  const recycles = useMemo(() => recyclesOf(fs), [fs])
  /** Puts a tank or a bleed into a stream; the rest of the line goes on to where it went. */
  function intoStream(sid: string, equip: 'storage_tank' | 'splitter') {
    const s = fs.streams.find((q) => q.id === sid), p = lines.paths[sid]
    if (!s?.from || !s.to || !p || fs.units.length + 2 > MAX_UNITS) return
    const eq = EQUIPMENT.find((e) => e.id === equip)!, tank = equip === 'storage_tank', used = new Set(fs.units.map((u) => u.name))
    const name = (base: string) => { let k = 1; while (used.has(`${base} ${k}`)) k++; return `${base} ${k}` }
    // Along the line, at the first place with room
    const pts = p.slice(1).flatMap((q, i) => [0.5, 0.25, 0.75].map((f) => ({ x: p[i].x + (q.x - p[i].x) * f - UW / 2, y: p[i].y + (q.y - p[i].y) * f - UH / 2 })))
    const free = (x: number, y: number, more: Unit[] = []) => x >= 0 && y >= 30 && ![...fs.units, ...more].some((u) => x < u.x + widthOf(u) + 30 && x + TW + 30 > u.x && y < u.y + UH + 70 && y + UH + 70 > u.y)
    const near = pts.flatMap((q) => [0, 90, 170, -120, 260, 350].map((dy) => ({ x: Math.round(q.x), y: Math.round(q.y + dy) }))).find((q) => free(q.x, q.y)) ?? freeSpot(fs.units)
    const org = phases[sid] === 'organic', flow = result.converged ? result.streams[sid]?.flow ?? 0 : 0
    const u: Unit = { id: newId('u'), type: eq.type, equip, name: name(tank ? (org ? 'Organic tank' : 'Holding tank') : 'Bleed'), ...near, splits: defaultSplits(eq.type, fs.components), ...(tank ? (flow > 0 ? { par: { [org ? 'circo' : 'circ']: Math.round(flow * 1000) / 1000 } } : {}) : { par: { sh: 95 } }) }
    const add: Unit[] = [u], { inlet, ...plain } = s
    const streams: Stream[] = [{ id: newId('s'), name: s.name, from: { unit: u.id, port: 0 }, to: s.to, ...(inlet !== undefined ? { inlet } : {}), ...(s.phase ? { phase: s.phase } : {}) }]
    if (!tank) {
      const at = [[210, 60], [210, 140], [0, 170], [210, 240], [420, 60], [0, 300]].map(([dx, dy]) => ({ x: near.x + dx, y: near.y + dy })).find((q) => free(q.x, q.y, [u])) ?? freeSpot([...fs.units, u])
      const o: Unit = { id: newId('u'), type: 'product', equip: 'bleed_out', name: name('Bleed out'), ...at, splits: [] }
      add.push(o); streams.push({ id: newId('s'), name: 'Bleed', from: { unit: u.id, port: 1 }, to: o.id })
    }
    update((f) => ({ ...f, units: [...f.units, ...add], streams: [...f.streams.map((q) => (q.id === sid ? { ...plain, to: u.id } : q)), ...streams] }))
    setGroup([]); setSel({ kind: 'unit', id: u.id })
    if (tank) setPanel({ kind: 'item' })
  }
  const selStreamId = (id: string) => { setGroup([]); setSel({ kind: 'stream', id }) }
  const openPanel = (kind: 'item' | 'project' | 'group' = 'item') => setPanel({ kind })
  const boxRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  // After a zoom the point (px, py) of the flowsheet is put back at (cx, cy) on the screen
  const anchor = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null), zoomRef = useRef(zoom), [, redraw] = useState(0)
  useLayoutEffect(() => {
    zoomRef.current = zoom
    const a = anchor.current, m = svgRef.current?.getScreenCTM(), el = boxRef.current
    anchor.current = null
    if (a && m && el) { el.scrollLeft += a.px * m.a + m.e - a.cx; el.scrollTop += a.py * m.d + m.f - a.cy }
  })
  /** Zooms by a factor around a place on the screen, or around the middle of the view. */
  const zoomBy = useCallback((f: number, at?: { x: number; y: number }) => {
    const el = boxRef.current, m = svgRef.current?.getScreenCTM()
    if (!el || !m) return
    const b = el.getBoundingClientRect(), cx = at?.x ?? b.left + el.clientWidth / 2, cy = at?.y ?? b.top + el.clientHeight / 2
    // Several wheel steps before the next frame keep the first place
    anchor.current ??= { px: (cx - m.e) / m.a, py: (cy - m.f) / m.d, cx, cy }
    zoomRef.current = Math.max(ZOOM[0], Math.min(ZOOM[1], zoomRef.current * f))
    setZoom(zoomRef.current)
  }, [])
  // After a jump to another sheet: the unit to show there
  const [goTo, setGoTo] = useState('')
  const guideTr = useLang() === 'tr'
  const fitView = useCallback(() => {
    const el = boxRef.current
    if (!el || vs.units.length === 0) return setZoom(1)
    const x0 = Math.min(...vs.units.map((u) => u.x)) - 30, x1 = Math.max(...vs.units.map((u) => u.x + widthOf(u))) + 40
    const y0 = Math.min(...vs.units.map((u) => u.y)) - 40, y1 = Math.max(...vs.units.map((u) => u.y + UH)) + 90
    const b = el.getBoundingClientRect(), z = Math.max(ZOOM[0], Math.min(1.25, el.clientWidth / (x1 - x0), (el.clientHeight - 52) / (y1 - y0)))
    anchor.current = { px: x0, py: y0, cx: b.left, cy: b.top + 52 } // the toolbar is above it
    setZoom(z); redraw((n) => n + 1)
  }, [vs.units])
  useEffect(() => { if (!goTo) fitView() }, [sheet]) // eslint-disable-line react-hooks/exhaustive-deps
  // Equipment as pictures or as plain boxes, remembered on this computer
  const [pictures, setPictures] = useState(true)
  // With pictures, streams connect at the nozzle that is drawn; x is where the line leaves or enters the drawing
  const drawn = (u: Unit) => (pictures && !isTag(u) && unitIcon(u.type, u.equip) ? unitIconEdges(u.type, u.equip) : null)
  const onIcon = (u: Unit, p: readonly [number, number, string?]) => ({ x: Math.round(u.x + UW / 2 + (p[0] - 80) * ICON_K), y: Math.round(u.y + UH / 2 + (p[1] - 68) * ICON_K) })
  const outAt = (u: Unit, i: number) => { const p = drawn(u) && unitPorts(u.type, u.equip)?.out[i]; return p ? onIcon(u, p) : portPos(u, i) }
  /** Every connection point of a unit with its place; on the plain boxes the drawn inlets share one. */
  const inletsOf = (u: Unit) => {
    const pic = !!drawn(u)
    return placedInlets(u).map((q) => {
      const p = pic ? onIcon(u, q.at) : q.n < EXTRA_INLET ? inPos(u) : { x: u.x, y: u.y + [12, 60, 24, 48][q.n - EXTRA_INLET] }
      return { ...p, n: q.n, takes: q.takes, side: pic && q.own ? sideOf(u, q.at) : 'left' as const, own: pic && !!q.own }
    })
  }
  useEffect(() => { try { setPictures(localStorage.getItem('hc-unit-boxes') !== '1') } catch { /* private window */ } }, [])
  const showPictures = (v: boolean) => { setPictures(v); try { localStorage.setItem('hc-unit-boxes', v ? '0' : '1') } catch { /* private window */ } }

  const result = useMemo(() => solveBalance(doc), [doc]), dens = { ...DENS, ...(fs.dens ?? {}) }, v2 = fs.calc === 2, fmt: Fmt = { num, U }
  const unitById = useMemo(() => Object.fromEntries(fs.units.map((u) => [u.id, u])), [fs.units])
  const phases = useMemo(() => streamPhases(doc), [doc])
  // Streams go around the equipment and its names
  const moving = drag?.kind === 'move' ? drag.id : ''
  const lastPaths = useRef<ReturnType<typeof routeStreams>>({})
  const lines = useMemo(() => {
    const byId = Object.fromEntries(vs.units.map((u) => [u.id, u]))
    const boxes: Box[] = vs.units.flatMap((u): Box[] => {
      const e = drawn(u)
      if (isTag(u)) return [{ id: u.id, x0: u.x, x1: u.x + TW, y0: u.y + 7, y1: u.y + UH - 7 }]
      if (!e) return [{ id: u.id, x0: u.x, x1: u.x + UW, y0: u.y, y1: u.y + UH }]
      const c = u.x + UW / 2, half = Math.min(18, u.name.length) * 3.7
      return [{ id: u.id, x0: c + (e[0] - 80) * ICON_K, x1: c + (e[1] - 80) * ICON_K, y0: u.y - 26, y1: u.y + UH + 14 }, { id: u.id, x0: c - half, x1: c + half, y0: u.y + UH + 14, y1: u.y + UH + 50 }]
    })
    const ends: Record<string, [Pt, Pt]> = {}, tails: Record<string, Pt[]> = {}
    const wires = vs.streams.flatMap((s): Wire[] => {
      const src = s.from ? byId[s.from.unit] : undefined, dst = s.to ? byId[s.to] : undefined
      if (!src && !dst) return []
      const at = dst && inletFor(inletList(dst), s, src, phases[s.id]), t = dst && inletsOf(dst).find((q) => q.n === at)
      const a = src ? outAt(src, s.from!.port) : { x: t!.x - 150, y: t!.y - 26 - 22 * vs.streams.filter((x) => !x.from && x.to === s.to).indexOf(s) }
      const b = t ? { x: t.x, y: t.y } : { x: a.x + 110, y: a.y }
      // The path is found between the edges of the two drawings; inside them it runs straight to the nozzle
      const ea = src && drawn(src), eb = dst && drawn(dst)
      const from = ea ? { ...a, x: Math.max(a.x, onIcon(src, [ea[1], 0]).x) + 4 } : a, side = t?.side ?? 'left'
      let to = eb ? { ...b, x: Math.min(b.x, onIcon(dst, [eb[0], 0]).x) - 4 } : b
      ends[s.id] = [a, b]
      // From above, or around the right side: the path is found to a spot over the unit, the rest is fixed
      if (eb && side !== 'left') {
        const x = side === 'top' ? b.x : onIcon(dst, [eb[1], 0]).x + 20
        to = { x, y: dst.y - 42 }
        tails[s.id] = side === 'top' ? [to, b] : [to, { x, y: b.y }, b]
      }
      return [{ id: s.id, a: from, b: to, from: src?.id, to: dst?.id, inlet: dst && `${dst.id}:${to.x},${to.y}` }]
    })
    // While a unit is dragged only its own streams follow; the rest is tidied up when it is dropped
    const keep = moving ? Object.fromEntries(vs.streams.filter((s) => { const g = group.length ? group : [moving]; return !g.includes(s.to ?? '') && !g.includes(s.from?.unit ?? '') && lastPaths.current[s.id] }).map((s) => [s.id, lastPaths.current[s.id]])) : undefined
    const paths = routeStreams(wires, boxes, keep)
    lastPaths.current = paths
    const all = Object.values(paths), spots = Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, labelSpot(p, all)]))
    return { paths, ends, spots, d: drawStreams(Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, [ends[k][0], ...p.slice(1, -1), ...(tails[k] ?? [ends[k][1]])]]))) }
  }, [vs.units, vs.streams, phases, pictures, moving]) // eslint-disable-line react-hooks/exhaustive-deps

  // The boxes with figures next to the lines, with the number and name of the stream on top; those without a place of their own look for room
  const notes = useMemo(() => {
    const solid: Rect[] = vs.units.map((u) => ({ x: u.x - 4, y: u.y - (isTag(u) ? 0 : 22), w: widthOf(u) + 8, h: UH + (isTag(u) ? 6 : 58) })), paths = Object.values(lines.paths)
    const list = vs.streams.flatMap((s) => {
      const spot = lines.spots[s.id], rows = s.note && spot ? noteRows(s.note, v2 && !result.converged ? undefined : result.streams[s.id]?.ph, fs.components, dens, fmt) : []
      if (!rows.length) return []
      const a = Math.max(...rows.map((r) => (r[1] ? r[0].length : 0))), w = Math.ceil(Math.max(...rows.map((r) => (r[1] ? a + 2 + r[1].length : r[0].length)), Math.min(26, s.name.length) + 4) * 6.35) + 16, h = rows.length * 14.5 + HEAD + 9
      return [{ s, spot, rows, w, h, own: s.note!.at }]
    })
    // Numbers of the lines, and boxes that were placed by hand, are in the way of the others
    Object.values(lines.spots).forEach((q) => solid.push({ x: q.x, y: q.y - 9, w: 32, h: 18 }))
    list.forEach((n) => { if (n.own) solid.push({ x: n.spot.x + n.own[0], y: n.spot.y + n.own[1], w: n.w, h: n.h }) })
    return list.map((n) => {
      const [dx, dy] = n.own ?? noteSpot(n.spot, n.w, n.h, solid, paths), x = n.spot.x + dx, y = n.spot.y + dy
      if (!n.own) solid.push({ x: x - 3, y: y - 3, w: n.w + 6, h: n.h + 6 })
      return { id: n.s.id, name: n.s.name, rows: n.rows, w: n.w, h: n.h, x, y, spot: n.spot }
    })
  }, [vs.units, vs.streams, lines, result, fs.components, fs.dens, settings]) // eslint-disable-line react-hooks/exhaustive-deps
  const setNote = (id: string, note: StreamNote | undefined) => update((f) => ({ ...f, streams: f.streams.map((s) => { if (s.id !== id) return s; const { note: _, ...rest } = s; return note ? { ...rest, note } : rest }) }))

  const file = useDocument({ type: 'p', id, name, list: '/hydrocore/demo/tools/mass-balance', body: () => ({ name, data: doc }), content: () => ({ data: doc }) })
  const seen = useRef({ doc, name }), { touch } = file
  useEffect(() => {
    if (seen.current.doc === doc && seen.current.name === name) return
    seen.current = { doc, name }
    touch()
  }, [doc, name, touch])
  async function makePfd() {
    if (!(await file.save()) && !file.elsewhere) { file.setNotice('Save the flowsheet first, then make the PFD.'); return }
    const r = await fetch('/api/hydrocore/drawings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'pfd', from: 'project', projectId: id }) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (r?.ok && j.id) openDoc('d', j.id)
    else file.setNotice(j.error || 'Could not create the PFD. Check your connection and try again.')
  }

  const update = useCallback((fn: (f: Flowsheet) => Flowsheet) => setFs((f) => fn(structuredClone(f))), [setFs])

  // Undo: every change of the flowsheet is a step. One drag, or typing in one field, is one step
  const hist = useRef<{ past: Flowsheet[]; future: Flowsheet[]; last: Flowsheet; key: unknown; at: number }>({ past: [], future: [], last: initial, key: null, at: 0 })
  const dragNo = useRef(0)
  useEffect(() => {
    const h = hist.current
    if (h.last === doc) return
    const el = document.activeElement, typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
    const key = drag?.kind === 'move' || drag?.kind === 'note' ? `drag ${dragNo.current}` : typing ? el : null, now = Date.now()
    if (!(key && key === h.key && (!typing || now - h.at < 1500))) h.past = [...h.past.slice(1 - HISTORY), h.last]
    h.last = doc; h.key = key; h.at = now; h.future = []
    redraw((n) => n + 1)
  }, [doc]) // eslint-disable-line react-hooks/exhaustive-deps
  function step(from: 'past' | 'future') {
    const h = hist.current, to = h[from][h[from].length - 1]
    if (!to || drag) return
    h[from] = h[from].slice(0, -1)
    const other = from === 'past' ? 'future' : 'past'
    h[other] = [...h[other], h.last]
    h.last = to; h.key = null
    setRaw(to); redraw((n) => n + 1)
    setGroup((g) => (g.every((id) => to.units.some((x) => x.id === id)) ? g : []))
    if (sel && !(sel.kind === 'unit' ? to.units : to.streams).some((x) => x.id === sel.id)) { setSel(null); keepPanel() }
  }

  /** Units to act on: the group, or the one that is selected. */
  const chosen = () => (group.length ? group : sel?.kind === 'unit' ? [sel.id] : [])
  /** Copies units with the streams between them; each one gets the next free number in its name. */
  const clip = useRef<{ units: Unit[]; streams: Stream[] } | null>(null)
  const copyOf = (ids: string[]) => ({ units: fs.units.filter((u) => ids.includes(u.id)), streams: fs.streams.filter((s) => s.from && s.to && ids.includes(s.from.unit) && ids.includes(s.to)) })
  function paste(c: { units: Unit[]; streams: Stream[] } | null) {
    if (!c?.units.length || fs.units.length + c.units.length > MAX_UNITS) return
    const used = new Set(fs.units.map((x) => x.name)), ids: Record<string, string> = {}
    // Below the originals, or else further to the right
    const free = ([dx, dy]: number[]) => c.units.every((u) => { const x = u.x + dx, y = u.y + dy; return x <= MAX_W - TW && y <= MAX_H - UH - 60 && !fs.units.some((q) => Math.abs(q.x - x) < TW + 16 && Math.abs(q.y - y) < UH + 70) })
    const w = Math.max(...c.units.map((u) => u.x)) - Math.min(...c.units.map((u) => u.x)), h = Math.max(...c.units.map((u) => u.y)) - Math.min(...c.units.map((u) => u.y))
    const [dx, dy] = [[0, 150], [220, 0], [220, 150], [0, 300], [440, 0], [220, 300], [440, 150], [440, 300], [0, h + 180], [w + 240, 0], [0, 2 * h + 360], [w + 240, h + 180]].find(free) ?? [40, 40]
    const units = c.units.map((u): Unit => {
      const base = u.name.replace(/\s*\d+$/, '')
      let n = 2
      while (used.has(`${base} ${n}`)) n++
      const name = `${base} ${n}`.slice(0, 60)
      used.add(name); ids[u.id] = newId('u')
      const q = syncComponents({ v: 1, components: fs.components, units: [structuredClone(u)], streams: [] } as Flowsheet, fs.components).units[0]
      return { ...q, id: ids[u.id], name, x: Math.min(MAX_W - TW, u.x + dx), y: Math.min(MAX_H - UH - 60, u.y + dy) }
    })
    const streams = c.streams.map((s): Stream => ({ ...s, id: newId('s'), from: { unit: ids[s.from!.unit], port: s.from!.port }, to: ids[s.to!] }))
    update((f) => ({ ...f, units: [...f.units, ...units], streams: [...f.streams, ...streams] }))
    setSel({ kind: 'unit', id: units[0].id }); setGroup(units.length > 1 ? units.map((u) => u.id) : []); keepPanel()
  }

  const toSvg = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }
  const unitAt = (x: number, y: number) => fs.units.find((u) => x >= u.x - 6 && x <= u.x + widthOf(u) + 6 && y >= u.y - (drawn(u) ? 32 : 6) && y <= u.y + UH + 6)

  const full = fs.units.length >= MAX_UNITS
  function addUnit(eq: Equipment) {
    if (full) return
    if (sheet === OVERVIEW) setSheet(WHOLE)
    const type = eq.type
    const u: Unit = {
      id: newId('u'), type, equip: eq.id, name: newUnitName(eq, fs.units),
      ...freeSpot(fs.units), splits: defaultSplits(type, fs.components),
      ...(type === 'feed' ? { feed: feedOf(eq.id, fs.components) } : {}),
    }
    update((f) => ({ ...f, units: [...f.units, u] }))
    setSel({ kind: 'unit', id: u.id })
  }

  const [circuit, setCircuit] = useState(false), [fitNext, setFitNext] = useState(false)
  useEffect(() => { if (fitNext) { setFitNext(false); fitView() } }, [fitNext, fitView])
  /** Selects a unit, brings it into view and opens its panel beside it; opens its sheet when it is on another one. */
  function showUnit(uid: string, open = true) {
    const u = doc.units.find((x) => x.id === uid)
    if (!u) return
    if ((onSheet || sheet === OVERVIEW) && u.sheet && u.sheet !== sheet) setSheet(u.sheet)
    setSel({ kind: 'unit', id: uid }); setGroup([]); setGoTo(uid)
    if (open) setPanel({ kind: 'item' }); else keepPanel()
  }
  useEffect(() => {
    const u = goTo ? vs.units.find((x) => x.id === goTo) : undefined, box = boxRef.current
    if (!u || !box) return
    setGoTo('')
    const z = Math.max(zoom, 0.7)
    if (z !== zoom) setZoom(z)
    requestAnimationFrame(() => box.scrollTo({ left: Math.max(0, (u.x + UW / 2 - ox) * z - box.clientWidth / 3), top: Math.max(0, (u.y + UH / 2) * z - box.clientHeight / 2) }))
  }, [goTo, vs]) // eslint-disable-line react-hooks/exhaustive-deps
  // What is clicked takes the place of the project settings or of a group that is gone
  useEffect(() => { setPanel((p) => (p && ((p.kind === 'project' && sel) || (p.kind === 'group' && group.length < 2)) ? { kind: 'item' } : p)) }, [sel, group])
  // The drawing gets narrower when the column opens: keep the selected unit in view
  const docked = !!panel && side.docked
  useEffect(() => {
    const u = docked && sel?.kind === 'unit' ? vs.units.find((x) => x.id === sel.id) : undefined, box = boxRef.current
    if (!u || !box) return
    const right = (u.x + UW + 40 - ox) * zoom
    if (right > box.scrollLeft + box.clientWidth) box.scrollTo({ left: right - box.clientWidth })
  }, [docked]) // eslint-disable-line react-hooks/exhaustive-deps
  const openSheet = (id: string) => { setSheet(id); setSel(null); setGroup([]); keepPanel() }
  /** Selects a stream from a list; a sheet where it is drawn opens when it is not on this one. */
  function pickStream(id: string) {
    const s = doc.streams.find((q) => q.id === id), at = doc.units.find((u) => u.id === (s?.from?.unit ?? s?.to))
    if ((onSheet && !vs.streams.some((q) => q.id === id) || sheet === OVERVIEW) && at?.sheet) setSheet(at.sheet)
    selStreamId(id)
  }
  /** What a leach tank is kept at; a feed that holds it has no target of its own any more. */
  const setAims = (id: string, fn: (a: Aims) => Aims) => update((f) => {
    const aims = fn(f.units.find((u) => u.id === id)?.aims ?? {}), by = new Set(Object.values(aims).map((a) => a!.by))
    return { ...f, units: f.units.map((u) => { if (u.id === id) { const { aims: _, ...rest } = u; return Object.keys(aims).length ? { ...rest, aims } : rest } if (!u.feed?.goal || !by.has(u.id)) return u; const { goal: _, ...feed } = u.feed; return { ...u, feed } }) }
  })
  /** A new feed for a leach tank that holds one of its conditions. */
  function addHolder(unitId: string, kind: AimKind, q: NewFeed, aim: Aim) {
    if (full) return
    addInput(unitId, `new:${q.equip}`)
    update((f0) => {
      const f = Object.keys(q.set).reduce(withComponent, f0), n = f.units[f.units.length - 1], tag = f.units.some((u) => u.name === q.name) ? n.name : q.name
      if (n.type !== 'feed') return f0
      return { ...f, units: f.units.map((u) => (u.id === n.id ? { ...u, name: tag, feed: { ...u.feed!, conc: { ...u.feed!.conc, ...q.set } } } : u.id === unitId ? { ...u, aims: { ...u.aims, [kind]: { ...aim, by: n.id } } } : u)), streams: f.streams.map((s) => (s.from?.unit === n.id ? { ...s, name: tag } : s)) }
    })
  }
  /** Target of an acid or alkali feed. */
  const withGoal = (f: Flowsheet, id: string, g: Feed['goal']): Flowsheet => ({ ...f, units: f.units.map((u) => { if (u.id !== id || !u.feed) return u; const { goal: _, ...feed } = u.feed; return { ...u, feed: g ? { ...feed, goal: g } : feed } }) })
  const setGoal = (id: string, g: Feed['goal']) => update((f) => withGoal(f, id, g))
  /** Works out the flows of all feeds with a target; the one that is asked for gets its target first. */
  function adjust(id?: string, g?: Feed['goal']) {
    const q = adjustFlows(id ? withGoal(doc, id, g) : doc)
    setDoc(q.fs)
    return q
  }
  // Guide of one piece of equipment, with its example
  const [guide, setGuide] = useState<string | null>(null)
  useEffect(() => { const on = (e: Event) => setGuide((e as CustomEvent<string>).detail || ''); window.addEventListener('hc-equip', on); return () => window.removeEventListener('hc-equip', on) }, [])
  useEffect(() => {
    if (guide === null) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setGuide(null) } }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [guide])
  function useExample(id: string) {
    const q = addExample(fs, id, newId)
    if (sheet === OVERVIEW) setSheet(WHOLE)
    update(() => q.fs); setGroup(q.units); setSel({ kind: 'unit', id: q.units[0] }); keepPanel(); setGuide(null); setFitNext(true)
  }
  const whyNot = (id: string) => (fs.units.length + 12 > MAX_UNITS ? (guideTr ? 'Bu akım şeması dolu.' : 'This flowsheet is full.') : fitsIn(fs, id) ? '' : guideTr ? `Örnek, bu akım şemasında izlenmeyen ${exampleOf(id).c.filter((c) => !fs.components.includes(c)).join(', ')} bileşenini içeriyor; bu yüzden ayrı proje olarak açılır.` : `The example follows ${exampleOf(id).c.filter((c) => !fs.components.includes(c)).join(', ')}, which this flowsheet does not, so it opens on its own.`)
  // The guide in the other tab adds examples through this
  useEffect(() => { const w = window as unknown as { hcEquipHost?: EquipHost }; if (v2) w.hcEquipHost = { name, add: useExample, whyNot }; else delete w.hcEquipHost })
  function newSheet() {
    const q = addSheet(doc)
    if (!q) return
    setDoc(q.fs); openSheet(q.id); setNaming(q.id)
  }
  /** Moves the selected units to a sheet, or to a new one, and opens it. */
  function sendTo(ids: string[], to: string) {
    const q = to === 'new' ? addSheet(doc) : { fs: doc, id: to }
    if (!q) return
    setDoc(moveToSheet(q.fs, ids, q.id)); openSheet(q.id)
    if (to === 'new') setNaming(q.id)
  }
  /** Gives every outlet of a unit that goes nowhere a product to go to. */
  function addOutputs(uid: string) {
    update((f) => {
      const u = f.units.find((x) => x.id === uid)
      if (!u) return f
      const outs = UNIT_TYPES[u.type].outlets, units = [...f.units], streams = [...f.streams], used = new Set(units.map((x) => x.name))
      outs.forEach((label, port) => {
        if (units.length >= MAX_UNITS || f.streams.some((s) => s.from?.unit === uid && s.from.port === port)) return
        // A tank that passes everything on as slurry needs no second outlet
        if (u.type === 'precip' && port === 0 && f.streams.some((s) => s.from?.unit === uid && s.from.port === 1)) return
        let name = label, n = 2
        while (used.has(name)) name = `${label} ${n++}`
        used.add(name)
        const x = Math.min(MAX_W - TW, u.x + 240), free = (y: number) => y >= 0 && y <= MAX_H - UH - 60 && !units.some((q) => x < q.x + widthOf(q) + 20 && x + TW + 20 > q.x && y < q.y + UH + (isTag(q) ? 8 : 60) && y + UH + 8 > q.y - (isTag(q) ? 0 : 30))
        const y = Array.from({ length: 60 }, (_, k) => u.y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 40).find(free) ?? u.y + 110
        const b: Unit = { id: newId('u'), type: 'product', equip: 'product', name, x, y, splits: defaultSplits('product', f.components) }
        units.push(b); streams.push({ id: newId('s'), name: label, from: { unit: uid, port }, to: b.id })
      })
      return { ...f, units, streams }
    })
  }
  /** Adds a connected SX circuit below what is there. */
  function addCircuit(plan: SxPlan, own?: boolean) {
    const low = fs.units.length ? Math.max(...fs.units.map((u) => u.y)) + UH + 110 : 60
    const q = sxCircuit(fs, plan, { x: 60, y: Math.min(low, MAX_H - 640) })
    if ('error' in q) return q.error
    if (q.fs.units.length > MAX_UNITS) return `A flowsheet holds at most ${MAX_UNITS} units.`
    if (own) {
      const p = addSheet(backFrom(doc, q.fs, sid), `${plan.metal.trim()} SX`)
      if (!p) return 'A flowsheet holds at most 12 sheets.'
      setDoc(moveToSheet(p.fs, q.units, p.id)); openSheet(p.id); setCircuit(false); setFitNext(true)
      return null
    }
    if (sheet === OVERVIEW) setSheet(WHOLE)
    update(() => q.fs); setGroup(q.units); setSel({ kind: 'unit', id: q.units[0] }); keepPanel(); setCircuit(false)
    setFitNext(true)
    return null
  }

  /** Adds an input to a unit: a new block (`new:<equipment>`) or a free outlet (`out:<unit>:<port>`). A point that is already in use gets a neighbour. */
  function addInput(unitId: string, what: string) {
    const t = unitById[unitId], [how, key, port] = what.split(':')
    if (how === 'new' && full) return
    update((f) => {
      const units = [...f.units]
      let s: Stream
      if (how === 'new') {
        const eq = EQUIPMENT.find((e) => e.id === key)!, name = newUnitName(eq, f.units)
        // Left of the unit, at the nearest height with room for the tag
        const x = Math.max(0, t.x - 230), free = (y: number) => y >= 0 && !f.units.some((u) => x < u.x + widthOf(u) + 20 && x + TW + 20 > u.x && y < u.y + UH + (isTag(u) ? 8 : 60) && y + UH + 8 > u.y - (isTag(u) ? 0 : 30))
        const y = Array.from({ length: 60 }, (_, k) => t.y + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 40).find(free) ?? t.y + 110
        const b: Unit = { id: newId('u'), type: 'feed', equip: eq.id, name, x, y, splits: defaultSplits('feed', f.components), feed: feedOf(eq.id, f.components) }
        units.push(b)
        s = { id: newId('s'), name, from: { unit: b.id, port: 0 }, to: unitId }
      } else {
        const src = f.units.find((u) => u.id === key)!
        s = { id: newId('s'), name: UNIT_TYPES[src.type].outlets[Number(port)], from: { unit: key, port: Number(port) }, to: unitId }
      }
      const next = { ...f, units, streams: [...f.streams.filter((x) => !(x.from?.unit === s.from!.unit && x.from.port === s.from!.port)), s] }
      const ph = streamPhases(next), find = (q: Stream) => units.find((u) => u.id === q.from?.unit), list = inletList(t), at = inletFor(list, s, find(s), ph[s.id])
      if (next.streams.some((q) => q !== s && q.to === unitId && inletFor(list, q, find(q), ph[q.id]) === at)) {
        const used = new Set<number | undefined>(next.streams.filter((q) => q !== s && q.to === unitId).map((q) => q.inlet)), spare = list.find((q) => q.n >= EXTRA_INLET && !used.has(q.n))
        const extra = t.inlets ?? []
        if (spare) s.inlet = spare.n
        else if (extra.length < MAX_EXTRA_INLETS) { s.inlet = EXTRA_INLET + extra.length; next.units = units.map((u) => (u.id === unitId ? { ...u, inlets: [...extra, null] } : u)) }
      }
      return next
    })
  }

  /** Changes the number of added connection points; streams at one that goes away choose again. */
  const setInlets = (unitId: string, n: number) => update((f) => ({
    ...f,
    units: f.units.map((u) => { if (u.id !== unitId) return u; const { inlets = [], ...rest } = u; return n > 0 ? { ...rest, inlets: Array.from({ length: n }, (_, k) => inlets[k] ?? null) } : rest }),
    streams: f.streams.map((s) => { if (s.to !== unitId || (s.inlet ?? 0) < EXTRA_INLET + n) return s; const { inlet: _, ...rest } = s; return rest }),
  }))

  /** Lets a stream enter at a place on the picture: moves the added point it has to itself, or adds one. */
  const placeInlet = (unitId: string, streamId: string, at: NonNullable<InletSpot>) => update((f) => {
    const u = f.units.find((x) => x.id === unitId)!, s = f.streams.find((x) => x.id === streamId)
    if (!s) return f
    const inlets = [...(u.inlets ?? [])], taken = (n: number) => f.streams.some((q) => q.id !== streamId && q.to === unitId && q.inlet === n)
    let k = s.inlet !== undefined && s.inlet >= EXTRA_INLET && !taken(s.inlet) && s.inlet - EXTRA_INLET < inlets.length ? s.inlet - EXTRA_INLET : inlets.findIndex((_, i) => !taken(EXTRA_INLET + i))
    if (k < 0) { if (inlets.length >= MAX_EXTRA_INLETS) return f; k = inlets.length }
    inlets[k] = at
    return { ...f, units: f.units.map((x) => (x.id === unitId ? { ...x, inlets } : x)), streams: f.streams.map((x) => (x.id === streamId ? { ...x, inlet: EXTRA_INLET + k } : x)) }
  })

  function removeSelected() {
    if (!sel && !group.length) return
    const ids = chosen()
    if (ids.length) update((f) => ({ ...f, units: f.units.filter((u) => !ids.includes(u.id)), streams: f.streams.filter((s) => !(s.from && ids.includes(s.from.unit)) && !(s.to && ids.includes(s.to))) }))
    else update((f) => ({ ...f, streams: f.streams.filter((s) => s.id !== sel!.id) }))
    setSel(null); setGroup([])
    keepPanel()
  }

  const real = onSheet ? fs.units.filter((u) => u.sheet === sheet) : fs.units // units drawn here, without the tags of other sheets
  const [space, setSpace] = useState(false), [keysOpen, setKeysOpen] = useState(false)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (guide !== null || e.defaultPrevented || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'))) return
      const ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(), u = sel?.kind === 'unit' ? unitById[sel.id] : undefined
      if (ctrl && !e.altKey) {
        if (key === 'z') { e.preventDefault(); step(e.shiftKey ? 'future' : 'past') }
        else if (key === 'y') { e.preventDefault(); step('future') }
        else if (key === 'd' && chosen().length) { e.preventDefault(); paste(copyOf(chosen())) }
        else if (key === 'a' && real.length) { e.preventDefault(); setGroup(real.map((x) => x.id)); setSel({ kind: 'unit', id: real[0].id }); keepPanel() }
        else if (key === 'c' && chosen().length && !window.getSelection()?.toString()) { e.preventDefault(); clip.current = structuredClone(copyOf(chosen())) }
        else if (key === 'v' && clip.current) { e.preventDefault(); paste(clip.current) }
        return
      }
      if (e.altKey) return
      if ((e.key === 'Delete' || e.key === 'Backspace') && (sel || group.length)) { e.preventDefault(); removeSelected(); return }
      if (e.key === 'Escape') { if (keysOpen) setKeysOpen(false); else if (panel) setPanel(null); else { setSel(null); setGroup([]) } return }
      // Lists and buttons keep their own keys
      if (t?.tagName === 'SELECT') return
      if (key === '+' || key === '=') zoomBy(1.2)
      else if (key === '-') zoomBy(1 / 1.2)
      else if (key === '0') fitView()
      else if (key === ' ' && t?.tagName !== 'BUTTON' && t?.tagName !== 'A') { e.preventDefault(); setSpace(true) }
      else if (u && e.key.startsWith('Arrow')) {
        e.preventDefault()
        const d = e.shiftKey ? 50 : 10, dx = key === 'arrowleft' ? -d : key === 'arrowright' ? d : 0, dy = key === 'arrowup' ? -d : key === 'arrowdown' ? d : 0
        const ids = chosen()
        update((f) => ({ ...f, units: shift(f.units, ids, dx, dy) }))
      }
    }
    const up = (e: KeyboardEvent) => { if (e.key === ' ') setSpace(false) }, off = () => setSpace(false)
    window.addEventListener('keydown', k); window.addEventListener('keyup', up); window.addEventListener('blur', off)
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('keyup', up); window.removeEventListener('blur', off) }
  })

  // The mouse wheel, or a pinch on a trackpad, zooms around the pointer
  useEffect(() => {
    const el = boxRef.current
    if (!el || sheet === OVERVIEW) return
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0015)), { x: e.clientX, y: e.clientY }) }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [zoomBy, sheet === OVERVIEW]) // eslint-disable-line react-hooks/exhaustive-deps

  // Moving the view: drag the background, or anything with the middle button or the space bar
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null), [panning, setPanning] = useState(false)
  function startPan(e: React.PointerEvent) {
    const bg = e.target === svgRef.current || !!(e.target as Element).getAttribute('data-bg')
    if (!(e.button === 1 || (e.button === 0 && (space || bg)))) return
    if (e.button === 0 && bg && !space) {
      keepPanel()
      if (e.shiftKey) {
        const p = toSvg(e)
        e.preventDefault(); e.stopPropagation()
        setFrame({ x0: p.x, y0: p.y, x: p.x, y: p.y }); svgRef.current!.setPointerCapture(e.pointerId)
        return
      }
      setSel(null); setGroup([])
    }
    // The press ends the typing in a field, as a click elsewhere would
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    e.preventDefault(); e.stopPropagation()
    const el = boxRef.current!
    pan.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop }
    setPanning(true)
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: React.PointerEvent) {
    if (pan.current) { const el = boxRef.current!, q = pan.current; el.scrollLeft = q.left - (e.clientX - q.x); el.scrollTop = q.top - (e.clientY - q.y); return }
    if (frame) { const p = toSvg(e); setFrame({ ...frame, x: p.x, y: p.y }); return }
    if (!drag) return
    const p = toSvg(e)
    if (drag.kind === 'move') {
      const x = Math.max(0, Math.min(MAX_W - TW, Math.round((p.x - drag.dx) / 10) * 10))
      const y = Math.max(0, Math.min(MAX_H - UH - 60, Math.round((p.y - drag.dy) / 10) * 10))
      // A press without a real move changes nothing
      const at = unitById[drag.id]
      if (!at || (at.x === x && at.y === y)) return
      setFs((f) => ({ ...f, units: group.length ? shift(f.units, group, x - at.x, y - at.y) : f.units.map((u) => (u.id === drag.id ? { ...u, x, y } : u)) }))
      if (!drag.moved) setDrag({ ...drag, moved: true })
    } else if (drag.kind === 'note') {
      const at: [number, number] = [Math.round((p.x - drag.dx) / 2) * 2, Math.round((p.y - drag.dy) / 2) * 2]
      setFs((f) => ({ ...f, streams: f.streams.map((s) => (s.id === drag.id && s.note && (s.note.at?.[0] !== at[0] || s.note.at?.[1] !== at[1]) ? { ...s, note: { ...s.note, at } } : s)) }))
    } else setDrag({ ...drag, x: p.x, y: p.y })
  }

  function onPointerUp(e: React.PointerEvent) {
    if (pan.current) { pan.current = null; setPanning(false); return }
    if (frame) {
      const [l, r0, t, b] = [Math.min(frame.x0, frame.x), Math.max(frame.x0, frame.x), Math.min(frame.y0, frame.y), Math.max(frame.y0, frame.y)]
      const ids = Array.from(new Set([...chosen(), ...real.filter((u) => u.x < r0 && u.x + widthOf(u) > l && u.y < b && u.y + UH > t).map((u) => u.id)]))
      setFrame(null); setGroup(ids.length > 1 ? ids : []); setSel(ids.length ? { kind: 'unit', id: ids[0] } : null)
      return
    }
    if (drag?.kind === 'connect') {
      const p = toSvg(e)
      const hit = unitAt(p.x, p.y)
      const target = hit && hit.type !== 'feed' ? hit : undefined
      if (!(hit && hit.type === 'feed') && (!target || target.id !== drag.unit)) {
        const src = unitById[drag.unit]
        const label = UNIT_TYPES[src.type].outlets[drag.port]
        const s: Stream = { id: newId('s'), name: label, from: { unit: drag.unit, port: drag.port }, to: target ? target.id : null }
        // Dropped on a connection point of a unit that has several: that one is used
        const pts = target ? inletsOf(target) : [], on = pts.length > 1 ? pts.find((q) => Math.hypot(q.x - p.x, q.y - p.y) <= 9) : undefined
        if (on && new Set(pts.map((q) => q.y)).size > 1) s.inlet = on.n
        update((f) => ({ ...f, streams: [...f.streams.filter((x) => !(x.from?.unit === drag.unit && x.from.port === drag.port)), s] }))
        selStreamId(s.id)
      }
    }
    setDrag(null)
  }

  const selUnit = sel?.kind === 'unit' ? unitById[sel.id] : undefined
  const selStream = sel?.kind === 'stream' ? fs.streams.find((s) => s.id === sel.id) : undefined
  const closure = fs.components.map((c) => ({ c, inn: result.totals.inMass[c] ?? 0, out: result.totals.outMass[c] ?? 0 }))
  const balanced = result.converged && closure.every((x) => Math.abs(x.inn - x.out) <= 1e-6 * Math.max(1, x.inn)) &&
    Math.abs(result.totals.inFlow - result.totals.outFlow) <= 1e-6 * Math.max(1, result.totals.inFlow)

  const upgraded = useMemo(() => (comparing ? upgradeFlowsheet(fs, phases) : null), [comparing, fs, phases])
  // A blank sheet has nothing to compare, so it starts with the new method
  useEffect(() => { if (!v2 && fs.streams.length === 0 && fs.units.length === 0) setFs((f) => ({ ...f, calc: 2 })) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  function excel() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(workbook(doc, result, name, toolVersion('mass-balance')))
    a.download = `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'mass-balance'}.xlsx`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  /** Prints the whole plant and then, when there are sheets, the overview and every sheet. */
  async function pdf() {
    const root = document.querySelector<HTMLElement>('[data-hc-root]')
    if (!root || !doc.units.length) { file.setNotice('Add units first, then make the report.'); return }
    const w = window.open('', '_blank')
    if (!w) { file.setNotice('The browser blocked the report window. Allow pop-ups for this site.'); return }
    w.document.write('<p style="font:14px Arial;margin:40px">Preparing the report…</p>')
    const back = sheet, pics: { title: string; html: string; view: number[] }[] = []
    setSel(null); setGroup([]); setPanel(null)
    for (const p of [{ id: WHOLE, name: 'Whole plant' }, ...(sheets.length ? [{ id: OVERVIEW, name: 'Overview' }, ...sheets.filter((q) => counts[q.id])] : [])]) {
      setSheet(p.id)
      // After the sheet is drawn and the selection is gone from it
      await new Promise((ok) => setTimeout(ok, 120))
      const svg = root.querySelector<SVGSVGElement>(p.id === OVERVIEW ? 'svg[data-overview]' : 'svg[aria-label="Flowsheet canvas"]'), u = sheetView(doc, p.id).fs.units
      if (!svg) continue
      const box = Array.from(svg.querySelectorAll('[data-note] rect')).map((r) => ['x', 'y', 'width', 'height'].map((k) => Number(r.getAttribute(k)))), x0 = Math.min(...u.map((q) => q.x), ...box.map((b) => b[0])) - 20, y0 = Math.min(...u.map((q) => q.y - 20), ...box.map((b) => b[1])) - 20
      pics.push({ title: p.name, html: picture(svg, root), view: p.id === OVERVIEW ? svg.getAttribute('viewBox')!.split(' ').map(Number) : [x0, y0, Math.max(...u.map((q) => q.x + widthOf(q)), ...box.map((b) => b[0] + b[2])) + 40 - x0, Math.max(...u.map((q) => q.y + UH + 60), ...box.map((b) => b[1] + b[3])) + 20 - y0] })
    }
    setSheet(back)
    printReport({ w, fs: doc, result, name, version: toolVersion('mass-balance'), fmt, pics })
  }

  // Room to scroll to the right and below, also when zoomed out
  const view = boxRef.current
  const ox = Math.min(0, ...vs.units.map((u) => u.x - 60)) // tags of other sheets can stand left of the first unit
  const area = {
    w: Math.round(Math.max(CANVAS_W, ...vs.units.map((u) => u.x + TW + 500), (view?.clientWidth ?? 0) / zoom + (vs.units.length ? Math.min(...vs.units.map((u) => u.x)) : 0)) - ox),
    h: Math.round(Math.max(CANVAS_H, ...vs.units.map((u) => u.y + UH + 400), (view?.clientHeight ?? 0) / zoom + (vs.units.length ? Math.min(...vs.units.map((u) => u.y)) : 0))),
  }
  const counts = useMemo(() => { const c: Record<string, number> = {}; for (const u of doc.units) if (u.sheet) c[u.sheet] = (c[u.sheet] ?? 0) + 1; return c }, [doc.units])
  const allChecks = useMemo((): typeof result.checks => (result.checks && [...doc.units.filter((u) => u.aims && isLeachTank(u)).flatMap((u) => { const st = aimStates(doc, result, u); return AIM_KINDS.flatMap((k) => (st[k] && !st[k]!.ok ? [{ unit: u.id, kind: 'check' as const, text: `${u.name}: ${{ solids: 'the solids at the start', ion: 'total chloride or sulfate', acid: 'the free acid', ox: 'the H2O2' }[k]} cannot be held. ${st[k]!.text ?? ''}` }] : [])) }), ...offGoal(doc, result).map(({ u, s, gl, now }) => ({ unit: u.id, kind: 'check' as const, adjust: true, text: `${u.name}: ${s.name} ${now < -1e-6 ? 'has alkali left over' : `is at ${num(now)} g/L free acid`}, the target is ${num(gl)} g/L.` })), ...result.checks]), [doc, result])
  const here = onSheet && only, checks = here ? allChecks?.filter((c) => !c.unit || doc.units.find((u) => u.id === c.unit)?.sheet === sheet) : allChecks
  const canUndo = hist.current.past.length > 0, canRedo = hist.current.future.length > 0
  const tool = 'h-7 rounded-md px-1.5 hover:bg-white/10 disabled:opacity-35 disabled:hover:bg-transparent'

  return (
    <div data-hc-root className={`flex h-screen flex-col bg-[#0b1220] text-slate-200 ${settings.theme === 'light' ? 'hc-light' : ''}`}>
      <AppBar doc={file} tool="mass-balance" name={name} onName={setName} extra={[{ label: 'Make a PFD from this flowsheet', run: () => { void makePfd() } }, ...(v2 ? [{ label: 'Export to Excel', run: excel }, { label: 'Print or save as PDF', run: () => { void pdf() } }] : [])]}>
        <HowTo slug="mass-balance" small />
        <span className={`mr-1 hidden shrink-0 text-xs md:inline ${fs.streams.length === 0 ? 'text-slate-400' : balanced && !result.assumed?.length ? 'text-[#93D419]' : 'text-amber-300'}`} title={balanced ? `${result.iterations} iterations` : undefined}>
          {fs.streams.length === 0 ? 'No streams yet' : !balanced ? 'Balance not closed' : result.assumed?.length ? `Closes, ${result.assumed.length} unit${result.assumed.length === 1 ? '' : 's'} on starting values` : 'Balance closes'}
        </span>
        <button type="button" title="Create a PFD from this flowsheet, with a stream table linked to this mass balance" onClick={() => { void makePfd() }} className="hidden h-8 shrink-0 rounded-md px-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 lg:block">Make PFD</button>
        <button type="button" onClick={() => { setSel(null); openPanel('project') }} className="h-8 shrink-0 rounded-md px-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10">Project settings</button>
      </AppBar>

      {!v2 && fs.streams.length > 0 && (
        <div role="status" className="flex flex-wrap items-center gap-2 border-b border-[#1f2b45] bg-[#1a2744] px-4 py-2 text-xs text-slate-200">
          <span className="mr-1">This flowsheet uses the first calculation method. The new one keeps aqueous, organic, solids and gas apart, with acid use, % solids, heat and reports.</span>
          <button type="button" onClick={() => setComparing(true)} className="rounded-md border border-slate-400/50 px-2.5 py-1 font-semibold hover:bg-white/10">Compare the figures</button>
        </div>
      )}
      {comparing && upgraded && <Compare streams={fs.streams} components={fs.components} before={result} after={solveBalance(upgraded)} fmt={fmt} onClose={() => setComparing(false)} onSwitch={() => { update(() => upgraded); setComparing(false) }} />}

      <div className={`grid min-h-0 flex-1 grid-cols-1 ${panel && side.docked ? 'lg:grid-cols-[250px_minmax(0,1fr)_var(--side)]' : 'lg:grid-cols-[250px_1fr]'}`} style={{ '--side': `${side.w}px` } as React.CSSProperties}>
        {/* Palette */}
        <EquipmentPalette onAdd={addUnit} onCircuit={v2 ? () => setCircuit(true) : undefined} />

        {/* Canvas + table */}
        <section className="flex min-h-0 min-w-0 flex-col">
          {sheet === OVERVIEW ? <div className="min-h-0 flex-1 overflow-auto p-2"><Overview fs={doc} streams={result.streams} phases={phases} amount={amount} onOpen={(id, stream) => { openSheet(id); if (stream) selStreamId(stream) }} /></div> : <div ref={boxRef} className="relative min-h-0 flex-1 overflow-auto" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }} onClick={(e) => { if (e.target === e.currentTarget) setSel(null) }}>
            <div className="sticky left-3 top-3 z-10 float-left flex w-fit items-center gap-1 rounded-lg border border-[#1f2b45] bg-[#111c33]/95 p-1 text-xs">
              <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => step('past')} className={tool}><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg></button>
              <button type="button" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={() => step('future')} className={tool}><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" /></svg></button>
              <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[#1f2b45]" />
              <button type="button" aria-label="Zoom out" title="Zoom out (−)" onClick={() => zoomBy(1 / 1.2)} className="h-7 w-7 rounded-md hover:bg-white/10">−</button>
              <button type="button" title="Show at 100%" aria-label={`Zoom ${Math.round(zoom * 100)}%, show at 100%`} onClick={() => zoomBy(1 / zoom)} className="h-7 w-11 rounded-md text-center font-mono text-slate-400 hover:bg-white/10">{Math.round(zoom * 100)}%</button>
              <button type="button" aria-label="Zoom in" title="Zoom in (+)" onClick={() => zoomBy(1.2)} className="h-7 w-7 rounded-md hover:bg-white/10">+</button>
              <button type="button" title="Show the whole flowsheet (0)" onClick={fitView} className="h-7 rounded-md px-2 hover:bg-white/10">Fit</button>
              <button type="button" aria-pressed={pictures} title="Show equipment as pictures or as boxes" onClick={() => showPictures(!pictures)} className={`h-7 rounded-md px-2 hover:bg-white/10 ${pictures ? 'text-[#93D419]' : 'text-slate-400'}`}>Pictures</button>
              <button type="button" aria-expanded={keysOpen} onClick={() => setKeysOpen(!keysOpen)} className={`h-7 rounded-md px-2 hover:bg-white/10 ${keysOpen ? 'text-white' : 'text-slate-400'}`}>Shortcuts</button>
              {keysOpen && (
                <div role="dialog" aria-label="Shortcuts" className="absolute left-0 top-11 w-[300px] rounded-lg border border-[#2a3a5c] bg-[#0f1a2e] p-3 shadow-2xl shadow-black/50">
                  <dl className="grid grid-cols-[112px_1fr] gap-x-3 gap-y-1.5 text-xs">
                    {SHORTCUTS.map(([k, v]) => <Fragment key={k}><dt className="font-semibold text-slate-200">{k}</dt><dd className="text-slate-400">{v}</dd></Fragment>)}
                  </dl>
                </div>
              )}
              {group.length > 1 && <button type="button" onClick={(e) => openPanel('group')} className="h-7 rounded-md bg-[#93D419] px-2 font-bold text-[#0b1220] hover:brightness-110">Move {group.length} units to a sheet…</button>}
              {(Object.keys(PHASES) as Phase[]).filter((p) => vs.streams.some((x) => phases[x.id] === p)).map((p) => (
                <span key={p} className="flex items-center gap-1.5 px-1.5 text-slate-400"><svg aria-hidden="true" width="16" height="4"><path d="M0 2H16" style={{ stroke: PHASES[p].css }} strokeWidth="3" strokeDasharray={p === 'gas' ? '6 4' : undefined} /></svg>{PHASES[p].label}</span>
              ))}
            </div>
            <svg
              ref={svgRef}
              width={area.w * zoom}
              height={area.h * zoom}
              viewBox={`${ox} 0 ${area.w} ${area.h}`}
              className={`block select-none touch-none ${panning ? 'cursor-grabbing' : space ? 'cursor-grab [&_*]:!cursor-grab' : ''}`}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerDownCapture={startPan}
              onMouseDown={(e) => { if (e.button === 1) e.preventDefault() }}
              onPointerCancel={() => { pan.current = null; setPanning(false); setDrag(null); setFrame(null) }}
              // Pressing a unit hands the pointer to the canvas, so its double click arrives here
              onDoubleClick={(e) => { if (sel) openPanel() }}
              onContextMenu={(e) => { e.preventDefault(); setSel(null); openPanel('project') }}
              role="img"
              aria-label="Flowsheet canvas"
            >
              <defs dangerouslySetInnerHTML={{ __html: UNIT_ICON_DEFS }} />
              <defs>
                <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#243352" /></pattern>
                {(Object.keys(PHASES) as Phase[]).map((p) => <marker key={p} id={`arr-${p}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" style={{ fill: PHASES[p].css }} /></marker>)}
                <marker id="arrs" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#fff" /></marker>
              </defs>
              <rect data-bg="1" x={ox} width={area.w} height={area.h} fill={settings.gridDots ? 'url(#dots)' : 'transparent'} />

              {full && <text x={60} y={30} fill="#fbbf24" fontSize="13">This flowsheet is full: {MAX_UNITS} units. Delete one to add another.</text>}
              {real.length === 0 && (
                <text x={60} y={80} fill={C.mut} fontSize="15">{onSheet ? 'Add a unit from the left, or select units on another sheet and move them here.' : 'Add a unit from the left to start your flowsheet.'}</text>
              )}

              {/* Streams */}
              {/* Lines first, then their numbers and names, so that no line runs over a number */}
              {(['line', 'label'] as const).flatMap((part) => vs.streams.map((s) => {
                const i = no[s.id]
                const path = lines.paths[s.id]
                if (!path) return null
                const on = sel?.kind === 'stream' && sel.id === s.id
                const ph = phases[s.id], [a, b] = lines.ends[s.id], spot = lines.spots[s.id]
                const res = result.streams[s.id]
                const full = s.name + (res && (res.flow > 0 || res.ph) ? ` · ${result.converged || !v2 ? amount([res]) : '—'}` : '')
                const room = on ? 400 : spot.room - 34, r = i > 98 ? 12 : 9
                return (
                  <g
                    key={part + s.id}
                    onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); selStreamId(s.id) }}
                    onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); selStreamId(s.id); openPanel() }}
                    onDoubleClick={(e) => { selStreamId(s.id); openPanel() }}
                    className="cursor-pointer"
                    {...(part === 'line' ? { 'data-stream': s.id } : {})}
                  >
                    <title>{`${i + 1}. ${full} · ${PHASES[ph].label}`}</title>
                    {part === 'line' ? <>
                    <path d={lines.d[s.id]} stroke="transparent" strokeWidth="12" fill="none" />
                    <path d={lines.d[s.id]} {...(on ? { stroke: '#fff' } : { style: { stroke: PHASES[ph].css } })} strokeWidth={on ? 2.8 : 2} fill="none" markerEnd={`url(#${on ? 'arrs' : `arr-${ph}`})`} strokeDasharray={ph === 'gas' ? '7 4' : undefined} />
                    {!s.from && <circle cx={a.x} cy={a.y} r="4" style={{ fill: PHASES[ph].css }} />}
                    {!s.to && <circle cx={b.x} cy={b.y} r="4" fill="none" style={{ stroke: PHASES[ph].css }} strokeWidth="2" />}
                    </> : <>
                    {spot.room >= 24 && <>
                      <rect x={spot.x + 17 - r} y={spot.y - 8} width={2 * r} height="16" rx="8" fill={C.bg} {...(on ? { stroke: '#fff' } : { style: { stroke: PHASES[ph].css } })} strokeWidth="1.5" />
                      <text x={spot.x + 17} y={spot.y + 3.5} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">{i + 1}</text>
                    </>}
                    {room >= 40 && <text x={spot.x + 20 + r} y={spot.y - 6} fill={on ? '#fff' : C.mut} fontSize="11" fontFamily="ui-monospace, monospace">{full.length * 6.6 <= room ? full : fit(s.name, room)}</text>}
                    </>}
                  </g>
                )
              }))}

              {/* Units */}
              {vs.units.map((u) => {
                const link = links[u.id]
                if (link) {
                  const far = sheets.find((q) => q.id === link.sheet)?.name ?? '', css = PHASES[phases[link.stream]].css, y = u.y + 14, h = UH - 28
                  return (
                    <g key={u.id} data-link={link.dir} role="button" aria-label={`${u.name}, ${link.dir === 'in' ? 'from' : 'to'} ${far}`} className="cursor-pointer" onPointerDown={(e) => { if (e.button === 0) e.stopPropagation() }} onClick={() => showUnit(link.unit, false)} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation() }}>
                      <title>{`${u.name}: ${link.dir === 'in' ? 'comes from' : 'goes on to'} ${far}. Click to open that sheet.`}</title>
                      <path d={`M${u.x} ${y}H${u.x + TW - 18}L${u.x + TW} ${y + h / 2}L${u.x + TW - 18} ${y + h}H${u.x}z`} fill={C.panel} style={{ stroke: css }} strokeWidth="1.5" strokeDasharray="5 3" />
                      <text x={u.x + 10} y={y + 18} fill="#fff" fontSize="11.5" fontWeight="600">{u.name.length > 23 ? u.name.slice(0, 22) + '…' : u.name}</text>
                      <text x={u.x + 10} y={y + 33} fill={C.mut} fontSize="10.5">{`${link.dir === 'in' ? 'from' : 'to'} ${far.length > 20 ? far.slice(0, 19) + '…' : far}`}</text>
                    </g>
                  )
                }
                const spec = UNIT_TYPES[u.type]
                const on = (sel?.kind === 'unit' && sel.id === u.id) || group.includes(u.id), open = !!result.assumed?.includes(u.id)
                const tag = isTag(u), icon = pictures && !tag ? unitIcon(u.type, u.equip) : undefined
                const small = pictures && tag ? unitIcon(u.type, productEquip(fs, u)) : undefined
                const shape = `M${u.x + 7} ${u.y + 7}H${u.x + TW - 18}L${u.x + TW} ${u.y + UH / 2}L${u.x + TW - 18} ${u.y + UH - 7}H${u.x + 7}Q${u.x} ${u.y + UH - 7} ${u.x} ${u.y + UH - 14}V${u.y + 14}Q${u.x} ${u.y + 7} ${u.x + 7} ${u.y + 7}Z`
                return (
                  <g key={u.id}>
                    <g
                      className="cursor-grab"
                      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setDrag(null); if (group.length > 1 && group.includes(u.id)) { openPanel('group'); return } setGroup([]); setSel({ kind: 'unit', id: u.id }); openPanel() }}
                      onDoubleClick={(e) => { setSel({ kind: 'unit', id: u.id }); openPanel() }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return
                        e.stopPropagation()
                        const p = toSvg(e)
                        if (e.shiftKey) {
                          const now = chosen(), next = now.includes(u.id) ? now.filter((x) => x !== u.id) : [...now, u.id]
                          setGroup(next.length > 1 ? next : []); setSel(next.length ? { kind: 'unit', id: next[next.length - 1] } : null); keepPanel()
                          return
                        }
                        if (!group.includes(u.id)) setGroup([])
                        setSel({ kind: 'unit', id: u.id })
                        dragNo.current++
                        setDrag({ kind: 'move', id: u.id, dx: p.x - u.x, dy: p.y - u.y, moved: false })
                        ;(e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId)
                      }}
                    >
                      {tag ? (
                        <>
                          <path d={shape} fill={C.panel} />
                          {small && <path d={`M${u.x + 7} ${u.y + 7}H${u.x + 60}V${u.y + UH - 7}H${u.x + 7}Q${u.x} ${u.y + UH - 7} ${u.x} ${u.y + UH - 14}V${u.y + 14}Q${u.x} ${u.y + 7} ${u.x + 7} ${u.y + 7}Z`} style={{ fill: `var(--io-${u.type}-tint)` }} />}
                          <path d={shape} fill="none" {...(on ? { stroke: '#fff' } : { style: { stroke: `var(--io-${u.type})` } })} strokeWidth={on ? 2.5 : 1.5} strokeLinejoin="round" />
                          {small && <g transform={`translate(${u.x + 3} ${u.y + UH / 2 - 22}) scale(0.34)`} dangerouslySetInnerHTML={{ __html: small }} />}
                          {(() => {
                            const x = u.x + (small ? 65 : 14), names = twoLines(u.name, small ? 16 : 23), top = u.y + UH / 2 - (names.length > 1 ? 10 : 3)
                            const flow = u.type === 'feed' ? u.feed?.flow ?? 0 : fs.streams.filter((q) => q.to === u.id).reduce((t, q) => t + (result.streams[q.id]?.flow ?? 0), 0)
                            return <>
                              {names.map((n, k) => <text key={k} x={x} y={top + k * 13} fill="#fff" fontSize="12" fontWeight="600">{n}</text>)}
                              <text x={x} y={top + names.length * 13 + 2} style={{ fill: `var(--io-${u.type})` }} fontWeight="600" fontSize="10.5" fontFamily="ui-monospace, monospace">{v2 && !result.converged && u.type === 'product' ? '—' : v2 && u.feed?.solids && !fs.streams.some((q) => q.from?.unit === u.id) ? (u.feed.solids < 0.1 ? `${num(u.feed.solids * 1000)} kg/h` : `${num(u.feed.solids)} t/h`) : v2 ? amount(fs.streams.filter((q) => (u.type === 'feed' ? q.from?.unit === u.id : q.to === u.id)).flatMap((q) => result.streams[q.id] ?? [])) : `${num(U.flowOut(flow))} ${U.flowUnit}`} {u.type === 'feed' ? 'in' : 'out'}</text>
                              <title>{u.name}</title>
                            </>
                          })()}
                        </>
                      ) : icon ? (
                        <>
                          {/* Grab area and selection; the picture reaches a little above and below the ports */}
                          <rect x={u.x} y={u.y - 30} width={UW} height={UH + 84} rx="10" fill={on ? '#93D419' : 'transparent'} fillOpacity={on ? 0.08 : 1} stroke={on ? C.lime : 'none'} strokeWidth="1.5" strokeDasharray="5 4" />
                          {/* Pipes of the added connection points, behind the picture so that they meet its body */}
                          {!!u.inlets?.length && inletsOf(u).filter((q) => q.n >= EXTRA_INLET && !q.own).map((q) => <g key={q.n} data-inlet={q.n} stroke="#27323f" strokeWidth="1.1" fill="#c3ccd5"><rect x={q.x + 2} y={q.y - 3} width={u.equip?.startsWith('ms_') || (!u.equip && u.type.startsWith('sx_')) ? 22 : Math.max(4, u.x + UW / 2 - q.x - 2)} height="6" /><rect x={q.x} y={q.y - 5.5} width="3" height="11" rx="0.8" /></g>)}
                          <g transform={`translate(${u.x + UW / 2 - 80 * ICON_K} ${u.y + UH / 2 - 68 * ICON_K}) scale(${ICON_K})`} dangerouslySetInnerHTML={{ __html: icon }} />
                        </>
                      ) : (
                        <>
                          <rect x={u.x} y={u.y} width={UW} height={UH} rx="9" fill={C.panel} stroke={on ? '#fff' : spec.color} strokeWidth={on ? 2.5 : 1.5} />
                          <rect x={u.x} y={u.y} width="5" height={UH} rx="2" fill={spec.color} />
                        </>
                      )}
                      {!tag && <>
                      <text x={u.x + UW / 2} y={u.y + (icon ? UH + 31 : UH / 2 - 4)} textAnchor="middle" fill="#fff" fontSize="13" fontWeight="600">{u.name.length > 18 ? u.name.slice(0, 17) + '…' : u.name}</text>
                      <text x={u.x + UW / 2} y={u.y + (icon ? UH + 46 : UH / 2 + 13)} textAnchor="middle" fill={C.mut} fontSize="10.5" fontFamily="ui-monospace, monospace">{fit(v2 && /^sx_/.test(u.type) && (u.par?.n ?? 1) > 1 ? `${u.par!.n} stages` : equipmentLabel(u), UW - 16)}</text>
                      </>}
                    </g>
                    {open && <g data-open className="pointer-events-none"><title>Some settings are still starting values</title><circle cx={u.x + UW - 10} cy={u.y - 20} r="8" fill="#b45309" /><text x={u.x + UW - 10} y={u.y - 16} textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: '#fdfdfd' }}>!</text></g>}
                    {/* A stream to a placed point runs over the picture, so that its end can be seen */}
                    {!!u.inlets?.length && inletsOf(u).filter((q) => q.own).flatMap((q) => fs.streams.filter((s) => s.to === u.id && s.inlet === q.n).map((s) => {
                      const ed = drawn(u) ?? [20, 140], x = onIcon(u, [q.side === 'right' ? ed[1] : ed[0], 0]).x
                      return <path key={s.id} data-placed={q.side} d={q.side === 'top' ? `M${q.x} ${u.y - 28}V${q.y}` : `M${q.side === 'right' ? x + 4 : x - 4} ${q.y}H${q.x}`} style={{ stroke: PHASES[phases[s.id]].css }} strokeWidth="2" fill="none" markerEnd={`url(#arr-${phases[s.id]})`} className="pointer-events-none" />
                    }))}
                    {!!u.inlets?.length && inletsOf(u).filter((q) => q.n >= EXTRA_INLET && !fs.streams.some((s) => s.to === u.id && s.inlet === q.n)).map((q) => <circle key={q.n} cx={q.x} cy={q.y} r="4" fill={C.bg} stroke={C.mut} strokeWidth="1.5" className="pointer-events-none"><title>Free connection point</title></circle>)}
                    {spec.outlets.map((label, i) => {
                      const p = outAt(u, i)
                      const used = fs.streams.find((s) => s.from?.unit === u.id && s.from.port === i)
                      return (
                        <g
                          key={i}
                          className="cursor-crosshair"
                          onPointerDown={(e) => {
                            if (e.button !== 0) return
                            e.stopPropagation()
                            const q = toSvg(e)
                            setDrag({ kind: 'connect', unit: u.id, port: i, x: q.x, y: q.y })
                            ;(e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId)
                          }}
                        >
                          <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
                          <circle cx={p.x} cy={p.y} r="5" {...(used ? { style: { fill: PHASES[phases[used.id]].css, stroke: PHASES[phases[used.id]].css } } : { fill: C.bg, stroke: C.lime })} strokeWidth="2" />
                          <title>{`${label}: drag to a unit`}</title>
                        </g>
                      )
                    })}
                  </g>
                )
              })}

              {/* Figures next to the lines */}
              {notes.map((n) => {
                // A thin line leads to the number of the stream once the box stands away from it; it runs under the boxes
                const px = n.spot.x + 17, py = n.spot.y, ex = Math.max(n.x, Math.min(px, n.x + n.w)), ey = Math.max(n.y, Math.min(py, n.y + n.h)), gap = Math.hypot(ex - px, ey - py)
                return gap > 26 && <path key={`lead${n.id}`} d={`M${px + ((ex - px) * 9) / gap} ${py + ((ey - py) * 9) / gap}L${ex} ${ey}`} style={{ stroke: PHASES[phases[n.id]].css }} strokeWidth="1" strokeDasharray="3 3" fill="none" pointerEvents="none" />
              })}
              {notes.map((n) => {
                const css = PHASES[phases[n.id]].css, on = sel?.kind === 'stream' && sel.id === n.id
                return (
                  <g key={`note${n.id}`} data-note={n.id} role="group" aria-label={`Figures of ${n.name}`} className="cursor-move"
                    onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); const p = toSvg(e); dragNo.current++; selStreamId(n.id); setDrag({ kind: 'note', id: n.id, dx: p.x - (n.x - n.spot.x), dy: p.y - (n.y - n.spot.y) }) }}
                    onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setDrag(null); selStreamId(n.id); openPanel() }}
                    onDoubleClick={() => { selStreamId(n.id); openPanel() }}>
                    <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="7" fill={C.panel} stroke={on ? '#fff' : C.line} strokeWidth={on ? 1.6 : 1} />
                    <path d={`M${n.x} ${n.y + HEAD}v${7 - HEAD}q0 -7 7 -7h${n.w - 14}q7 0 7 7v${HEAD - 7}z`} style={{ fill: css }} />
                    <text x={n.x + 8} y={n.y + 14} fill={C.bg} fontSize="11" fontWeight="700">{`${no[n.id] + 1}  ${n.name.length > 26 ? `${n.name.slice(0, 25)}…` : n.name}`}</text>
                    {n.rows.map(([a, b], i) => (
                      <g key={i} fontSize="10.5" fontFamily="ui-monospace, monospace">
                        <text x={n.x + 8} y={n.y + HEAD + 15 + i * 14.5} fill={b ? C.mut : '#fff'}>{a}</text>
                        {b && <text x={n.x + n.w - 8} y={n.y + HEAD + 15 + i * 14.5} textAnchor="end" fill="#fff" fontWeight="600">{b}</text>}
                      </g>
                    ))}
                  </g>
                )
              })}

              {frame && <rect data-frame x={Math.min(frame.x0, frame.x)} y={Math.min(frame.y0, frame.y)} width={Math.abs(frame.x - frame.x0)} height={Math.abs(frame.y - frame.y0)} fill="#38bdf8" fillOpacity="0.1" stroke="#38bdf8" strokeDasharray="5 4" />}
              {drag?.kind === 'connect' && unitById[drag.unit] && (() => {
                const p = outAt(unitById[drag.unit], drag.port)
                return <>
                  {fs.units.filter((u) => u.type !== 'feed' && u.id !== drag.unit).flatMap((u) => inletsOf(u).map((q, k) => <circle key={u.id + k} cx={q.x} cy={q.y} r="5" fill={C.bg} stroke={C.lime} strokeWidth="2" />))}
                  <path d={`M${p.x} ${p.y}L${drag.x} ${drag.y}`} stroke="#fff" strokeDasharray="4 3" strokeWidth="1.5" />
                </>
              })()}
            </svg>
          </div>}

          <SheetBar sheets={sheets} active={sheet} counts={counts} full={sheets.length >= MAX_PLANT_SHEETS} editing={naming} onEditing={setNaming} onOpen={openSheet} onAdd={newSheet}
            onRename={(id, t) => { if (t.trim()) setDoc((d) => (d.sheets?.some((q) => q.id === id && q.name !== t.trim()) ? { ...d, sheets: d.sheets.map((q) => (q.id === id ? { ...q, name: t.trim() } : q)) } : d)) }}
            onPlace={(id, k) => setDoc((d) => { const l = [...(d.sheets ?? [])], i = l.findIndex((q) => q.id === id); if (i < 0) return d; const [q] = l.splice(i, 1); l.splice(k, 0, q); return { ...d, sheets: l } })}
            onRemove={(id) => { const i = sheets.findIndex((q) => q.id === id); setDoc((d) => removeSheet(d, id)); if (sheet === id) openSheet(sheets.length <= 2 ? WHOLE : sheets[i ? i - 1 : 1].id) }} />

          {/* Bottom panel */}
          <div className="h-60 shrink-0 overflow-auto border-t border-[#1f2b45] px-4 py-3" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }}>
            <div className="mb-2 flex gap-5 text-[13px]">
              {(v2 ? (['table', 'loops', 'warn'] as const) : (['table', 'warn'] as const)).map((t) => (
                <button key={t} type="button" onClick={() => setTab(t)} className={`pb-1.5 ${tab === t ? 'border-b-2 border-[#93D419] font-semibold text-white' : 'text-slate-400'}`}>
                  {t === 'table' ? 'Stream table' : t === 'loops' ? `Recycles (${recycles.length})` : checks ? `Checks (${checks.length})` : `Warnings (${result.warnings.length})`}
                </button>
              ))}
              {v2 && result.converged && <Utilities t={result.phases} num={fmt.num} />}
              {onSheet && tab !== 'loops' && <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs text-slate-300"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} className="accent-[#93D419]" />This sheet only</label>}
            </div>
            {tab === 'loops' && v2 ? (
              <Recycles list={recycles} fs={fs} result={result} fmt={fmt} full={fs.units.length + 2 > MAX_UNITS} nameOf={(uid) => unitById[uid]?.name} onOpen={(e, sid) => { pickStream(sid); openPanel() }} onTank={(sid) => intoStream(sid, 'storage_tank')} onBleed={(sid) => intoStream(sid, 'splitter')} />
            ) : tab === 'table' ? (
              v2 ? <PhaseTable only={here ? vs.streams.map((s) => s.id) : undefined} fs={fs} result={result} phases={phases} dens={dens} fmt={fmt} selected={sel?.kind === 'stream' ? sel.id : undefined} onSelect={pickStream} onOpen={(e, sid) => { pickStream(sid); openPanel() }} nameOf={(uid) => unitById[uid]?.name} />
              : <table className="w-full border-collapse font-mono text-xs">
                <thead>
                  <tr className="text-left text-slate-500">
                    <th className="w-8 px-2 py-1.5 font-semibold">#</th>
                    <th className="px-2 py-1.5 font-semibold">Stream</th>
                    <th className="px-2 py-1.5 font-semibold">From → To</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Flow {U.flowUnit}</th>
                    {fs.components.map((c) => (
                      <th key={c} className="px-2 py-1.5 text-right font-semibold">{c} g/L · {U.massUnit}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fs.streams.map((s, i) => {
                    const r = result.streams[s.id]
                    const on = sel?.kind === 'stream' && sel.id === s.id
                    return (
                      <tr key={s.id} onClick={() => selStreamId(s.id)} onContextMenu={(e) => { e.preventDefault(); selStreamId(s.id); openPanel() }} onDoubleClick={(e) => { selStreamId(s.id); openPanel() }} className={`cursor-pointer border-t border-[#1f2b45] ${on ? 'bg-white/5' : 'hover:bg-white/[.03]'}`}>
                        <td className="px-2 py-1.5 text-slate-400">{i + 1}</td>
                        <td className="px-2 py-1.5 text-white"><span title={PHASES[phases[s.id]].label} className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-[-1px]" style={{ background: PHASES[phases[s.id]].css }} />{s.name}</td>
                        <td className="px-2 py-1.5 text-slate-400">{s.from ? unitById[s.from.unit]?.name : 'Feed'} → {s.to ? unitById[s.to]?.name : 'Product'}</td>
                        <td className="px-2 py-1.5 text-right">{num(U.flowOut(r?.flow ?? 0))}</td>
                        {fs.components.map((c) => (
                          <td key={c} className="px-2 py-1.5 text-right">{r && r.flow > 0 ? num(concOf(r, c)) : '—'} · {num(U.massOut(r?.mass[c] ?? 0))}</td>
                        ))}
                      </tr>
                    )
                  })}
                  {fs.streams.length > 0 && (
                    <tr className="border-t-2 border-[#1f2b45] text-slate-300">
                      <td className="px-2 py-1.5 font-semibold" colSpan={3}>Feeds in / products out</td>
                      <td className="px-2 py-1.5 text-right">{num(U.flowOut(result.totals.inFlow))} / {num(U.flowOut(result.totals.outFlow))}</td>
                      {closure.map((x) => (
                        <td key={x.c} className="px-2 py-1.5 text-right">{num(U.massOut(x.inn))} / {num(U.massOut(x.out))} {U.massUnit}</td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            ) : checks ? (
              <Checks list={checks} full={full} onOpen={showUnit} onOutputs={addOutputs} onAdjust={() => { const q = adjust(); if (q.missed.length) file.setNotice(q.missed[0].text) }} />
            ) : result.warnings.length === 0 ? (
              <p className="text-sm text-slate-400">No warnings. Every outlet is connected and the loops converge.</p>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{result.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
            )}
          </div>
        </section>
        {panel && (
        <aside
          aria-label={panel.kind === 'project' ? 'Project settings' : panel.kind === 'group' ? 'Selected units' : 'Properties'}
          className={`fixed z-50 flex w-[var(--side)] max-w-full flex-col bg-[#0f1a2e] ${side.docked ? 'inset-y-0 right-0 border-l border-[#1f2b45] lg:relative lg:z-auto lg:min-h-0 lg:w-auto' : 'rounded-xl border border-[#2a3a5c] shadow-2xl shadow-black/50'}`}
          style={side.docked ? undefined : { left: side.x, top: side.y, maxHeight: `min(780px, calc(100vh - ${side.y + 12}px))` }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div {...side.edgeGrip} role="separator" aria-orientation="vertical" aria-label="Width of the panel" aria-valuenow={side.w} tabIndex={0} title="Drag to change the width. Double-click for the usual width." className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize touch-none hover:bg-[#93D419]/50 focus-visible:bg-[#93D419]/50 focus-visible:outline-none" />
          <div {...side.grip} title="Drag to move. Drop it at the right edge to dock it." className={`flex h-11 shrink-0 touch-none select-none items-center gap-1 border-b border-[#1f2b45] pl-4 pr-2 ${side.moving ? 'cursor-grabbing' : 'cursor-grab'}`}>
            <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-white">{panel.kind === 'project' ? 'Project settings' : panel.kind === 'group' ? `${group.length} units selected` : selUnit?.name ?? selStream?.name ?? 'Properties'}</h2>
            <button type="button" onClick={side.toggle} aria-label={side.docked ? 'Float the panel' : 'Dock the panel to the right'} title={side.docked ? 'Float' : 'Dock to the right'} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">{side.docked ? <><path d="M8 4h12v12H8z" /><path d="M16 20H4V8" /></> : <><path d="M3 4h18v16H3z" /><path d="M15 4h6v16h-6z" fill="currentColor" /></>}</svg>
            </button>
            <button type="button" aria-label="Close" title="Close (Esc)" onClick={() => setPanel(null)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-lg text-slate-400 hover:bg-white/10 hover:text-white">×</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 [container-type:inline-size]" style={{ scrollbarColor: '#1f2b45 #0f1a2e', scrollbarWidth: 'thin' }}>
          {panel.kind === 'project' ? (
            <>{v2 && <Leftovers list={unusedComponents(fs)} onRemove={(l) => update((f) => syncComponents(f, f.components.filter((c) => !l.includes(c))))} />}<ProjectPanel components={fs.components} onChange={(components) => update((f) => syncComponents(f, components))} info={fs.info} onInfo={(info) => update((f) => ({ ...f, info }))} dens={v2 ? dens : undefined} onDens={(d) => update((f) => ({ ...f, dens: d }))} /></>
          ) : panel.kind === 'group' ? (
            <div className="flex flex-col gap-3"><SendTo sheets={sheets} at={sheet} onSend={(to) => sendTo(group, to)} /></div>
          ) : selUnit ? <>{sheets.length > 0 && <div className="mb-3"><SendTo small sheets={sheets} at={selUnit.sheet ?? ''} onSend={(to) => sendTo([selUnit.id], to)} /></div>}{v2 && <Leftovers list={unusedComponents(fs)} onRemove={(l) => update((f) => syncComponents(f, f.components.filter((c) => !l.includes(c))))} />}{(
            selUnit.type === 'feed' || selUnit.type === 'product' ? (
              <TerminalPanel
                held={v2 && selUnit.type === 'feed' ? <HeldFlow fs={doc} feed={selUnit} onOpen={(uid) => setSel({ kind: 'unit', id: uid })} onFree={(uid, k) => setAims(uid, (a) => { const { [k]: _, ...rest } = a; return rest })} /> : undefined}
                goal={v2 && selUnit.type === 'feed' && !heldBy(doc, selUnit.id) ? <FlowGoal key={`${selUnit.id}g`} unit={selUnit} fs={doc} result={result} fmt={fmt} onGoal={(g) => setGoal(selUnit.id, g)} onAdjust={(g) => adjust(selUnit.id, g)} /> : undefined}
                v2={v2} dens={dens}
                unit={selUnit}
                components={fs.components}
                streams={fs.streams}
                result={result.streams}
                onFeed={(feed, add) => update((f) => { const g = [add ?? []].flat().reduce(withComponent, f); return { ...g, units: g.units.map((x) => (x.id === selUnit.id ? { ...x, feed: { ...feed, conc: { ...x.feed?.conc, ...feed.conc } } } : x)) } })}
                onDrop={(c) => update((f) => dropFromFeed(f, selUnit.id, c))}
                onMaterial={(m) => update((f) => withMaterial(f, selUnit.id, m, dens.aq))}
                onChange={(u) => update((f) => ({ ...f, units: f.units.map((x) => (x.id === u.id ? u : x)) }))}
                onDelete={removeSelected}
              />
            ) : <UnitPanel
              unit={selUnit}
              components={fs.components}
              body={v2 ? <>{selUnit.type.startsWith('sx_') && <UnitResults unit={selUnit} result={result} components={fs.components} fmt={fmt} />}{selUnit.type === 'precip' && selUnit.equip !== 'cementation' && <div className="mb-3 flex flex-col"><FromPh key={`${selUnit.id}ph`} unit={selUnit} fs={doc} result={result} fmt={fmt} onApply={(par) => update((f) => ({ ...f, units: f.units.map((x) => (x.id === selUnit.id ? { ...x, par: { ...x.par, ...par } } : x)) }))} /></div>}<UnitSettings key={selUnit.id} unit={selUnit} components={fs.components} fmt={fmt} leach={result.converged ? result.units?.[selUnit.id]?.leach : undefined} results={isLeachTank(selUnit) ? <UnitResults fs={doc} unit={selUnit} result={result} components={fs.components} fmt={fmt} /> : undefined} design={isLeachTank(selUnit) ? <LeachDesign unit={selUnit} fs={doc} result={result} fmt={fmt} full={full} onAims={(a) => setAims(selUnit.id, () => a)} onNew={(k, q, a) => addHolder(selUnit.id, k, q, a)} /> : undefined} onAdd={(c) => update((f) => withComponent(f, c))} onChange={(u) => update((f) => ({ ...f, units: f.units.map((x) => (x.id === u.id ? u : x)) }))} />{!selUnit.type.startsWith('sx_') && !isLeachTank(selUnit) && <UnitResults fs={doc} unit={selUnit} result={result} components={fs.components} fmt={fmt} />}</> : undefined}
              onChange={(u) => update((f) => ({ ...f, units: f.units.map((x) => (x.id === u.id ? u : x)) }))}
              inputs={<UnitInputs
                key={selUnit.id}
                unit={selUnit} fs={fs} phases={phases} flows={result.streams} full={full}
                onAdd={(what) => addInput(selUnit.id, what)}
                onPoints={(n) => setInlets(selUnit.id, n)}
                onPlace={(sid, at) => placeInlet(selUnit.id, sid, at)}
                onInlet={(sid, n) => update((f) => ({ ...f, streams: f.streams.map((x) => { if (x.id !== sid) return x; const { inlet: _, ...rest } = x; return n === undefined ? rest : { ...rest, inlet: n } }) }))}
                onFlow={(uid, flow) => update((f) => ({ ...f, units: f.units.map((x) => (x.id === uid && x.feed ? { ...x, feed: { ...x.feed, flow } } : x)) }))}
                onOpen={(uid) => setSel({ kind: 'unit', id: uid })}
                onRemove={(sid) => update((f) => ({ ...f, streams: f.streams.filter((x) => x.id !== sid) }))}
              />}
              onDelete={removeSelected}
            />
          )}</> : selStream ? (
            <StreamPanel
              note={v2 ? <StreamNotePanel note={selStream.note} ph={result.converged ? result.streams[selStream.id]?.ph : undefined} components={fs.components} dens={dens} fmt={fmt} others={doc.streams.filter((s) => s.note && s.id !== selStream.id).length}
                onChange={(n) => setNote(selStream.id, n)}
                onAll={() => update((f) => ({ ...f, streams: f.streams.map((s) => (s.id === selStream.id ? s : { ...s, note: { ...s.note, show: selStream.note!.show } })) }))}
                onNone={() => update((f) => ({ ...f, streams: f.streams.map((s) => { const { note: _, ...rest } = s; return rest }) }))} /> : undefined}
              dens={dens}
              stream={selStream}
              auto={phases[selStream.id]}
              components={fs.components}
              units={unitById}
              result={v2 && !result.converged ? undefined : result.streams[selStream.id]}
              onChange={(s) => update((f) => ({ ...f, streams: f.streams.map((x) => (x.id === s.id ? s : x)) }))}
              onDelete={removeSelected}
            />
          ) : null}
          {panel.kind === 'item' && !selUnit && !selStream && <p className="text-sm leading-relaxed text-slate-400">Click a unit or a stream to see its inputs and results here.</p>}
          </div>
        </aside>
        )}
        {panel && side.near && <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 right-0 z-40 w-[var(--side)] border-l-2 border-[#93D419] bg-[#93D419]/10" />}

      </div>
      {guide !== null && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setGuide(null) }}>
          <div role="dialog" aria-modal="true" aria-label="Equipment guide" onKeyDown={(e) => e.stopPropagation()} className="flex h-[min(860px,92vh)] w-[1040px] max-w-full flex-col overflow-hidden rounded-xl border border-[#2a3a5c] bg-[#0f1a2e] shadow-2xl shadow-black/50">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#1f2b45] pl-4 pr-2"><h2 className="text-base font-bold text-white">{guideTr ? 'Ekipman kılavuzu' : 'Equipment guide'}</h2><LangSwitch className="ml-auto mr-2" /><button type="button" aria-label="Close" onClick={() => setGuide(null)} className="flex h-8 w-8 items-center justify-center rounded-md text-lg text-slate-400 hover:bg-white/10 hover:text-white">×</button></div>
            <EquipmentGuide key={guide} start={guide} onAdd={v2 ? useExample : undefined} whyNot={whyNot} />
          </div>
        </div>
      )}
      {circuit && <SxCircuitDialog
        metals={fs.components.filter(isMetal)}
        sources={[
          ...fs.streams.filter((s) => s.from && phases[s.id] === 'aqueous' && (!s.to || unitById[s.to]?.type === 'product')).map((s) => ({ key: `${s.from!.unit}:${s.from!.port}`, unit: s.from!.unit, port: s.from!.port, label: `${s.name}, from ${unitById[s.from!.unit]?.name}`, flow: result.streams[s.id]?.flow, holds: fs.components.filter((c) => (result.streams[s.id]?.mass[c] ?? 0) > 0) })),
          ...fs.units.flatMap((u) => (u.type === 'product' ? [] : UNIT_TYPES[u.type].outlets.flatMap((o, port) => (fs.streams.some((s) => s.from?.unit === u.id && s.from.port === port) || /organic|cake|vapour|gas|solids/i.test(o) ? [] : [{ key: `${u.id}:${port}`, unit: u.id, port, label: `${o}, from ${u.name}` }])))),
        ]}
        ownSheet={sheets.length > 0} onAdd={addCircuit} onClose={() => setCircuit(false)} />}
      <p className="border-t border-[#1f2b45] px-4 py-2 text-center text-xs text-slate-500 lg:hidden">The flowsheet editor needs a wider screen. Open this project on a laptop or desktop to edit it.</p>
    </div>
  )
}

/** Moves units to another sheet; the streams stay connected. */
function SendTo({ sheets, at, onSend, small }: { sheets: PlantSheet[]; at: string; onSend: (to: string) => void; small?: boolean }) {
  const rest = sheets.filter((s) => s.id !== at)
  if (small && !sheets.length) return null
  return small ? (
    <label className="flex items-center gap-2 text-xs text-slate-400">Sheet
      <select aria-label="Sheet" value={at} onChange={(e) => onSend(e.target.value)} className="h-7 min-w-0 flex-1 rounded border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-white">{sheets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}{sheets.length < MAX_PLANT_SHEETS && <option value="new">New sheet…</option>}</select>
    </label>
  ) : (
    <div role="group" aria-label="Move to sheet" className="flex flex-col gap-1.5">
      <p className="text-xs leading-relaxed text-slate-400">Move them to a sheet. Their streams stay connected, and the whole plant keeps its layout.</p>
      {rest.map((s) => <button key={s.id} type="button" onClick={() => onSend(s.id)} className="h-9 rounded-md border border-[#1f2b45] px-3 text-left text-sm text-slate-200 hover:bg-white/5">{s.name}</button>)}
      {sheets.length < MAX_PLANT_SHEETS && <button type="button" onClick={() => onSend('new')} className="h-9 rounded-md border border-[#93D419] px-3 text-left text-sm font-semibold text-[#93D419] hover:bg-[#93D419]/10">New sheet…</button>}
    </div>
  )
}

/** Way to the guide of this kind of equipment. */
const HowToUse = ({ unit }: { unit: Unit }) => (unit.equip && EQUIPMENT.some((e) => e.id === unit.equip) ? <button type="button" onClick={() => openEquipment(unit.equip)} className="-mt-2 self-start text-xs font-semibold text-[#38bdf8] hover:underline">How to use it, with an example</button> : null)

function EquipmentPalette({ onAdd, onCircuit }: { onAdd: (e: Equipment) => void; onCircuit?: () => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({ Inputs: true, Leaching: true, 'Solvent extraction': true })
  const term = q.trim().toLowerCase(), found = useMemo(() => new Set(searchGuide(term).map((e) => e.id)), [term])
  return (
    <aside className="hidden flex-col overflow-y-auto border-r border-[#1f2b45] lg:flex">
      <div className="sticky top-0 z-10 border-b border-[#1f2b45] bg-[#0b1220] p-3">
        <div className="mb-2 text-[11px] font-bold tracking-widest text-slate-500">EQUIPMENT</div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search equipment"
          aria-label="Search equipment"
          className="h-9 w-full rounded-md border border-[#1f2b45] bg-[#111c33] px-2.5 text-[13px] text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none"
        />
        <button type="button" onClick={() => openEquipment()} className="mt-2 text-xs font-semibold text-[#38bdf8] hover:underline">How to use each one, with examples</button>
        {term && !found.size && <p className="mt-2 text-xs text-slate-400">Nothing found. Try the metal, the product or what the unit does.</p>}
      </div>
      <div className="flex flex-col p-2">
        {CATEGORIES.map((cat) => {
          const items = EQUIPMENT.filter((e) => e.category === cat && found.has(e.id))
          if (items.length === 0) return null
          const isOpen = term ? true : !!open[cat]
          const color = UNIT_TYPES[items[0].type].color
          return (
            <div key={cat} className="border-b border-[#1f2b45]/60 last:border-0">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen((o) => ({ ...o, [cat]: !isOpen }))}
                className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] font-semibold text-slate-200 hover:bg-white/5"
              >
                <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5" className={`shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`}><path d="M9 6l6 6-6 6" /></svg>
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />
                <span className="flex-1">{cat}</span>
                <span className="text-[11px] font-normal text-slate-500">{items.length}</span>
              </button>
              {isOpen && (
                <ul className="mb-2 flex flex-col gap-1 pl-5 pr-1">
                  {cat === 'Solvent extraction' && onCircuit && <li><button type="button" onClick={onCircuit} className="flex h-10 w-full items-center justify-center rounded-md border border-[#93D419] text-[12.5px] font-semibold text-[#93D419] hover:bg-[#93D419]/10">Add a whole SX circuit…</button></li>}
                  {items.map((e) => (
                    <li key={e.id} className="group/eq relative">
                      <button
                        type="button"
                        onClick={() => onAdd(e)}
                        title={`${UNIT_TYPES[e.type].hint} Outlets: ${UNIT_TYPES[e.type].outlets.join(', ')}.`}
                        className="flex h-11 w-full items-center gap-2 rounded-md border border-[#1f2b45] bg-[#111c33] px-2 text-left text-[12.5px] text-slate-200 hover:border-slate-500"
                      >
                        {unitIcon(e.type, e.id)
                          ? <svg aria-hidden="true" viewBox="0 0 160 126" className="h-8 w-10 shrink-0" dangerouslySetInnerHTML={{ __html: unitIcon(e.type, e.id)! }} />
                          : <span className="mx-3 h-3.5 w-4 shrink-0 rounded-[3px] border-[1.5px]" style={{ borderColor: UNIT_TYPES[e.type].color }} />}
                        <span className="min-w-0 flex-1 truncate">{e.label}</span>
                        <span aria-hidden="true" className="text-slate-500 transition-opacity group-focus-within/eq:opacity-0 group-hover/eq:opacity-0">+</span>
                      </button>
                      <button type="button" aria-label={`How to use: ${e.label}`} title="How to use it, with an example" onClick={() => openEquipment(e.id)} className="absolute right-1.5 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-[#1f2b45] bg-[#0b1220] text-xs font-bold text-[#38bdf8] opacity-0 hover:border-[#38bdf8] focus:opacity-100 group-hover/eq:opacity-100">?</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
        <p className="mt-3 px-2 text-xs leading-relaxed text-slate-500">
          Click equipment to add it. Drag from an outlet dot to another unit to draw a stream. Right-click a unit or stream to edit it; right-click empty canvas for components.
        </p>
      </div>
    </aside>
  )
}

function syncComponents(f: Flowsheet, components: string[]): Flowsheet {
  const fill = (m: Record<string, number> | undefined, d: number) => Object.fromEntries(components.map((c) => [c, m?.[c] ?? d]))
  return {
    ...f,
    components,
    units: f.units.map((u) => ({
      ...u,
      splits: u.splits.map((s) => ({ ...s, comps: fill(s.comps, u.type === 'feed' ? 1 : 1 / u.splits.length) })),
      ...(u.par ? { par: Object.fromEntries(Object.entries(u.par).filter(([k]) => !k.includes(':') || components.includes(k.slice(k.indexOf(':') + 1)))) } : {}),
      ...(u.feed ? { feed: { ...u.feed, ...(u.feed.grade ? { grade: fill(u.feed.grade, 0) } : {}), conc: fill(u.feed.conc, 0), addMass: fill(u.feed.addMass, 0) } } : {}),
    })),
    streams: f.streams.map((s) => (s.feed ? { ...s, feed: { ...s.feed, conc: fill(s.feed.conc, 0), addMass: fill(s.feed.addMass, 0) } } : s)),
  }
}

const withComponent = (f: Flowsheet, c: string): Flowsheet => (f.components.includes(c) || f.components.length >= MAX_COMPONENTS ? f : syncComponents(f, [...f.components, c]))
/** Metals and reagents that nothing brings any more, with a way to take them out of the flowsheet. */
function Leftovers({ list, onRemove }: { list: string[]; onRemove: (l: string[]) => void }) {
  if (!list.length) return null
  return (
    <section aria-label="Not in any feed" className="mb-3 rounded-lg border border-[#1f2b45] p-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-200"><span className="flex-1">Not in any feed</span>{list.length > 1 && <button type="button" onClick={() => onRemove(list)} className="rounded border border-[#1f2b45] px-2 py-1 hover:bg-white/10">Remove all</button>}</div>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Left over from an earlier feed. Remove what you do not need.</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {list.map((c) => <li key={c} className="flex items-center rounded-full border border-[#1f2b45] pl-2.5 text-xs text-slate-300">{c}<button type="button" aria-label={`Remove ${c} from the flowsheet`} onClick={() => onRemove([c])} className="h-6 w-6 rounded-full text-slate-400 hover:text-red-300">×</button></li>)}
      </ul>
    </section>
  )
}

/** Takes a component out of a feed, and out of the flowsheet when no other feed or tank has it. */
function dropFromFeed(f: Flowsheet, id: string, c: string): Flowsheet {
  const off = (m?: Record<string, number>) => (m ? { ...m, [c]: 0 } : m)
  const g: Flowsheet = { ...f, units: f.units.map((u) => (u.id === id && u.feed ? { ...u, feed: { ...u.feed, conc: { ...u.feed.conc, [c]: 0 }, addMass: off(u.feed.addMass), ...(u.feed.grade ? { grade: off(u.feed.grade) } : {}) } } : u)) }
  const has = (q?: Feed) => !!q && ((q.conc[c] ?? 0) > 0 || (q.grade?.[c] ?? 0) > 0 || (q.addMass?.[c] ?? 0) > 0)
  return g.units.some((u) => has(u.feed) || u.par?.[`hold:${c}`] !== undefined) || g.streams.some((x) => has(x.feed)) ? g : syncComponents(g, g.components.filter((x) => x !== c))
}

/** Fills a feed with a material: its grades, its usual moisture and, when the name was not chosen by the user, its name. */
function withMaterial(f: Flowsheet, id: string, m: Material, rho: number): Flowsheet {
  const old = f.units.find((u) => u.id === id)
  if (!old) return f
  let g = f
  for (const [c, v] of Object.entries(old.feed?.grade ?? {})) if (v > 0 && !(c in m.grade)) g = dropFromFeed(g, id, c)
  for (const c of Object.keys(m.grade)) g = withComponent(g, c)
  const eq = EQUIPMENT.find((e) => e.id === old.equip), base = eq ? newUnitName(eq, []).replace(/ 1$/, '') : '', plain = old.name.replace(/ \d+$/, ''), auto = plain === base || MATERIALS.some((x) => x.name === plain || x.name === old.name)
  let name = old.name
  if (auto) { const used = new Set(f.units.filter((u) => u.id !== id).map((u) => u.name)); name = m.name; for (let n = 2; used.has(name); n++) name = `${m.name} ${n}` }
  return { ...g, units: g.units.map((u) => {
    if (u.id !== id) return u
    const pack = PACKS[u.equip ?? ''], size = u.par?.pack ?? pack?.size, { moist: _, ...par } = u.par ?? {}, feed = { ...(u.feed ?? emptyFeed(g.components)), sg: m.sg, grade: Object.fromEntries(g.components.map((c) => [c, m.grade[c] ?? 0])) }
    return { ...u, name, par: m.moist && !feed.solids ? { ...par, moist: m.moist } : par, feed: feed.solids ? (pack ? withPacks(withMoisture(feed, m.moist ?? 0, rho), perDay((feed.solids + feed.flow * rho) * 1000, size), size, 'kg', rho) : withMoisture(feed, m.moist ?? 0, rho)) : feed }
  }) }
}

const field = 'h-9 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2.5 text-sm text-white focus:border-[#93D419] focus:outline-none'

function NumIn({ value, onChange, label, max }: { value: number; onChange: (v: number) => void; label: string; max?: number }) {
  const [txt, setTxt] = useState(String(value))
  useEffect(() => { if (Number(txt) !== value) setTxt(String(value)) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      value={txt}
      onChange={(e) => {
        setTxt(e.target.value)
        const v = Number(e.target.value.replace(',', '.'))
        if (isFinite(v) && v >= 0) onChange(max !== undefined ? Math.min(max, v) : v)
      }}
      className={`${field} text-right font-mono`}
    />
  )
}

function UnitPanel({ unit, components, body, onChange, inputs, onDelete }: {
  unit: Unit; components: string[]; body?: React.ReactNode; onChange: (u: Unit) => void; inputs: React.ReactNode; onDelete: () => void
}) {
  const spec = UNIT_TYPES[unit.type]
  const eff = effectiveSplits(unit, components)
  const n = unit.splits.length
  const set = (i: number, key: 'flow' | string, v: number) => {
    const splits = unit.splits.map((s, j) => (j !== i ? s : key === 'flow' ? { ...s, flow: v / 100 } : { ...s, comps: { ...s.comps, [key]: v / 100 } }))
    onChange({ ...unit, splits })
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-[3px]" style={{ background: spec.color }} />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{equipmentLabel(unit)}</span>
      </div>
      {unit.equip && <span className="-mt-3 text-[11px] text-slate-500">{EQUIPMENT.find((e) => e.id === unit.equip)?.category} · balanced as {spec.label}</span>}
      <HowToUse unit={unit} />
      <label className="flex flex-col gap-1.5 text-xs text-slate-400">Name
        <input value={unit.name} onChange={(e) => onChange({ ...unit, name: e.target.value.slice(0, 60) })} className={field} />
      </label>
      {body}
      {inputs}
      {!body && <>
      <p className="text-xs leading-relaxed text-slate-500">{spec.hint} Set the share of the unit&apos;s total inflow sent to each outlet. The last outlet takes the rest.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-slate-500">
              <th className="py-1 text-left font-semibold">Outlet</th>
              <th className="py-1 text-right font-semibold">Flow %</th>
              {components.map((c) => <th key={c} className="py-1 text-right font-semibold">{c} %</th>)}
            </tr>
          </thead>
          <tbody>
            {spec.outlets.map((o, i) => (
              <tr key={o} className="border-t border-[#1f2b45]">
                <td className="py-1.5 pr-2 text-slate-200">{o}</td>
                {i < n - 1 ? (
                  <>
                    <td className="w-[72px] py-1.5 pl-1"><NumIn label={`${o} flow %`} value={pct(unit.splits[i].flow)} onChange={(v) => set(i, 'flow', v)} max={100} /></td>
                    {components.map((c) => (
                      <td key={c} className="w-[72px] py-1.5 pl-1"><NumIn label={`${o} ${c} %`} value={pct(unit.splits[i].comps[c] ?? 0)} onChange={(v) => set(i, c, v)} max={100} /></td>
                    ))}
                  </>
                ) : (
                  <>
                    <td className="py-1.5 pl-1 text-right font-mono text-slate-400">{pct(eff[i].flow)}</td>
                    {components.map((c) => <td key={c} className="py-1.5 pl-1 text-right font-mono text-slate-400">{pct(eff[i].comps[c])}</td>)}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>}
      <button type="button" onClick={onDelete} className="h-9 rounded-md text-sm text-slate-500 hover:bg-white/5 hover:text-red-300">Delete unit and its streams</button>
    </div>
  )
}

/** Inputs of a unit: what enters, where it enters, and a way to add more. */
function UnitInputs({ unit, fs, phases, flows, full, onAdd, onPoints, onPlace, onInlet, onFlow, onOpen, onRemove }: {
  unit: Unit; fs: Flowsheet; phases: Record<string, Phase>; flows: Record<string, StreamResult>; full: boolean
  onAdd: (what: string) => void; onPoints: (n: number) => void; onPlace: (stream: string, at: NonNullable<InletSpot>) => void; onInlet: (stream: string, n: number | undefined) => void; onFlow: (feed: string, flow: number) => void; onOpen: (feed: string) => void; onRemove: (stream: string) => void
}) {
  const [what, setWhat] = useState('new:feed')
  const [active, setActive] = useState(''), [placing, setPlacing] = useState(!isLeachTank(unit))
  const list = inletList(unit), extra = unit.inlets?.length ?? 0, picture = unitIcon(unit.type, unit.equip)
  const coming = fs.streams.flatMap((s, i) => (s.to === unit.id ? [{ s, i, src: fs.units.find((u) => u.id === s.from?.unit) }] : []))
  const free = fs.units.filter((u) => u.id !== unit.id && u.type !== 'product').flatMap((u) => UNIT_TYPES[u.type].outlets.flatMap((o, k) => (fs.streams.some((s) => s.from?.unit === u.id && s.from.port === k) ? [] : [{ v: `out:${u.id}:${k}`, t: u.type === 'feed' ? u.name : `${u.name}: ${o}` }])))
  const blocks = EQUIPMENT.filter((e) => e.type === 'feed')
  // An outlet that has been connected since is no longer on offer
  const pick = what.startsWith('new:') || free.some((f) => f.v === what) ? what : 'new:feed'
  // The input whose place is being chosen: the one clicked last, or else the newest
  const cur = coming.find((c) => c.s.id === active) ?? coming[coming.length - 1]
  const at = Object.fromEntries(coming.map(({ s, src }) => [s.id, inletFor(list, s, src, phases[s.id])]))
  const others = cur ? coming.filter((c) => c !== cur && c.s.inlet !== undefined).map((c) => c.s.inlet) : []
  const canPlace = !!cur && (extra < MAX_EXTRA_INLETS || list.some((q) => q.n >= EXTRA_INLET && !others.includes(q.n)))
  function place(e: React.MouseEvent<SVGSVGElement>) {
    if (!cur) return
    const b = e.currentTarget.getBoundingClientRect(), g = e.currentTarget.querySelector('[data-picture]')
    // Beside the equipment: the point slides towards its middle until it touches it
    const mx = b.left + b.width / 2, my = b.top + b.height * 0.6
    const hit = (h: number, v: number) => document.elementsFromPoint(h, v).some((q) => q !== g && g?.contains(q))
    let cx = e.clientX, cy = e.clientY
    for (let k = 0; k <= 40; k++) {
      const px = e.clientX + ((mx - e.clientX) * k) / 40, py = e.clientY + ((my - e.clientY) * k) / 40
      if (hit(px, py)) { cx = px; cy = py; break }
    }
    const toPic = (h: number, v: number) => [((h - b.left) / b.width) * 176 - 8, ((v - b.top) / b.height) * 132 - 4]
    const [hx, hy] = toPic(e.clientX, e.clientY), [x, y] = toPic(cx, cy)
    const near = placedInlets(unit).map((q) => ({ q, d: Math.hypot(q.at[0] - hx, q.at[1] - hy) })).sort((g, h) => g.d - h.d)[0]
    if (near && near.d <= 7) onInlet(cur.s.id, near.q.n)
    else if (canPlace) {
      // The stream comes from the side where it crosses the least of the picture
      const step = b.width / 88, across = (dx: number, dy: number) => { let n = 0; for (let k = 2; k < 90; k++) { const h = cx + dx * k * step, v = cy + dy * k * step; if (h < b.left || h > b.right || v < b.top) break; if (hit(h, v)) n++ } return n }
      const side = ([['left', across(-1, 0)], ['top', across(0, -1)], ['right', across(1, 0) + 4]] as const).reduce((p, q) => (q[1] < p[1] ? q : p))[0]
      onPlace(cur.s.id, [Math.round(Math.min(160, Math.max(0, x))), Math.round(Math.min(120, Math.max(4, y))), side])
    }
  }
  const nameOf = (n: number) => (n >= EXTRA_INLET ? `Added point ${n - EXTRA_INLET + 1}` : `Inlet ${n + 1}`)
  return (
    <section aria-label="Inputs" className="flex flex-col gap-2 rounded-lg border border-[#1f2b45] p-3">
      <div className="flex items-center justify-between text-xs"><span className="font-semibold text-slate-200">Inputs</span><span className="text-slate-500">{coming.length || 'none yet'}</span></div>
      {coming.map(({ s, i, src }) => {
        const on = s === cur?.s
        return (
          <div key={s.id} onClick={() => setActive(s.id)} onFocus={() => setActive(s.id)} className={`-mx-1 flex cursor-pointer flex-col gap-1.5 rounded-md border p-2 text-xs ${on ? 'border-[#93D419]' : 'border-[#1f2b45]'}`}>
            <div className="flex items-center gap-2">
              <span title={PHASES[phases[s.id]].label} className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PHASES[phases[s.id]].css }} />
              <span className="min-w-0 flex-1 truncate text-slate-200" title={s.name}>{i + 1}. {src && src.type !== 'feed' ? `${s.name}, from ${src.name}` : src?.name ?? s.name}</span>
              {!placing && <span className="shrink-0 font-mono text-slate-400">{flows[s.id] ? amount([flows[s.id]]) : ''}</span>}
              {src?.type === 'feed' && <button type="button" onClick={() => onOpen(src.id)} className="shrink-0 text-[#38bdf8] hover:underline">Details</button>}
              <button type="button" aria-label={`Disconnect ${s.name}`} title="Disconnect; the block stays" onClick={() => onRemove(s.id)} className="h-5 w-5 shrink-0 rounded text-slate-400 hover:bg-white/10 hover:text-red-300">×</button>
            </div>
            {placing && <div className="flex items-center gap-2 text-slate-400">
              {src?.type === 'feed' && !src.feed?.solids && src.feed?.gas === undefined && !heldBy(fs, src.id) ? <><span className="w-20"><NumIn label={`${src.name} flow ${U.flowUnit}`} value={r6(U.flowOut(src.feed?.flow ?? 0))} onChange={(v) => onFlow(src.id, U.flowIn(v))} /></span><span>{U.flowUnit}</span></> : <span className="font-mono">{flows[s.id] ? amount([flows[s.id]]) : ''}</span>}
              {list.length > 1 && (
                <select aria-label={`Connection point of ${s.name}`} value={s.inlet !== undefined && list.some((q) => q.n === s.inlet) ? s.inlet : ''} onChange={(e) => onInlet(s.id, e.target.value === '' ? undefined : Number(e.target.value))} className={`${field} ml-auto !w-36`}>
                  <option value="">Auto: {nameOf(at[s.id])}</option>
                  {list.map((q) => <option key={q.n} value={q.n}>{nameOf(q.n)}</option>)}
                </select>
              )}
            </div>}
          </div>
        )
      })}
      {placing && picture && cur && (
        <figure className="flex flex-col gap-1.5">
          <figcaption className="text-xs text-slate-400">{canPlace ? <>Click where <b className="font-semibold text-slate-200">{cur.src?.type === 'feed' ? cur.src.name : cur.s.name}</b> should enter.</> : `All ${MAX_EXTRA_INLETS} added points are in use. Pick one of the points shown.`}</figcaption>
          <svg viewBox="-8 -4 176 132" onClick={place} role="img" aria-label="Connection points on the equipment" className="mx-auto block w-full max-w-[360px] cursor-crosshair rounded-md border border-[#1f2b45] bg-[#0b1220]">
            <g data-picture dangerouslySetInnerHTML={{ __html: picture }} />
            {placedInlets(unit).map((q) => {
              const here = coming.filter((c) => at[c.s.id] === q.n), mine = here.includes(cur), who = mine ? cur : here[0]
              return (
                <g key={q.n}>
                  <title>{`${nameOf(q.n)}${here.length ? `: ${here.map((c) => c.s.name).join(', ')}` : ', free'}`}</title>
                  {mine && <circle cx={q.at[0]} cy={q.at[1]} r="8.5" fill="none" stroke="#93D419" strokeWidth="2" />}
                  <circle cx={q.at[0]} cy={q.at[1]} r="5.5" stroke="#fff" strokeWidth="1.2" {...(who ? { style: { fill: PHASES[phases[who.s.id]].css } } : { fill: '#0b1220' })} />
                  {who && <text x={q.at[0]} y={q.at[1] + 2.4} textAnchor="middle" fontSize="6.5" fontWeight="700" style={{ fill: '#fdfdfd' }}>{who.i + 1}</text>}
                </g>
              )
            })}
          </svg>
        </figure>
      )}
      <div className="flex gap-2 border-t border-[#1f2b45] pt-2">
        <select aria-label="Input to add" value={pick} onChange={(e) => setWhat(e.target.value)} className={`${field} min-w-0 flex-1`}>
          <optgroup label="New block">{blocks.map((e) => <option key={e.id} value={`new:${e.id}`}>{e.label}</option>)}</optgroup>
          {free.length > 0 && <optgroup label="From this flowsheet">{free.map((f) => <option key={f.v} value={f.v}>{f.t}</option>)}</optgroup>}
        </select>
        <button type="button" disabled={full && pick.startsWith('new:')} onClick={() => { setActive(''); onAdd(pick) }} className="h-9 shrink-0 rounded-md bg-[#93D419] px-3 text-sm font-semibold text-[#0b1220] hover:brightness-110 disabled:opacity-40">Add input</button>
      </div>
      {!placing && coming.length > 0 && <button type="button" onClick={() => setPlacing(true)} className="self-start text-xs text-slate-400 underline hover:text-white">Change flows and where they enter</button>}
      {placing && <div className="flex items-center gap-2 text-xs text-slate-400">
        <span className="flex-1">Extra connection points</span>
        <button type="button" aria-label="Remove a connection point" disabled={extra === 0} onClick={() => onPoints(extra - 1)} className="h-7 w-7 rounded-md border border-[#1f2b45] text-slate-200 hover:bg-white/5 disabled:opacity-40">−</button>
        <span className="w-4 text-center font-mono text-slate-200">{extra}</span>
        <button type="button" aria-label="Add a connection point" disabled={extra >= MAX_EXTRA_INLETS} onClick={() => onPoints(extra + 1)} className="h-7 w-7 rounded-md border border-[#1f2b45] text-slate-200 hover:bg-white/5 disabled:opacity-40">+</button>
      </div>}
    </section>
  )
}

function StreamPanel({ note, dens, stream, auto, components, units, result, onChange, onDelete }: {
  note?: React.ReactNode; dens: typeof DENS; stream: Stream; auto: Phase; components: string[]; units: Record<string, Unit>
  result?: StreamResult; onChange: (s: Stream) => void; onDelete: () => void
}) {
  const f = stream.feed
  return (
    <div className="flex flex-col gap-4">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{stream.from ? (stream.to ? 'Internal stream' : 'Product stream') : 'Feed stream'}</span>
      <label className="flex flex-col gap-1.5 text-xs text-slate-400">Name
        <input value={stream.name} onChange={(e) => onChange({ ...stream, name: e.target.value.slice(0, 60) })} className={field} />
      </label>
      <p className="text-xs text-slate-500">
        {stream.from ? `${units[stream.from.unit]?.name} · ${UNIT_TYPES[units[stream.from.unit]?.type]?.outlets[stream.from.port]}` : 'Outside the flowsheet'} → {stream.to ? units[stream.to]?.name : 'leaves the flowsheet'}
      </p>
      {note}
      <label className="flex flex-col gap-1.5 text-xs text-slate-400">Phase (line colour)
        <select value={stream.phase ?? ''} onChange={(e) => { const { phase: _, ...rest } = stream; onChange(e.target.value ? { ...rest, phase: e.target.value as Phase } : rest) }} className={field}>
          <option value="">Automatic{stream.phase ? '' : `: ${PHASES[auto].label}`}</option>
          {(Object.keys(PHASES) as Phase[]).map((p) => <option key={p} value={p}>{PHASES[p].label}</option>)}
        </select>
      </label>
      {f && <FeedFields feed={f} components={components} onChange={(feed) => onChange({ ...stream, feed })} />}
      {result?.ph ? <StreamPhases title="Balance result" list={[result]} components={components} dens={dens} fmt={{ num, U }} /> : result && (
        <div className="rounded-lg bg-[#111c33] p-3 font-mono text-xs">
          <div className="mb-2 font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">Balance result</div>
          <div className="flex justify-between py-0.5"><span className="text-slate-400">Flow</span><span>{num(U.flowOut(result.flow))} {U.flowUnit}</span></div>
          {components.map((c) => (
            <div key={c} className="flex justify-between py-0.5"><span className="text-slate-400">{c}</span><span>{result.flow > 0 ? `${num(result.mass[c] / result.flow)} g/L · ` : ''}{num(U.massOut(result.mass[c]))} {U.massUnit}</span></div>
          ))}
        </div>
      )}
      <button type="button" onClick={onDelete} className="h-9 rounded-md text-sm text-slate-500 hover:bg-white/5 hover:text-red-300">Delete stream</button>
    </div>
  )
}

function FeedFields({ feed: f, components, onChange }: { feed: Feed; components: string[]; onChange: (f: Feed) => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[#1f2b45] p-3">
      <label className="flex items-center justify-between gap-3 text-xs text-slate-300">Flow, {U.flowUnit}
        <span className="w-28"><NumIn label={`Feed flow ${U.flowUnit}`} value={r6(U.flowOut(f.flow))} onChange={(v) => onChange({ ...f, flow: U.flowIn(v) })} /></span>
      </label>
      <div className="grid grid-cols-[1fr_88px_88px] gap-2 text-[11px] text-slate-500"><span>Component</span><span className="text-right">g/L</span><span className="text-right">+ {U.massUnit}, no volume</span></div>
      {components.map((c) => (
        <div key={c} className="grid grid-cols-[1fr_88px_88px] items-center gap-2 text-xs text-slate-300">
          <span>{c}</span>
          <NumIn label={`${c} g/L`} value={f.conc[c] ?? 0} onChange={(v) => onChange({ ...f, conc: { ...f.conc, [c]: v } })} />
          <NumIn label={`${c} added ${U.massUnit}`} value={r6(U.massOut(f.addMass?.[c] ?? 0))} onChange={(v) => onChange({ ...f, addMass: { ...(f.addMass || {}), [c]: U.massIn(v) } })} />
        </div>
      ))}
      <p className="text-[11px] leading-relaxed text-slate-500">Use “{U.massUnit}, no volume” for metal dissolved from ore or reagent added as a solid.</p>
    </div>
  )
}

function TerminalPanel({ goal, held, v2, dens, unit, components, streams, result, onFeed, onDrop, onMaterial, onChange, onDelete }: {
  goal?: React.ReactNode; held?: React.ReactNode; v2: boolean; dens: typeof DENS
  unit: Unit; components: string[]; streams: Stream[]; result: Record<string, StreamResult>
  onFeed: (f: Feed, add?: string | string[]) => void; onDrop: (c: string) => void; onMaterial: (m: Material) => void
  onChange: (u: Unit) => void; onDelete: () => void
}) {
  const isFeed = unit.type === 'feed'
  const setPar = (k: string, v?: number, feed?: Feed) => { const { [k]: _, ...rest } = unit.par ?? {}; onChange({ ...unit, ...(feed ? { feed } : {}), par: v === undefined ? rest : { ...rest, [k]: v } }) }
  /** A new tonnage of a moist solid brings its moisture along. */
  const feedWith = (f: Feed, add?: string | string[]) => {
    const was = unit.feed, wet = was?.solids ? moistureOf(was, dens.aq) : unit.par?.moist ?? 0
    onFeed(wet > 0 && f.solids && f.solids !== was?.solids && f.flow === (was?.flow ?? 0) && SOLID_FEEDS.includes(unit.equip ?? '') && (was?.solids || !was?.flow) ? withMoisture(f, wet, dens.aq) : f, add)
  }
  const inc = streams.filter((s) => s.to === unit.id)
  const flow = inc.reduce((t, s) => t + (result[s.id]?.flow ?? 0), 0)
  const mass = Object.fromEntries(components.map((c) => [c, inc.reduce((t, s) => t + (result[s.id]?.mass[c] ?? 0), 0)]))
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ background: UNIT_TYPES[unit.type].color }} />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{equipmentLabel(unit)}</span>
      </div>
      <HowToUse unit={unit} />
      <label className="flex flex-col gap-1.5 text-xs text-slate-400">Name
        <input value={unit.name} onChange={(e) => onChange({ ...unit, name: e.target.value.slice(0, 60) })} className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-xs text-slate-400">{isFeed ? 'Kind of feed' : 'Kind of product'}
        <select value={unit.equip ?? unit.type} onChange={(e) => {
          const equip = e.target.value
          if (!isFeed || !v2 || (equip === 'gas_feed') === (unit.equip === 'gas_feed')) { onChange({ ...unit, equip }); return }
          const { gas: _g, steam: _s, ...rest } = unit.feed ?? { flow: 0, conc: {} }
          onChange({ ...unit, equip, feed: equip === 'gas_feed' ? { ...rest, gas: 0, steam: 0 } : rest })
        }} className={field}>
          {EQUIPMENT.filter((e) => e.type === unit.type).map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
        </select>
      </label>
      {isFeed ? (
        <>
          <p className="text-xs leading-relaxed text-slate-500">A stream entering the plant. Drag from its outlet dot to the unit it feeds.</p>
          {held}
          {v2 && <FeedSupply key={`${unit.id}s`} unit={unit} dens={dens} num={num} onMaterial={onMaterial} onFeed={onFeed} onPar={setPar} />}
          {v2 ? <FeedPhases key={unit.id} sol={dens.sol} feed={unit.feed ?? { flow: 0, conc: {} }} equip={unit.equip} components={components} fmt={{ num, U }} onChange={feedWith} onDrop={onDrop} /> : <FeedFields feed={unit.feed ?? { flow: 0, conc: {}, addMass: {} }} components={components} onChange={(feed) => onChange({ ...unit, feed })} />}
          {goal}
        </>
      ) : (
        <>
          <p className="text-xs leading-relaxed text-slate-500">Collects the streams leaving the plant here. Drag any outlet onto this block.</p>
          {v2 && <ProductPacks key={`${unit.id}p`} unit={unit} list={inc.flatMap((x) => result[x.id] ?? [])} dens={dens} num={num} onPar={setPar} />}
          {v2 ? <StreamPhases title={`Total received, ${inc.length} stream${inc.length === 1 ? '' : 's'}`} list={inc.flatMap((x) => result[x.id] ?? [])} components={components} dens={dens} fmt={{ num, U }} /> : <div className="rounded-lg bg-[#111c33] p-3 font-mono text-xs">
            <div className="mb-2 font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total received · {inc.length} stream{inc.length === 1 ? '' : 's'}</div>
            <div className="flex justify-between py-0.5"><span className="text-slate-400">Flow</span><span>{num(U.flowOut(flow))} {U.flowUnit}</span></div>
            {components.map((c) => (
              <div key={c} className="flex justify-between py-0.5"><span className="text-slate-400">{c}</span><span>{flow > 0 ? `${num(mass[c] / flow)} g/L · ` : ''}{num(U.massOut(mass[c]))} {U.massUnit}</span></div>
            ))}
          </div>}
        </>
      )}
      <button type="button" onClick={onDelete} className="h-9 rounded-md text-sm text-slate-500 hover:bg-white/5 hover:text-red-300">Delete block and its streams</button>
    </div>
  )
}

function ProjectPanel({ components, onChange, info: info0, onInfo, dens, onDens }: { dens?: typeof DENS; onDens: (d: typeof DENS) => void; components: string[]; onChange: (c: string[]) => void; info?: ProjectInfo; onInfo: (i: ProjectInfo) => void }) {
  const [add, setAdd] = useState('')
  const info = info0 || emptyInfo()
  const set = <K extends keyof ProjectInfo>(k: K, v: ProjectInfo[K]) => onInfo({ ...info, [k]: v })
  const lbl = 'mb-1 block text-[11px] font-semibold text-slate-400'
  return (
    <div className="flex flex-col gap-4">
      <details open className="rounded-lg border border-[#1f2b45] p-3">
        <summary className="cursor-pointer text-sm font-semibold text-white">Project details</summary>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <label className="col-span-2"><span className={lbl}>Client / company</span><input value={info.client} maxLength={80} onChange={(e) => set('client', e.target.value)} className={field} /></label>
          <label><span className={lbl}>Site / plant</span><input value={info.site} maxLength={80} onChange={(e) => set('site', e.target.value)} className={field} /></label>
          <label><span className={lbl}>Country</span><input value={info.country} maxLength={60} onChange={(e) => set('country', e.target.value)} className={field} /></label>
          <label className="col-span-2"><span className={lbl}>Commodity / process</span>
            <select value={info.commodity} onChange={(e) => set('commodity', e.target.value)} className={field}>
              <option value="">—</option>
              {COMMODITIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <label className="col-span-2"><span className={lbl}>Stage</span>
            <select value={info.stage} onChange={(e) => set('stage', e.target.value)} className={field}>
              <option value="">—</option>
              {STAGES.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label><span className={lbl}>Capacity</span><input type="number" min={0} step="any" value={info.capacity ?? ''} onChange={(e) => set('capacity', e.target.value === '' ? null : Number(e.target.value))} className={field} /></label>
          <label><span className={lbl}>Unit</span>
            <select value={info.capacityUnit} onChange={(e) => set('capacityUnit', e.target.value)} className={field}>
              {CAPACITY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </label>
          <label><span className={lbl}>Hours / year</span><input type="number" min={1} max={8784} value={info.hoursPerYear} onChange={(e) => set('hoursPerYear', Number(e.target.value) || 8000)} className={field} /></label>
          <label><span className={lbl}>Revision</span><input value={info.revision} maxLength={12} onChange={(e) => set('revision', e.target.value)} className={field} /></label>
          <label className="col-span-2"><span className={lbl}>Prepared by</span><input value={info.preparedBy} maxLength={60} onChange={(e) => set('preparedBy', e.target.value)} className={field} /></label>
          <label className="col-span-2"><span className={lbl}>Description / scope</span><textarea value={info.description} maxLength={1000} rows={3} onChange={(e) => set('description', e.target.value)} className="w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2.5 py-2 text-sm text-white focus:border-[#93D419] focus:outline-none" /></label>
        </div>
      </details>
      {dens && (
        <fieldset className="rounded-lg border border-[#1f2b45] p-3">
          <legend className="px-1 text-sm font-semibold text-white">Densities, t/m³</legend>
          <div className="grid grid-cols-3 gap-2.5">
            {([['aq', 'Aqueous'], ['org', 'Organic'], ['sol', 'Solids']] as const).map(([k, t]) => <label key={k} className={lbl}>{t}<Opt label={`Density ${t}`} value={dens[k] === DENS[k] ? undefined : dens[k]} start={DENS[k]} onChange={(v) => { if (v === undefined || (v >= 0.3 && v <= 20)) onDens({ ...dens, [k]: v ?? DENS[k] }) }} /></label>)}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Used for % solids, evaporation and heat.</p>
        </fieldset>
      )}
      {!dens && <div>
        <div className="mb-2 text-sm font-semibold text-white">Components</div>
        <p className="mb-3 text-xs leading-relaxed text-slate-500">Species tracked in every stream, as g/L in solution and {U.massUnit}. Flow is in {U.flowUnit}.</p>
        <ul className="flex flex-wrap gap-2">
          {components.map((c) => (
            <li key={c} className="flex items-center gap-1 rounded-full border border-[#1f2b45] bg-[#111c33] py-1 pl-3 pr-1 text-sm">
              {c}
              <button type="button" aria-label={`Remove ${c}`} disabled={components.length <= 1} onClick={() => onChange(components.filter((x) => x !== c))} className="rounded-full px-1.5 text-slate-500 hover:text-red-300 disabled:opacity-30">×</button>
            </li>
          ))}
        </ul>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = add.trim().slice(0, 24); if (v && !components.includes(v) && components.length < MAX_COMPONENTS) onChange([...components, v]); setAdd('') }}>
          <input value={add} onChange={(e) => setAdd(e.target.value)} placeholder="e.g. Fe, Ni, Co" aria-label="Add component" className={field} />
          <button type="submit" className="h-9 shrink-0 rounded-md bg-[#93D419] px-3 text-sm font-bold text-[#0b1220]">Add</button>
        </form>
      </div>}
      {!dens && <div className="rounded-lg border border-[#1f2b45] p-3 text-xs leading-relaxed text-slate-400">
        <div className="mb-1 font-semibold text-slate-200">How the balance works</div>
        Each unit mixes everything that enters it and sends the share you set of the flow and of each component to each outlet.
        Recycles are solved by repeating the calculation until the streams stop changing. Right-click a unit or stream to edit it.
      </div>}
    </div>
  )
}
