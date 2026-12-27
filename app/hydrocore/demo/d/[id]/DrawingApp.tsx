'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '../../hc-light.css'
import { sanitizeFlowsheet, solveBalance, type Flowsheet } from '@/lib/hydrocore/flowsheet'
import { allLists, isLegendSheet, legendItems, listFor } from '@/lib/hydrocore/drawingPlus'
import { EMPTY_LIBRARY, FRAME, MAX_SHEETS, MAX_SYMBOLS, SYM, dId, emptyDrawing, isCustomId, nextNumber, registerCustom, sanitizeDoc, sheetDims, type CustomSym, type DItem, type Drawing, type DrawingDoc, type Sheet, type Tbl, type DrawingKind, type Library } from '@/lib/hydrocore/drawingModel'
import { oneItem, reattach, type Sel } from '@/lib/hydrocore/drawingOps'
import { DEFAULT_SETTINGS, makeNum, units, type HcSettings } from '@/lib/hydrocore/settings'
import { tabFor } from '@/lib/hydrocore/tabs'
import AppBar from '../../file/AppBar'
import HowTo from '../../help/HowTo'
import { useDocument } from '../../file/useDocument'
import Versions from './Versions'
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

export default function DrawingApp({ id, kind, initialName, initial, projectId: pid0, linkedFlowsheet, projects, pfds, others = [], library: library0 = EMPTY_LIBRARY, settings = DEFAULT_SETTINGS, savedOn }: {
  id: string
  kind: DrawingKind
  initialName: string
  initial: DrawingDoc
  projectId: string | null
  linkedFlowsheet: Flowsheet | null
  projects: Ref[]
  pfds: Ref[]
  others?: Ref[]
  library?: Library
  settings?: HcSettings
  /** When the drawing was last saved, as this page got it. */
  savedOn?: string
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

  // ----- undo: one history for the whole drawing, so it survives a change of sheet and covers added and deleted sheets
  type Snap = { doc: DrawingDoc; active: string }
  const now = useRef<Snap>({ doc, active })
  now.current = { doc, active: sheet.id }
  const past = useRef<Snap[]>([]), future = useRef<Snap[]>([])
  /** Remembers the drawing before a change. `orig` is the open sheet as it was, when it has already moved on. */
  const mark = useCallback((orig?: Drawing) => {
    const { doc: cur, active: at } = now.current
    past.current = [...past.current.slice(-60), { doc: orig ? { ...cur, sheets: cur.sheets.map((x) => (x.id === at ? { ...orig, id: x.id, name: x.name } : x)) } : cur, active: at }]
    future.current = []
  }, [])
  const step = useCallback((from: typeof past, to: typeof past) => {
    const s = from.current.pop()
    if (!s) return
    to.current.push(now.current)
    setDoc(s.doc); setFocus(null)
    setActive(s.doc.sheets.some((x) => x.id === s.active) ? s.active : s.doc.sheets[0].id)
  }, [])
  const undo = useCallback(() => step(past, future), [step]), redo = useCallback(() => step(future, past), [step])
  const canUndo = past.current.length > 0, canRedo = future.current.length > 0
  const history = useMemo(() => ({ mark, undo, redo, canUndo, canRedo }), [mark, undo, redo, canUndo, canRedo])

  const result = useMemo(() => (fs ? solveBalance(fs) : null), [fs])
  const num = makeNum(settings)
  const U = units(settings.units)

  // ----- saving
  const file = useDocument({
    type: 'd', id, name, list: LIST, stamp: savedOn,
    body: () => ({ name, data: { ...doc, customs: customsOf(doc) } }),
    content: () => ({ kind, projectId, data: { ...doc, customs: customsOf(doc) } }),
  })
  const seen = useRef({ doc, name }), { touch } = file
  useEffect(() => {
    if (seen.current.doc === doc && seen.current.name === name) return
    seen.current = { doc, name }
    touch()
  }, [doc, name, touch])

  const { linkTo } = file
  const onLinkProject = useCallback(async (pid: string | null) => {
    if (!pid) {
      await linkTo({ projectId: null })
      setProjectId(null); setFs(null)
      return null
    }
    const r = await fetch(`/api/hydrocore/projects/${pid}`).catch(() => null)
    if (!r || !r.ok) return null
    const j = await r.json()
    const f = sanitizeFlowsheet(j.project?.data)
    await linkTo({ projectId: pid })
    setProjectId(pid); setFs(f)
    return f
  }, [linkTo])

  const loadPfd = useCallback(async (pfdId: string) => {
    const r = await fetch(`/api/hydrocore/drawings/${pfdId}`).catch(() => null)
    if (!r || !r.ok) return null
    const j = await r.json()
    const got = sanitizeDoc(j.drawing?.data, 'pfd')
    registerCustom((got?.customs ?? []).filter((c) => !SYM[c.id]))
    return got?.sheets[0] ?? null
  }, [])

  const loadDoc = useCallback(async (did: string) => {
    const r = await fetch(`/api/hydrocore/drawings/${did}`).catch(() => null)
    const j = r?.ok ? await r.json() : null, got = sanitizeDoc(j?.drawing?.data, j?.drawing?.kind === 'pid' ? 'pid' : 'pfd')
    registerCustom((got?.customs ?? []).filter((c) => !SYM[c.id]))
    return got ?? null
  }, [])
  const [versions, setVersions] = useState(false)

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
  const patched = useRef({ key: '', t: 0 })
  const patchItem = (sid: string, id: string, p: Partial<DItem>) => { const key = `${sid}/${id}/${Object.keys(p)}`, t = Date.now(); if (patched.current.key !== key || t - patched.current.t > 1500) mark(); patched.current = { key, t }; setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === sid ? { ...x, items: x.items.map((i) => (i.id === id ? { ...i, ...p } : i)) } : x)) })) }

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
    if (old) mark()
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
    mark()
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
    mark()
    setDoc((cur) => ({ ...cur, sheets: [...cur.sheets, { ...nd, table: false, ...(sheet.size ? { size: sheet.size } : {}), title: { ...base, title: name, number: nextNumber(base.number, cur.sheets.map((x) => x.title.number)) }, id: sid, name }] }))
    go(sid)
    setEditing(sid)
  }
  /** A sheet that explains the drawing: its parts read the symbols, codes and sheets in use. Again: lays the parts out anew, own wording stays. */
  const legend = () => {
    const old = doc.sheets.find(isLegendSheet)
    if (old) {
      mark()
      const names: Record<string, Record<string, string>> = {}
      old.items.forEach((i) => { if (i.tbl?.names) names[i.tbl.src] = i.tbl.names })
      const rest = { ...old, items: old.items.filter((i) => i.sym !== 'autotable') }
      setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === old.id ? { ...x, items: [...rest.items, ...legendItems(cur.sheets, x, names)] } : x)) }))
      go(old.id)
      return
    }
    if (doc.sheets.length >= MAX_SHEETS) { file.setNotice(`A drawing can have up to ${MAX_SHEETS} sheets.`); return }
    let name = 'Legend'
    for (let k = 2; doc.sheets.some((x) => x.name === name); k++) name = `Legend ${k}`
    const sid = dId('s'), base = sheet.title
    const s: Sheet = { ...emptyDrawing(kind), table: false, ...(sheet.size ? { size: sheet.size } : {}), title: { ...base, title: 'Legend, codes and sheet list', rev: 'A', number: nextNumber(base.number, doc.sheets.map((x) => x.title.number)) }, id: sid, name }
    const all = [s, ...doc.sheets]
    mark()
    setDoc((cur) => ({ ...cur, sheets: [{ ...s, items: legendItems(all, s) }, ...cur.sheets] }))
    go(sid)
  }
  // Sheets with equipment of their own, and the plain equipment lists on them
  const own = (x: Sheet) => x.items.some((i) => i.sym === 'autotable' && i.tbl?.src === 'equipment' && !i.tbl.all), withEq = doc.sheets.filter((x) => allLists([x])[0].rows.length > 0)
  const everywhere = withEq.length > 0 && withEq.every(own)
  const onEverywhere = () => {
    mark()
    if (everywhere) { setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (own(x) ? { ...x, items: x.items.filter((i) => !(i.sym === 'autotable' && i.tbl?.src === 'equipment' && !i.tbl.all)) } : x)) })); file.setNotice('The equipment lists are off the sheets.'); return }
    const put = new Map(withEq.filter((x) => !own(x)).map((x) => [x.id, listFor(doc.sheets, x, 'equipment', false)])), tight = doc.sheets.filter((x) => put.get(x.id)?.full).map((x) => x.name)
    setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (put.has(x.id) ? { ...x, items: [...x.items, put.get(x.id)!.item] } : x)) }))
    file.setNotice(`Equipment list added to ${put.size} ${put.size === 1 ? 'sheet' : 'sheets'}.${tight.length ? ` No free room on ${tight.join(', ')}: drag the list to its place.` : ''}`)
  }
  const onTotal = () => {
    const old = doc.sheets.find((x) => x.items.length === 1 && x.items[0].tbl?.src === 'equipment' && x.items[0].tbl.all)
    if (old) { go(old.id); return }
    if (doc.sheets.length >= MAX_SHEETS) { file.setNotice(`A drawing can have up to ${MAX_SHEETS} sheets.`); return }
    const n = allLists(doc.sheets)[0].rows.length, sid = dId('s'), base = sheet.title, e = emptyDrawing(kind), size = sheet.size ? { size: sheet.size } : {}, fits = n * 17 + 60 < sheetDims({ ...e, ...size }).h - 2 * FRAME - 230
    let name = 'Equipment list'
    for (let k = 2; doc.sheets.some((x) => x.name === name); k++) name = `Equipment list ${k}`
    const tbl: Tbl = fits ? { src: 'equipment', all: true } : { src: 'equipment', all: true, list: true, per: 50 }
    mark()
    setDoc((cur) => ({ ...cur, sheets: [...cur.sheets, { ...e, table: false, ...size, title: { ...base, title: 'Equipment list', rev: 'A', number: nextNumber(base.number, cur.sheets.map((x) => x.title.number)) }, id: sid, name, items: [{ id: dId('i'), sym: 'autotable', rot: 0, x: FRAME + 50, y: FRAME + 46, tag: '', tbl }] }] }))
    go(sid)
  }
  const renameSheet = (sid: string, name: string) => {
    const v = name.trim().slice(0, 40)
    if (!v || doc.sheets.some((x) => x.id === sid && x.name === v)) return
    mark()
    setDoc((cur) => ({ ...cur, sheets: cur.sheets.map((x) => (x.id === sid ? { ...x, name: v, title: x.title.title === x.name || !x.title.title ? { ...x.title, title: v } : x.title } : x)) }))
  }
  const deleteSheet = (sid: string) => {
    if (doc.sheets.length < 2) return
    const rest = doc.sheets.filter((x) => x.id !== sid).map((x) => ({
      ...x, items: x.items.map((i) => (i.toSheet === sid ? (({ toSheet: _t, ...r }) => r)(i) : i)),
    }))
    mark()
    setDoc((cur) => ({ ...cur, sheets: rest }))
    if (active === sid) go(rest[Math.max(0, doc.sheets.findIndex((x) => x.id === sid) - 1)].id)
  }
  const moveSheet = (sid: string, dir: -1 | 1) => {
    mark()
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
    mark()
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
    mark()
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

  // The open sheet's tab stays in view, also when there are more tabs than room
  const tabRow = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = tabRow.current, t = row?.querySelector<HTMLElement>('[data-on]')
    if (!row || !t) return
    const a = row.getBoundingClientRect(), b = t.getBoundingClientRect()
    if (b.left < a.left + 8) row.scrollLeft -= a.left + 8 - b.left; else if (b.right > a.right - 28) row.scrollLeft += b.right - a.right + 28
  }, [active, doc.sheets.length])

  // Shown at the bottom of the drawing area, from its left edge
  const tabs = (
      <nav aria-label="Sheets" className="flex min-w-0 shrink">
        <div ref={tabRow} onWheel={(e) => { if (tabRow.current && !e.shiftKey) tabRow.current.scrollLeft += e.deltaY }} className="flex min-w-0 items-start overflow-x-auto pl-1 pr-5" style={{ scrollbarWidth: 'none', maskImage: 'linear-gradient(to right, #000 calc(100% - 24px), transparent)', WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 24px), transparent)' }}>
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
        </div>
        <button type="button" onClick={addSheet} disabled={doc.sheets.length >= MAX_SHEETS} title="Add a sheet for another process area" className="mr-1 flex h-8 shrink-0 items-center gap-1 px-2 text-xs font-semibold text-slate-300 hover:text-[#93D419] disabled:opacity-40">+ Sheet</button>
      </nav>
  )

  return (
    <div data-hc-root className={`flex h-screen flex-col bg-[#0b1220] text-slate-200 ${settings.theme === 'light' ? 'hc-light' : ''}`}>
      <AppBar doc={file} tool="pfd-pid" name={name} onName={setName} extra={[{ label: 'Version history…', run: () => setVersions(true) }]}>
        {kind === 'pfd' && projectId && linkedName && (
          <span className="mr-2 hidden truncate text-xs text-slate-400 md:inline">Stream table from <a href={`/hydrocore/demo/p/${projectId}`} {...tabFor(`/hydrocore/demo/p/${projectId}`)} className="text-slate-300 underline decoration-slate-600 hover:text-white">{linkedName}</a> · <button type="button" onClick={() => onLinkProject(null)} className="hover:text-white">unlink</button></span>
        )}
        <HowTo slug="pfd-pid" small />
      </AppBar>
      <p className="border-b border-[#1f2b45] bg-[#1a2744] px-4 py-2 text-xs text-slate-300 lg:hidden">The drawing editor needs a wider screen. Open it on a laptop or desktop for the symbol library and properties.</p>
      <DrawingEditor
        kind={kind}
        key={sheet.id}
        tabs={tabs}
        drawing={sheet}
        onChange={onSheetChange}
        history={history}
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
        onLegend={legend}
        everywhere={everywhere}
        onEverywhere={onEverywhere}
        onTotal={onTotal}
        onVersions={() => setVersions(true)}
        panel={panel}
        onPanel={setPanel}
        linked={fs && result ? { fs, result } : null}
        projectId={projectId}
        projects={projects}
        onLinkProject={onLinkProject}
        pfds={pfds}
        loadPfd={loadPfd}
        others={others}
        loadDoc={loadDoc}
        fmt={{ num, flowOut: U.flowOut, massOut: U.massOut, flowUnit: U.flowUnit, massUnit: U.massUnit }}
        author={settings.name || ''}
      />
      {versions && <Versions id={id} kind={kind} save={file.save} onClose={() => setVersions(false)} onOpen={(d, text) => { const next = openDoc(d, library); mark(); setDoc(next); setActive(next.sheets[0].id); setFocus(null); setVersions(false); file.setNotice(text) }} />}
      {tabMenu && (() => {
        const i = doc.sheets.findIndex((x) => x.id === tabMenu.id), item = 'block w-full rounded-md px-3 py-1.5 text-left text-slate-200 hover:bg-white/10 disabled:opacity-40'
        if (i < 0) return null
        return (
          <div data-tabmenu style={{ left: tabMenu.left, bottom: tabMenu.bottom }} className="fixed z-40 w-44 rounded-md border border-[#2a3a5c] bg-[#111c33] p-1 text-xs shadow-2xl">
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
  )
}
