import Link from 'next/link'
import { LIBRARY } from '@/lib/hydrocore/library'

export default function LibraryPreview() {
  return (
    <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
      <h2 className="text-lg font-bold">Library</h2>
      <p className="mt-1 text-sm text-slate-400">Reference data the tools draw on. New sections are added as the tools grow.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LIBRARY.map((l) => {
          const live = l.status === 'available'
          const inner = (
            <>
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1a2744]">
                  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={live ? '#93D419' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={l.icon} /></svg>
                </span>
                <span className="text-sm font-bold text-white">{l.title}</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${live ? 'bg-[#0b1220] text-slate-300' : 'bg-[#1a2744] text-slate-500'}`}>{live ? l.count : 'Soon'}</span>
              </div>
              <p className="text-[13px] leading-relaxed text-slate-400">{l.desc}</p>
              {l.sample.length > 0 && (
                <div className="mt-auto flex flex-wrap gap-1.5">
                  {l.sample.map((x) => <span key={x} className="rounded-md bg-[#0b1220] px-2 py-0.5 text-[11px] text-slate-400">{x}</span>)}
                </div>
              )}
            </>
          )
          const cls = `flex flex-col gap-3 rounded-xl border border-[#1f2b45] bg-[#0b1220]/60 p-4 ${live ? 'hover:border-slate-500' : 'opacity-70'}`
          return live ? <Link key={l.key} href={l.href} className={cls}>{inner}</Link> : <div key={l.key} className={cls}>{inner}</div>
        })}
      </div>
    </section>
  )
}
