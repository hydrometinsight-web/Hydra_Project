import type { Metadata } from 'next'
import WaitlistForm from '@/components/hydrocore/WaitlistForm'
import DayNight from '@/components/hydrocore/DayNight'
import { AppPreview } from '@/components/hydrocore/Mockups'

const title = 'HydroCore: a flowsheet simulator built for hydrometallurgy (coming 2027)'
const description =
  'HydroCore is a browser-based steady-state process simulator for leach, solvent extraction, ion exchange, precipitation and electrowinning circuits. Join the waitlist for early access.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/hydrocore' },
  openGraph: {
    title,
    description,
    url: '/hydrocore',
    type: 'website',
    images: [{ url: '/og-hydrocore.jpg', width: 1200, height: 630, alt: 'HydroCore: a flowsheet simulator built only for hydrometallurgy' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/og-hydrocore.jpg'] },
}

const features = [
  {
    k: '01 · BALANCE',
    t: 'Mass, water and reagent balance',
    d: 'Recycle loops converge, bleeds and make-up water close, and acid, lime and caustic are tracked unit by unit.',
  },
  {
    k: '02 · UNITS',
    t: 'A hydrometallurgy unit library',
    d: 'Agitated and heap leach, CCD and filtration, SX mixer-settlers, ion exchange, precipitation, crystallisation and electrowinning.',
  },
  {
    k: '03 · CHEMISTRY',
    t: 'Extraction you can tune',
    d: 'Distribution isotherms and McCabe-Thiele staging for SX, pH-driven precipitation, and current efficiency for EW.',
  },
  {
    k: '04 · OUTPUT',
    t: 'Stream tables and reports',
    d: 'Excel export, side-by-side case comparison, and a flowsheet PDF ready for a study report.',
  },
]

const audiences = [
  { t: 'Process engineers', d: 'Size a circuit, test a flowsheet change or check a vendor balance before it goes into a study.' },
  { t: 'Plant metallurgists', d: 'Ask what happens to acid, bleed and recovery when feed grade or throughput moves.' },
  { t: 'Students and researchers', d: 'Learn hydrometallurgy by building circuits, not only reading about them.' },
]

const roadmap = [
  { k: 'NOW', t: 'Waitlist and design partners', d: 'Tell us which circuits you run and what your current tools miss.', active: true },
  { k: '2027', t: 'Closed beta', d: 'Copper leach–SX–EW and battery black mass leach circuits first.' },
  { k: 'NEXT', t: 'Public beta', d: 'Nickel-cobalt and rare earth SX circuits, plus reporting.' },
  { k: 'LATER', t: 'Energy balance and costing', d: 'Heat, power and operating cost per tonne.' },
]

export default function HydroCorePage() {
  return (
    <div className="bg-[#111c33] text-slate-50">
      {/* Hero: the plant at night behind the text, daylight on the other side of the line */}
      <section className="relative bg-[#0b1220]">
        <DayNight min={48} position="78% 72%" className="hidden lg:block lg:!absolute lg:inset-0">
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,18,32,0.95)_0%,rgba(11,18,32,0.88)_32%,rgba(11,18,32,0.55)_43%,transparent_56%)]" />
        </DayNight>
        <div className="pointer-events-none relative z-10 flex items-center px-4 py-14 sm:px-6 lg:min-h-[clamp(600px,min(50vw,calc(100vh-110px)),1200px)] lg:pl-[max(3.5rem,5vw)]">
          <div className="pointer-events-auto max-w-xl lg:w-[42%] min-[1800px]:max-w-3xl">
            <span className="inline-block rounded-full bg-[#93D419] px-3.5 py-1.5 font-mono text-xs font-semibold tracking-[0.2em] text-[#0b1220]">
              COMING 2027 · HYDROCORE
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight [text-wrap:balance] sm:text-5xl xl:text-6xl min-[1800px]:text-7xl">
              Simulate the leach circuit before you build it
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-200">
              HydroCore is a process simulator made only for hydrometallurgy: leach, SX, IX, precipitation and electrowinning, in the browser, with the chemistry metallurgists actually tune.
            </p>
            <div className="mt-8">
              <WaitlistForm source="hydrocore-hero" />
            </div>
          </div>
        </div>
        <DayNight start={50} position="88% 50%" className="aspect-[5/4] lg:hidden" />
      </section>

      {/* The tool itself */}
      <section className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <AppPreview />
      </section>

      {/* Features */}
      <section className="border-t border-[#23314d] bg-[#0d1628] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-2xl font-extrabold sm:text-3xl">What the first release will cover</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.k} className="rounded-2xl border border-[#2a3a57] bg-[#16233d] p-6">
                <div className="font-mono text-xs font-semibold text-[#93D419]">{f.k}</div>
                <h3 className="mt-2 text-lg font-bold">{f.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">Why a hydrometallurgy-only simulator</h2>
            <p className="mt-4 leading-relaxed text-slate-300">
              General-purpose process simulators can model almost anything, which also makes them heavy to set up for a leach plant. HydroCore starts from the circuits we cover every week on HydroMetInsight and keeps the models, defaults and outputs focused on them.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {audiences.map((a) => (
              <div key={a.t} className="rounded-2xl border border-[#23314d] p-6">
                <h3 className="font-bold">{a.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{a.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roadmap */}
      <section className="border-t border-[#23314d] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Roadmap</h2>
          <ol className="relative mt-8 grid gap-8 sm:grid-cols-4 sm:gap-0">
            <span aria-hidden="true" className="absolute left-2 right-0 top-2 hidden h-0.5 bg-slate-700 sm:block" />
            {roadmap.map((r) => (
              <li key={r.k} className="relative sm:pr-6">
                <span
                  aria-hidden="true"
                  className={`block h-[18px] w-[18px] rounded-full border-[3px] ${r.active ? 'border-[#93D419]/30 bg-[#93D419]' : 'border-slate-600 bg-[#0b1220]'}`}
                />
                <div className={`mt-3 font-mono text-xs font-semibold ${r.active ? 'text-[#93D419]' : 'text-slate-400'}`}>{r.k}</div>
                <div className="mt-1 font-bold">{r.t}</div>
                <p className="mt-1 text-sm text-slate-300">{r.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Final CTA */}
      <section id="waitlist" className="px-4 pb-24 pt-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl rounded-3xl border border-[#2a3a57] bg-[#16233d] p-8 sm:p-10">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Help shape HydroCore</h2>
          <p className="mt-3 text-slate-300">
            Join the waitlist for beta access. Tell us your role and the first circuit you would model, and we will build for it.
          </p>
          <div className="mt-6">
            <WaitlistForm source="hydrocore-footer" withDetails buttonLabel="Join the waitlist" />
          </div>
        </div>
      </section>
      <div aria-hidden="true" className="h-px bg-gradient-to-r from-transparent via-[#93D419]/70 to-transparent" />
    </div>
  )
}
