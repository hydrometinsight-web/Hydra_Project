import type { Metadata } from 'next'
import Link from 'next/link'
import StructuredData from '@/components/StructuredData'
import { GROUPS, TERMS } from '@/lib/glossary'
import { SITE_NAME, SITE_URL } from '@/lib/site'

const url = `${SITE_URL}/glossary`, title = `Hydrometallurgy Glossary: ${TERMS.length} Terms Explained`
const description = 'Short, plain definitions of hydrometallurgy terms: leaching, HPAL, PLS, CCD, solvent extraction, ion exchange, electrowinning, black mass, MHP and more.'

export const metadata: Metadata = { title, description, keywords: ['hydrometallurgy glossary', 'hydrometallurgy terms', 'leaching definition', 'solvent extraction definition', 'HPAL meaning', 'PLS meaning'], alternates: { canonical: url }, openGraph: { type: 'website', url, title, description }, twitter: { card: 'summary', title, description } }

export default function GlossaryPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 xl:px-12">
      <StructuredData data={{
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'DefinedTermSet', '@id': url, name: 'Hydrometallurgy glossary', description, url, inLanguage: 'en', publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL }, hasDefinedTerm: TERMS.map((t) => ({ '@type': 'DefinedTerm', '@id': `${url}#${t.id}`, name: t.term, description: t.text, url: `${url}#${t.id}`, inDefinedTermSet: url })) },
          { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL }, { '@type': 'ListItem', position: 2, name: 'Glossary', item: url }] },
        ],
      }} />
      <nav className="mb-4 text-sm text-gray-600" aria-label="Breadcrumb"><Link href="/" className="hover:text-lime-700">Home</Link><span className="mx-2">/</span><span className="text-gray-900">Glossary</span></nav>
      <header className="mb-8 rounded-xl bg-white p-6 shadow-md sm:p-8">
        <h1 className="text-3xl font-bold text-gray-900 md:text-4xl">Hydrometallurgy glossary</h1>
        <p className="mt-3 max-w-3xl text-lg text-gray-600">{TERMS.length} terms from leaching to finished metal, in the order in which a plant uses them. Figures are typical ranges, not design values.</p>
        <nav aria-label="Groups" className="mt-5 flex flex-wrap gap-2">{GROUPS.map((g) => <a key={g} href={`#${g.toLowerCase().replace(/\s+/g, '-')}`} className="rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200">{g}</a>)}</nav>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-8">
          {GROUPS.map((g) => (
            <section key={g} aria-labelledby={g.toLowerCase().replace(/\s+/g, '-')} className="rounded-xl bg-white p-6 shadow-md sm:p-8">
              <h2 id={g.toLowerCase().replace(/\s+/g, '-')} className="scroll-mt-24 text-2xl font-bold text-gray-900">{g}</h2>
              <dl className="mt-4 divide-y divide-gray-200">{TERMS.filter((t) => t.group === g).map((t) => (
                <div key={t.id} id={t.id} className="scroll-mt-24 py-5 target:bg-lime-50">
                  <dt className="text-lg font-semibold text-gray-900">{t.term}</dt>
                  <dd className="mt-1.5 max-w-3xl leading-relaxed text-gray-700">{t.text}{t.link && <> <Link href={t.link[1]} className="whitespace-nowrap font-medium text-lime-700 hover:underline">{t.link[0]}</Link></>}</dd>
                </div>))}</dl>
            </section>
          ))}
        </div>
        <aside className="h-fit rounded-xl bg-white p-6 shadow-md lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold text-gray-900">All terms</h2>
          <ul className="mt-3 max-h-[60vh] space-y-1.5 overflow-y-auto text-sm">{[...TERMS].sort((a, b) => a.term.localeCompare(b.term)).map((t) => <li key={t.id}><a href={`#${t.id}`} className="text-gray-700 hover:text-lime-700 hover:underline">{t.term}</a></li>)}</ul>
        </aside>
      </div>
    </div>
  )
}
