'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

export type SavedItem = { id: string; name: string; sub?: string; href: string; api: string; at: string; tag?: { text: string; blue?: boolean } }

/** Opening screen shared by every tool: a short form on the left, saved work on the right. */
export function StartScreen({ title, form, listTitle, empty, items }: { title: string; form: React.ReactNode; listTitle: string; empty: React.ReactNode; items: SavedItem[] }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <section className="rounded-2xl border border-[#2c4a1c] bg-[#111c33] p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold text-white">{title}</h2>
        {form}
      </section>
      <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
        <h2 className="text-lg font-bold text-white">{listTitle}</h2>
        {items.length ? <SavedList items={items} /> : <div className="mt-3 text-sm leading-relaxed text-slate-400">{empty}</div>}
      </section>
    </div>
  )
}

export const primary = 'h-11 w-full rounded-lg bg-[#93D419] text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-60'

function SavedList({ items }: { items: SavedItem[] }) {
  const router = useRouter()
  const [err, setErr] = useState('')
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
            <Link href={i.href} className="group flex min-w-0 flex-1 items-center gap-3 py-3">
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
