import Link from 'next/link'
import { CATEGORIES, STATUS, getFacilities, getFacility } from '@/lib/atlas'

// Map frame: equirectangular, cropped to latitudes 72N to 50S where the plants are.
const W = 720
const H = 420
const LAT_TOP = 72
const LAT_BOTTOM = -50
const px = (lng: number) => ((lng + 180) / 360) * W
const py = (lat: number) => ((LAT_TOP - lat) / (LAT_TOP - LAT_BOTTOM)) * H

const FEATURED = [
  { slug: 'lindian-kangankunde', label: 'Kangankunde' },
  { slug: 'st-george-araxa', label: 'Araxá' },
  { slug: 'energy-fuels-white-mesa', label: 'White Mesa' },
]

export default function AtlasPreview() {
  const all = getFacilities()
  const featured = FEATURED.flatMap(({ slug, label }) => {
    const f = getFacility(slug)
    return f ? [{ ...f, label }] : []
  })
  const accent = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.accent]))
  const enabledCats = CATEGORIES.filter((c) => c.enabled)
  const countries = new Set(all.map((f) => f.countryCode)).size

  return (
    <section className="mb-8 rounded-xl bg-[#0b1220] text-gray-200 overflow-hidden" aria-labelledby="atlas-preview">
      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-8 p-6 sm:p-10 items-center">
        <div>
          <p className="font-mono text-xs tracking-wider text-[#93D419]">HYDROMETINSIGHT ATLAS</p>
          <h2 id="atlas-preview" className="text-2xl lg:text-3xl font-extrabold text-white mt-2 leading-tight">
            {all.length} plants mapped in {countries} countries
          </h2>
          <p className="text-gray-400 mt-3 leading-relaxed">
            Battery recycling and rare earth plants, each with its stage, owner, process notes and sources.
          </p>
          <ul className="mt-5 space-y-2">
            {featured.map((f) => (
              <li key={f.slug}>
                <Link
                  href={`/atlas/${f.category}/${f.slug}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-[#2a3a57] px-3 py-3 hover:border-[#93D419] transition-colors"
                >
                  <span className="min-w-0">
                    <span className="font-bold text-white">{f.label}</span>
                    <span className="text-gray-400"> · {f.company}, {f.country}</span>
                  </span>
                  <span className="font-mono text-[11px] uppercase shrink-0" style={{ color: STATUS[f.status].color }}>
                    {STATUS[f.status].label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/atlas"
            className="inline-flex items-center justify-center h-11 px-5 mt-5 rounded-md bg-[#93D419] text-[#0b1220] font-bold hover:bg-lime-300 transition-colors"
          >
            Open the Atlas
          </Link>
        </div>
        <div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto"
            role="img"
            aria-label={`Map of ${all.length} plants in the HydroMetInsight Atlas`}
          >
            <rect x="0" y="0" width={W} height={H} rx="8" fill="#0f1a2e" stroke="#2a3a57" />
            <g stroke="#1c2a44" strokeWidth="1">
              {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((lng) => (
                <line key={lng} x1={px(lng)} y1="0" x2={px(lng)} y2={H} />
              ))}
              {[60, 40, 20, -20, -40].map((lat) => (
                <line key={lat} x1="0" y1={py(lat)} x2={W} y2={py(lat)} />
              ))}
            </g>
            <line x1="0" y1={py(0)} x2={W} y2={py(0)} stroke="#2a3a57" strokeDasharray="4 4" />
            <text x="10" y={py(0) - 6} fill="#6b7280" fontFamily="ui-monospace, monospace" fontSize="11">
              EQUATOR
            </text>
            <g>
              {all.map((f) => (
                <circle
                  key={f.slug}
                  cx={px(f.lng)}
                  cy={py(f.lat)}
                  r="4"
                  fill={accent[f.category] || '#9ca3af'}
                  fillOpacity="0.75"
                />
              ))}
            </g>
            {featured.map((f) => (
              <g key={f.slug}>
                <circle cx={px(f.lng)} cy={py(f.lat)} r="14" fill="#ffffff" fillOpacity="0.12" />
                <circle cx={px(f.lng)} cy={py(f.lat)} r="6" fill={accent[f.category]} stroke="#fff" strokeWidth="1.5" />
                <text
                  x={px(f.lng) + 16}
                  y={py(f.lat) + 5}
                  fill="#fff"
                  fontFamily="Inter, system-ui, sans-serif"
                  fontSize="14"
                  fontWeight="700"
                >
                  {f.label}
                </text>
              </g>
            ))}
          </svg>
          <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-xs text-gray-400">
            {enabledCats.map((c) => (
              <span key={c.id} className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ background: c.accent }} aria-hidden="true" />
                {c.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
