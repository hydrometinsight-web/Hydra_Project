import Image from 'next/image'

const YOUTUBE_CHANNEL = 'https://www.youtube.com/@hydrometinsight'

const VIDEOS = [
  {
    title: 'What is hydrometallurgy? 4 steps and one loop',
    url: 'https://youtube.com/shorts/dS_T7gu8J7g',
    cover: '/images/explained/what-is-hydrometallurgy.jpg',
    duration: '1:04',
  },
]

const NEXT_UP = [
  { title: 'Leaching: getting metal into solution', tag: 'Next up', icon: 'flask' },
  { title: 'Solvent extraction: oil and water, on purpose', tag: 'Planned', icon: 'tank' },
  { title: 'Crystallization: from solution to battery salt', tag: 'Planned', icon: 'crystal' },
] as const

function Icon({ name }: { name: (typeof NEXT_UP)[number]['icon'] }) {
  const common = { width: 44, height: 44, viewBox: '0 0 48 48', fill: 'none', stroke: '#4d7c0f', strokeWidth: 2, 'aria-hidden': true }
  if (name === 'flask')
    return (
      <svg {...common}>
        <path d="M14 8h20M18 8v12L9 38a3 3 0 0 0 3 4h24a3 3 0 0 0 3-4L30 20V8" />
        <path d="M13 30h22" />
      </svg>
    )
  if (name === 'tank')
    return (
      <svg {...common}>
        <rect x="8" y="10" width="32" height="28" rx="3" />
        <path d="M8 24h32" />
        <circle cx="18" cy="17" r="2" />
        <circle cx="30" cy="31" r="2" />
      </svg>
    )
  return (
    <svg {...common}>
      <path d="M24 6l14 8v20l-14 8-14-8V14z" />
      <path d="M24 6v36M10 14l28 20M38 14L10 34" />
    </svg>
  )
}

export default function ExplainedShelf() {
  return (
    <section className="mb-8" aria-labelledby="explained">
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 lg:gap-10">
        <div className="flex flex-col">
          <p className="font-mono text-xs tracking-wider text-lime-800">EXPLAINED IN 60 SECONDS</p>
          <h2 id="explained" className="text-2xl lg:text-3xl font-bold text-gray-900 mt-1 leading-tight">
            Hydrometallurgy, one step at a time
          </h2>
          <p className="text-gray-600 mt-3 leading-relaxed">
            Short videos on how metals get from ore and scrap into pure product.
          </p>
          <div className="mt-5 rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-sm font-bold text-gray-900">You choose the next one</p>
            <p className="text-sm text-gray-600 mt-1 leading-relaxed">
              Vote in the comments on YouTube or LinkedIn: leaching, impurity removal, separation or crystallization.
            </p>
          </div>
          <a
            href={YOUTUBE_CHANNEL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 lg:mt-auto text-sm font-semibold text-lime-800 hover:text-lime-900"
          >
            All videos on YouTube →
          </a>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {VIDEOS.map((v) => (
            <a key={v.url} href={v.url} target="_blank" rel="noopener noreferrer" className="group flex flex-col gap-2">
              <span className="relative block w-full aspect-[9/16] rounded-lg overflow-hidden bg-[#0b1220]">
                <Image src={v.cover} alt="" fill sizes="(min-width: 640px) 220px, 45vw" className="object-cover" />
                <span className="absolute left-2 top-2 font-mono text-[11px] font-semibold bg-[#93D419] text-[#0b1220] px-2 py-1 rounded">
                  {v.duration}
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 56 56"
                  width="56"
                  height="56"
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-transform group-hover:scale-110"
                >
                  <circle cx="28" cy="28" r="27" fill="#0b1220" fillOpacity="0.7" stroke="#fff" strokeWidth="2" />
                  <path d="M23 18 L39 28 L23 38 Z" fill="#fff" />
                </svg>
              </span>
              <span className="text-sm font-bold text-gray-900 leading-snug group-hover:text-lime-800">{v.title}</span>
            </a>
          ))}
          {NEXT_UP.map((n) => (
            <div key={n.title} className="flex flex-col gap-2">
              <div className="w-full aspect-[9/16] rounded-lg border-2 border-dashed border-gray-300 bg-white flex flex-col items-center justify-center gap-2">
                <Icon name={n.icon} />
                <span className="font-mono text-[11px] font-semibold uppercase text-gray-600">{n.tag}</span>
              </div>
              <p className="text-sm font-bold text-gray-900 leading-snug">{n.title}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
