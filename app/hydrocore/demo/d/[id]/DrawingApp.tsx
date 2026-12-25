'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '../../hc-light.css'
import { ToolVersion } from '../../ui'
import { sanitizeFlowsheet, solveBalance, type Flowsheet } from '@/lib/hydrocore/flowsheet'
import { MAX_SHEETS, SHEET_W, FRAME, dId, emptyDrawing, nextNumber, sanitizeDoc, type DItem, type Drawing, type DrawingDoc, type DrawingKind } from '@/lib/hydrocore/drawingModel'
import { DEFAULT_SETTINGS, makeNum, units, type HcSettings } from '@/lib/hydrocore/settings'
import DrawingEditor, { type SheetInfo } from './DrawingEditor'

type Ref = { id: string; name: string }

export default function DrawingApp({ id, kind, initialName, initial, projectId: pid0, linkedFlowsheet, projects, pfds, settings = DEFAULT_SETTINGS }: {
  id: string
  kind: DrawingKind
  initialName: string
  initial: DrawingDoc
  projectId: string | null
  linkedFlowsheet: Flowsheet | null
  projects: Ref[]
  pfds: Ref[]
  settings?: HcSettings
}) {
  const [doc, setDoc] = useState<DrawingDoc>(initial)
  const [active, setActive] = useState(initial.sheets[0].id)
  const [focus, setFocus] = useState<{ sheet: string; tag: string; n: number } | null>(null)
  const sheet = doc.sheets.find((x) => x.id === active) ?? doc.sheets[0]
  const sheetIdx = doc.sheets.indexOf(sheet)
  const [name, setName] = useState(initialName)
  const [projectId, setProjectId] = useState<string | null>(pid0)
  const [fs, setFs] = useState<Flowsheet | null>(linkedFlowsheet)
  const [save, setSave] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved')
  const first = useRef(true)

  const result = useMemo(() => (fs ? solveBalance(fs) : null), [fs])
  const num = makeNum(settings)
  const U = units(settings.units)

  // Autosave the drawing and its name
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setSave('dirty')
    const t = setTimeout(async () => {
      setSave('saving')
      const r = await fetch(`/api/hydrocore/drawings/${id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, data: doc }),
      }).catch(() => null)
      setSave(r && r.ok ? 'saved' : 'error')
    }, 1000)
    return () => clearTimeout(t)
  }, [doc, name, id])

  const onLinkProject = useCallback(async (pid: string | null) => {
    if (!pid) {
      await fetch(`/api/hydrocore/drawings/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId: null }) }).catch(() => null)
      setProjectId(null); setFs(null)
      return null
    }
    const r = await fetch(`/api/hydrocore/projects/${pid}`).catch(() => null)
    if (!r || !r.ok) return null
    const j = await r.json()
    const f = sanitizeFlowsheet(j.project?.data)
    await fetch(`/api/hydrocore/drawings/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId: pid }) }).catch(() => null)
    setProjectId(pid); setFs(f)
    return f
  }, [id])

  const loadPfd = useCallback(async (pfdId: string) => {
    const r = await fetch(`/api/hydrocore/drawings/${pfdId}`).catch(() => null)
    if (!r || !r.ok) return null
    const j = await r.json()
    return sanitizeDoc(j.drawing?.data, 'pfd')?.sheets[0] ?? null
  }, [])

  const linkedName = projects.find((p) => p.id === projectId)?.name

  // ---- sheets ----
  const onSheetChange = useCallback((next: Drawing) => {
    setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === active ? { ...next, id: x.id, name: x.name } : x)) }))
  }, [active])
  const sheetInfo: SheetInfo[] = useMemo(() => doc.sheets.map((x) => ({
    id: x.id, name: x.name, offpage: x.items.filter((i) => i.sym === 'offpage').map((i) => ({ tag: i.tag, toSheet: i.toSheet })),
  })), [doc])
  const go = useCallback((sid: string, tag?: string) => {
    setActive(sid)
    setFocus(tag ? { sheet: sid, tag, n: Date.now() } : null)
  }, [])
  const addSheet = () => {
    if (doc.sheets.length >= MAX_SHEETS) return
    const base = sheet.title
    const n = doc.sheets.length + 1
    let name = `Sheet ${n}`
    for (let k = n; doc.sheets.some((x) => x.name === name); k++) name = `Sheet ${k + 1}`
    const sid = dId('s')
    const nd = emptyDrawing(kind)
    setDoc((cur) => ({ ...cur, sheets: [...cur.sheets, { ...nd, table: false, title: { ...base, title: name, number: nextNumber(base.number, cur.sheets.map((x) => x.title.number)) }, id: sid, name }] }))
    go(sid)
    setEditing(sid)
  }
  const renameSheet = (sid: string, name: string) => {
    const v = name.trim().slice(0, 40)
    if (!v) return
    setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === sid ? { ...x, name: v, title: x.title.title === x.name || !x.title.title ? { ...x.title, title: v } : x.title } : x)) }))
  }
  const deleteSheet = (sid: string) => {
    if (doc.sheets.length < 2) return
    const rest = doc.sheets.filter((x) => x.id !== sid).map((x) => ({
      ...x, items: x.items.map((i) => (i.toSheet === sid ? (({ toSheet: _t, ...r }) => r)(i) : i)),
    }))
    setDoc((cur) => ({ ...cur, sheets: rest }))
    if (active === sid) go(rest[Math.max(0, doc.sheets.findIndex((x) => x.id === sid) - 1)].id)
  }
  const moveSheet = (sid: string, dir: -1 | 1) => {
    setDoc((cur) => {
      const i = cur.sheets.findIndex((x) => x.id === sid), j = i + dir
      if (i < 0 || j < 0 || j >= cur.sheets.length) return cur
      const a = [...cur.sheets];[a[i], a[j]] = [a[j], a[i]]
      return { ...cur, sheets: a }
    })
  }
  /** Create the matching connector on the target sheet, at the opposite edge, and link it back. */
  const pairConnector = (it: DItem) => {
    if (!it.toSheet) return
    const target = doc.sheets.find((x) => x.id === it.toSheet)
    if (!target || target.items.some((i) => i.sym === 'offpage' && i.tag === it.tag)) return
    const incoming = sheet.lines.some((l) => l.to?.item === it.id)
    const x = incoming ? FRAME + 40 : SHEET_W - FRAME - 40 - 76
    const pair: DItem = { id: dId('i'), sym: 'offpage', x, y: it.y, rot: it.rot, tag: it.tag, toSheet: sheet.id, ...(it.text ? { text: it.text } : {}) }
    setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === target.id ? { ...x, items: [...x.items, pair] } : x)) }))
    go(target.id, it.tag)
  }
  const [editing, setEditing] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)

  return (
    <div data-hc-root className={`flex h-screen flex-col bg-[#0b1220] text-slate-200 ${settings.theme === 'light' ? 'hc-light' : ''}`}>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#1f2b45] px-4">
        <Link href="/hydrocore/demo" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#93D419]">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0b1220" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v6L4 19a2 2 0 002 3h12a2 2 0 002-3l-6-10V3" /></svg>
          </span>
          <span className="hidden font-extrabold text-white sm:inline">HydroCore</span>
        </Link>
        <ToolVersion slug="pfd-pid" />
        <span className="text-[#1f2b45]">/</span>
        <Link href="/hydrocore/demo/tools/pfd-pid" className="text-sm text-slate-400 hover:text-white">PFD &amp; P&amp;ID</Link>
        <span className="text-[#1f2b45]">/</span>
        <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${kind === 'pfd' ? 'bg-[#1d3a12] text-[#93D419]' : 'bg-[#0c2a3a] text-sky-300'}`}>{kind === 'pfd' ? 'PFD' : 'P&ID'}</span>
        <input
          aria-label="Drawing name"
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 80))}
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-white hover:border-[#1f2b45] focus:border-[#93D419] focus:outline-none sm:max-w-md"
        />
        {kind === 'pfd' && (
          <span className="ml-auto hidden truncate text-xs text-slate-500 md:inline">
            {projectId && linkedName ? (
              <>Stream table from <Link href={`/hydrocore/demo/p/${projectId}`} className="text-slate-300 underline decoration-slate-600 hover:text-white">{linkedName}</Link> · <button type="button" onClick={() => onLinkProject(null)} className="hover:text-white">unlink</button></>
            ) : 'Not linked to a flowsheet'}
          </span>
        )}
        <span className={`${kind === 'pfd' ? '' : 'ml-auto '}text-xs text-slate-500`} aria-live="polite">
          {save === 'saving' ? 'Saving…' : save === 'dirty' ? 'Unsaved changes' : save === 'error' ? <span className="text-red-300">Could not save</span> : 'All changes saved'}
        </span>
      </header>
      <p className="border-b border-[#1f2b45] bg-[#1a2744] px-4 py-2 text-xs text-slate-300 lg:hidden">The drawing editor needs a wider screen. Open it on a laptop or desktop for the symbol library and properties.</p>
      <DrawingEditor
        kind={kind}
        key={sheet.id}
        drawing={sheet}
        onChange={onSheetChange}
        sheets={sheetInfo}
        sheetId={sheet.id}
        sheetNo={`${sheetIdx + 1} of ${doc.sheets.length}`}
        onGoSheet={go}
        onPair={pairConnector}
        focusTag={focus && focus.sheet === sheet.id ? focus.tag : undefined}
        linked={fs && result ? { fs, result } : null}
        projectId={projectId}
        projects={projects}
        onLinkProject={onLinkProject}
        pfds={pfds}
        loadPfd={loadPfd}
        fmt={{ num, flowOut: U.flowOut, massOut: U.massOut, flowUnit: U.flowUnit, massUnit: U.massUnit }}
        author={settings.name || ''}
      />
      <nav aria-label="Sheets" className="flex h-10 shrink-0 items-stretch gap-1 overflow-x-auto border-t border-[#1f2b45] bg-[#0b1220] px-2" style={{ scrollbarWidth: 'thin' }}>
        {doc.sheets.map((x, i) => {
          const on = x.id === sheet.id
          const links = x.items.filter((it) => it.sym === 'offpage' && it.toSheet).length
          return (
            <div key={x.id} className={`group flex shrink-0 items-center gap-1 border-x border-b-2 px-2 text-xs ${on ? 'border-x-[#1f2b45] border-b-[#93D419] bg-[#1a2744] text-white' : 'border-x-transparent border-b-transparent text-slate-400 hover:text-white'}`}>
              {editing === x.id ? (
                <input
                  autoFocus defaultValue={x.name} aria-label="Sheet name"
                  onBlur={(e) => { renameSheet(x.id, e.target.value); setEditing(null) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(null) }}
                  className="h-6 w-36 rounded border border-[#93D419] bg-[#0b1220] px-1.5 text-xs text-white focus:outline-none"
                />
              ) : (
                <button type="button" onClick={() => go(x.id)} onDoubleClick={() => setEditing(x.id)} title="Click to open · double-click to rename" className="flex h-full items-center gap-1.5 font-semibold">
                  <span className="font-mono text-[10px] text-slate-500">{i + 1}</span>{x.name}
                  {links > 0 && <span title={`${links} linked off-page connector${links > 1 ? 's' : ''}`} className="rounded bg-[#0c2a3a] px-1 font-mono text-[9px] text-sky-300">⇄{links}</span>}
                </button>
              )}
              {on && editing !== x.id && (
                confirmDel === x.id ? (
                  <span className="ml-1 flex items-center gap-1 text-[11px]">
                    Delete?
                    <button type="button" onClick={() => { deleteSheet(x.id); setConfirmDel(null) }} className="rounded px-1 font-bold text-red-300 hover:bg-red-500/10">Yes</button>
                    <button type="button" onClick={() => setConfirmDel(null)} className="rounded px-1 hover:bg-white/5">No</button>
                  </span>
                ) : (
                  <span className="ml-1 flex items-center opacity-70 group-hover:opacity-100">
                    <button type="button" aria-label="Move sheet left" disabled={i === 0} onClick={() => moveSheet(x.id, -1)} className="px-0.5 disabled:opacity-30">‹</button>
                    <button type="button" aria-label="Move sheet right" disabled={i === doc.sheets.length - 1} onClick={() => moveSheet(x.id, 1)} className="px-0.5 disabled:opacity-30">›</button>
                    <button type="button" aria-label="Rename sheet" onClick={() => setEditing(x.id)} className="px-1">✎</button>
                    {doc.sheets.length > 1 && <button type="button" aria-label="Delete sheet" onClick={() => setConfirmDel(x.id)} className="px-1 hover:text-red-300">×</button>}
                  </span>
                )
              )}
            </div>
          )
        })}
        <button type="button" onClick={addSheet} disabled={doc.sheets.length >= MAX_SHEETS} title="Add a sheet for another process area" className="flex shrink-0 items-center gap-1 px-3 text-xs font-semibold text-slate-400 hover:text-[#93D419] disabled:opacity-40">+ Sheet</button>
        <span className="ml-auto hidden shrink-0 items-center pr-2 text-[11px] text-slate-500 xl:flex">Link areas with off-page connectors: set “Flow continues on sheet” in the properties panel.</span>
      </nav>
    </div>
  )
}
