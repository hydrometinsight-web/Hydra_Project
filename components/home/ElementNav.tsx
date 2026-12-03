import Link from 'next/link'

type Group = 'ree' | 'battery' | 'base'

interface ElementTile {
  number: number
  symbol: string
  name: string
  label: string
  group: Group
  search: string
}

const ELEMENTS: ElementTile[] = [
  { number: 60, symbol: 'Nd', name: 'Neodymium', label: 'Magnets', group: 'ree', search: 'neodymium' },
  { number: 59, symbol: 'Pr', name: 'Praseodymium', label: 'Magnets', group: 'ree', search: 'praseodymium' },
  { number: 66, symbol: 'Dy', name: 'Dysprosium', label: 'Heavy REE', group: 'ree', search: 'dysprosium' },
  { number: 65, symbol: 'Tb', name: 'Terbium', label: 'Heavy REE', group: 'ree', search: 'terbium' },
  { number: 3, symbol: 'Li', name: 'Lithium', label: 'Batteries', group: 'battery', search: 'lithium' },
  { number: 28, symbol: 'Ni', name: 'Nickel', label: 'HPAL · MHP', group: 'battery', search: 'nickel' },
  { number: 27, symbol: 'Co', name: 'Cobalt', label: 'Batteries', group: 'battery', search: 'cobalt' },
  { number: 29, symbol: 'Cu', name: 'Copper', label: 'SX-EW', group: 'base', search: 'copper' },
  { number: 21, symbol: 'Sc', name: 'Scandium', label: 'By-product', group: 'base', search: 'scandium' },
  { number: 31, symbol: 'Ga', name: 'Gallium', label: 'By-product', group: 'base', search: 'gallium' },
]

const GROUP_STYLE: Record<Group, { tile: string; label: string }> = {
  ree: { tile: 'border-[#93D419] bg-lime-50 hover:bg-lime-100', label: 'text-lime-800' },
  battery: { tile: 'border-sky-400 bg-sky-50 hover:bg-sky-100', label: 'text-sky-800' },
  base: { tile: 'border-gray-300 bg-gray-50 hover:bg-gray-100', label: 'text-gray-600' },
}

export default function ElementNav() {
  return (
    <section className="mb-8" aria-labelledby="browse-by-element">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-4">
        <div>
          <p className="font-mono text-xs tracking-wider text-lime-800">BROWSE BY ELEMENT</p>
          <h2 id="browse-by-element" className="text-2xl lg:text-3xl font-bold text-gray-900 mt-1">
            What are you following?
          </h2>
          <p className="text-gray-600 mt-1">Pick an element to see every story we have on it.</p>
        </div>
        <Link href="/news" className="text-sm font-semibold text-lime-800 hover:text-lime-900">
          All news →
        </Link>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-10 gap-2 sm:gap-3">
        {ELEMENTS.map((el) => (
          <Link
            key={el.symbol}
            href={`/news?search=${encodeURIComponent(el.search)}`}
            className={`block rounded-lg border-2 px-3 py-3 transition-colors ${GROUP_STYLE[el.group].tile}`}
            aria-label={`${el.name} news`}
          >
            <span className="block font-mono text-xs text-gray-600">{el.number}</span>
            <span className="block text-3xl font-extrabold leading-tight text-gray-900 mt-1">{el.symbol}</span>
            <span className="block text-xs text-gray-700 truncate">{el.name}</span>
            <span className={`block font-mono text-[11px] mt-2 uppercase ${GROUP_STYLE[el.group].label}`}>{el.label}</span>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-xs text-gray-600">
        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm bg-[#93D419]" aria-hidden="true" />Rare earths</span>
        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm bg-sky-400" aria-hidden="true" />Battery metals</span>
        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm bg-gray-300" aria-hidden="true" />Base and minor metals</span>
      </div>
    </section>
  )
}
