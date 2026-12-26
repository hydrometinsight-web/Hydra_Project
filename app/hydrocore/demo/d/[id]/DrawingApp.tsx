'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '../../hc-light.css'
import { ToolVersion } from '../../ui'
import { sanitizeFlowsheet, solveBalance, type Flowsheet } from '@/lib/hydrocore/flowsheet'
import { EMPTY_LIBRARY, FRAME, MAX_SHEETS, MAX_SYMBOLS, SYM, dId, emptyDrawing, isCustomId, nextNumber, registerCustom, sanitizeDoc, sheetDims, type CustomSym, type DItem, type Drawing, type DrawingDoc, type DrawingKind, type Library } from '@/lib/hydrocore/drawingModel'
import { oneItem, reattach, type Sel } from '@/lib/hydrocore/drawingOps'
import { DEFAULT_SETTINGS, makeNum, units, type HcSettings } from '@/lib/hydrocore/settings'
import { drawingTabName, openDrawing } from '@/lib/hydrocore/tabs'
import FileMenu from './FileMenu'
import FullScreen from './FullScreen'
import DrawingEditor, { type SheetInfo } from './DrawingEditor'
import type { PanelTab } from './ListsPanel'

const newSymId = () => dId('c').replace(/[^a-z0-9_]/g, '')
/** The symbols a document needs, taken from the ones this tab knows. */
const customsOf = (doc: DrawingDoc): CustomSym[] => Array.from(new Set(doc.sheets.flatMap((s) => s.items.map((i) => i.sym)))).flatMap((id) => { const s = isCustomId(id) ? SYM[id] : undefined; return s?.shapes ? [{ ...s, shapes: s.shapes, portNames: s.portNames ?? [] }] : [] })
/** Registers the drawing's own symbols and the library. A symbol changed since the drawing was made stays as drawn, under a new id. */
function openDoc(doc: DrawingDoc, lib: Library): DrawingDoc {
  registerCustom(lib.symbols)
  registerCustom(lib.blocks.flatMap((b) => b.clip.customs ?? []).filter((c) => !lib.symbols.some((s) => s.id === c.id)))
  const swap = new Map<string, string>()
  for (const c of doc.customs ?? []) {
    const l = lib.symbols.find((x) => x.id === c.id)
    if (l && JSON.stringify(l) !== JSON.stringify(c)) { const id = newSymId(); swap.set(c.id, id); registerCustom([{ ...c, id }]) } else if (!l) registerCustom([c])
  }
  return swap.size ? { ...doc, sheets: doc.sheets.map((s) => ({ ...s, items: s.items.map((i) => (swap.has(i.sym) ? { ...i, sym: swap.get(i.sym)! } : i)) })) } : doc
}

const LIST = '/hydrocore/demo/tools/pfd-pid'
type Ref = { id: string; name: string }

export default function DrawingApp({ id, kind, initialName, initial, projectId: pid0, linkedFlowsheet, projects, pfds, library: library0 = EMPTY_LIBRARY, settings = DEFAULT_SETTINGS }: {
  id: string
  kind: DrawingKind
  initialName: string
  initial: DrawingDoc
  projectId: string | null
  linkedFlowsheet: Flowsheet | null
  projects: Ref[]
  pfds: Ref[]
  library?: Library
  settings?: HcSettings
}) {
  const [doc, setDoc] = useState<DrawingDoc>(() => openDoc(initial, library0))
  const [library, setLibrary] = useState<Library>(library0)
  const [panel, setPanel] = useState<PanelTab | null>(null)
  const [active, setActive] = useState(initial.sheets[0].id)
  const [focus, setFocus] = useState<{ sheet: string; sel: Sel; n: number } | null>(null)
  const sheet = doc.sheets.find((x) => x.id === active) ?? doc.sheets[0]
  const sheetIdx = doc.sheets.indexOf(sheet)
  const [name, setName] = useState(initialName)
  const [projectId, setProjectId] = useState<string | null>(pid0)
  const [fs, setFs] = useState<Flowsheet | null>(linkedFlowsheet)
  const [save, setSave] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved')

  const result = useMemo(() => (fs ? solveBalance(fs) : null), [fs])
  const num = makeNum(settings)
  const U = units(settings.units)

  // ----- saving. `rev` counts changes and `done` is the one that is stored.
  const [auto, setAutoState] = useState(true)
  const [saveErr, setSaveErr] = useState('')
  const [savedAt, setSavedAt] = useState('')
  const [elsewhere, setElsewhere] = useState(false)
  const [asking, setAsking] = useState(false)
  const [notice, setNotice] = useState('')
  const latest = useRef({ doc, name }), seen = useRef({ doc, name }), rev = useRef(0), done = useRef(0), busy = useRef<Promise<boolean> | null>(null), away = useRef(false)
  latest.current = { doc, name }
  const payload = () => ({ ...latest.current.doc, customs: customsOf(latest.current.doc) })
  const store = useCallback(async (): Promise<boolean> => {
    if (away.current) return false
    // One request at a time, so an older version never arrives after a newer one
    while (busy.current) await busy.current
    if (away.current) return false
    if (done.current === rev.current) { setSave('saved'); return true }
    const run = (async () => {
      const r = rev.current
      setSave('saving')
      const res = await fetch(`/api/hydrocore/drawings/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: latest.current.name, data: payload() }) }).catch(() => null)
      if (!res?.ok) { const j = res ? await res.json().catch(() => ({})) : {}; setSaveErr(j.error || 'Could not save. Check your connection.'); setSave('error'); return false }
      done.current = Math.max(done.current, r)
      setSaveErr(''); setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))
      setSave(done.current === rev.current ? 'saved' : 'dirty')
      return true
    })()
    busy.current = run
    try { return await run } finally { busy.current = null }
  }, [id])
  useEffect(() => { try { if (localStorage.getItem('hc-draw-autosave') === '0') setAutoState(false) } catch { /* default */ } }, [])
  const setAuto = (on: boolean) => { setAutoState(on); try { localStorage.setItem('hc-draw-autosave', on ? '1' : '0') } catch { /* not kept */ } }
  useEffect(() => {
    if (seen.current.doc === doc && seen.current.name === name) return
    seen.current = { doc, name }
    rev.current++
    setSave('dirty')
  }, [doc, name])
  useEffect(() => {
    if (!auto || elsewhere || done.current === rev.current) return
    const t = setTimeout(() => { void store() }, 1000)
    return () => clearTimeout(t)
  }, [doc, name, auto, elsewhere, store])
  // Leaving for another page of HydroCore keeps the last second of work
  const autoRef = useRef(auto)
  autoRef.current = auto
  useEffect(() => () => { if (autoRef.current && done.current !== rev.current) void store() }, [store])
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (done.current !== rev.current && !away.current) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', f)
    return () => window.removeEventListener('beforeunload', f)
  }, [])
  const leave = (e: React.MouseEvent) => { if (!auto && done.current !== rev.current && !away.current && !window.confirm('This drawing has unsaved changes. Leave without saving?')) e.preventDefault() }
  // File, Close. A tab the browser will not close goes back to the list.
  const [closing, setClosing] = useState(false)
  const gone = () => { done.current = rev.current; window.close(); setTimeout(() => window.location.assign(LIST), 250) }
  const close = async () => {
    if (away.current || done.current === rev.current || (auto && (await store()))) gone()
    else setClosing(true)
  }
  // The same drawing in two tabs would overwrite itself: the tab opened last keeps it
  useEffect(() => {
    window.name = drawingTabName(id)
    if (typeof BroadcastChannel === 'undefined') return
    const ch = new BroadcastChannel('hc-drawing'), me = Math.random().toString(36).slice(2)
    ch.onmessage = (e) => { if (e.data?.id === id && e.data.me !== me) { away.current = true; setElsewhere(true) } }
    ch.postMessage({ id, me })
    return () => ch.close()
  }, [id])
  // The installed app writes its own name in front of the title
  useEffect(() => { document.title = window.matchMedia('(display-mode: browser)').matches ? `${name || 'Drawing'} · HydroCore` : name || 'Drawing' }, [name])
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 8000); return () => clearTimeout(t) }, [notice])

  const create = async (body: object): Promise<{ id?: string; error?: string }> => {
    const r = await fetch('/api/hydrocore/drawings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'data', ...body }) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    return r?.ok && j.id ? { id: j.id } : { error: j.error || 'Could not save. Check your connection and try again.' }
  }
  const saveAs = async (as: string): Promise<string | null> => {
    // With automatic saving the original gets the last changes too; without it, it stays as it was saved
    if (auto && !(await store()) && done.current !== rev.current && !away.current) return 'The original could not be saved. Check your connection and try again.'
    const r = await create({ kind, name: as, projectId, data: payload() })
    if (!r.id) return r.error!
    done.current = rev.current
    window.location.assign(`/hydrocore/demo/d/${r.id}`)
    return null
  }
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'hydrocore-drawing', v: 1, kind, name, data: payload() })], { type: 'application/json' }))
    a.download = `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'drawing'}.hydrocore`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  const openFile = async (f: File) => {
    const raw = f.size > 1_500_000 ? null : await f.text().then((t) => JSON.parse(t)).catch(() => null)
    if (raw?.app !== 'hydrocore-drawing') { setNotice('This file is not a HydroCore drawing.'); return }
    const r = await create({ kind: raw.kind, name: String(raw.name ?? '').slice(0, 80) || f.name.replace(/\.\w+$/, ''), data: raw.data })
    if (r.id) { setNotice('The file was added to your drawings and opened in its own tab.'); openDrawing(r.id) } else setNotice(r.error!)
  }
  const keys = useRef({ store, ask: () => setAsking(true) })
  keys.current = { store, ask: () => setAsking(true) }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 's') return
      e.preventDefault(); e.stopPropagation()
      if (e.shiftKey) { keys.current.ask(); return }
      // A list cell is stored when it is left, so leave it first
      const t = document.activeElement as HTMLElement | null
      t?.blur?.()
      setTimeout(() => { void keys.current.store() }, 0)
      t?.focus?.()
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [])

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
    const got = sanitizeDoc(j.drawing?.data, 'pfd')
    registerCustom((got?.customs ?? []).filter((c) => !SYM[c.id]))
    return got?.sheets[0] ?? null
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
    const it = tag ? doc.sheets.find((x) => x.id === sid)?.items.find((i) => i.sym === 'offpage' && i.tag === tag) : undefined
    setActive(sid)
    setFocus(it ? { sheet: sid, sel: oneItem(it.id), n: Date.now() } : null)
  }, [doc])
  const show = useCallback((sid: string, sel: Sel) => { setActive(sid); setFocus({ sheet: sid, sel, n: Date.now() }) }, [])
  const patchItem = (sid: string, id: string, p: Partial<DItem>) => setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === sid ? { ...x, items: x.items.map((i) => (i.id === id ? { ...i, ...p } : i)) } : x)) }))

  // ---- the user's library ----
  const saveLibrary = async (next: Library): Promise<string | null> => {
    const r = await fetch('/api/hydrocore/library', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) }).catch(() => null)
    if (!r || !r.ok) { const j = r ? await r.json().catch(() => ({})) : {}; return j.error || 'Could not save. Check your connection and try again.' }
    setLibrary(next)
    return null
  }
  const saveSymbol = async (c: CustomSym): Promise<string | null> => {
    const old = library.symbols.some((s) => s.id === c.id)
    if (!old && library.symbols.length >= MAX_SYMBOLS) return `You can keep up to ${MAX_SYMBOLS} symbols. Delete one first.`
    const err = await saveLibrary({ ...library, symbols: old ? library.symbols.map((s) => (s.id === c.id ? c : s)) : [...library.symbols, c] })
    if (err) return err
    registerCustom([c])
    // Lines follow the nozzles of the changed symbol; an end whose nozzle is gone becomes free
    if (old) setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((s) => {
      const ids = new Set(s.items.filter((i) => i.sym === c.id).map((i) => i.id))
      if (!ids.size) return s
      const gone = (e?: { item: string; port: number }) => !!e && ids.has(e.item) && e.port >= c.ports.length
      const lines = s.lines.map((l) => { const x = { ...l }; if (gone(x.from)) delete x.from; if (gone(x.to)) delete x.to; return x })
      return { ...s, lines: reattach(lines, s.items, ids, lines) }
    }) }))
    return null
  }
  const setLogo = (logo?: string) => {
    setDoc((cur) => { const { logo: _l, ...r } = cur; return logo ? { ...r, logo } : r })
    if (logo && logo !== library.logo) void saveLibrary({ ...library, logo })
  }
  const addSheet = () => {
    if (doc.sheets.length >= MAX_SHEETS) return
    const base = sheet.title
    const n = doc.sheets.length + 1
    let name = `Sheet ${n}`
    for (let k = n; doc.sheets.some((x) => x.name === name); k++) name = `Sheet ${k + 1}`
    const sid = dId('s')
    const nd = emptyDrawing(kind)
    setDoc((cur) => ({ ...cur, sheets: [...cur.sheets, { ...nd, table: false, ...(sheet.size ? { size: sheet.size } : {}), title: { ...base, title: name, number: nextNumber(base.number, cur.sheets.map((x) => x.title.number)) }, id: sid, name }] }))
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
  /** Drops one tab on another: it takes that place. */
  const placeSheet = (from: string, to: string) => {
    if (from === to) return
    setDoc((cur) => { const m = cur.sheets.find((x) => x.id === from), i = cur.sheets.findIndex((x) => x.id === to); if (!m || i < 0) return cur; const a = cur.sheets.filter((x) => x.id !== from); a.splice(i, 0, m); return { ...cur, sheets: a } })
  }
  /** Create the matching connector on the target sheet, at the opposite edge, and link it back. */
  const pairConnector = (it: DItem) => {
    if (!it.toSheet) return
    const target = doc.sheets.find((x) => x.id === it.toSheet)
    if (!target || target.items.some((i) => i.sym === 'offpage' && i.tag === it.tag)) return
    const incoming = sheet.lines.some((l) => l.to?.item === it.id)
    const x = incoming ? FRAME + 40 : sheetDims(target).w - FRAME - 40 - 76
    const pair: DItem = { id: dId('i'), sym: 'offpage', x, y: it.y, rot: it.rot, tag: it.tag, toSheet: sheet.id, ...(it.text ? { text: it.text } : {}) }
    setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === target.id ? { ...x, items: [...x.items, pair] } : x)) }))
    show(target.id, oneItem(pair.id))
  }
  const [editing, setEditing] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const [tabMenu, setTabMenu] = useState<{ id: string; left: number; bottom: number } | null>(null)
  const openTabMenu = (id: string, tab: Element) => { setConfirmDel(null); const r = tab.getBoundingClientRect(); setTabMenu({ id, left: Math.max(8, Math.min(window.innerWidth - 184, r.left + 8)), bottom: window.innerHeight - r.top + 4 }) }
  useEffect(() => {
    if (!tabMenu) return
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('[data-tabmenu]')) setTabMenu(null) }
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off)
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off) }
  }, [tabMenu])

  // Shown at the bottom of the drawing area, from its left edge
  const tabs = (
      <nav aria-label="Sheets" className="flex min-w-0 shrink overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        <div className="flex items-start pl-1 pr-3">
        {doc.sheets.map((x, i) => {
          const on = x.id === sheet.id
          const links = x.items.filter((it) => it.sym === 'offpage' && it.toSheet).length
          return (
            <div key={x.id} data-on={on || undefined} className="hc-tab flex shrink-0 items-center gap-1.5 text-xs"
              draggable={editing !== x.id} onDragStart={(e) => { e.dataTransfer.setData('text/hc-sheet', x.id); e.dataTransfer.effectAllowed = 'move' }}
              onDragOver={(e) => { if (e.dataTransfer.types.includes('text/hc-sheet')) e.preventDefault() }}
              onDrop={(e) => { const from = e.dataTransfer.getData('text/hc-sheet'); if (from) { e.preventDefault(); placeSheet(from, x.id) } }}
              onContextMenu={(e) => { e.preventDefault(); go(x.id); openTabMenu(x.id, e.currentTarget) }}>
              {editing === x.id ? (
                <input
                  autoFocus defaultValue={x.name} aria-label="Sheet name" onFocus={(e) => e.target.select()}
                  onBlur={(e) => { renameSheet(x.id, e.target.value); setEditing(null) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(null) }}
                  className="h-6 w-36 rounded border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-white focus:outline-none"
                />
              ) : (
                <button type="button" aria-current={on ? 'page' : undefined} onClick={() => go(x.id)} onDoubleClick={() => setEditing(x.id)} title="Click to open, double-click to rename, drag to reorder" className="flex h-full max-w-[200px] items-center gap-1.5 font-semibold">
                  <span className="truncate">{x.name}</span>
                  {links > 0 && <span title={`${links} linked off-page connector${links > 1 ? 's' : ''}`} className="font-mono text-[10px] opacity-75">⇄{links}</span>}
                </button>
              )}
              {on && editing !== x.id && <button type="button" aria-label={`Options for ${x.name}`} aria-expanded={tabMenu?.id === x.id} data-tabmenu onClick={(e) => (tabMenu ? setTabMenu(null) : openTabMenu(x.id, e.currentTarget.parentElement!))} className="-mr-2 flex h-6 w-5 items-center justify-center rounded text-[10px] hover:bg-black/10">▾</button>}
            </div>
          )
        })}
        <button type="button" onClick={addSheet} disabled={doc.sheets.length >= MAX_SHEETS} title="Add a sheet for another process area" className="ml-3 flex h-8 shrink-0 items-center gap-1 px-2 text-xs font-semibold text-slate-300 hover:text-[#93D419] disabled:opacity-40">+ Sheet</button>
        </div>
      </nav>
  )

  return (
    <div data-hc-root className={`hc-desk h-screen bg-[#0b1220] text-slate-200 ${settings.theme === 'light' ? 'hc-light' : ''}`}>
    <div className="hc-window flex h-full flex-col bg-[#0b1220]">
      <header className="grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-[#1f2b45] px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href="/hydrocore/demo" onClick={leave} title="HydroCore home" aria-label="HydroCore home" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#93D419]">
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#0b1220" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v6L4 19a2 2 0 002 3h12a2 2 0 002-3l-6-10V3" /></svg>
          </Link>
          <FileMenu name={name} auto={auto} onAuto={setAuto} onSave={() => { void store() }} onSaveAs={saveAs} onDownload={download} onOpenFile={(f) => { void openFile(f) }} asking={asking} onAsk={setAsking} onClose={() => { void close() }} />
          <ToolVersion slug="pfd-pid" />
        </div>
        <div className="flex min-w-0 flex-col items-center">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${kind === 'pfd' ? 'bg-[#1d3a12] text-[#93D419]' : 'bg-[#0c2a3a] text-sky-300'}`}>{kind === 'pfd' ? 'PFD' : 'P&ID'}</span>
            <input
              aria-label="Drawing name" title="Click to rename"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 80))}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur() }}
              style={{ width: `calc(${Math.max(8, Math.min(44, name.length)) * 0.92}ch + 1.25rem)` }}
              className="h-7 min-w-0 max-w-full truncate rounded-lg border border-transparent bg-transparent px-2 text-center text-sm font-semibold text-white hover:border-[#1f2b45] focus:border-[#93D419] focus:outline-none"
            />
          </div>
          <span className="max-w-full truncate text-[11px] leading-4 text-slate-400" aria-live="polite">
            {elsewhere ? 'Open in another tab' : save === 'saving' ? 'Saving…' : save === 'dirty' ? 'Unsaved changes' : save === 'error' ? <span className="text-red-300">{saveErr}</span> : <span title={savedAt ? `Saved at ${savedAt}` : undefined}>All changes saved</span>}
          </span>
        </div>
        <div className="flex min-w-0 items-center justify-end gap-3">
          {kind === 'pfd' && (
            <span className="hidden truncate text-xs text-slate-400 md:inline">
              {projectId && linkedName ? (
                <>Stream table from <Link href={`/hydrocore/demo/p/${projectId}`} onClick={leave} className="text-slate-300 underline decoration-slate-600 hover:text-white">{linkedName}</Link> · <button type="button" onClick={() => onLinkProject(null)} className="hover:text-white">unlink</button></>
              ) : 'Not linked to a flowsheet'}
            </span>
          )}
          <FullScreen />
          <button type="button" onClick={() => { void store() }} disabled={elsewhere || save === 'saving' || save === 'saved'} title="Save (Ctrl+S)" className="h-8 shrink-0 rounded-lg bg-[#93D419] px-3.5 text-xs font-bold text-[#0b1220] hover:brightness-110 disabled:bg-[#1a2744] disabled:text-slate-400">Save</button>
        </div>
      </header>
      {closing && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div role="alertdialog" aria-label="Unsaved changes" className="w-full max-w-sm rounded-xl border border-[#2a3a5c] bg-[#111c33] p-5 shadow-2xl" onKeyDown={(e) => { if (e.key === 'Escape') setClosing(false); e.stopPropagation() }}>
            <div className="text-sm font-bold text-white">Save the changes to “{name}”?</div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{save === 'error' ? saveErr : 'Changes you do not save are lost.'}</p>
            <div className="mt-4 flex gap-2 text-xs font-semibold">
              <button type="button" onClick={gone} className="h-8 rounded-lg border border-[#1f2b45] px-3 text-red-300 hover:bg-red-500/10">Do not save</button>
              <button type="button" onClick={() => setClosing(false)} className="ml-auto h-8 rounded-lg border border-[#1f2b45] px-3 text-slate-200 hover:bg-white/5">Cancel</button>
              <button type="button" autoFocus onClick={async () => { if (await store()) gone() }} className="h-8 rounded-lg bg-[#93D419] px-3 text-[#0b1220] hover:brightness-110">Save and close</button>
            </div>
          </div>
        </div>
      )}
      {elsewhere && <div role="alert" className="flex items-center gap-3 border-b border-[#1f2b45] bg-[#3b2a0f] px-4 py-2 text-xs text-amber-200">This drawing was opened in another tab, so changes here are no longer saved.<button type="button" onClick={() => window.location.reload()} className="rounded-lg border border-amber-300/50 px-2.5 py-1 font-semibold hover:bg-white/10">Continue in this tab</button></div>}
      {notice && <div role="status" className="flex items-center gap-3 border-b border-[#1f2b45] bg-[#1a2744] px-4 py-2 text-xs text-slate-200">{notice}<button type="button" aria-label="Close message" onClick={() => setNotice('')} className="ml-auto text-base leading-none">×</button></div>}
      <p className="border-b border-[#1f2b45] bg-[#1a2744] px-4 py-2 text-xs text-slate-300 lg:hidden">The drawing editor needs a wider screen. Open it on a laptop or desktop for the symbol library and properties.</p>
      <DrawingEditor
        kind={kind}
        key={sheet.id}
        tabs={tabs}
        drawing={sheet}
        onChange={onSheetChange}
        sheets={sheetInfo}
        sheetId={sheet.id}
        sheetNo={`${sheetIdx + 1} of ${doc.sheets.length}`}
        onGoSheet={go}
        onPair={pairConnector}
        focus={focus && focus.sheet === sheet.id ? focus : undefined}
        doc={doc}
        library={library}
        onLibrary={saveLibrary}
        onSymbol={saveSymbol}
        onPatchItem={patchItem}
        onShow={show}
        onLogo={setLogo}
        panel={panel}
        onPanel={setPanel}
        linked={fs && result ? { fs, result } : null}
        projectId={projectId}
        projects={projects}
        onLinkProject={onLinkProject}
        pfds={pfds}
        loadPfd={loadPfd}
        fmt={{ num, flowOut: U.flowOut, massOut: U.massOut, flowUnit: U.flowUnit, massUnit: U.massUnit }}
        author={settings.name || ''}
      />
      {tabMenu && (() => {
        const i = doc.sheets.findIndex((x) => x.id === tabMenu.id), item = 'block w-full rounded-lg px-3 py-1.5 text-left text-slate-200 hover:bg-white/10 disabled:opacity-40'
        if (i < 0) return null
        return (
          <div data-tabmenu style={{ left: tabMenu.left, bottom: tabMenu.bottom }} className="fixed z-40 w-44 rounded-lg border border-[#2a3a5c] bg-[#111c33] p-1 text-xs shadow-2xl">
            <button type="button" className={item} onClick={() => { setEditing(tabMenu.id); setTabMenu(null) }}>Rename</button>
            <button type="button" className={item} disabled={i === 0} onClick={() => moveSheet(tabMenu.id, -1)}>Move left</button>
            <button type="button" className={item} disabled={i === doc.sheets.length - 1} onClick={() => moveSheet(tabMenu.id, 1)}>Move right</button>
            {confirmDel === tabMenu.id
              ? <div className="flex items-center gap-2 px-3 py-1.5 text-slate-200">Delete this sheet?<button type="button" onClick={() => { deleteSheet(tabMenu.id); setConfirmDel(null); setTabMenu(null) }} className="font-bold text-red-300">Yes</button><button type="button" onClick={() => setConfirmDel(null)}>No</button></div>
              : <button type="button" className={item} disabled={doc.sheets.length < 2} onClick={() => setConfirmDel(tabMenu.id)}>Delete</button>}
          </div>
        )
      })()}
    </div>
    </div>
  )
}
