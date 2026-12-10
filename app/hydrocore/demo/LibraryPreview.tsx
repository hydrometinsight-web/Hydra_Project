import Link from 'next/link'
import { LIBRARY } from '@/lib/hydrocore/library'

// Compact library cards for the home page, in the same grid as the tool cards.
export default function LibraryPreview() {
  return (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="text-lg font-bold">Library</h2>
        <Link href="/hydrocore/demo/library" className="text-[13px] font-semibold text-[#93D419] hover:underline">View all →</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {LIBRARY.map((l) => {
          const live = l.status === 'available'
          const inner = (
            <>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b1220]">
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={live ? '#93D419' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={l.icon} /></svg>
                </span>
                <span className="text-base font-bold text-white">{l.title}</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${live ? 'bg-[#1d3a12] text-[#93D419]' : 'bg-[#1a2744] text-slate-400'}`}>
                  {live ? l.count : 'SOON'}
                </span>
              </div>
              <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-400">{l.desc}</p>
              <span className={`mt-auto text-[13px] font-semibold ${live ? 'text-[#93D419]' : 'text-slate-500'}`}>{live ? 'Open →' : 'Planned'}</span>
            </>
          )
          const cls = `flex flex-col gap-2 rounded-2xl border bg-[#111c33] p-4 ${live ? 'border-[#2c4a1c] hover:border-[#93D419]' : 'border-[#1f2b45] opacity-70'}`
          return live ? <Link key={l.key} href={l.href} className={cls}>{inner}</Link> : <div key={l.key} className={cls} aria-disabled="true">{inner}</div>
        })}
      </div>
    </section>
  )
}
