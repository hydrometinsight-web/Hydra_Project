import Link from 'next/link'
import Image from 'next/image'
import { TOOLS } from '@/lib/hydrocore/tools'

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

/** Version of one tool, with its date on hover. */
export function ToolVersion({ slug }: { slug: string }) {
  const t = TOOLS.find((x) => x.slug === slug)
  if (!t?.version) return null
  const date = t.updated && new Date(`${t.updated}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return <span title={date ? `Updated ${date}` : undefined} className="shrink-0 whitespace-nowrap rounded-full border border-[#2a3a5c] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300">v{t.version}</span>
}

export function Badge() {
  return <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0b1220]">PREVIEW · v0.1</span>
}
