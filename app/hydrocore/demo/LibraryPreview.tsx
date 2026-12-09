import Link from 'next/link'
import { CATEGORIES, EQUIPMENT, UNIT_TYPES } from '@/lib/hydrocore/flowsheet'
import { ELEMENTS, ELEMENT_GROUPS, GROUP_COLOR } from '@/lib/hydrocore/elements'

export default function LibraryPreview() {
  return (
    <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h2 className="text-lg font-bold">Library</h2>
          <p className="mt-1 text-sm text-slate-400">Reference data the tools use: equipment for the flowsheet and the elements you track in it.</p>
        </div>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <h3 className="text-sm font-bold">Equipment</h3>
        <span className="text-xs text-slate-500">{EQUIPMENT.length} items in {CATEGORIES.length} categories</span>
        <Link href="/hydrocore/demo/library" className="ml-auto text-sm font-semibold text-[#93D419]">Open equipment →</Link>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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
      <div className="mt-6 flex items-center gap-3 border-t border-[#1f2b45] pt-5">
        <h3 className="text-sm font-bold">Elements</h3>
        <span className="text-xs text-slate-500">{ELEMENTS.length} elements in {ELEMENT_GROUPS.length} groups</span>
        <Link href="/hydrocore/demo/library/elements" className="ml-auto text-sm font-semibold text-[#93D419]">Open elements →</Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {ELEMENTS.map((x) => (
          <Link key={x.sym} href="/hydrocore/demo/library/elements" title={x.name} className="flex h-11 w-11 flex-col items-center justify-center rounded-lg border-[1.5px] bg-[#0b1220] text-sm font-bold hover:bg-white/5" style={{ borderColor: GROUP_COLOR[x.group] }}>
            {x.sym}
          </Link>
        ))}
      </div>
    </section>
  )
}
