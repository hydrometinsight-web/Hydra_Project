'use client'

// Building blocks shared by the guides
export function Sec({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={`guide-${id}`} className="scroll-mt-14 md:scroll-mt-0 border-t border-[#1f2b45] py-6 first:border-0"><h3 className="mb-3 text-lg font-bold text-white">{title}</h3><div className="space-y-3">{children}</div></section>
}
export const H = ({ children }: { children: React.ReactNode }) => <h4 className="pt-2 text-sm font-bold text-white">{children}</h4>
export const Ol = ({ items }: { items: React.ReactNode[] }) => <ol className="list-decimal space-y-2 pl-5 marker:font-bold marker:text-[#93D419]">{items.map((x, i) => <li key={i}>{x}</li>)}</ol>
export const Ul = ({ items }: { items: React.ReactNode[] }) => <ul className="list-disc space-y-1.5 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
export const Dl = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="divide-y divide-[#1f2b45] rounded-lg border border-[#1f2b45]">{rows.map(([a, b]) => <div key={a} className="grid gap-1 px-3 py-2.5 sm:grid-cols-[150px_1fr] sm:gap-3"><dt className="font-semibold text-white">{a}</dt><dd>{b}</dd></div>)}</dl>
export const Eq = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 py-2 font-mono text-[13px] leading-6 text-slate-200">{children}</p>
export const B = ({ children }: { children: React.ReactNode }) => <b className="font-semibold text-white">{children}</b>

/** The frame of a guide: sections on the left, text on the right. */
export function Guide({ toc, children }: { toc: string[][]; children: React.ReactNode }) {
  const go = (id: string) => document.getElementById(`guide-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  return (
    <div className="text-sm leading-relaxed text-slate-300 md:grid md:grid-cols-[180px_minmax(0,1fr)]">
      <nav aria-label="Guide sections" className="sticky top-0 z-10 flex flex-wrap gap-x-4 gap-y-1 border-b border-[#1f2b45] bg-[#111c33] px-5 py-2.5 text-xs font-semibold md:flex-col md:self-start md:border-b-0 md:px-3 md:py-5 md:text-[13px]">
        {toc.map(([id, t]) => <button key={id} type="button" onClick={() => go(id)} className="text-left text-[#93D419] hover:underline md:rounded-lg md:px-3 md:py-1.5 md:text-slate-300 md:no-underline md:hover:bg-white/5 md:hover:text-white">{t}</button>)}
      </nav>
      <div className="min-w-0 px-5 pb-10 border-[#1f2b45] md:border-l md:px-7">
        {children}
      </div>
    </div>
  )
}
export const Tx = ({ x, y, children, c = LBL, a = 'middle', b = false }: { x: number; y: number; children: React.ReactNode; c?: string; a?: 'start' | 'middle' | 'end'; b?: boolean }) => <text x={x} y={y} fontSize="13" fill={c} textAnchor={a} fontWeight={b ? 700 : 400}>{children}</text>
export const LBL = '#94a3b8'
