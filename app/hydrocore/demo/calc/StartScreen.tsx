'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import Modal from './Modal'
import { LIST_TAB, tabFor } from '@/lib/hydrocore/tabs'

export type SavedItem = { id: string; name: string; sub?: string; href: string; api: string; at: string; tag?: { text: string; blue?: boolean } }

type Form = React.ReactNode | ((close: () => void) => React.ReactNode)

/**
 * Opening screen shared by every tool: saved work, and a short form in a pop-up.
 * The pop-up opens by itself while a tool has nothing saved; after that the list comes first.
 */
export function StartScreen({ title, newLabel, form, listTitle, empty, items }: { title: string; newLabel: string; form: Form; listTitle: string; empty: React.ReactNode; items: SavedItem[] }) {
  const [open, setOpen] = useState(false)
  useEffect(() => { window.name = LIST_TAB; if (!items.length || window.location.hash === '#new') setOpen(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-bold text-white">{listTitle}</h2>
          <button type="button" onClick={() => setOpen(true)} className="h-11 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c]">{newLabel}</button>
        </div>
        {items.length ? <SavedList items={items} /> : <div className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">{empty}</div>}
      </section>
      {open && <Modal title={title} onClose={close}>{typeof form === 'function' ? form(close) : form}</Modal>}
    </>
  )
}

export const primary = 'h-11 w-full rounded-lg bg-[#93D419] text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-60'

function SavedList({ items }: { items: SavedItem[] }) {
  const router = useRouter()
  const [err, setErr] = useState('')
  // Saved work is edited in other tabs, so names and times are read again when this one comes back
  useEffect(() => { const f = () => router.refresh(); window.addEventListener('focus', f); return () => window.removeEventListener('focus', f) }, [router])
  // The server runs in UTC, so times are written only once the browser's time zone is known
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  async function remove(i: SavedItem) {
    if (!window.confirm(`Delete "${i.name}"? This cannot be undone.`)) return
    setErr('')
    const r = await fetch(i.api, { method: 'DELETE' }).catch(() => null)
    if (!r || !r.ok) setErr(`Could not delete "${i.name}". Please try again.`)
    router.refresh()
  }
  return (
    <>
      {err && <p role="alert" className="mt-3 text-sm text-red-300">{err}</p>}
      <ul className="mt-3 divide-y divide-[#1f2b45]">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-2">
            <Link href={i.href} {...tabFor(i.href)} className="group flex min-w-0 flex-1 items-center gap-3 py-3">
              {i.tag && <span className={`w-10 shrink-0 text-xs font-semibold ${i.tag.blue ? 'text-[#38bdf8]' : 'text-[#93D419]'}`}>{i.tag.text}</span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white group-hover:text-[#93D419]">{i.name}</span>
                {i.sub && <span className="block truncate text-xs text-slate-400">{i.sub}</span>}
              </span>
              <span className="shrink-0 text-xs text-slate-400">{ready ? new Date(i.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span>
            </Link>
            <button type="button" onClick={() => remove(i)} aria-label={`Delete ${i.name}`} className="h-9 rounded-md px-2 text-xs text-slate-400 hover:text-red-300">Delete</button>
          </li>
        ))}
      </ul>
    </>
  )
}
