import Link from 'next/link'
import type { TopicGuide } from '@/lib/topics'

export function topicFaqJsonLd(guide: TopicGuide) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: guide.faq.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
}

// Evergreen guide text, key concepts, FAQ and related links for a topic page.
export default function TopicGuideSection({ guide, skipFirst = false }: { guide: TopicGuide; skipFirst?: boolean }) {
  const paragraphs = skipFirst ? guide.intro.slice(1) : guide.intro
  return (
    <section className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-8" aria-labelledby="topic-guide">
      <div className="lg:col-span-2 bg-white rounded-xl shadow-md p-6 sm:p-8">
        <h2 id="topic-guide" className="text-2xl font-bold text-gray-900 mb-4">
          {guide.name}: an overview
        </h2>
        <div className="space-y-4 text-gray-700 leading-relaxed">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {guide.sections?.map((s) => (
          <div key={s.heading} className="mt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{s.heading}</h3>
            <ul className="list-disc pl-5 space-y-1 text-gray-700">
              {s.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </div>
        ))}

        <h2 className="text-2xl font-bold text-gray-900 mt-10 mb-4">Frequently asked questions</h2>
        <div className="divide-y divide-gray-200 border-y border-gray-200">
          {guide.faq.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="cursor-pointer list-none flex items-start justify-between gap-4 font-medium text-gray-900">
                <h3 className="text-base">{f.q}</h3>
                <span className="text-lime-700 transition-transform group-open:rotate-45 text-xl leading-none">+</span>
              </summary>
              <p className="mt-3 text-gray-700 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </div>

      <aside className="bg-white rounded-xl shadow-md p-6 h-fit">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">Related topics</h2>
        <ul className="space-y-2">
          {guide.related.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="text-lime-700 hover:text-lime-800 hover:underline">
                {r.label} →
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </section>
  )
}
