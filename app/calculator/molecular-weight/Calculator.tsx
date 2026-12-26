'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import SponsorTracker from '@/components/SponsorTracker'
import { ATOMIC_WEIGHT, parseSpecies } from '@/lib/chem/balance'
import { COMPOUND_GROUPS } from './compounds'

const ALL_ELEMENTS = Object.keys(ATOMIC_WEIGHT).sort()

interface ElementBreakdown {
  element: string
  count: number
  molarMass: number
  subtotal: number
  percentage: number
}

function calculateMolecularWeight(formula: string): { 
  weight: number
  error: string | null
  breakdown: ElementBreakdown[]
} {
  if (!formula.trim()) {
    return { weight: 0, error: null, breakdown: [] }
  }

  try {
    // Shared with the equation balancer: brackets, hydrates and charges are counted
    const { atoms, mass } = parseSpecies(formula)
    if (!mass) return { weight: 0, error: 'Enter a chemical formula, for example Fe2(SO4)3.', breakdown: [] }
    const breakdown = Object.entries(atoms)
      .map(([element, count]) => {
        const molarMass = ATOMIC_WEIGHT[element]
        const subtotal = molarMass * count
        return { element, count, molarMass, subtotal, percentage: (subtotal / mass) * 100 }
      })
      .sort((x, y) => x.element.localeCompare(y.element))
    return { weight: mass, error: null, breakdown }
  } catch (error) {
    return { weight: 0, error: (error as Error).message, breakdown: [] }
  }
}

const EXAMPLES = ['H2SO4', 'CuSO4.5H2O', 'Fe2(SO4)3', 'Li2CO3', 'NiSO4.6H2O', 'Nd2O3']

export default function Calculator() {
  const [formula, setFormula] = useState('')
  // The result follows the input, there is nothing to press
  const result = formula.trim() ? calculateMolecularWeight(formula) : null

  return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Calculator Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-5 sm:p-8">
              <div className="space-y-6">
              {/* Formula Input */}
              <div>
                <label htmlFor="formula" className="block text-sm font-medium text-gray-700 mb-2">
                  Chemical formula
                </label>
                <div className="flex gap-3">
                  <input
                    id="formula"
                    type="text"
                    value={formula}
                    onChange={(e) => setFormula(e.target.value)}
                    placeholder="e.g. Fe2(SO4)3 or CuSO4.5H2O"
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    className="min-w-0 flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#93D419] focus:border-[#93D419] text-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setFormula('')}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium px-5 rounded-lg transition-colors duration-200 text-sm"
                  >
                    Clear
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-gray-600">Try:</span>
                  {EXAMPLES.map((f) => (
                    <button key={f} type="button" onClick={() => setFormula(f)} className="rounded-full bg-gray-100 px-3 py-1 text-gray-800 hover:bg-gray-200">
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div aria-live="polite">
              {/* Results */}
              {result && (
                <div>
                  {result.error ? (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <p className="text-yellow-800 text-sm">{result.error}</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Total Molecular Weight */}
                      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-gray-700">Total Molecular Weight:</span>
                          <span className="text-2xl font-bold text-gray-900">{result.weight.toFixed(4)}</span>
                          <span className="text-sm text-gray-600">g/mol</span>
                        </div>
                      </div>

                      {/* Breakdown Table */}
                      {result.breakdown.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-gray-300 text-sm">
                            <thead>
                              <tr className="bg-gray-100">
                                <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-900">#</th>
                                <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-900">Element</th>
                                <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-900">Molar Mass (MM)</th>
                                <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-900">Atoms in formula</th>
                                <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-900">(%)</th>
                                <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-900">Subtotal Mass (g/mol)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {result.breakdown.map((item, index) => (
                                <tr key={item.element} className="hover:bg-gray-50">
                                  <td className="border border-gray-300 px-4 py-2 text-gray-700">{index + 1}</td>
                                  <td className="border border-gray-300 px-4 py-2 font-medium text-gray-900">{item.element}</td>
                                  <td className="border border-gray-300 px-4 py-2 text-gray-700">{item.molarMass.toFixed(4)}</td>
                                  <td className="border border-gray-300 px-4 py-2 text-gray-700">{item.count}</td>
                                  <td className="border border-gray-300 px-4 py-2 text-gray-700">{item.percentage.toFixed(2)}%</td>
                                  <td className="border border-gray-300 px-4 py-2 font-medium text-gray-900">{item.subtotal.toFixed(4)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
              </div>

                {/* Selection Dropdowns */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="compound" className="block text-sm font-medium text-gray-700 mb-2">
                      Common compounds
                    </label>
                    <select
                      id="compound"
                      value={formula}
                      onChange={(e) => setFormula(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#93D419] focus:border-[#93D419] text-sm bg-white"
                    >
                      <option value="">Select a compound</option>
                      {COMPOUND_GROUPS.map((g) => (
                        <optgroup key={g.title} label={g.title}>
                          {g.items.map(([name, f]) => (
                            <option key={name} value={f}>
                              {name} [{f}]
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="element" className="block text-sm font-medium text-gray-700 mb-2">
                      Elements
                    </label>
                    <select
                      id="element"
                      value={formula}
                      onChange={(e) => setFormula(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#93D419] focus:border-[#93D419] text-sm bg-white"
                    >
                      <option value="">Select an element</option>
                      {ALL_ELEMENTS.map((element) => (
                        <option key={element} value={element}>
                          {element}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* Sidebar - Sponsor Section */}
          <CalculatorSponsorSection />
        </div>
  )
}

function CalculatorSponsorSection() {
  const [sponsor, setSponsor] = useState<{
    id: string
    name: string
    website: string | null
    logoUrl: string | null
    title: string | null
    description: string | null
    ctaText: string | null
    ctaLink: string | null
  } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/calculator-sponsor/molecular-weight')
      .then((res) => res.json())
      .then((data) => {
        if (data.sponsor) {
          setSponsor(data.sponsor)
        }
      })
      .catch((error) => {
        console.error('Error fetching calculator sponsor:', error)
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      {/* Sponsored By Section */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
        <div className="text-center mb-6">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Sponsored By</h3>
          {loading ? (
            <div className="w-full h-24 bg-gray-100 rounded-lg flex items-center justify-center mb-4 border border-gray-200">
              <span className="text-gray-400 text-xs">Loading...</span>
            </div>
          ) : sponsor ? (
            <SponsorTracker sponsorId={sponsor.id} placement="calculator:molecular-weight">
              {sponsor.logoUrl ? (
                <div className="w-full h-24 bg-white rounded-lg flex items-center justify-center mb-4 border border-gray-200">
                  <Image
                    src={sponsor.logoUrl}
                    alt={sponsor.name}
                    width={120}
                    height={48}
                    className="max-w-full max-h-full object-contain"
                    unoptimized={sponsor.logoUrl.startsWith('/uploads/')}
                  />
                </div>
              ) : (
                <div className="w-full h-24 bg-gray-100 rounded-lg flex items-center justify-center mb-4 border border-gray-200">
                  <span className="text-gray-400 text-xs">{sponsor.name}</span>
                </div>
              )}
              <p className="text-sm font-semibold text-gray-700 mb-2">{sponsor.title || 'Technical Partner'}</p>
              {sponsor.description && (
                <p className="text-xs text-gray-600 mb-3">{sponsor.description}</p>
              )}
              {sponsor.ctaLink && (
                <a 
                  href={sponsor.ctaLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-lime-700 hover:text-lime-800 transition-colors font-medium"
                >
                  {sponsor.ctaText || 'Learn More'} →
                </a>
              )}
            </SponsorTracker>
          ) : (
            <>
              <div className="w-full h-24 bg-gray-100 rounded-lg flex items-center justify-center mb-4 border border-gray-200">
                <span className="text-gray-400 text-xs">Logo Placeholder</span>
              </div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Technical Partner</p>
              <a 
                href="#" 
                className="text-xs text-lime-700 hover:text-lime-800 transition-colors font-medium"
              >
                Learn More →
              </a>
            </>
          )}
        </div>
      </div>

      {/* Editorial Independence */}
      <div className="bg-gray-50 rounded-xl border border-gray-200 p-6">
        <h3 className="text-sm font-bold text-gray-900 mb-3">Editorial Independence</h3>
        <p className="text-xs text-gray-700 leading-relaxed">
          This calculator is developed independently of sponsor relationships. Calculation methodology 
          and results are not influenced by sponsorship. Sponsored content is clearly disclosed.
        </p>
      </div>

      {/* Additional Info */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-sm font-bold text-gray-900 mb-3">About This Calculator</h3>
        <p className="text-xs text-gray-700 leading-relaxed mb-3">
          The Molecular Weight Calculator calculates the molecular weight of chemical compounds based on 
          their chemical formula and atomic weights from the periodic table.
        </p>
        <p className="text-xs text-gray-700 leading-relaxed">
          Molecular mass or molar mass are used in stoichiometry calculations in chemistry.
        </p>
      </div>
    </div>
  )
}

