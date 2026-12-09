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
    <svg role="img" aria-label="Example solvent extraction circuit: PLS to extraction, stripping and electrowinning" viewBox="0 30 560 190" className="w-full max-w-[560px]" fill="none">
      <path d="M70 110H150M250 110H310M410 110H470" stroke="#93D419" strokeWidth="2" />
      <path d="M200 150V180H360V150" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 4" />
      <g fill="#111c33" stroke="#475569" strokeWidth="1.5">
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
  { title: 'SX staging', text: 'McCabe-Thiele and stage counts in minutes' },
  { title: 'Mass balance', text: 'Stream tables you can export to Excel' },
  { title: 'Built for hydromet', text: 'Leach, SX, IX and EW, not generic chemistry' },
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
      <section
        className="relative flex flex-col gap-10 overflow-hidden border-b border-[#1f2b45] bg-[#111c33] px-6 py-8 sm:px-10 lg:border-b-0 lg:border-r lg:px-14 lg:py-10"
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      >
        <div className="relative flex items-center justify-between gap-4">
          <Logo />
          <Badge />
        </div>

        <div className="relative mx-auto hidden w-full max-w-[640px] flex-1 flex-col items-center justify-center gap-10 text-center lg:flex">
          <div className="flex flex-col items-center gap-5">
            <span className="rounded-full border border-[#93D419]/30 bg-[#93D419]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#93D419]">
              Process simulation · early access
            </span>
            <h2 className="text-[40px] font-semibold leading-[1.15] tracking-tight text-white">
              Process models for <span className="text-[#93D419]">hydrometallurgy</span>,<br />
              right in your browser.
            </h2>
            <p className="max-w-[520px] text-base leading-relaxed text-slate-400">
              Size solvent extraction circuits, check mass balances and compare flowsheet options without a desktop install.
            </p>
          </div>

          <div className="w-full overflow-hidden rounded-xl border border-[#1f2b45] bg-[#0b1220]/80 text-left shadow-2xl shadow-black/30">
            <div className="flex items-center justify-between border-b border-[#1f2b45] px-4 py-2.5">
              <span className="font-mono text-xs text-slate-400">Flowsheet · Cu SX circuit</span>
              <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#93D419]" aria-hidden="true" />
                Example
              </span>
            </div>
            <div className="flex justify-center px-4 py-3">
              <Flowsheet />
            </div>
          </div>

          <ul className="grid w-full grid-cols-3 gap-3 text-left">
            {POINTS.map((p) => (
              <li key={p.title} className="rounded-lg border border-[#1f2b45] bg-[#0b1220]/60 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#93D419" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  {p.title}
                </div>
                <p className="mt-1.5 text-[13px] leading-snug text-slate-400">{p.text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative hidden items-center justify-between font-mono text-xs text-slate-500 lg:flex">
          <span>Private preview · invited users only</span>
          <span>© {new Date().getFullYear()} HydroMetInsight</span>
        </div>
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
