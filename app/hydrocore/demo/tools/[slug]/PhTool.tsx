'use client'

import { useDeferredValue, useMemo } from 'react'
import { useSaved } from '../../calc/store'
import { ACID_M, equilibrium, feedBase, feedPH, metalOf } from '@/lib/hydrocore/aqueous'
import { Big, Note, card, fmt } from './Tools'
import { Limits, LineChart, LiquorPanel, PhSlider, inText, useLiquor, type Line } from './Liquor'

const FORM = ['#38bdf8', '#93D419', '#fbbf24', '#f472b6', '#a78bfa', '#2dd4bf', '#fb923c']

/** pH, free acid and the forms of a metal in solution. */
export default function PhTool() {
  const q = useLiquor({ acid: 10, metals: [{ id: 'Fe3', gl: 2 }, { id: 'Cu', gl: 5 }] })
  const [metal, setMetal] = useSaved('metal', 'Fe3'), [at, setAt] = useSaved('at', 2)
  const feed = useDeferredValue(q.feed), A = ACID_M[feed.medium]
  const r = useMemo(() => {
    const b = feedBase(feed, feed.acidGL, false), pH = feedPH(feed), e = equilibrium(b.st, pH)
    const sat = equilibrium({ ...b.st, solids: true }, pH).rows.filter((x) => Object.keys(x.ppt).length && b.st.tot[x.id] > 0 && x.aq < 0.99 * b.st.tot[x.id])
    // pH against the acid that is there
    const top = Math.max(20, Math.min(400, feed.acidGL * 2)), ax = Array.from({ length: 61 }, (_, i) => (top * i) / 60)
    return { pH, e, sat, ax, ay: ax.map((g) => feedPH({ ...feed, acidGL: g })) }
  }, [feed])
  const m = feed.metals.find((x) => x.id === metal && x.gl > 0) ?? feed.metals.find((x) => x.gl > 0), d = m && metalOf(m.id)
  const forms = useMemo(() => {
    if (!m || !d) return null
    const b = feedBase(feed, feed.acidGL, true), x = Array.from({ length: 121 }, (_, i) => i * 0.1), warm = { I: 0, sa: 0, ca: 0, hsa: 0 }, y: Record<string, number[]> = {}
    x.forEach((pH, i) => {
      const row = equilibrium(b.st, pH, warm).rows.find((z) => z.id === m.id)!, put = (k: string, v: number) => { (y[k] ??= Array(121).fill(0))[i] = (v / b.st.tot[m.id]) * 100 }
      put(d.label, row.free); for (const c of row.cx) put(c.label, c.c)
      for (const [k, v] of Object.entries(row.ppt)) put(`${k}, solid`, v)
    })
    const main = Object.entries(y).filter(([, v]) => Math.max(...v) >= 4).sort((a, c) => a[1].reduce((s, v, i) => s + v * i, 0) / a[1].reduce((s, v) => s + v, 0) - c[1].reduce((s, v, i) => s + v * i, 0) / c[1].reduce((s, v) => s + v, 0))
    return { x, lines: main.slice(0, 7).map(([k, v], i): Line => ({ id: k, label: k, color: k.endsWith('solid') ? '#94a3b8' : FORM[i % FORM.length], y: v, dash: k.endsWith('solid') })) }
  }, [feed, m, d])
  const share = r.e.so4 + r.e.hso4 > 0 ? (r.e.hso4 / (r.e.so4 + r.e.hso4)) * 100 : 0, i = Math.round(at * 10)
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4 self-start`}><LiquorPanel q={q} /><Note>Example values; replace them with your own.</Note></section>
      <div className="flex min-w-0 flex-col gap-5">
        <section className={card}>
          <h2 className="mb-3 text-sm font-bold">This liquor</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Big label="pH" value={r.pH.toFixed(2)} accent />
            <Big label={`Free acid, ${A.name}`} value={fmt(feed.acidGL, 2)} unit="g/L" />
            <Big label={feed.medium === 'sulfate' ? 'Sulfate held as HSO₄⁻' : 'Free chloride'} value={feed.medium === 'sulfate' ? fmt(share, 0) : fmt(feed.acidGL / A.M + feed.metals.reduce((a, x) => a + (x.gl / metalOf(x.id)!.M) * metalOf(x.id)!.z, 0), 2)} unit={feed.medium === 'sulfate' ? '%' : 'mol/L Cl, total'} />
            <Big label="Ionic strength" value={fmt(r.e.I, 2)} unit="mol/L" />
          </div>
          {r.sat.length > 0 && <p role="status" className="mt-3 text-xs leading-relaxed text-amber-200">⚠ At this pH {r.sat.map((x) => metalOf(x.id)!.name).join(', ')} should already be precipitating. A clear liquor with these figures is not stable, or a measurement is off.</p>}
        </section>
        <section className={card}>
          <h2 className="mb-1 text-sm font-bold">pH against free acid</h2>
          <p className="mb-2 text-xs text-slate-400">For this liquor, with its metals. {q.by === 'acid' ? 'Click to set the acid.' : ''}</p>
          <LineChart name="acid" x={r.ax} lines={[{ id: 'pH', label: 'pH', color: '#38bdf8', y: r.ay }]} at={Math.min(r.ax[60], feed.acidGL)} onAt={q.by === 'acid' ? q.setAcid : undefined} xLabel={`Free ${A.name}, g/L`} yLabel="pH" yMax={Math.max(2, Math.ceil(r.ay[0]))} yUnit="" xStep={r.ax[60] <= 20 ? 5 : r.ax[60] <= 60 ? 10 : r.ax[60] <= 150 ? 25 : 50} />
        </section>
        {forms && d && (
          <section className={card}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold">What form is the {inText(d.name)} in?</h2>
              <div className="flex flex-wrap gap-1">{feed.metals.filter((x) => x.gl > 0).map((x) => <button key={x.id} type="button" aria-pressed={x.id === d.id} onClick={() => setMetal(x.id)} className={`h-8 rounded-md px-2.5 text-xs font-semibold ${x.id === d.id ? 'bg-[#1a2744] text-white' : 'text-slate-400 hover:text-white'}`}>{metalOf(x.id)!.label}</button>)}</div>
            </div>
            <div className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">{forms.lines.map((l) => <span key={l.id} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />{l.label} <b className="font-mono font-semibold text-white">{l.y[i] < 0.5 ? '0' : Math.round(l.y[i])}%</b></span>)}</div>
            <Forms x={forms.x} lines={forms.lines} at={at} onAt={setAt} />
            <PhSlider value={at} onChange={setAt} min={0} label="Read the figures at" />
          </section>
        )}
        <Note><Limits /></Note>
      </div>
    </div>
  )
}
/** Without names on the lines: the legend above carries the figures. */
const Forms = ({ x, lines, at, onAt }: { x: number[]; lines: Line[]; at: number; onAt: (v: number) => void }) => <LineChart name="forms" plain x={x} lines={lines} at={at} onAt={onAt} xLabel="pH" yLabel="% of the metal" xStep={1} />
