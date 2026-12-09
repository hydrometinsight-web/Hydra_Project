'use client'

import { useState } from 'react'
import type { CatalogItem } from '@/lib/hydrocore/catalog'

export default function CatalogBrowser({ items }: { items: CatalogItem[] }) {
  const [q, setQ] = useState('')
  const [metal, setMetal] = useState('All')
  const metals = Array.from(new Set(items.flatMap((i) => i.targets))).sort()
  const kinds = Array.from(new Set(items.map((i) => i.kind)))
  const term = q.trim().toLowerCase()
  const shown = items.filter((i) =>
    (metal === 'All' || i.targets.includes(metal)) &&
    (!term || `${i.name} ${i.kind} ${i.targets.join(' ')} ${i.media} ${i.note} ${i.examples ?? ''}`.toLowerCase().includes(term)))
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, metal or medium"
          aria-label="Search"
          className="h-11 w-full rounded-lg border border-[#1f2b45] bg-[#111c33] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none lg:max-w-md"
        />
        <span className="text-xs text-slate-500 lg:ml-auto">{shown.length} of {items.length} shown</span>
      </div>
      <div className="flex flex-wrap items-center gap-2" aria-label="Filter by metal">
        <span className="mr-1 text-xs text-slate-500">Metal</span>
        {['All', ...metals].map((m) => (
          <button key={m} type="button" aria-pressed={metal === m} onClick={() => setMetal(m)}
            className={`h-8 min-w-[36px] rounded-full border px-3 text-xs font-semibold ${metal === m ? 'border-[#93D419] bg-[#1d3a12] text-[#93D419]' : 'border-[#1f2b45] text-slate-400 hover:text-white'}`}>
            {m}
          </button>
        ))}
      </div>
      {kinds.filter((k) => shown.some((i) => i.kind === k)).map((k) => (
        <section key={k}>
          <h2 className="mb-3 text-sm font-bold">{k}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.filter((i) => i.kind === k).map((i) => (
              <article key={i.id} className="flex flex-col gap-2 rounded-xl border border-[#1f2b45] bg-[#111c33] p-4">
                <h3 className="text-sm font-semibold text-white">{i.name}</h3>
                {i.examples && <div className="text-[11px] text-slate-500">e.g. {i.examples}</div>}
                <p className="text-[13px] leading-relaxed text-slate-400">{i.note}</p>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  {i.targets.map((t) => <span key={t} className="rounded-md bg-[#1d3a12] px-2 py-0.5 font-mono text-[11px] text-[#93D419]">{t}</span>)}
                  <span className="rounded-md bg-[#0b1220] px-2 py-0.5 font-mono text-[11px] text-slate-400">{i.media}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {shown.length === 0 && <p className="text-sm text-slate-400">Nothing matches. Tell us what is missing and we will add it.</p>}
    </div>
  )
}
