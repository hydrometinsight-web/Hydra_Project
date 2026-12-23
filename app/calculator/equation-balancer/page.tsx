import Link from 'next/link'
import Balancer from './Balancer'

const H = ({ children }: { children: React.ReactNode }) => <h2 className="text-xl font-bold text-gray-900 mb-3">{children}</h2>
const P = ({ children }: { children: React.ReactNode }) => <p className="text-[15px] text-gray-700 leading-relaxed mb-3 last:mb-0">{children}</p>

export default function EquationBalancerPage() {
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
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">Chemical Equation Balancer</h1>
          <p className="text-lg text-gray-700 leading-relaxed max-w-3xl">
            Type a reaction to balance it. Ions, electrons and hydrates work too. Then enter one amount to get the mass and moles of everything else.
          </p>
        </div>

        <Balancer />

        <div className="mt-12 grid gap-10 md:grid-cols-2 max-w-5xl">
          <section>
            <H>How the balancer works</H>
            <P>Every element must have the same number of atoms on both sides, and so must the total charge. Each of these is one linear equation in the unknown coefficients. The tool solves them with exact fractions and scales the answer to the smallest whole numbers.</P>
            <P>Because charge is treated like an element, redox reactions balance directly, with no need to split them into half-reactions.</P>
          </section>
          <section>
            <H>When an equation does not balance</H>
            <P>Often water, H<sup>+</sup> or an electron has been left out. The tool checks for these and offers the completed equation when there is a clear one.</P>
            <P>Some equations have more than one valid answer. Leaching LiCoO<sub>2</sub> with sulfuric acid and hydrogen peroxide is an example: part of the peroxide can also break down on its own, so no single set of coefficients is right. Balance such reactions one at a time.</P>
          </section>
          <section>
            <H>What the result does not tell you</H>
            <P>A balanced equation shows the ratio of the substances, not whether the reaction happens, how fast it goes or how far. In a plant, reagent use is usually above the calculated amount because of side reactions and incomplete use.</P>
          </section>
          <section>
            <H>Atomic weights</H>
            <P>Masses use the abridged IUPAC standard atomic weights. To see the breakdown of a single compound, use the <Link href="/calculator/molecular-weight" className="text-lime-700 underline hover:text-lime-800">Molecular Weight Calculator</Link>.</P>
          </section>
        </div>

        <p className="mt-10 text-xs text-gray-600 max-w-3xl">
          HydroMetInsight cannot be held responsible for errors in the calculation. Check results before you use them in design or in the laboratory.
        </p>
      </div>
    </div>
  )
}
