import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: "You're in the solution", robots: { index: false, follow: false } }

const PERKS = [
  { icon: '⚗️', title: 'Fresh from the leach tank', text: 'Hydrometallurgy, battery recycling and rare earth news worth your coffee.' },
  { icon: '🗺️', title: 'Atlas updates', text: 'New plants, magnet makers and scandium producers as they appear on the map.' },
  { icon: '🧲', title: 'No slag, no spam', text: 'Only the concentrate. Unsubscribe in one click whenever you like.' },
]

export default function Page({ searchParams }: { searchParams: { status?: string } }) {
  const bad = searchParams.status === 'invalid' || searchParams.status === 'error'

  if (bad) {
    return (
      <main className="min-h-[60vh] flex items-center justify-center px-4 py-20">
        <div className="max-w-lg text-center">
          <div className="text-5xl mb-4" aria-hidden>🧪💨</div>
          <h1 className="text-2xl font-semibold mb-3">This link has evaporated</h1>
          <p className="text-gray-600 mb-6">
            The confirmation link has expired or was replaced by a newer one. Sign up again from the footer and use the
            latest email we send you.
          </p>
          <Link href="/" className="text-lime-700 font-medium hover:underline">Back to HydroMetInsight</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="relative overflow-hidden px-4 py-16 md:py-24">
      <style>{`
        @keyframes him-rise { 0% { transform: translateY(0) scale(.6); opacity: 0 } 15% { opacity: .9 } 100% { transform: translateY(-120px) scale(1.1); opacity: 0 } }
        @keyframes him-wave { 0%,100% { transform: translateX(0) } 50% { transform: translateX(-12px) } }
        @keyframes him-pop { 0% { transform: scale(.4); opacity: 0 } 70% { transform: scale(1.08); opacity: 1 } 100% { transform: scale(1) } }
        @keyframes him-fall { 0% { transform: translateY(-20px) rotate(0); opacity: 0 } 10% { opacity: 1 } 100% { transform: translateY(105vh) rotate(540deg); opacity: .8 } }
        .him-bubble { animation: him-rise 2.8s ease-in infinite }
        .him-wave { animation: him-wave 3s ease-in-out infinite }
        .him-pop { animation: him-pop .6s cubic-bezier(.2,.9,.3,1.3) both }
        .him-confetti { position: absolute; top: 0; width: 8px; height: 14px; border-radius: 2px; animation: him-fall linear forwards }
        @media (prefers-reduced-motion: reduce) { .him-bubble, .him-wave, .him-confetti { animation: none; display: none } .him-pop { animation: none } }
      `}</style>

      {/* Confetti made of element colours: nickel green, cobalt blue, lithium silver, copper, NdPr violet */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {Array.from({ length: 28 }).map((_, i) => (
          <span
            key={i}
            className="him-confetti"
            style={{
              left: `${(i * 37) % 100}%`,
              background: ['#84cc16', '#3b82f6', '#cbd5e1', '#d97706', '#c084fc'][i % 5],
              animationDuration: `${3.5 + (i % 7) * 0.45}s`,
              animationDelay: `${(i % 9) * 0.18}s`,
            }}
          />
        ))}
      </div>

      <div className="relative max-w-2xl mx-auto text-center">
        {/* Bubbling flask */}
        <div className="him-pop mx-auto mb-6 w-40 h-44 relative" aria-hidden>
          <svg viewBox="0 0 160 180" className="w-full h-full">
            <defs>
              <clipPath id="flask">
                <path d="M62 14h36v46l42 88a14 14 0 0 1-13 20H33a14 14 0 0 1-13-20l42-88z" />
              </clipPath>
            </defs>
            <g clipPath="url(#flask)">
              <rect x="0" y="0" width="160" height="180" fill="#f7fee7" />
              <g className="him-wave">
                <path d="M-20 104 Q10 94 40 104 T100 104 T160 104 T220 104 V200 H-20 Z" fill="#a3e635" />
                <path d="M-20 112 Q10 102 40 112 T100 112 T160 112 T220 112 V200 H-20 Z" fill="#65a30d" opacity=".85" />
              </g>
            </g>
            <path d="M62 14h36v46l42 88a14 14 0 0 1-13 20H33a14 14 0 0 1-13-20l42-88z" fill="none" stroke="#1f2937" strokeWidth="5" strokeLinejoin="round" />
            <rect x="56" y="6" width="48" height="10" rx="4" fill="#1f2937" />
            <text x="80" y="150" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="18" fill="#ffffff">Ni Co Li</text>
          </svg>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="him-bubble absolute rounded-full bg-lime-300/80 border border-lime-500"
              style={{ left: `${38 + i * 14}%`, bottom: '28%', width: 8 + (i % 3) * 4, height: 8 + (i % 3) * 4, animationDelay: `${i * 0.5}s` }}
            />
          ))}
        </div>

        <p className="text-sm font-semibold tracking-widest text-lime-700 uppercase mb-2">Leaching complete · 99.9% recovery</p>
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">You&apos;re in the solution! 🎉</h1>
        <p className="text-gray-600 text-lg max-w-xl mx-auto mb-10">
          Your email has been successfully extracted, purified and added to the HydroMetInsight list. No roasting
          required.
        </p>

        <div className="grid gap-4 sm:grid-cols-3 text-left mb-10">
          {PERKS.map((p) => (
            <div key={p.title} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="text-2xl mb-2" aria-hidden>{p.icon}</div>
              <div className="font-semibold text-gray-900 mb-1">{p.title}</div>
              <div className="text-sm text-gray-600">{p.text}</div>
            </div>
          ))}
        </div>

        <p className="text-sm text-gray-500 mb-3">While the first issue precipitates, take a look around:</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/news" className="px-5 py-2.5 rounded-lg bg-[#93D419] text-gray-900 font-semibold hover:bg-[#7fb315] transition-colors">
            Latest news
          </Link>
          <Link href="/atlas" className="px-5 py-2.5 rounded-lg border border-gray-300 text-gray-800 font-semibold hover:bg-gray-50 transition-colors">
            Explore the Atlas
          </Link>
          <a
            href="https://www.linkedin.com/company/hydrometinsight"
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-lg border border-gray-300 text-gray-800 font-semibold hover:bg-gray-50 transition-colors"
          >
            Follow on LinkedIn
          </a>
        </div>
      </div>
    </main>
  )
}
