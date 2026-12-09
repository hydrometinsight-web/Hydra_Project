import Link from 'next/link'
import { CATEGORIES, EQUIPMENT, UNIT_TYPES } from '@/lib/hydrocore/flowsheet'

export default function LibraryPreview() {
  return (
    <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h2 className="text-lg font-bold">Library</h2>
          <p className="mt-1 text-sm text-slate-400">{EQUIPMENT.length} pieces of equipment in {CATEGORIES.length} categories, from crushing and flotation to SX and electrowinning. Everything here can be dropped into a flowsheet.</p>
        </div>
        <Link href="/hydrocore/demo/library" className="ml-auto text-sm font-semibold text-[#93D419]">Open library →</Link>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {CATEGORIES.map((c) => {
          const items = EQUIPMENT.filter((e) => e.category === c)
          return (
            <Link key={c} href={`/hydrocore/demo/library#${encodeURIComponent(c)}`} className="rounded-xl border border-[#1f2b45] bg-[#0b1220] p-3 hover:border-slate-500">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: UNIT_TYPES[items[0].type].color }} />
                <span className="text-[13px] font-semibold text-white">{c}</span>
              </div>
              <div className="mt-1.5 line-clamp-2 text-xs text-slate-500">{items.map((i) => i.label).join(', ')}</div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
