'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  UNIT_TYPES, defaultSplits, effectiveSplits, newId, solveBalance, concOf,
  type Flowsheet, type Stream, type Unit, type UnitType,
} from '@/lib/hydrocore/flowsheet'

const UW = 150
const UH = 72
const CANVAS_W = 1800
const CANVAS_H = 1000
const C = { bg: '#0b1220', panel: '#111c33', line: '#1f2b45', mut: '#94a3b8', lime: '#93D419', blue: '#38bdf8' }

type Sel = { kind: 'unit' | 'stream'; id: string } | null
type Drag =
  | { kind: 'move'; id: string; dx: number; dy: number; moved: boolean }
  | { kind: 'connect'; unit: string; port: number; x: number; y: number }
  | null

const num = (v: number, d = 3) => {
  if (!isFinite(v)) return '—'
  if (v === 0) return '0'
  const a = Math.abs(v)
  return a >= 1000 ? v.toLocaleString('en-GB', { maximumFractionDigits: 0 }) : a >= 1 ? v.toFixed(Math.max(0, d - 1)) : v.toPrecision(d)
}
const pct = (v: number) => Math.round(v * 1000) / 10

function portPos(u: Unit, i: number) {
  const n = UNIT_TYPES[u.type].outlets.length
  return { x: u.x + UW, y: u.y + (UH * (i + 1)) / (n + 1) }
}
const inPos = (u: Unit) => ({ x: u.x, y: u.y + UH / 2 })

function route(a: { x: number; y: number }, b: { x: number; y: number }, low: number) {
  if (b.x > a.x + 40) {
    const mid = Math.round((a.x + b.x) / 2)
    // label sits on the first horizontal run, which is mid - a.x wide
    return { d: `M${a.x} ${a.y}H${mid}V${b.y}H${b.x - 2}`, lx: a.x + 10, ly: a.y, room: mid - a.x - 14, anchor: 'start' as const }
  }
  return { d: `M${a.x} ${a.y}H${a.x + 24}V${low}H${b.x - 24}V${b.y}H${b.x - 2}`, lx: (a.x + 24 + b.x - 24) / 2, ly: low, room: Math.abs(a.x - b.x) + 20, anchor: 'middle' as const }
}

/** Cuts a label to the width available on its line (monospace, about 6.6 px per character at 11 px). */
function fit(text: string, room: number) {
  const n = Math.max(4, Math.floor(room / 6.6))
  return text.length > n ? text.slice(0, n - 1) + '…' : text
}

export default function FlowsheetEditor({ id, initialName, initial }: { id: string; initialName: string; initial: Flowsheet }) {
  const [fs, setFs] = useState<Flowsheet>(initial)
  const [name, setName] = useState(initialName)
  const [sel, setSel] = useState<Sel>(null)
  const [drag, setDrag] = useState<Drag>(null)
  const [save, setSave] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved')
  const [tab, setTab] = useState<'table' | 'warn'>('table')
  const [zoom, setZoom] = useState(1)
  const boxRef = useRef<HTMLDivElement>(null)
  const fitView = useCallback(() => {
    const el = boxRef.current
    if (!el || fs.units.length === 0) return setZoom(1)
    const maxX = Math.max(...fs.units.map((u) => u.x + UW)) + 140
    const maxY = Math.max(...fs.units.map((u) => u.y + UH)) + 200
    setZoom(Math.max(0.4, Math.min(1.25, (el.clientWidth - 16) / maxX, (el.clientHeight - 16) / maxY)))
  }, [fs.units])
  useEffect(() => { fitView() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const svgRef = useRef<SVGSVGElement>(null)
  const first = useRef(true)

  const result = useMemo(() => solveBalance(fs), [fs])
  const unitById = useMemo(() => Object.fromEntries(fs.units.map((u) => [u.id, u])), [fs.units])
  const lowY = useMemo(() => Math.max(200, ...fs.units.map((u) => u.y + UH)) + 60, [fs.units])

  // Autosave
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setSave('dirty')
    const t = setTimeout(async () => {
      setSave('saving')
      const r = await fetch(`/api/hydrocore/projects/${id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, data: fs }),
      }).catch(() => null)
      setSave(r && r.ok ? 'saved' : 'error')
    }, 1000)
    return () => clearTimeout(t)
  }, [fs, name, id])

  const update = useCallback((fn: (f: Flowsheet) => Flowsheet) => setFs((f) => fn(structuredClone(f))), [])

  const toSvg = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }
  const unitAt = (x: number, y: number) => fs.units.find((u) => x >= u.x - 6 && x <= u.x + UW + 6 && y >= u.y - 6 && y <= u.y + UH + 6)

  function addUnit(type: UnitType) {
    const n = fs.units.length
    const u: Unit = {
      id: newId('u'), type, name: `${UNIT_TYPES[type].label} ${fs.units.filter((x) => x.type === type).length + 1}`,
      x: 60 + (n % 5) * 210, y: 60 + Math.floor(n / 5) * 170, splits: defaultSplits(type, fs.components),
    }
    update((f) => ({ ...f, units: [...f.units, u] }))
    setSel({ kind: 'unit', id: u.id })
  }

  function addFeed(unitId: string) {
    const s: Stream = {
      id: newId('s'), name: `Feed ${fs.streams.filter((x) => !x.from).length + 1}`, from: null, to: unitId,
      feed: { flow: 0, conc: Object.fromEntries(fs.components.map((c) => [c, 0])), addMass: Object.fromEntries(fs.components.map((c) => [c, 0])) },
    }
    update((f) => ({ ...f, streams: [...f.streams, s] }))
    setSel({ kind: 'stream', id: s.id })
  }

  function removeSelected() {
    if (!sel) return
    if (sel.kind === 'unit') update((f) => ({ ...f, units: f.units.filter((u) => u.id !== sel.id), streams: f.streams.filter((s) => s.from?.unit !== sel.id && s.to !== sel.id) }))
    else update((f) => ({ ...f, streams: f.streams.filter((s) => s.id !== sel.id) }))
    setSel(null)
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); removeSelected() }
      if (e.key === 'Escape') setSel(null)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  function onPointerMove(e: React.PointerEvent) {
    if (!drag) return
    const p = toSvg(e)
    if (drag.kind === 'move') {
      const x = Math.max(0, Math.min(CANVAS_W - UW, Math.round((p.x - drag.dx) / 10) * 10))
      const y = Math.max(0, Math.min(CANVAS_H - UH, Math.round((p.y - drag.dy) / 10) * 10))
      setFs((f) => ({ ...f, units: f.units.map((u) => (u.id === drag.id ? { ...u, x, y } : u)) }))
      if (!drag.moved) setDrag({ ...drag, moved: true })
    } else setDrag({ ...drag, x: p.x, y: p.y })
  }

  function onPointerUp(e: React.PointerEvent) {
    if (drag?.kind === 'connect') {
      const p = toSvg(e)
      const target = unitAt(p.x, p.y)
      if (!target || target.id !== drag.unit) {
        const src = unitById[drag.unit]
        const label = UNIT_TYPES[src.type].outlets[drag.port]
        const s: Stream = { id: newId('s'), name: label, from: { unit: drag.unit, port: drag.port }, to: target ? target.id : null }
        update((f) => ({ ...f, streams: [...f.streams.filter((x) => !(x.from?.unit === drag.unit && x.from.port === drag.port)), s] }))
        setSel({ kind: 'stream', id: s.id })
      }
    }
    setDrag(null)
  }

  const selUnit = sel?.kind === 'unit' ? unitById[sel.id] : undefined
  const selStream = sel?.kind === 'stream' ? fs.streams.find((s) => s.id === sel.id) : undefined
  const closure = fs.components.map((c) => ({ c, inn: result.totals.inMass[c] ?? 0, out: result.totals.outMass[c] ?? 0 }))
  const balanced = result.converged && closure.every((x) => Math.abs(x.inn - x.out) <= 1e-6 * Math.max(1, x.inn)) &&
    Math.abs(result.totals.inFlow - result.totals.outFlow) <= 1e-6 * Math.max(1, result.totals.inFlow)

  return (
    <div className="flex h-screen flex-col bg-[#0b1220] text-slate-200">
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#1f2b45] px-4">
        <Link href="/hydrocore/demo" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#93D419]">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0b1220" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v6L4 19a2 2 0 002 3h12a2 2 0 002-3l-6-10V3" /></svg>
          </span>
          <span className="hidden font-extrabold text-white sm:inline">HydroCore</span>
        </Link>
        <span className="text-[#1f2b45]">/</span>
        <Link href="/hydrocore/demo#projects" className="text-sm text-slate-400 hover:text-white">Projects</Link>
        <span className="text-[#1f2b45]">/</span>
        <input
          aria-label="Project name"
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 80))}
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-white hover:border-[#1f2b45] focus:border-[#93D419] focus:outline-none sm:max-w-md"
        />
        <span className="ml-auto text-xs text-slate-500" aria-live="polite">
          {save === 'saving' ? 'Saving…' : save === 'dirty' ? 'Unsaved changes' : save === 'error' ? <span className="text-red-300">Could not save</span> : 'All changes saved'}
        </span>
        <span className={`hidden rounded-full px-3 py-1 text-xs font-semibold md:inline ${balanced ? 'bg-[#1d3a12] text-[#93D419]' : 'bg-[#3b2a0f] text-amber-300'}`}>
          {fs.streams.length === 0 ? 'No streams yet' : balanced ? `Balance closes · ${result.iterations} iterations` : 'Balance not closed'}
        </span>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[210px_1fr_330px]">
        {/* Palette */}
        <aside className="hidden flex-col gap-2 overflow-y-auto border-r border-[#1f2b45] p-4 lg:flex">
          <div className="mb-1 text-[11px] font-bold tracking-widest text-slate-500">UNIT OPERATIONS</div>
          {(Object.keys(UNIT_TYPES) as UnitType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => addUnit(t)}
              title={UNIT_TYPES[t].hint}
              className="flex h-10 items-center gap-2.5 rounded-lg border border-[#1f2b45] bg-[#111c33] px-2.5 text-left text-[13px] hover:border-slate-500"
            >
              <span className="h-4 w-5 shrink-0 rounded-[3px] border-[1.5px]" style={{ borderColor: UNIT_TYPES[t].color }} />
              {UNIT_TYPES[t].label}
            </button>
          ))}
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Click a unit to add it. Drag from an outlet dot to another unit to draw a stream; drop on empty space for a product.
          </p>
        </aside>

        {/* Canvas + table */}
        <section className="flex min-h-0 min-w-0 flex-col">
          <div ref={boxRef} className="relative min-h-0 flex-1 overflow-auto" onClick={(e) => { if (e.target === e.currentTarget) setSel(null) }}>
            <div className="sticky left-3 top-3 z-10 float-left flex w-fit items-center gap-1 rounded-lg border border-[#1f2b45] bg-[#111c33]/95 p-1 text-xs">
              <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))} className="h-7 w-7 rounded-md hover:bg-white/10">−</button>
              <span className="w-10 text-center font-mono text-slate-400">{Math.round(zoom * 100)}%</span>
              <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))} className="h-7 w-7 rounded-md hover:bg-white/10">+</button>
              <button type="button" onClick={fitView} className="h-7 rounded-md px-2 hover:bg-white/10">Fit</button>
            </div>
            <svg
              ref={svgRef}
              width={CANVAS_W * zoom}
              height={CANVAS_H * zoom}
              viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
              className="select-none touch-none"
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerDown={(e) => { if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg')) setSel(null) }}
              role="img"
              aria-label="Flowsheet canvas"
            >
              <defs>
                <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#243352" /></pattern>
                <marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill={C.lime} /></marker>
                <marker id="arrs" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#fff" /></marker>
              </defs>
              <rect data-bg="1" width={CANVAS_W} height={CANVAS_H} fill="url(#dots)" />

              {fs.units.length === 0 && (
                <text x={60} y={80} fill={C.mut} fontSize="15">Add a unit from the left to start your flowsheet.</text>
              )}

              {/* Streams */}
              {fs.streams.map((s) => {
                const on = sel?.kind === 'stream' && sel.id === s.id
                const stroke = on ? '#fff' : s.from ? C.lime : C.blue
                let a: { x: number; y: number }, b: { x: number; y: number }
                if (s.from && unitById[s.from.unit]) a = portPos(unitById[s.from.unit], s.from.port)
                else if (s.to && unitById[s.to]) {
                  const t = inPos(unitById[s.to])
                  const k = fs.streams.filter((x) => !x.from && x.to === s.to).indexOf(s)
                  a = { x: t.x - 150, y: t.y - 26 - 22 * k }
                } else return null
                if (s.to && unitById[s.to]) b = inPos(unitById[s.to])
                else b = { x: a.x + 110, y: a.y }
                const r = s.from
                  ? route(a, b, lowY + 22 * (fs.streams.filter((x) => x.from).indexOf(s) % 6))
                  : { d: `M${a.x} ${a.y}H${b.x - 24}V${b.y}H${b.x - 2}`, lx: a.x, ly: a.y, room: 150, anchor: 'start' as const }
                const res = result.streams[s.id]
                return (
                  <g key={s.id} onPointerDown={(e) => { e.stopPropagation(); setSel({ kind: 'stream', id: s.id }) }} className="cursor-pointer">
                    <path d={r.d} stroke="transparent" strokeWidth="12" fill="none" />
                    <path d={r.d} stroke={stroke} strokeWidth={on ? 2.5 : 2} fill="none" markerEnd={`url(#${on ? 'arrs' : 'arr'})`} strokeDasharray={s.from ? undefined : '5 4'} />
                    {!s.from && <circle cx={a.x} cy={a.y} r="4" fill={C.blue} />}
                    {!s.to && <circle cx={b.x} cy={b.y} r="4" fill="none" stroke={stroke} strokeWidth="2" />}
                    <text x={r.lx} y={r.ly - 6} fill={on ? '#fff' : C.mut} fontSize="11" fontFamily="ui-monospace, monospace" textAnchor={r.anchor}>
                      {(() => {
                        const full = s.name + (res && res.flow > 0 ? ` · ${num(res.flow)} m³/h` : '')
                        const room = on ? 400 : r.room
                        return full.length * 6.6 <= room ? full : fit(s.name, room)
                      })()}
                      <title>{s.name}</title>
                    </text>
                  </g>
                )
              })}

              {/* Units */}
              {fs.units.map((u) => {
                const spec = UNIT_TYPES[u.type]
                const on = sel?.kind === 'unit' && sel.id === u.id
                return (
                  <g key={u.id}>
                    <g
                      className="cursor-grab"
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        const p = toSvg(e)
                        setSel({ kind: 'unit', id: u.id })
                        setDrag({ kind: 'move', id: u.id, dx: p.x - u.x, dy: p.y - u.y, moved: false })
                        ;(e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId)
                      }}
                    >
                      <rect x={u.x} y={u.y} width={UW} height={UH} rx="9" fill={C.panel} stroke={on ? '#fff' : spec.color} strokeWidth={on ? 2.5 : 1.5} />
                      <rect x={u.x} y={u.y} width="5" height={UH} rx="2" fill={spec.color} />
                      <text x={u.x + UW / 2} y={u.y + UH / 2 - 4} textAnchor="middle" fill="#fff" fontSize="13" fontWeight="600">{u.name.length > 18 ? u.name.slice(0, 17) + '…' : u.name}</text>
                      <text x={u.x + UW / 2} y={u.y + UH / 2 + 13} textAnchor="middle" fill={C.mut} fontSize="10.5" fontFamily="ui-monospace, monospace">{spec.label}</text>
                    </g>
                    {spec.outlets.map((label, i) => {
                      const p = portPos(u, i)
                      const used = fs.streams.some((s) => s.from?.unit === u.id && s.from.port === i)
                      return (
                        <g
                          key={i}
                          className="cursor-crosshair"
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            const q = toSvg(e)
                            setDrag({ kind: 'connect', unit: u.id, port: i, x: q.x, y: q.y })
                            ;(e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId)
                          }}
                        >
                          <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
                          <circle cx={p.x} cy={p.y} r="5" fill={used ? C.lime : C.bg} stroke={C.lime} strokeWidth="2" />
                          <title>{`${label}: drag to a unit`}</title>
                        </g>
                      )
                    })}
                  </g>
                )
              })}

              {drag?.kind === 'connect' && unitById[drag.unit] && (() => {
                const p = portPos(unitById[drag.unit], drag.port)
                return <path d={`M${p.x} ${p.y}L${drag.x} ${drag.y}`} stroke="#fff" strokeDasharray="4 3" strokeWidth="1.5" />
              })()}
            </svg>
          </div>

          {/* Bottom panel */}
          <div className="h-60 shrink-0 overflow-auto border-t border-[#1f2b45] px-4 py-3">
            <div className="mb-2 flex gap-5 text-[13px]">
              {(['table', 'warn'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTab(t)} className={`pb-1.5 ${tab === t ? 'border-b-2 border-[#93D419] font-semibold text-white' : 'text-slate-400'}`}>
                  {t === 'table' ? 'Stream table' : `Warnings (${result.warnings.length})`}
                </button>
              ))}
            </div>
            {tab === 'table' ? (
              <table className="w-full border-collapse font-mono text-xs">
                <thead>
                  <tr className="text-left text-slate-500">
                    <th className="px-2 py-1.5 font-semibold">Stream</th>
                    <th className="px-2 py-1.5 font-semibold">From → To</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Flow m³/h</th>
                    {fs.components.map((c) => (
                      <th key={c} className="px-2 py-1.5 text-right font-semibold">{c} g/L · kg/h</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fs.streams.map((s) => {
                    const r = result.streams[s.id]
                    const on = sel?.kind === 'stream' && sel.id === s.id
                    return (
                      <tr key={s.id} onClick={() => setSel({ kind: 'stream', id: s.id })} className={`cursor-pointer border-t border-[#1f2b45] ${on ? 'bg-white/5' : 'hover:bg-white/[.03]'}`}>
                        <td className="px-2 py-1.5 text-white">{s.name}</td>
                        <td className="px-2 py-1.5 text-slate-400">{s.from ? unitById[s.from.unit]?.name : 'Feed'} → {s.to ? unitById[s.to]?.name : 'Product'}</td>
                        <td className="px-2 py-1.5 text-right">{num(r?.flow ?? 0)}</td>
                        {fs.components.map((c) => (
                          <td key={c} className="px-2 py-1.5 text-right">{r && r.flow > 0 ? num(concOf(r, c)) : '—'} · {num(r?.mass[c] ?? 0)}</td>
                        ))}
                      </tr>
                    )
                  })}
                  {fs.streams.length > 0 && (
                    <tr className="border-t-2 border-[#1f2b45] text-slate-300">
                      <td className="px-2 py-1.5 font-semibold" colSpan={2}>Feeds in / products out</td>
                      <td className="px-2 py-1.5 text-right">{num(result.totals.inFlow)} / {num(result.totals.outFlow)}</td>
                      {closure.map((x) => (
                        <td key={x.c} className="px-2 py-1.5 text-right">{num(x.inn)} / {num(x.out)} kg/h</td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            ) : result.warnings.length === 0 ? (
              <p className="text-sm text-slate-400">No warnings. Every outlet is connected and the loops converge.</p>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{result.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
            )}
          </div>
        </section>

        {/* Properties */}
        <aside className="hidden overflow-y-auto border-l border-[#1f2b45] p-4 lg:block">
          {selUnit ? (
            <UnitPanel
              unit={selUnit}
              components={fs.components}
              onChange={(u) => update((f) => ({ ...f, units: f.units.map((x) => (x.id === u.id ? u : x)) }))}
              onAddFeed={() => addFeed(selUnit.id)}
              onDelete={removeSelected}
            />
          ) : selStream ? (
            <StreamPanel
              stream={selStream}
              components={fs.components}
              units={unitById}
              result={result.streams[selStream.id]}
              onChange={(s) => update((f) => ({ ...f, streams: f.streams.map((x) => (x.id === s.id ? s : x)) }))}
              onDelete={removeSelected}
            />
          ) : (
            <ProjectPanel components={fs.components} onChange={(components) => update((f) => syncComponents(f, components))} />
          )}
        </aside>
      </div>
      <p className="border-t border-[#1f2b45] px-4 py-2 text-center text-xs text-slate-500 lg:hidden">The flowsheet editor needs a wider screen. Open this project on a laptop or desktop to edit it.</p>
    </div>
  )
}

function syncComponents(f: Flowsheet, components: string[]): Flowsheet {
  const fill = (m: Record<string, number> | undefined, d: number) => Object.fromEntries(components.map((c) => [c, m?.[c] ?? d]))
  return {
    ...f,
    components,
    units: f.units.map((u) => ({ ...u, splits: u.splits.map((s) => ({ ...s, comps: fill(s.comps, 1 / u.splits.length) })) })),
    streams: f.streams.map((s) => (s.feed ? { ...s, feed: { ...s.feed, conc: fill(s.feed.conc, 0), addMass: fill(s.feed.addMass, 0) } } : s)),
  }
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

function UnitPanel({ unit, components, onChange, onAddFeed, onDelete }: {
  unit: Unit; components: string[]; onChange: (u: Unit) => void; onAddFeed: () => void; onDelete: () => void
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
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{spec.label}</span>
      </div>
      <label className="flex flex-col gap-1.5 text-xs text-slate-400">Name
        <input value={unit.name} onChange={(e) => onChange({ ...unit, name: e.target.value.slice(0, 60) })} className={field} />
      </label>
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
      <button type="button" onClick={onAddFeed} className="h-9 rounded-md border border-[#1f2b45] text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add feed stream to this unit</button>
      <button type="button" onClick={onDelete} className="h-9 rounded-md text-sm text-slate-500 hover:bg-white/5 hover:text-red-300">Delete unit and its streams</button>
    </div>
  )
}

function StreamPanel({ stream, components, units, result, onChange, onDelete }: {
  stream: Stream; components: string[]; units: Record<string, Unit>
  result?: { flow: number; mass: Record<string, number> }; onChange: (s: Stream) => void; onDelete: () => void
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
      {f && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#1f2b45] p-3">
          <label className="flex items-center justify-between gap-3 text-xs text-slate-300">Flow, m³/h
            <span className="w-28"><NumIn label="Feed flow m³/h" value={f.flow} onChange={(v) => onChange({ ...stream, feed: { ...f, flow: v } })} /></span>
          </label>
          {components.map((c) => (
            <div key={c} className="grid grid-cols-[1fr_88px_88px] items-center gap-2 text-xs text-slate-300">
              <span>{c}</span>
              <NumIn label={`${c} g/L`} value={f.conc[c] ?? 0} onChange={(v) => onChange({ ...stream, feed: { ...f, conc: { ...f.conc, [c]: v } } })} />
              <NumIn label={`${c} added kg/h`} value={f.addMass?.[c] ?? 0} onChange={(v) => onChange({ ...stream, feed: { ...f, addMass: { ...(f.addMass || {}), [c]: v } } })} />
            </div>
          ))}
          <div className="grid grid-cols-[1fr_88px_88px] gap-2 text-[11px] text-slate-500"><span /><span className="text-right">g/L</span><span className="text-right">+ kg/h, no volume</span></div>
          <p className="text-[11px] leading-relaxed text-slate-500">Use “kg/h, no volume” for metal that dissolves from ore or reagent added as a solid.</p>
        </div>
      )}
      {result && (
        <div className="rounded-lg bg-[#111c33] p-3 font-mono text-xs">
          <div className="mb-2 font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">Balance result</div>
          <div className="flex justify-between py-0.5"><span className="text-slate-400">Flow</span><span>{num(result.flow)} m³/h</span></div>
          {components.map((c) => (
            <div key={c} className="flex justify-between py-0.5"><span className="text-slate-400">{c}</span><span>{result.flow > 0 ? `${num(result.mass[c] / result.flow)} g/L · ` : ''}{num(result.mass[c])} kg/h</span></div>
          ))}
        </div>
      )}
      <button type="button" onClick={onDelete} className="h-9 rounded-md text-sm text-slate-500 hover:bg-white/5 hover:text-red-300">Delete stream</button>
    </div>
  )
}

function ProjectPanel({ components, onChange }: { components: string[]; onChange: (c: string[]) => void }) {
  const [add, setAdd] = useState('')
  return (
    <div className="flex flex-col gap-4">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Project settings</span>
      <div>
        <div className="mb-2 text-sm font-semibold text-white">Components</div>
        <p className="mb-3 text-xs leading-relaxed text-slate-500">Species tracked in every stream, as g/L in solution and kg/h. Flow is in m³/h.</p>
        <ul className="flex flex-wrap gap-2">
          {components.map((c) => (
            <li key={c} className="flex items-center gap-1 rounded-full border border-[#1f2b45] bg-[#111c33] py-1 pl-3 pr-1 text-sm">
              {c}
              <button type="button" aria-label={`Remove ${c}`} disabled={components.length <= 1} onClick={() => onChange(components.filter((x) => x !== c))} className="rounded-full px-1.5 text-slate-500 hover:text-red-300 disabled:opacity-30">×</button>
            </li>
          ))}
        </ul>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = add.trim().slice(0, 24); if (v && !components.includes(v) && components.length < 12) onChange([...components, v]); setAdd('') }}>
          <input value={add} onChange={(e) => setAdd(e.target.value)} placeholder="e.g. Fe, Ni, Co" aria-label="Add component" className={field} />
          <button type="submit" className="h-9 shrink-0 rounded-md bg-[#93D419] px-3 text-sm font-bold text-[#0b1220]">Add</button>
        </form>
      </div>
      <div className="rounded-lg border border-[#1f2b45] p-3 text-xs leading-relaxed text-slate-400">
        <div className="mb-1 font-semibold text-slate-200">How the balance works</div>
        Each unit mixes everything that enters it and sends the share you set of the flow and of each component to each outlet.
        Recycles are solved by repeating the calculation until the streams stop changing. Select a unit or stream to edit it.
      </div>
    </div>
  )
}
