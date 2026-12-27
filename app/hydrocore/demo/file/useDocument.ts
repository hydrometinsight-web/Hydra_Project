'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { DOCS, docTab, openDoc, type DocType } from '@/lib/hydrocore/tabs'

export type SaveStatus = 'saved' | 'saving' | 'dirty' | 'error'
const NO_NET = 'Could not save. Check your connection.'
const KEY = 'hc-autosave'

async function post(type: DocType, body: object): Promise<{ id?: string; error?: string }> {
  const r = await fetch(DOCS[type].api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...(type === 'd' ? { from: 'data' } : {}) }) }).catch(() => null)
  const j = r ? await r.json().catch(() => ({})) : {}
  return r?.ok && j.id ? { id: j.id } : { error: j.error || NO_NET }
}

/**
 * Saving, copies and files for one open drawing, flowsheet or calculation.
 * `body` is what an ordinary save sends; `content` is everything a copy or a file needs besides the name.
 * The editor calls `touch` after each change.
 */
export function useDocument({ type, id, name, list, body, content, stamp }: { stamp?: string; type: DocType; id: string; name: string; list: string; body: () => object; content: () => object }) {
  const { api, noun, app } = DOCS[type]
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [error, setError] = useState('')
  const [savedAt, setSavedAt] = useState('')
  const [auto, setAutoState] = useState(true)
  const [elsewhere, setElsewhere] = useState(false)
  const [notice, setNotice] = useState('')
  const [asking, setAsking] = useState(false)
  const [pending, setPending] = useState<{ go: () => void } | null>(null)

  // Time of the stored state this page works on, and the time of a newer one found on the server
  const base = useRef(stamp), [newer, setNewer] = useState(''), blocked = useRef(false)
  // `rev` counts changes and `done` is the one that is stored
  const rev = useRef(0), done = useRef(0), away = useRef(false), autoRef = useRef(true)
  const busy = useRef<Promise<boolean> | null>(null), timer = useRef<ReturnType<typeof setTimeout>>()
  const now = useRef({ name, body, content })
  now.current = { name, body, content }
  const clean = () => away.current || done.current === rev.current

  const save = useCallback(async (force?: boolean): Promise<boolean> => {
    clearTimeout(timer.current)
    // One request at a time, so an older version never arrives after a newer one
    while (busy.current) await busy.current
    if (away.current || (blocked.current && force !== true)) return false
    if (done.current === rev.current) { setStatus('saved'); return true }
    const run = (async () => {
      const r = rev.current
      setStatus('saving')
      const res = await fetch(`${api}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...now.current.body(), ...(base.current ? { base: base.current } : {}), ...(force === true ? { force: true } : {}) }) }).catch(() => null)
      const j = res ? await res.json().catch(() => ({})) : {}
      if (res?.status === 409 && j.changed) { blocked.current = true; setNewer(j.changed); setError(''); setStatus('error'); return false }
      if (!res?.ok) { setError(j.error || NO_NET); setStatus('error'); return false }
      if (base.current && j.drawing?.updatedAt) base.current = j.drawing.updatedAt
      blocked.current = false; setNewer('')
      done.current = Math.max(done.current, r)
      setError(''); setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))
      setStatus(done.current === rev.current ? 'saved' : 'dirty')
      return true
    })()
    busy.current = run
    try { return await run } finally { busy.current = null }
  }, [api, id])
  const plan = useCallback(() => { clearTimeout(timer.current); if (autoRef.current && !clean()) timer.current = setTimeout(() => { void save() }, 1000) }, [save])
  const touch = useCallback(() => { rev.current++; if (away.current) return; setStatus('dirty'); plan() }, [plan])

  const setAuto = useCallback((on: boolean) => { autoRef.current = on; setAutoState(on); try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* not kept */ } plan() }, [plan])
  useEffect(() => { try { if ((localStorage.getItem(KEY) ?? localStorage.getItem('hc-draw-autosave')) === '0') { autoRef.current = false; setAutoState(false); clearTimeout(timer.current) } } catch { /* default */ } }, [])

  useEffect(() => {
    // A page that closes or reloads right after a change would come back with the old values. The browser asks first, and the save starts meanwhile
    const ask = (e: BeforeUnloadEvent) => { if (clean()) return; if (autoRef.current) void save(); e.preventDefault(); e.returnValue = '' }
    // A small last save may still finish after the page is gone
    const hide = () => { if (clean() || !autoRef.current) return; if (blocked.current) return; const b = JSON.stringify({ ...now.current.body(), ...(base.current ? { base: base.current } : {}) }); if (b.length < 40_000) fetch(`${api}/${id}`, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: b }).catch(() => {}) }
    const online = () => plan()
    window.addEventListener('beforeunload', ask); window.addEventListener('pagehide', hide); window.addEventListener('online', online)
    return () => {
      window.removeEventListener('beforeunload', ask); window.removeEventListener('pagehide', hide); window.removeEventListener('online', online)
      if (autoRef.current && !clean()) void save()
    }
  }, [api, id, save, plan])

  // The same work in two tabs would overwrite itself: the tab opened last keeps it
  useEffect(() => {
    window.name = docTab(type, id)
    if (typeof BroadcastChannel === 'undefined') return
    const ch = new BroadcastChannel('hc-open'), me = Math.random().toString(36).slice(2), key = `${type}/${id}`
    ch.onmessage = (e) => { if (e.data?.key === key && e.data.me !== me) { away.current = true; clearTimeout(timer.current); setElsewhere(true) } }
    ch.postMessage({ key, me })
    return () => ch.close()
  }, [type, id])
  // The installed app writes its own name in front of the title
  useEffect(() => { const t = name || 'Untitled'; document.title = window.matchMedia('(display-mode: browser)').matches ? `${t} · HydroCore` : t }, [name])
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 8000); return () => clearTimeout(t) }, [notice])

  /** A small change outside the ordinary save, such as linking a project. */
  const linkTo = useCallback(async (part: object) => {
    while (busy.current) await busy.current
    const res = await fetch(`${api}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(part) }).catch(() => null)
    const j = res?.ok ? await res.json().catch(() => ({})) : {}
    // Only this change was added, so an older state found before stays found
    if (base.current && j.drawing?.updatedAt && !blocked.current) base.current = j.drawing.updatedAt
  }, [api, id])
  const keepMine = () => save(true)
  const drop = () => { done.current = rev.current; clearTimeout(timer.current) }
  /** Goes somewhere else once the work is safe, and asks when it cannot be saved by itself. */
  const leave = async (go: () => void) => { if (clean() || (autoRef.current && (await save()))) go(); else setPending({ go }) }
  // A tab the browser will not close goes back to the list
  const close = () => leave(() => { drop(); window.close(); setTimeout(() => window.location.assign(list), 250) })

  const saveAs = async (as: string): Promise<string | null> => {
    // With automatic saving the original gets the last changes too; without it, it stays as it was saved
    if (autoRef.current && !clean() && !(await save())) return 'The original could not be saved. Check your connection and try again.'
    const r = await post(type, { ...now.current.content(), name: as })
    if (!r.id) return r.error!
    drop()
    window.location.assign(`/hydrocore/demo/${type}/${r.id}`)
    return null
  }
  const download = () => {
    const a = document.createElement('a'), n = now.current.name
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...now.current.content(), app, v: 1, name: n })], { type: 'application/json' }))
    a.download = `${n.replace(/[\\/:*?"<>|]+/g, '_').trim() || noun}.hydrocore`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  /** Any HydroCore file can be opened from any tool. */
  const openFile = async (f: File) => {
    const raw = f.size > 1_500_000 ? null : await f.text().then((t) => JSON.parse(t)).catch(() => null)
    const t = (Object.keys(DOCS) as DocType[]).find((k) => DOCS[k].app === raw?.app)
    if (!t) { setNotice('This file was not made with HydroCore.'); return }
    const { kind, tool, info, data } = raw
    const r = await post(t, { kind, tool, info, data, name: String(raw.name ?? '').slice(0, 80) || f.name.replace(/\.\w+$/, '') })
    if (r.id) { setNotice(`The ${DOCS[t].noun} was added to your work and opened in its own tab.`); openDoc(t, r.id) } else setNotice(r.error!)
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 's') return
      e.preventDefault(); e.stopPropagation()
      if (e.shiftKey) { setAsking(true); return }
      // Some fields are stored when they are left, so leave the field first
      const t = document.activeElement as HTMLElement | null
      t?.blur?.()
      setTimeout(() => { void save() }, 0)
      t?.focus?.()
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [save])

  return { type, noun, list, status, error, savedAt, auto, setAuto, elsewhere, newer, keepMine, linkTo, notice, setNotice, asking, setAsking, pending, setPending, touch, save, saveAs, download, openFile, leave, close, drop }
}
export type Doc = ReturnType<typeof useDocument>
