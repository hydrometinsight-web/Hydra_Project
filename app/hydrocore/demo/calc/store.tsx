'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { same, type CalcInfo } from '@/lib/hydrocore/calcInfo'
import { useDocument, type Doc } from '../file/useDocument'

type Data = Record<string, unknown>
type Meta = { id: string; name: string; info: CalcInfo; doc: Doc; setName: (n: string) => void; setDetails: (name: string, info: CalcInfo) => void }

// Two contexts, so a save does not re-render every input of a tool
const StoreCtx = createContext<{ get: (k: string) => unknown; put: (k: string, v: unknown) => void } | null>(null)
const MetaCtx = createContext<Meta | null>(null)

/** Holds the inputs of one saved calculation and hands every change to the saving code. */
export function CalcStore({ id, tool, name: name0, info: info0, data, children }: { id: string; tool: string; name: string; info: CalcInfo; data: Data; children: React.ReactNode }) {
  const [name, setNameState] = useState(name0)
  const [info, setInfo] = useState(info0)
  const now = useRef<Data>(data)
  const doc = useDocument({
    type: 'c', id, name, list: `/hydrocore/demo/tools/${tool}`,
    body: () => ({ name, info, data: now.current }),
    content: () => ({ tool, info, data: now.current }),
  })
  const { touch } = doc
  const store = useMemo(() => ({
    get: (k: string) => now.current[k],
    put: (k: string, v: unknown) => {
      if (same(now.current[k], v)) return
      now.current = { ...now.current, [k]: v }
      touch()
    },
  }), [touch])
  const setName = useCallback((n: string) => { setNameState(n); touch() }, [touch])
  const setDetails = useCallback((n: string, i: CalcInfo) => { setNameState(n); setInfo(i); touch() }, [touch])
  return <StoreCtx.Provider value={store}><MetaCtx.Provider value={{ id, name, info, doc, setName, setDetails }}>{children}</MetaCtx.Provider></StoreCtx.Provider>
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
