import Link from 'next/link'
import { geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'
import { CATEGORIES, STATUS, getFacilities, getFacility } from '@/lib/atlas'

// Static world map (Natural Earth 1:110m via world-atlas), Antarctica left out.
const W = 720
const H = 380
const LAND: any = (() => {
  const fc: any = feature(world as any, (world as any).objects.countries)
  return { ...fc, features: fc.features.filter((f: any) => f.id !== '010') }
})()
const projection = geoEqualEarth().fitExtent([[8, 8], [W - 8, H - 8]], LAND)
const path = geoPath(projection)
const LAND_PATH = path(LAND) || ''
const GRATICULE_PATH = path(geoGraticule10()) || ''
const xy = (lng: number, lat: number) => projection([lng, lat]) || [-100, -100]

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
            <path d={GRATICULE_PATH} fill="none" stroke="#1c2a44" strokeWidth="0.6" />
            <path d={LAND_PATH} fill="#1f2a3d" stroke="#334155" strokeWidth="0.6" />
            <g>
              {all.map((f) => (
                <circle
                  key={f.slug}
                  cx={xy(f.lng, f.lat)[0]}
                  cy={xy(f.lng, f.lat)[1]}
                  r="4"
                  fill={accent[f.category] || '#9ca3af'}
                  fillOpacity="0.75"
                />
              ))}
            </g>
            {featured.map((f) => (
              <g key={f.slug}>
                <circle cx={xy(f.lng, f.lat)[0]} cy={xy(f.lng, f.lat)[1]} r="14" fill="#ffffff" fillOpacity="0.12" />
                <circle cx={xy(f.lng, f.lat)[0]} cy={xy(f.lng, f.lat)[1]} r="6" fill={accent[f.category]} stroke="#fff" strokeWidth="1.5" />
                <text
                  x={xy(f.lng, f.lat)[0] + 14}
                  y={xy(f.lng, f.lat)[1] + 5}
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
