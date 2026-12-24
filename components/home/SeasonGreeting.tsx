// Holiday greeting on the home page. Leaves the page by itself after 2 January 2027 (Madrid time).
const FROM = Date.parse('2026-12-24T00:00:00+01:00')
const UNTIL = Date.parse('2027-01-03T00:00:00+01:00')

const FLAKES = [[3, 14, 3], [22, 7, 2], [38, 10, 3], [52, 6, 2], [63, 9, 3], [66, 90, 2], [84, 9, 3], [95, 22, 2], [98, 72, 3]]

export default function SeasonGreeting({ now = Date.now() }: { now?: number }) {
  if (now < FROM || now >= UNTIL) return null
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 xl:px-12">
      <section aria-labelledby="season-greeting" className="relative overflow-hidden rounded-2xl bg-[radial-gradient(60%_120%_at_78%_60%,#1d4168_0,#10264a_50%,#081426_100%)]">
        <div aria-hidden="true" className="absolute inset-0">
          {FLAKES.map(([x, y, s]) => (
            <span key={x} className="absolute rounded-full bg-white/50" style={{ left: `${x}%`, top: `${y}%`, width: s * 1.6, height: s * 1.6 }} />
          ))}
        </div>
        <div className="relative flex flex-col items-center sm:flex-row">
          <div className="flex-1 px-6 pt-7 text-center sm:py-8 sm:text-left lg:px-10">
            <h2 id="season-greeting" className="text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] lg:text-4xl">Merry Christmas and a Happy New Year</h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-200 lg:text-lg">
              Thank you for reading HydroMetInsight. May your recoveries be high, your losses low and your mass balance always close.
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/season-2026.webp" alt="Illustration of a snowy hydrometallurgical plant with festive lights and a Christmas tree" width={1400} height={778} className="h-auto w-full max-w-[420px] shrink-0 p-3 sm:w-[46%] lg:max-w-[480px]" />
        </div>
      </section>
    </div>
  )
}
