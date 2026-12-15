import Link from 'next/link'
import Image from 'next/image'

export function Logo({ href = '/hydrocore/demo' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <Image src="/logo1.png" alt="" width={36} height={36} priority className="h-9 w-9 shrink-0 object-contain" />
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
