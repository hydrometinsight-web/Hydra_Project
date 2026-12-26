import type { FacilityProfile, Para } from '@/lib/atlas'

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-10 mb-3 text-xl font-bold text-gray-900">{children}</h2>

function Refs({ src }: { src?: number[] }) {
  if (!src?.length) return null
  return <sup className="ml-0.5 whitespace-nowrap text-[11px]">{src.map((n, i) => <span key={n}>{i > 0 && ', '}<a href={`#source-${n}`} aria-label={`Source ${n}`} className="text-lime-700 hover:underline">{n}</a></span>)}</sup>
}

const P = ({ p }: { p: Para }) => <p className="mb-3 leading-relaxed text-gray-700">{p.text}<Refs src={p.src} /></p>

const Arrow = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 rotate-90 self-center text-slate-400 sm:rotate-0">
    <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth={1.6} />
  </svg>
)

function End({ title, amount, tone }: { title: string; amount: string; tone: 'in' | 'out' }) {
  return (
    <div className={`rounded-lg border px-3 py-2 sm:w-36 sm:shrink-0 ${tone === 'in' ? 'border-sky-400/60' : 'border-[#93D419]/70'}`}>
      <div className="text-[13px] font-semibold leading-snug text-white">{title}</div>
      <div className={`mt-1 text-xs ${tone === 'in' ? 'text-sky-300' : 'text-[#b6ec4f]'}`}>{amount}</div>
    </div>
  )
}

/** Facility profile: what the plant does, its numbers, its story so far. */
export default function Profile({ p }: { p: FacilityProfile }) {
  return (
    <>
      <H>In short</H>
      <ul className="list-disc space-y-2 pl-5 text-gray-700">{p.keyPoints.map((k) => <li key={k}>{k}</li>)}</ul>

      <H>How the plant works</H>
      <P p={p.process.intro} />
      <figure className="my-5 space-y-5 rounded-xl bg-[#0b1220] p-4 sm:p-5">
        {p.process.lines.map((l) => (
          <div key={l.feed} className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <End title={l.feed} amount={l.amount} tone="in" />
            <Arrow />
            <ol className="flex flex-1 flex-col gap-1.5 sm:flex-row">
              {l.steps.map((s) => <li key={s} className="flex flex-1 items-center justify-center rounded-md bg-[#1a2744] px-2 py-2 text-center text-xs leading-snug text-slate-200">{s}</li>)}
            </ol>
            <Arrow />
            <End title={l.product} amount={l.productAmount} tone="out" />
          </div>
        ))}
        <figcaption className="text-xs text-slate-400">Simplified from the permit file. SX: solvent extraction. Illustration: HydroMetInsight.</figcaption>
      </figure>
      {p.process.after.map((x) => <P key={x.text} p={x} />)}

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        {p.numbers.map((t) => (
          <table key={t.title} className="w-full self-start text-sm">
            <caption className="pb-2 text-left font-bold text-gray-900">{t.title}<Refs src={t.src} /></caption>
            <tbody>
              {t.rows.map(([k, v, note]) => (
                <tr key={k} className="border-t border-gray-200 align-top">
                  <th scope="row" className="py-2 pr-3 text-left font-normal text-gray-600">{k}</th>
                  <td className="py-2 text-right font-medium text-gray-900">{v}{note && <span className="block text-xs font-normal text-gray-500">{note}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>

      {p.sections.map((s) => (
        <section key={s.title}>
          <H>{s.title}</H>
          {s.paras.map((x) => <P key={x.text} p={x} />)}
        </section>
      ))}

      <H>Timeline</H>
      <ol className="space-y-0 border-l-2 border-gray-200 pl-5">
        {p.timeline.map((t) => (
          <li key={t.date} className="relative pb-4 last:pb-0">
            <span aria-hidden="true" className={`absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 ${t.planned ? 'border-[#93D419] bg-white' : 'border-[#93D419] bg-[#93D419]'}`} />
            <span className="block text-sm font-semibold text-gray-900">{t.date}{t.planned && <span className="font-normal text-gray-500"> (planned)</span>}</span>
            <span className="text-gray-700">{t.text}<Refs src={t.src} /></span>
          </li>
        ))}
      </ol>

      <H>What to watch</H>
      <ul className="list-disc space-y-2 pl-5 text-gray-700">{p.watch.map((k) => <li key={k}>{k}</li>)}</ul>
    </>
  )
}
