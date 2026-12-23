'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import SponsorTracker from '@/components/SponsorTracker'
import { balance, speciesText, type Species, type Term } from '@/lib/chem/balance'

const EXAMPLES: [string, string][] = [
  ['Chalcopyrite leaching with ferric iron', 'CuFeS2 + Fe3+ = Cu2+ + Fe2+ + S'],
  ['Pyrite oxidation', 'FeS2 + O2 + H2O = Fe2(SO4)3 + H2SO4'],
  ['Gold cyanidation', 'Au + NaCN + O2 + H2O = NaAu(CN)2 + NaOH'],
  ['Limestone neutralisation to gypsum', 'CaCO3 + H2SO4 + H2O = CaSO4.2H2O + CO2'],
  ['Bayer digestion of alumina', 'Al2O3 + NaOH + H2O = NaAl(OH)4'],
  ['Uranium dioxide leaching', 'UO2 + Fe3+ = UO2^2+ + Fe2+'],
  ['Permanganate and ferrous iron', 'MnO4- + Fe2+ + H+ = Mn2+ + Fe3+ + H2O'],
]

/** Formula with real subscripts and superscripts. */
function Formula({ s }: { s: Species }) {
  if (s.formula === 'e') return <span className="whitespace-nowrap">e<sup>−</sup></span>
  const n = Math.abs(s.charge)
  return (
    <span className="whitespace-nowrap">
      {s.formula.split('.').map((part, i) => {
        const [, lead, rest] = part.match(/^(\d*)(.*)$/)!
        return (
          <Fragment key={i}>
            {i > 0 && '·'}{i > 0 ? lead : ''}
            {rest.split(/(\d+)/).map((t, k) => (k % 2 ? <sub key={k}>{t}</sub> : <Fragment key={k}>{t}</Fragment>))}
          </Fragment>
        )
      })}
      {s.charge !== 0 && <sup>{n > 1 ? n : ''}{s.charge < 0 ? '−' : '+'}</sup>}
      {s.state && <span className="text-[0.6em] text-gray-600"> ({s.state})</span>}
    </span>
  )
}

const Terms = ({ list }: { list: Term[] }) => (
  <>
    {list.map((t, i) => (
      <Fragment key={i}>
        {i > 0 && <span className="text-gray-500"> + </span>}
        <span className="whitespace-nowrap">{t.coef > 1 && <span className="text-lime-700">{t.coef}</span>}{t.coef > 1 && ' '}<Formula s={t.species} /></span>
      </Fragment>
    ))}
  </>
)

const side = (l: Term[]) => l.map((t) => (t.coef > 1 ? `${t.coef} ` : '') + speciesText(t.species) + (t.species.state ? `(${t.species.state})` : '')).join(' + ')
const num = (v: number) => (!isFinite(v) ? '' : v === 0 ? '0' : Math.abs(v) >= 1e6 || Math.abs(v) < 1e-3 ? v.toExponential(3) : String(+v.toPrecision(5)))
const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0')

const UNITS = [['g', 'mol'], ['kg', 'kmol'], ['t', 'Mmol']] // mass and matching amount for molar masses in g/mol

export default function Balancer() {
  const [text, setText] = useState(EXAMPLES[0][1])
  const [eq, setEq] = useState(EXAMPLES[0][1])
  const [unit, setUnit] = useState('g')
  // One typed amount fixes all others: which substance, which column, and the text as typed
  const [given, setGiven] = useState<{ i: number; by: 'mass' | 'mol'; text: string }>({ i: 0, by: 'mass', text: '100' })
  const [copied, setCopied] = useState('')

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('eq')
    if (q) { setText(q.slice(0, 400)); setEq(q.slice(0, 400)) }
  }, [])

  const r = useMemo(() => balance(eq), [eq])

  function run(value: string) {
    setText(value)
    setEq(value)
    setCopied('')
    setGiven({ i: 0, by: 'mass', text: '100' })
    window.history.replaceState(null, '', `${window.location.pathname}?eq=${encodeURIComponent(value)}`)
  }

  async function copy(what: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(what)
    } catch {
      setCopied('')
    }
  }

  const terms = r.ok ? [...r.left, ...r.right] : []
  const ref = terms[given.i]
  const typed = Number(given.text.replace(',', '.'))
  const valid = given.text.trim() !== '' && isFinite(typed) && typed >= 0
  // Reaction extent; an electron has no mass here, so it can only be given in moles
  const extent = !ref || !valid ? NaN : (given.by === 'mol' ? typed : ref.species.mass ? typed / ref.species.mass : NaN) / ref.coef
  const mol = UNITS.find((u) => u[0] === unit)![1]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
      <div className="lg:col-span-2 bg-white rounded-xl shadow-lg border border-gray-200 p-5 sm:p-8 min-w-0">
        <form onSubmit={(e) => { e.preventDefault(); run(text) }}>
          <label htmlFor="equation" className="block text-sm font-medium text-gray-700 mb-2">Equation</label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="equation"
              value={text}
              maxLength={400}
              autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
              onChange={(e) => setText(e.target.value)}
              className="w-full sm:flex-1 min-w-0 shrink-0 sm:shrink px-4 h-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#93D419] focus:border-[#93D419] text-base font-mono"
            />
            <button type="submit" className="h-12 inline-flex items-center justify-center gap-2 bg-[#93D419] hover:bg-[#7fb315] text-gray-900 font-semibold px-6 rounded-lg transition-colors text-sm">
              <Image src="/logo1.png" alt="" width={16} height={16} className="w-4 h-4 object-contain brightness-0" />
              Balance
            </button>
          </div>
        </form>
        <label className="mt-4 flex flex-col gap-2 text-sm font-medium text-gray-700">
          Or start from an example
          <select value={EXAMPLES.find((x) => x[1] === eq)?.[1] || ''} onChange={(e) => e.target.value && run(e.target.value)} className="w-full px-4 h-11 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#93D419] text-sm font-normal bg-white">
            <option value="">Choose a reaction</option>
            {EXAMPLES.map(([n, x]) => <option key={x} value={x}>{n}</option>)}
          </select>
        </label>

        <div aria-live="polite">
          {!r.ok ? (
            <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-5">
              <p className="text-[15px] text-amber-900 break-words">{r.error}</p>
              {r.suggestion && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => run(r.suggestion!.equation)} className="min-h-[44px] rounded-lg bg-gray-900 px-4 text-sm font-semibold text-white hover:bg-gray-700">
                    {r.suggestion.add ? `Add ${r.suggestion.add} and balance` : 'Move and balance'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-gray-200 bg-gray-50 p-5 sm:p-6">
              <p className="text-2xl sm:text-[28px] font-semibold text-gray-900 leading-relaxed">
                <Terms list={r.left} /> <span className="text-gray-500">→</span> <Terms list={r.right} />
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => copy('eq', `${side(r.left)} -> ${side(r.right)}`)} className="h-10 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 hover:bg-gray-100">{copied === 'eq' ? 'Copied' : 'Copy equation'}</button>
                <button type="button" onClick={() => copy('link', `${window.location.origin}${window.location.pathname}?eq=${encodeURIComponent(eq)}`)} className="h-10 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 hover:bg-gray-100">{copied === 'link' ? 'Copied' : 'Copy link'}</button>
              </div>
            </div>
          )}
        </div>

        {r.ok && (
          <>
            <section className="mt-8">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Amounts</h2>
                  <p className="text-sm text-gray-600">Change any number and the rest follow.</p>
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700">Mass in
                  <select value={unit} onChange={(e) => setUnit(e.target.value)} className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#93D419]">
                    {UNITS.map(([u]) => <option key={u}>{u}</option>)}
                  </select>
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-gray-300 text-gray-600">
                    <th className="py-2 pr-3 text-left font-semibold">Substance</th>
                    <th className="hidden sm:table-cell py-2 px-3 text-right font-semibold">g/mol</th>
                    <th className="py-2 px-1 sm:px-3 text-right font-semibold">Amount, {mol}</th>
                    <th className="py-2 pl-1 sm:pl-3 text-right font-semibold">Mass, {unit}</th>
                  </tr></thead>
                  <tbody>
                    {terms.map((t, i) => {
                      const n = extent * t.coef
                      const cell = (by: 'mass' | 'mol', v: number, name: string) => (
                        <input
                          aria-label={`${name} of ${speciesText(t.species).replace('^', '')}`}
                          inputMode="decimal"
                          value={given.i === i && given.by === by ? given.text : num(v)}
                          onChange={(e) => setGiven({ i, by, text: e.target.value })}
                          className={`h-10 w-[92px] sm:w-28 rounded-md border px-2 text-right font-mono focus:outline-none focus:ring-2 focus:ring-[#93D419] ${given.i === i && given.by === by ? 'border-lime-600 bg-lime-50 font-semibold' : 'border-gray-300 bg-white'}`}
                        />
                      )
                      return (
                        <tr key={i} className={`border-b border-gray-200 ${i === r.left.length ? 'border-t-2 border-t-gray-400' : ''}`}>
                          <td className="py-2 pr-3 font-medium text-gray-900 text-base"><Formula s={t.species} /></td>
                          <td className="hidden sm:table-cell py-2 px-3 text-right font-mono text-gray-700">{t.species.mass ? t.species.mass.toFixed(2) : '–'}</td>
                          <td className="py-2 px-1 sm:px-3 text-right">{cell('mol', n, 'Amount')}</td>
                          <td className="py-2 pl-1 sm:pl-3 text-right">{t.species.mass ? cell('mass', n * t.species.mass, 'Mass') : <span className="text-gray-500">–</span>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {!valid && <p role="alert" className="mt-2 text-sm text-amber-800">Enter a number to see the other amounts.</p>}
            </section>

            <section className="mt-8">
              <h2 className="text-lg font-bold text-gray-900 mb-3">Check</h2>
              <div className="overflow-x-auto">
                <table className="text-sm">
                  <thead><tr className="border-b border-gray-300 text-gray-600"><th className="py-2 pr-8 text-left font-semibold">Atoms</th><th className="py-2 px-4 text-right font-semibold">Left</th><th className="py-2 px-4 text-right font-semibold">Right</th></tr></thead>
                  <tbody>
                    {r.check.map((c) => (
                      <tr key={c.name} className="border-b border-gray-200">
                        <td className="py-1.5 pr-8 font-medium text-gray-900">{c.name}</td>
                        <td className="py-1.5 px-4 text-right font-mono">{c.name === 'Charge' ? signed(c.left) : c.left}</td>
                        <td className="py-1.5 px-4 text-right font-mono">{c.name === 'Charge' ? signed(c.right) : c.right}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>

      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-bold text-gray-900 mb-4">How to type it</h2>
          <dl className="space-y-3 text-sm">
            {([
              ['Reaction', 'A + B = C + D', 'or use ->'],
              ['Ions', 'Fe3+   SO4^2-', 'use ^ when a number comes before the charge'],
              ['Electrons', 'e-', ''],
              ['Hydrates', 'CuSO4.5H2O', ''],
              ['Brackets', 'Fe2(SO4)3', ''],
              ['States', 'Cu2+(aq)', 'optional'],
            ] as const).map(([a, b, c]) => (
              <div key={a} className="grid grid-cols-[84px_1fr] gap-3">
                <dt className="text-gray-600">{a}</dt>
                <dd><code className="font-mono text-gray-900 whitespace-pre">{b}</code>{c && <span className="block text-gray-600">{c}</span>}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-gray-600">Capital letters matter: Co is cobalt, CO is carbon monoxide.</p>
        </div>
        <Sponsor />
      </div>
    </div>
  )
}

type SponsorData = { id: string; name: string; logoUrl: string | null; title: string | null; description: string | null; ctaText: string | null; ctaLink: string | null }

/** Shown only while a sponsor is booked for this calculator. */
function Sponsor() {
  const [s, setS] = useState<SponsorData | null>(null)
  useEffect(() => {
    fetch('/api/calculator-sponsor/equation-balancer').then((r) => r.json()).then((d) => setS(d.sponsor || null)).catch(() => {})
  }, [])
  if (!s) return null
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h2 className="text-sm font-semibold text-gray-600 mb-4">Sponsored by</h2>
      <SponsorTracker sponsorId={s.id} placement="calculator:equation-balancer">
        {s.logoUrl && <Image src={s.logoUrl} alt={s.name} width={140} height={56} className="mb-3 max-h-14 w-auto object-contain" unoptimized={s.logoUrl.startsWith('/uploads/')} />}
        <p className="text-sm font-semibold text-gray-900">{s.title || s.name}</p>
        {s.description && <p className="mt-1 text-sm text-gray-600">{s.description}</p>}
        {s.ctaLink && <a href={s.ctaLink} target="_blank" rel="noopener noreferrer sponsored" className="mt-2 inline-block text-sm font-medium text-lime-700 hover:text-lime-800">{s.ctaText || 'Learn more'}</a>}
      </SponsorTracker>
      <p className="mt-4 text-xs text-gray-600">Sponsors have no influence on the calculation.</p>
    </div>
  )
}
