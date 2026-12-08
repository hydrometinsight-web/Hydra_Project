import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { DEMO_COOKIE, demoInviteFromToken } from '@/lib/demoAuth'
import DemoLogin from './DemoLogin'
import DemoSignOut from './DemoSignOut'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'HydroCore early demo',
  robots: { index: false, follow: false },
}

export default async function HydroCoreDemoPage() {
  const invite = await demoInviteFromToken(cookies().get(DEMO_COOKIE)?.value)

  return (
    <div className="min-h-[70vh] bg-[#111c33] text-white">
      <div className="border-b border-amber-400/30 bg-amber-400/10 px-4 py-2 text-center text-sm text-amber-200">
        Early preview for invited testers. Results are not yet validated against plant data.
      </div>
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        {invite ? (
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#93D419]">HydroCore · early demo</div>
              <div className="ml-auto flex items-center gap-3 text-sm text-gray-300">
                <span>Signed in as {invite.label}</span>
                <DemoSignOut />
              </div>
            </div>
            <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Welcome to HydroCore</h1>
            <p className="mt-4 max-w-2xl leading-relaxed text-gray-300">
              Your access is active. The first calculation tools are being added to this page over the coming weeks, starting with
              solvent extraction staging. You will get an email when there is something new to try.
            </p>
            <div className="mt-10 rounded-2xl border border-white/10 bg-white/5 p-8 text-gray-300">
              <div className="font-semibold text-white">Workspace</div>
              <p className="mt-2 text-sm">Nothing to run yet. Your feedback shapes what comes first: reply to the invite email with the circuit you would model.</p>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-md">
            <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#93D419]">HydroCore · early demo</div>
            <h1 className="mt-4 text-3xl font-bold">Sign in with your invite code</h1>
            <p className="mt-3 text-gray-300">
              The demo is open to invited testers. Not invited yet?{' '}
              <Link href="/hydrocore" className="font-semibold text-[#93D419] hover:underline">
                Join the waitlist
              </Link>
              .
            </p>
            <DemoLogin />
          </div>
        )}
      </div>
    </div>
  )
}
