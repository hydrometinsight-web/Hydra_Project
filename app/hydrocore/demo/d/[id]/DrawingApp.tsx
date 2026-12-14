'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '../../hc-light.css'
import { sanitizeFlowsheet, solveBalance, type Flowsheet } from '@/lib/hydrocore/flowsheet'
import { sanitizeDrawing, type Drawing, type DrawingKind } from '@/lib/hydrocore/drawingModel'
import { DEFAULT_SETTINGS, makeNum, units, type HcSettings } from '@/lib/hydrocore/settings'
import DrawingEditor from './DrawingEditor'

type Ref = { id: string; name: string }

export default function DrawingApp({ id, kind, initialName, initial, projectId: pid0, linkedFlowsheet, projects, pfds, settings = DEFAULT_SETTINGS }: {
  id: string
  kind: DrawingKind
  initialName: string
  initial: Drawing
  projectId: string | null
  linkedFlowsheet: Flowsheet | null
  projects: Ref[]
  pfds: Ref[]
  settings?: HcSettings
}) {
  const [d, setD] = useState<Drawing>(initial)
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
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, data: d }),
      }).catch(() => null)
      setSave(r && r.ok ? 'saved' : 'error')
    }, 1000)
    return () => clearTimeout(t)
  }, [d, name, id])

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
    return sanitizeDrawing(j.drawing?.data, 'pfd') ?? null
  }, [])

  const linkedName = projects.find((p) => p.id === projectId)?.name

  return (
    <div data-hc-root className={`flex h-screen flex-col bg-[#0b1220] text-slate-200 ${settings.theme === 'light' ? 'hc-light' : ''}`}>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#1f2b45] px-4">
        <Link href="/hydrocore/demo" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#93D419]">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0b1220" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v6L4 19a2 2 0 002 3h12a2 2 0 002-3l-6-10V3" /></svg>
          </span>
          <span className="hidden font-extrabold text-white sm:inline">HydroCore</span>
        </Link>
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
        drawing={d}
        onChange={setD}
        linked={fs && result ? { fs, result } : null}
        projectId={projectId}
        projects={projects}
        onLinkProject={onLinkProject}
        pfds={pfds}
        loadPfd={loadPfd}
        fmt={{ num, flowOut: U.flowOut, massOut: U.massOut, flowUnit: U.flowUnit, massUnit: U.massUnit }}
        author={settings.name || ''}
      />
    </div>
  )
}
