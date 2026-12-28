'use client'

import { useState } from 'react'
import { CATEGORIES, EQUIPMENT, UNIT_TYPES } from '@/lib/hydrocore/flowsheet'
import { UNIT_ICON_DEFS, unitIcon } from '@/lib/hydrocore/unitIcons'

export default function LibraryBrowser() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('All')
  const term = q.trim().toLowerCase()
  const shown = EQUIPMENT.filter((e) =>
    (cat === 'All' || e.category === cat) &&
    (!term || `${e.label} ${e.desc} ${e.category} ${UNIT_TYPES[e.type].outlets.join(' ')}`.toLowerCase().includes(term)))
  return (
    <div className="flex flex-col gap-5">
      <svg aria-hidden="true" width="0" height="0" className="absolute"><defs dangerouslySetInnerHTML={{ __html: UNIT_ICON_DEFS }} /></svg>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search equipment, e.g. flotation, filter, mill"
          aria-label="Search equipment"
          className="h-11 w-full rounded-lg border border-[#1f2b45] bg-[#111c33] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none lg:max-w-md"
        />
        <span className="text-xs text-slate-500 lg:ml-auto">{shown.length} of {EQUIPMENT.length} shown</span>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Categories">
        {['All', ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={cat === c}
            onClick={() => setCat(c)}
            className={`h-8 rounded-full border px-3 text-xs font-semibold ${cat === c ? 'border-[#93D419] bg-[#1d3a12] text-[#93D419]' : 'border-[#1f2b45] text-slate-400 hover:text-white'}`}
          >
            {c}
          </button>
        ))}
      </div>
      {CATEGORIES.filter((c) => shown.some((e) => e.category === c)).map((c) => (
        <section key={c} id={c} className="scroll-mt-6">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: UNIT_TYPES[shown.find((e) => e.category === c)!.type].color }} />
            {c}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.filter((e) => e.category === c).map((e) => {
              const spec = UNIT_TYPES[e.type]
              return (
                <article key={e.id} className="flex flex-col gap-2 rounded-xl border border-[#1f2b45] bg-[#111c33] p-4">
                  <div className="flex items-center gap-2">
                    {unitIcon(e.type, e.id)
                      ? <svg aria-hidden="true" viewBox="0 0 160 126" className="mr-1 h-[63px] w-20 shrink-0" dangerouslySetInnerHTML={{ __html: unitIcon(e.type, e.id)! }} />
                      : <span className="h-3.5 w-4 shrink-0 rounded-[3px] border-[1.5px]" style={{ borderColor: spec.color }} />}
                    <h3 className="text-sm font-semibold text-white">{e.label}</h3>
                  </div>
                  <p className="text-[13px] leading-relaxed text-slate-400">{e.desc}</p>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                    {spec.outlets.length === 0 ? (
                      <span className="rounded-md bg-[#0b1220] px-2 py-0.5 font-mono text-[11px] text-slate-500">no outlets · end of flowsheet</span>
                    ) : spec.outlets.map((o) => (
                      <span key={o} className="rounded-md bg-[#0b1220] px-2 py-0.5 font-mono text-[11px] text-slate-300">→ {o}</span>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-500">Balanced as: {spec.label}</div>
                </article>
              )
            })}
          </div>
        </section>
      ))}
      {shown.length === 0 && <p className="text-sm text-slate-400">Nothing matches “{q}”. Tell us what is missing and we will add it.</p>}
    </div>
  )
}
