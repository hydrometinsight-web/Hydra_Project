'use client'

import { tabFor } from '@/lib/hydrocore/tabs'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

type Item = { id: string; name: string; type: string; href: string; api: string; at: string }

const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function WorkList({ items }: { items: Item[] }) {
  const router = useRouter()
  const [err, setErr] = useState('')
  // The server runs in UTC, so times are written only once the browser's time zone is known
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  async function remove(i: Item) {
    if (!window.confirm(`Delete "${i.name}"? This cannot be undone.`)) return
    setErr('')
    const r = await fetch(i.api, { method: 'DELETE' }).catch(() => null)
    if (!r || !r.ok) setErr(`Could not delete "${i.name}". Please try again.`)
    router.refresh()
  }
  return (
    <>
      {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
      <ul className="divide-y divide-[#1f2b45] overflow-hidden rounded-2xl border border-[#1f2b45] bg-[#111c33]">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-2 pr-3 hover:bg-white/5">
            <Link href={i.href} {...tabFor(i.href)} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
              <span className={`w-40 shrink-0 text-xs font-semibold ${i.type === 'Flowsheet' ? 'text-[#93D419]' : i.type === 'PFD' || i.type === 'P&ID' ? 'text-[#38bdf8]' : 'text-slate-300'}`}>{i.type}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{i.name}</span>
              <span className="text-xs text-slate-400">{ready ? fmt(i.at) : ''}</span>
            </Link>
            <button type="button" onClick={() => remove(i)} aria-label={`Delete ${i.name}`} className="rounded-md px-2 py-1 text-xs text-slate-400 hover:text-red-300">Delete</button>
          </li>
        ))}
      </ul>
    </>
  )
}
