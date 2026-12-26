import Link from 'next/link'
import { ATOMIC_WEIGHT, parseSpecies } from '@/lib/chem/balance'
import Calculator from './Calculator'
import { COMPOUND_GROUPS } from './compounds'

const H = ({ children }: { children: React.ReactNode }) => <h2 className="text-xl font-bold text-gray-900 mb-3">{children}</h2>
const P = ({ children }: { children: React.ReactNode }) => <p className="text-[15px] text-gray-700 leading-relaxed mb-3 last:mb-0">{children}</p>
const Formula = ({ f }: { f: string }) => <>{f.replace('.', '·').split(/(·\d*|\d+)/).map((p, i) => (/^\d+$/.test(p) ? <sub key={i}>{p}</sub> : p))}</>

const mass = (f: string) => parseSpecies(f).mass
const row = (f: string) => Object.entries(parseSpecies(f).atoms)

export default function MolecularWeightCalculatorPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 py-12 max-w-7xl mx-auto">
        <Link href="/calculations" className="inline-flex items-center gap-2 text-gray-600 hover:text-lime-700 mb-8 text-sm transition-colors font-medium group">
          <svg aria-hidden="true" className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Calculations
        </Link>

        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">Molecular Weight Calculator</h1>
          <p className="text-lg text-gray-700 leading-relaxed max-w-3xl">
            Type a formula to get its molar mass in g/mol, with the share of each element by mass. Brackets, hydrates and ions work too.
          </p>
        </div>

        <Calculator />

        <div className="mt-12 grid gap-10 md:grid-cols-2 max-w-5xl">
          <section>
            <H>How to calculate molecular weight</H>
            <P>Count the atoms of each element in the formula, multiply each count by the atomic weight of that element, and add the results. For sulfuric acid, H<sub>2</sub>SO<sub>4</sub>:</P>
            <table className="w-full text-sm text-gray-800">
              <tbody>
                {row('H2SO4').map(([e, n]) => (
                  <tr key={e} className="border-b border-gray-200">
                    <td className="py-1.5 font-medium">{e}</td>
                    <td className="py-1.5">{n} × {ATOMIC_WEIGHT[e]}</td>
                    <td className="py-1.5 text-right">{(n * ATOMIC_WEIGHT[e]).toFixed(3)}</td>
                  </tr>
                ))}
                <tr><td className="py-1.5 font-semibold" colSpan={2}>Molar mass</td><td className="py-1.5 text-right font-semibold">{mass('H2SO4').toFixed(3)} g/mol</td></tr>
              </tbody>
            </table>
          </section>
          <section>
            <H>How to type a formula</H>
            <ul className="text-[15px] text-gray-700 leading-relaxed space-y-2 list-disc pl-5">
              <li>Capital letters matter: <strong>Co</strong> is cobalt, <strong>CO</strong> is carbon monoxide.</li>
              <li>Use brackets for groups: <strong>Fe2(SO4)3</strong>.</li>
              <li>Write the water of a hydrate after a dot: <strong>CuSO4.5H2O</strong>.</li>
              <li>Add a charge with a caret: <strong>SO4^2-</strong>. The mass of the electrons is ignored.</li>
            </ul>
          </section>
          <section>
            <H>Molecular weight or molar mass?</H>
            <P>Molecular weight is the mass of one molecule relative to 1/12 of a carbon-12 atom, so it has no unit. Molar mass is the mass of one mole, in g/mol. The number is the same for both, and in practice the words are used for each other.</P>
            <P>Salts such as NaCl have no molecules. There the correct term is formula weight, calculated in the same way.</P>
          </section>
          <section>
            <H>Hydrates change the dose</H>
            <P>Reagents and products are often sold as hydrates, so check which form the label means. One tonne of copper in CuSO<sub>4</sub> is {(mass('CuSO4') / ATOMIC_WEIGHT.Cu).toFixed(2)} t of salt, but {(mass('CuSO4.5H2O') / ATOMIC_WEIGHT.Cu).toFixed(2)} t as the pentahydrate.</P>
            <P>To get the amounts for a whole reaction, use the <Link href="/calculator/equation-balancer" className="text-lime-700 underline hover:text-lime-800">Chemical Equation Balancer</Link>.</P>
          </section>
        </div>

        <section className="mt-12">
          <H>Molar mass of common compounds</H>
          <div className="grid gap-8 md:grid-cols-2">
            {COMPOUND_GROUPS.map((g) => (
              <table key={g.title} className="w-full self-start text-sm">
                <caption className="text-left font-semibold text-gray-900 pb-2">{g.title}</caption>
                <thead>
                  <tr className="border-b border-gray-300 text-left text-gray-600">
                    <th scope="col" className="py-1.5 font-medium">Compound</th>
                    <th scope="col" className="py-1.5 font-medium">Formula</th>
                    <th scope="col" className="py-1.5 font-medium text-right">g/mol</th>
                  </tr>
                </thead>
                <tbody>
                  {g.items.map(([name, f]) => (
                    <tr key={name} className="border-b border-gray-200 text-gray-800">
                      <td className="py-1.5 pr-3">{name}</td>
                      <td className="py-1.5 pr-3 whitespace-nowrap"><Formula f={f} /></td>
                      <td className="py-1.5 text-right tabular-nums">{mass(f).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </section>

        <p className="mt-10 text-xs text-gray-600 max-w-3xl">
          Masses use the abridged IUPAC standard atomic weights. HydroMetInsight cannot be held responsible for errors in the calculation. Check results before you use them in design or in the laboratory.
        </p>
      </div>
    </div>
  )
}
