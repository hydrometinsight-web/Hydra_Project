'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { same, type CalcInfo } from '@/lib/hydrocore/calcInfo'

type Data = Record<string, unknown>
type Status = 'saved' | 'saving' | 'error'
type Meta = { id: string; name: string; info: CalcInfo; status: Status; error: string; retry: () => void; setDetails: (name: string, info: CalcInfo) => void }

// Two contexts, so a save does not re-render every input of a tool
const StoreCtx = createContext<{ get: (k: string) => unknown; put: (k: string, v: unknown) => void } | null>(null)
const MetaCtx = createContext<Meta | null>(null)

// Newest inputs seen in this tab. Next.js may show a page from its own cache when someone comes back
// to a calculation, and that copy can be older than what was just typed.
const latest = new Map<string, { data: Data; at: string }>()
const PENDING = '9999'

/** Holds the inputs of one saved calculation and writes changes to the account by itself. */
export function CalcStore({ id, name: name0, info: info0, data, updatedAt, children }: { id: string; name: string; info: CalcInfo; data: Data; updatedAt: string; children: React.ReactNode }) {
  const [name, setName] = useState(name0)
  const [info, setInfo] = useState(info0)
  const [status, setStatus] = useState<Status>('saved')
  const [error, setError] = useState('')
  const start = useRef<Data | null>(null)
  if (!start.current) {
    const l = latest.get(id)
    start.current = l && l.at > updatedAt ? l.data : data
  }
  const now = useRef<Data>(start.current)
  const saved = useRef<Data>(start.current)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const busy = useRef(false)
  const dirty = () => !same(now.current, saved.current)

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (busy.current || !dirty()) return
    busy.current = true
    const sent = now.current
    let message = ''
    try {
      const r = await fetch(`/api/hydrocore/calcs/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: sent }) })
      const j = await r.json().catch(() => ({}))
      if (r.ok) {
        saved.current = sent
        latest.set(id, { data: now.current, at: dirty() ? PENDING : j.calc?.updatedAt || '' })
      } else message = j.error || 'The server did not accept the change.'
    } catch {
      message = 'No connection.'
    }
    busy.current = false
    setError(message)
    if (message) return setStatus('error')
    if (dirty()) timer.current = setTimeout(flush, 300)
    else setStatus('saved')
  }, [id])

  const store = useMemo(() => ({
    get: (k: string) => now.current[k],
    put: (k: string, v: unknown) => {
      if (same(now.current[k], v)) return
      now.current = { ...now.current, [k]: v }
      latest.set(id, { data: now.current, at: PENDING })
      clearTimeout(timer.current)
      setStatus('saving')
      timer.current = setTimeout(flush, 700)
    },
  }), [id, flush])

  // Leaving within the save delay must not lose the last change
  useEffect(() => {
    const leave = () => {
      if (!dirty()) return
      fetch(`/api/hydrocore/calcs/${id}`, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: now.current }) }).catch(() => {})
    }
    window.addEventListener('pagehide', leave)
    if (dirty()) timer.current = setTimeout(flush, 700)
    return () => { window.removeEventListener('pagehide', leave); clearTimeout(timer.current); leave() }
  }, [id, flush])

  const setDetails = useCallback((n: string, i: CalcInfo) => { setName(n); setInfo(i) }, [])
  const meta = useMemo(() => ({ id, name, info, status, error, retry: flush, setDetails }), [id, name, info, status, error, flush, setDetails])
  return <StoreCtx.Provider value={store}><MetaCtx.Provider value={meta}>{children}</MetaCtx.Provider></StoreCtx.Provider>
}

export const useCalc = () => useContext(MetaCtx)

function restore<T>(v: unknown, initial: T): T {
  if (v === undefined || v === null || typeof v !== typeof initial || Array.isArray(v) !== Array.isArray(initial)) return initial
  if (typeof v === 'number') return (isFinite(v) ? v : initial) as T
  // Objects keep defaults for fields that were added to the tool later
  return typeof v === 'object' && !Array.isArray(v) ? { ...initial, ...(v as object) } : (v as T)
}

/** useState whose value is stored with the calculation under `key`. */
export function useSaved<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const store = useContext(StoreCtx)
  const [value, setValue] = useState<T>(() => restore(store?.get(key), initial))
  useEffect(() => { store?.put(key, value) }, [store, key, value])
  return [value, setValue]
}
