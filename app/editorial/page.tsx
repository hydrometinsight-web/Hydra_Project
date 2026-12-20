import Link from 'next/link'
import type { Metadata } from 'next'
import { SITE_URL, EDITORIAL_AUTHOR } from '@/lib/site'
import StructuredData from '@/components/StructuredData'

export const metadata: Metadata = {
  title: 'Editorial team and standards',
  description:
    'Who writes HydroMetInsight, the engineering background behind it, how we choose and check stories, how we credit images and how to ask for a correction.',
  alternates: { canonical: `${SITE_URL}${EDITORIAL_AUTHOR.path}` },
}

const EXPERTISE: { title: string; text: string }[] = [
  {
    title: 'Process engineering background',
    text: 'The editors have worked as process engineers on hydrometallurgical projects in Europe: flowsheet development, mass and energy balances, leaching, solvent extraction, precipitation and crystallisation, and the scale-up from laboratory tests to pilot and demonstration plants.',
  },
  {
    title: 'What we cover in depth',
    text: 'Battery recycling and black mass refining; rare earth cracking, separation and magnet recycling; nickel and cobalt from laterites (HPAL and MHP); lithium refining; and the policy and trade rules that decide where these plants are built.',
  },
  {
    title: 'Why that matters for readers',
    text: 'We read a press release the way an engineer reads a datasheet: which step is new, which numbers are measured and which are targets, and what is missing. That is what goes into the "HydroMetInsight view" section of each story.',
  },
  {
    title: 'Tools we build',
    text: 'Alongside the news we maintain the HydroMetInsight Atlas of processing plants, free engineering calculators, and HydroCore, a flowsheet simulator for hydrometallurgy, now in early access.',
  },
]

const STANDARDS: { title: string; text: string }[] = [
  {
    title: 'Sources first',
    text: 'Stories are based on primary sources wherever possible: company announcements, stock exchange filings, government and regulator publications, and technical papers. Trade press is used to add context. Every article lists its sources at the end.',
  },
  {
    title: 'News and analysis kept apart',
    text: 'The body of each article reports what happened. Our own reading of it, written for process engineers and investors, sits in a separate section headed "HydroMetInsight view".',
  },
  {
    title: 'Numbers checked against the source',
    text: 'Capacities, grades, prices and dates are checked against the original announcement. Where a figure is a company estimate or target, we say so.',
  },
  {
    title: 'Images credited',
    text: 'Cover images use photos published by the company in the story, credited on the image, combined with our own illustration. We do not use photos of identifiable people without context, or stock and AI-generated images presented as real sites.',
  },
  {
    title: 'Independent of sponsors',
    text: 'Sponsors support the site. They do not choose, review or approve editorial coverage, and sponsored material is labelled as such.',
  },
  {
    title: 'Corrections',
    text: 'If we get something wrong we correct it, update the article and note the change. Send corrections to hello@hydrometinsight.com with the article link.',
  },
]

export default function EditorialPage() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: EDITORIAL_AUTHOR.name,
    url: `${SITE_URL}${EDITORIAL_AUTHOR.path}`,
    parentOrganization: { '@type': 'Organization', name: 'HydroMetInsight', url: SITE_URL },
    email: 'hello@hydrometinsight.com',
  }

  return (
    <>
      <StructuredData data={data} />
      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#0b1220] px-6 py-10 text-white sm:px-10">
          <div className="text-xs font-bold tracking-[3px] text-[#93D419]">EDITORIAL</div>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{EDITORIAL_AUTHOR.name}</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-gray-300">
            HydroMetInsight is written by a small editorial team with a background in hydrometallurgical process
            engineering. We cover leaching, solvent extraction, refining, battery recycling and the critical
            minerals supply chain, from the plant floor to the policy that shapes it.
          </p>
        </div>

        <h2 className="mt-12 text-2xl font-bold text-gray-900">Who we are</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {EXPERTISE.map((s) => (
            <section key={s.title} className="rounded-xl border border-gray-200 bg-white p-6">
              <h3 className="text-lg font-semibold text-gray-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{s.text}</p>
            </section>
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-gray-500">
          Articles are published under the HydroMetInsight Editorial byline rather than individual names. The editors
          remain responsible for every article, and readers can reach them directly at the address below.
        </p>

        <h2 className="mt-12 text-2xl font-bold text-gray-900">How we work</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {STANDARDS.map((s) => (
            <section key={s.title} className="rounded-xl border border-gray-200 bg-white p-6">
              <h3 className="text-lg font-semibold text-gray-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{s.text}</p>
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-gray-200 bg-gray-50 p-6">
          <h2 className="text-lg font-semibold text-gray-900">Contact the editors</h2>
          <p className="mt-2 text-sm leading-relaxed text-gray-600">
            Story tips, press releases and corrections:{' '}
            <a href="mailto:hello@hydrometinsight.com" className="font-medium text-lime-700 hover:underline">hello@hydrometinsight.com</a>.
            You can also reach us through the <Link href="/contact" className="font-medium text-lime-700 hover:underline">contact page</Link> or on{' '}
            <a href="https://www.linkedin.com/company/hydrometinsight" target="_blank" rel="noopener noreferrer" className="font-medium text-lime-700 hover:underline">LinkedIn</a>.
          </p>
        </div>
      </div>
    </>
  )
}
