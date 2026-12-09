import Link from 'next/link'

export function Logo({ href = '/hydrocore/demo' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#93D419]">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0b1220" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 3h6M10 3v6L4 19a2 2 0 002 3h12a2 2 0 002-3l-6-10V3" />
        </svg>
      </span>
      <span>
        <span className="block text-lg font-extrabold leading-tight tracking-tight text-white">HydroCore</span>
        <span className="block font-mono text-[11px] text-slate-400">by HydroMetInsight</span>
      </span>
    </Link>
  )
}

export function Badge() {
  return <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0b1220]">PREVIEW · v0.1</span>
}
