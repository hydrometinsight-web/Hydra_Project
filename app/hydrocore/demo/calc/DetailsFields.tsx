'use client'

import { useEffect, useRef } from 'react'
import { COMMODITIES } from '@/lib/hydrocore/projectInfo'
import type { Details } from '@/lib/hydrocore/calcInfo'

export const field = 'h-10 w-full rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-normal text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none'
const wrap = 'flex flex-col gap-1.5 text-xs font-semibold text-slate-300'

/** The same short set of details for every tool. `fields` drops the ones a tool has no use for. */
export default function DetailsFields({ value, onChange, fields = ['project', 'site', 'commodity', 'preparedBy', 'note'], placeholder = 'e.g. Option 2, higher wash' }: {
  value: Details; onChange: (v: Details) => void; fields?: (keyof Details)[]; placeholder?: string
}) {
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => { first.current?.focus(); first.current?.select() }, [])
  const set = (k: keyof Details, v: string) => onChange({ ...value, [k]: v })
  const has = (k: keyof Details) => fields.includes(k)
  return (
    <div className="grid gap-4">
      <label className={wrap}>Name
        <input ref={first} required value={value.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder={placeholder} className={field} />
      </label>
      {has('project') && <label className={wrap}>Project or client
        <input value={value.project} maxLength={80} onChange={(e) => set('project', e.target.value)} className={field} />
      </label>}
      {has('site') && <label className={wrap}>Site or plant
        <input value={value.site} maxLength={80} onChange={(e) => set('site', e.target.value)} className={field} />
      </label>}
      {has('commodity') && <label className={wrap}>Commodity
        <select value={value.commodity} onChange={(e) => set('commodity', e.target.value)} className={field}>
          <option value="">Not set</option>
          {COMMODITIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>}
      {has('preparedBy') && <label className={wrap}>Prepared by
        <input value={value.preparedBy} maxLength={60} onChange={(e) => set('preparedBy', e.target.value)} className={field} />
      </label>}
      {has('note') && <label className={wrap}>Note
        <textarea rows={2} value={value.note} maxLength={500} onChange={(e) => set('note', e.target.value)} className={`${field} h-auto py-2`} />
      </label>}
    </div>
  )
}
