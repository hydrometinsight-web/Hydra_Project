import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { DEMO_COOKIE, demoInviteFromToken } from '@/lib/demoAuth'
import DemoLogin from './DemoLogin'
import DemoSignOut from './DemoSignOut'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Sign in · HydroCore',
  robots: { index: false, follow: false },
}

function Logo() {
  return (
    <Link href="/hydrocore/demo" className="flex items-center gap-2.5">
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

function Badge() {
  return (
    <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0b1220]">PREVIEW · v0.1</span>
  )
}

function Flowsheet() {
  return (
    <svg role="img" aria-label="Example solvent extraction circuit: PLS to extraction, stripping and electrowinning" viewBox="0 0 560 220" className="w-full max-w-[560px]" fill="none">
      <g stroke="#1f2b45" strokeWidth="1">
        {Array.from({ length: 15 }, (_, i) => <line key={`v${i}`} x1={i * 40} y1="0" x2={i * 40} y2="220" />)}
        {Array.from({ length: 6 }, (_, i) => <line key={`h${i}`} x1="0" y1={i * 40} x2="560" y2={i * 40} />)}
      </g>
      <path d="M70 110H150M250 110H310M410 110H470" stroke="#93D419" strokeWidth="2" />
      <path d="M200 150V180H360V150" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 4" />
      <g fill="#111c33" stroke="#64748b" strokeWidth="1.5">
        <rect x="10" y="80" width="60" height="60" rx="8" />
        <rect x="150" y="70" width="100" height="80" rx="8" />
        <rect x="310" y="70" width="100" height="80" rx="8" />
        <rect x="470" y="80" width="80" height="60" rx="8" />
      </g>
      <g fontFamily="ui-monospace, monospace" fontSize="12" fill="#e5e7eb" textAnchor="middle">
        <text x="40" y="114">PLS</text>
        <text x="200" y="106">Extraction</text>
        <text x="200" y="124" fill="#94a3b8">3 stages</text>
        <text x="360" y="106">Stripping</text>
        <text x="360" y="124" fill="#94a3b8">2 stages</text>
        <text x="510" y="114">EW</text>
        <text x="280" y="200" fill="#38bdf8">organic recycle</text>
      </g>
    </svg>
  )
}

const POINTS = [
  'SX staging and McCabe-Thiele in minutes',
  'Mass balances you can export to Excel',
  'Built for hydrometallurgy, not generic chemistry',
]

export default async function HydroCoreDemoPage() {
  const invite = await demoInviteFromToken(cookies().get(DEMO_COOKIE)?.value)

  if (invite) {
    return (
      <div className="min-h-screen bg-[#0b1220] text-white">
        <header className="flex items-center gap-4 border-b border-[#1f2b45] bg-[#111c33] px-6 py-3">
          <Logo />
          <Badge />
          <div className="ml-auto flex items-center gap-3 text-sm text-slate-300">
            <span className="hidden sm:inline">Signed in as {invite.label}</span>
            <DemoSignOut />
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-14">
          <h1 className="text-3xl font-bold sm:text-4xl">Welcome to HydroCore</h1>
          <p className="mt-4 max-w-2xl leading-relaxed text-slate-300">
            Your access is active. The first calculation tools are being added over the coming weeks, starting with solvent
            extraction staging. You will get an email when there is something new to try.
          </p>
          <div className="mt-10 rounded-2xl border border-[#1f2b45] bg-[#111c33] p-8 text-slate-300">
            <div className="font-semibold text-white">Workspace</div>
            <p className="mt-2 text-sm">
              Nothing to run yet. Your feedback shapes what comes first: reply to the invite email with the circuit you would model.
            </p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="grid min-h-screen bg-[#0b1220] text-white lg:grid-cols-[1fr_560px]">
      <section className="flex flex-col justify-between gap-10 border-b border-[#1f2b45] bg-[#111c33] px-6 py-8 sm:px-10 lg:border-b-0 lg:border-r lg:px-16 lg:py-14">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <Badge />
        </div>
        <div className="hidden flex-col gap-7 lg:flex">
          <h2 className="max-w-[620px] text-[44px] font-bold leading-[1.1] tracking-tight">
            Process models for <span className="text-[#93D419]">hydrometallurgy</span>, in your browser.
          </h2>
          <ul className="flex flex-col gap-3 text-base text-slate-200">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-2.5">
                <svg aria-hidden="true" className="mt-1 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#93D419" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
          <Flowsheet />
        </div>
        <p className="hidden font-mono text-xs text-slate-400 lg:block">Private preview · invited users only</p>
      </section>

      <main className="flex flex-col justify-center gap-7 px-6 py-10 sm:px-14">
        <div>
          <h1 className="text-[28px] font-bold">Sign in</h1>
          <p className="mt-2 text-[15px] text-slate-400">Enter the invite code we sent you.</p>
        </div>
        <DemoLogin />
        <div className="flex flex-wrap justify-between gap-2 text-sm text-slate-400">
          <span>
            No code?{' '}
            <Link href="/hydrocore" className="font-semibold text-white hover:underline">
              Join the waitlist
            </Link>
          </span>
          <a href="mailto:info@hydrometinsight.com?subject=HydroCore%20invite%20code" className="hover:text-white">
            Lost your code?
          </a>
        </div>
        <div className="flex items-center gap-2 border-t border-[#1f2b45] pt-5 text-xs text-slate-400">
          <span className="h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />
          Private preview ·{' '}
          <Link href="/" className="hover:text-white">
            Back to hydrometinsight.com
          </Link>
        </div>
      </main>
    </div>
  )
}
