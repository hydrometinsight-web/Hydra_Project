'use client'

import { useState } from 'react'
import { ELEMENTS, ELEMENT_GROUPS, GROUP_COLOR, gPerAh, type ElementInfo } from '@/lib/hydrocore/elements'

const sign = (n: number) => (n > 0 ? `+${n}` : String(n))

export default function ElementBrowser() {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<ElementInfo>(ELEMENTS.find((x) => x.sym === 'Cu')!)
  const [gl, setGl] = useState(1)
  const term = q.trim().toLowerCase()
  const shown = ELEMENTS.filter((x) => !term || `${x.sym} ${x.name} ${x.group} ${x.note}`.toLowerCase().includes(term))
  const y = gPerAh(sel)
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search elements, e.g. Nd, cobalt, by-product"
          aria-label="Search elements"
          className="h-11 w-full rounded-lg border border-[#1f2b45] bg-[#111c33] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none lg:max-w-md"
        />
        {ELEMENT_GROUPS.filter((g) => shown.some((x) => x.group === g)).map((g) => (
          <section key={g}>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: GROUP_COLOR[g] }} />{g}</h2>
            <div className="flex flex-wrap gap-2">
              {shown.filter((x) => x.group === g).map((x) => {
                const on = sel.sym === x.sym
                return (
                  <button
                    key={x.sym}
                    type="button"
                    onClick={() => setSel(x)}
                    aria-pressed={on}
                    aria-label={`${x.name}, ${x.sym}`}
                    className={`relative flex h-[74px] w-[74px] flex-col items-center justify-center rounded-xl border-2 bg-[#111c33] ${on ? 'bg-[#1a2744]' : 'hover:bg-white/5'}`}
                    style={{ borderColor: on ? '#fff' : GROUP_COLOR[g] }}
                  >
                    <span className="absolute left-1.5 top-1 font-mono text-[10px] text-slate-500">{x.z}</span>
                    <span className="text-xl font-bold text-white">{x.sym}</span>
                    <span className="max-w-full truncate px-1 text-[10px] text-slate-400">{x.name}</span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
        {shown.length === 0 && <p className="text-sm text-slate-400">No element matches “{q}”.</p>}
      </div>

      <aside className="h-fit rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 xl:sticky xl:top-6">
        <div className="flex items-start gap-4">
          <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl border-2 bg-[#0b1220]" style={{ borderColor: GROUP_COLOR[sel.group] }}>
            <span className="font-mono text-[10px] text-slate-500">{sel.z}</span>
            <span className="text-2xl font-bold">{sel.sym}</span>
          </div>
          <div>
            <h2 className="text-lg font-bold">{sel.name}</h2>
            <div className="text-xs" style={{ color: GROUP_COLOR[sel.group] }}>{sel.group}</div>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 font-mono text-sm">
          <div className="rounded-lg bg-[#0b1220] p-3"><dt className="font-sans text-[11px] text-slate-500">Atomic number</dt><dd className="mt-1">{sel.z}</dd></div>
          <div className="rounded-lg bg-[#0b1220] p-3"><dt className="font-sans text-[11px] text-slate-500">Atomic weight</dt><dd className="mt-1">{sel.m} g/mol</dd></div>
          <div className="col-span-2 rounded-lg bg-[#0b1220] p-3"><dt className="font-sans text-[11px] text-slate-500">Common oxidation states in solution</dt><dd className="mt-1">{sel.ox.map(sign).join(', ')}</dd></div>
          <div className="col-span-2 rounded-lg bg-[#0b1220] p-3">
            <dt className="font-sans text-[11px] text-slate-500">Electrowinning yield at 100% CE</dt>
            <dd className="mt-1">{isFinite(y) ? `${y.toFixed(3)} g/Ah  (n = ${sel.ox[0]})` : 'not plated from solution'}</dd>
          </div>
        </dl>
        <div className="mt-3 rounded-lg bg-[#0b1220] p-3">
          <label className="flex items-center gap-2 text-[11px] text-slate-500">
            Convert
            <input
              inputMode="decimal"
              value={gl}
              onChange={(e) => { const v = Number(e.target.value.replace(',', '.')); if (isFinite(v) && v >= 0) setGl(v) }}
              aria-label="Concentration in g/L"
              className="h-8 w-20 rounded-md border border-[#1f2b45] bg-[#111c33] px-2 text-right font-mono text-sm text-white focus:border-[#93D419] focus:outline-none"
            />
            g/L
          </label>
          <div className="mt-2 font-mono text-sm">= {((gl / sel.m) * 1000).toFixed(2)} mmol/L · {(gl * 1000).toLocaleString('en-GB')} mg/L</div>
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-slate-300">{sel.note}</p>
        <p className="mt-3 text-[11px] text-slate-500">Atomic weights: IUPAC standard values, abridged.</p>
      </aside>
    </div>
  )
}
