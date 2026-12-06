import Link from 'next/link'
import { MiniLoop } from '@/components/hydrocore/Mockups'

export default function HydroCoreTeaser() {
  return (
    <section className="mb-10 overflow-hidden rounded-2xl bg-[#0b1220]" aria-labelledby="hydrocore-teaser">
      <div className="grid items-center lg:grid-cols-[1fr_minmax(0,560px)]">
        <div className="px-6 py-10 sm:px-10 lg:py-12">
          <div className="font-mono text-xs font-semibold tracking-[0.2em] text-[#93D419]">COMING 2027 · HYDROCORE</div>
          <h2 id="hydrocore-teaser" className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            From news to numbers:
            <br />
            simulate your own circuit
          </h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300 sm:text-lg">
            The plants we write about, as flowsheets you can run. Leach, SX, precipitation and EW in the browser, with closed mass and water balances.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/hydrocore#waitlist"
              className="inline-flex h-12 items-center rounded-xl bg-[#93D419] px-6 text-base font-extrabold text-[#0b1220] transition hover:bg-[#a6e03a]"
            >
              Join the waitlist
            </Link>
            <Link
              href="/hydrocore"
              className="inline-flex h-12 items-center rounded-xl border border-slate-700 px-6 text-base font-semibold text-slate-200 transition hover:border-[#93D419] hover:text-[#93D419]"
            >
              See what&apos;s planned
            </Link>
          </div>
        </div>
        <div className="hidden h-full bg-[radial-gradient(#1f2b44_1px,transparent_1px)] [background-size:20px_20px] md:block">
          <MiniLoop className="h-auto w-full" />
        </div>
      </div>
    </section>
  )
}
