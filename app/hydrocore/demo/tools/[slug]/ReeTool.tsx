'use client'

import { useState } from 'react'
import { useSaved } from '../../calc/store'
import { ALKALIS, EXAMPLE_SHAKES, EXTRACTANTS, FEEDS, REES, betaFor, betaStats, cutsOf, emptyShake, plant, present, solveCut, type Alkali, type CutResult, type Feed, type Shake } from '@/lib/hydrocore/ree'
import BetaTests from './BetaTests'
import { Big, IsoIn, Note, Num, Pick, card, fmt, fmtS } from './Tools'

const REFLUX = [1.05, 1.1, 1.2, 1.3, 1.5, 2, 3]
const num = (v: number) => String(+v.toPrecision(3))

export default function ReeTool() {
  const [feed, setFeed] = useSaved<Feed>('feed', FEEDS[0].feed)
  const [cut0, setCut] = useSaved('cut', 'Pr|Nd')
  const [ext, setExt] = useSaved('ext', 'pc88a')
  const [betas, setBetas] = useSaved<Record<string, number>>('betas', {})
  const [tests, setTests] = useSaved<Record<string, Shake[]>>('tests', {})
  const [assay, setAssay] = useSaved('assay', 2)
  const [hp, setHp] = useSaved('hp', 99.5)
  const [lp, setLp] = useSaved('lp', 99.5)
  const [reflux, setReflux] = useSaved('reflux', 1.3)
  const [eff, setEff] = useSaved('eff', 90)
  const [tpy, setTpy] = useSaved('tpy', 1000)
  const [avail, setAvail] = useSaved('avail', 90)
  const [orgLoad, setOrgLoad] = useSaved('orgLoad', 20)
  const [feedGL, setFeedGL] = useSaved('feedGL', 100)
  const [tau, setTau] = useSaved('tau', 20)
  const [alkali, setAlkali] = useSaved<Alkali>('alkali', 'NaOH')
  const [excess, setExcess] = useSaved('excess', 10)

  const cuts = cutsOf(feed)
  const cut = cuts.find((c) => c.id === cut0) ?? cuts[0]
  const fromTests = ext === 'test'
  const extractant = EXTRACTANTS.find((e) => e.id === ext)
  const testBeta = (id: string) => { const [a, b] = id.split('|'); return betaStats(tests[id] ?? [], a, b, assay).mean }
  const betaOf = (id: string) => fromTests ? testBeta(id) : betas[`${ext}|${id}`] ?? betaFor(ext, id) ?? 0
  const beta = cut ? betaOf(cut.id) : 0
  const published = cut ? betaFor(ext, cut.id) : null
  const own = !!cut && betas[`${ext}|${cut.id}`] !== undefined
  const setBeta = (v: number) => cut && setBetas({ ...betas, [`${ext}|${cut.id}`]: v })
  const preset = FEEDS.find((f) => REES.every((r) => (f.feed[r.sym] || 0) === (feed[r.sym] || 0)))
  const total = present(feed).reduce((a, r) => a + feed[r.sym], 0)

  const useTests = () => { if (cut && !tests[cut.id]?.length) setTests({ ...tests, [cut.id]: [emptyShake(), emptyShake(), emptyShake()] }); setExt('test') }
  const example = () => {
    if (!cuts.some((c) => c.id === 'Pr|Nd')) setFeed(FEEDS[0].feed)
    setCut('Pr|Nd'); setTests({ ...tests, 'Pr|Nd': EXAMPLE_SHAKES }); setExt('test')
  }

  const solve = (o: { id?: string; beta?: number; reflux?: number }) => solveCut({ feed, cut: o.id ?? cut?.id ?? '', beta: o.beta ?? beta, heavyPurity: hp, lightPurity: lp, reflux: o.reflux ?? reflux, eff })
  const flows = (x: CutResult) => plant(x, { tpy, avail, orgLoad, feedGL, tau, alkali, acidExcess: excess })
  const r = solve({})
  const p = r.ok ? flows(r) : null
  const k = ALKALIS[alkali]
  const sweep = [...REFLUX.filter((m) => m !== reflux), reflux].sort((a, b) => a - b).map((m) => ({ m, r: solve({ reflux: m }) })).filter((x) => x.r.ok)
  const maxStages = Math.max(...sweep.map((x) => x.r.stagesReal), 1)
  const sens = [0.9, 0.95, 1, 1.05, 1.1].map((s) => ({ s, b: beta * s, r: solve({ beta: beta * s }) }))
  const inputsOk = tpy > 0 && avail > 0 && orgLoad > 0 && feedGL > 0
  const th = 'pb-2 pr-3 text-right font-semibold', td = 'py-2 pr-3 text-right font-mono text-white'

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className={`${card} flex flex-col gap-4 self-start`}>
        <h2 className="text-sm font-bold">Inputs</h2>
        <Pick label="Feed" value={preset?.id ?? 'own'} onChange={(v) => { const f = FEEDS.find((x) => x.id === v); if (f) setFeed(f.feed) }} options={[...FEEDS.map((f) => [f.id, f.name] as [string, string]), ...(preset ? [] : [['own', 'My own feed'] as [string, string]])]} />
        <details>
          <summary className="cursor-pointer text-xs font-semibold text-slate-300 hover:text-white">Edit composition, % of rare earth oxide</summary>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {REES.map((x) => (
              <label key={x.sym} className="flex items-center gap-1.5 text-xs text-slate-300"><span className="w-5 shrink-0 font-semibold">{x.sym}</span><IsoIn label={`${x.name}, % of rare earth oxide`} value={feed[x.sym] || 0} onChange={(v) => setFeed({ ...feed, [x.sym]: v })} /></label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">Sum {fmt(total, 2)}%. The tool scales it to 100%.</p>
        </details>
        {cut && <Pick label="Cut between" value={cut.id} onChange={setCut} options={cuts.map((c) => [c.id, `${c.light} and ${c.heavy}`])} />}
        <Pick label="Separation factor from" value={ext} onChange={(v) => (v === 'test' ? useTests() : setExt(v))} options={[...EXTRACTANTS.filter((e) => e.id !== 'own').map((e) => [e.id, `Published, ${e.name}`] as [string, string]), ['test', 'My test data'], ['own', 'A value I type in']]} />
        {cut && fromTests && (
          <div className="rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 py-2 text-xs text-slate-300">β {cut.heavy}/{cut.light} from tests<span className={`float-right font-mono text-sm font-bold ${beta ? 'text-[#93D419]' : 'text-slate-400'}`}>{beta ? fmt(beta, 2) : 'no data yet'}</span></div>
        )}
        {cut && !fromTests && (
          <div className="flex flex-col gap-1.5">
            <Num key={`${ext}${cut.id}`} label={`Separation factor β, ${cut.heavy}/${cut.light}`} value={beta ? +beta.toPrecision(4) : 0} onChange={setBeta} />
            {!published && !own && <p className="text-xs text-amber-300">No published value in this set for this pair. Enter β, or calculate it from your tests.</p>}
            {published && own && <button type="button" onClick={() => { const n = { ...betas }; delete n[`${ext}|${cut.id}`]; setBetas(n) }} className="self-start text-xs font-semibold text-[#93D419] hover:underline">Use the published value, {num(published)}</button>}
            <button type="button" onClick={useTests} className="self-start text-xs font-semibold text-[#93D419] hover:underline">Calculate β from test data</button>
          </div>
        )}
        {cut && <Num label={`${cut.heavy} product purity`} unit="% REO" value={hp} onChange={setHp} max={99.9999} />}
        {cut && <Num label={`${cut.light} product purity`} unit="% REO" value={lp} onChange={setLp} max={99.9999} />}
        <Num label="Reflux" unit="× minimum" value={reflux} onChange={setReflux} max={100} />
        <Num label="Stage efficiency" unit="%" value={eff} onChange={setEff} max={100} />
        <details className="border-t border-[#1f2b45] pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-300 hover:text-white">Plant settings</summary>
          <div className="mt-3 flex flex-col gap-4">
            <Num label="Feed to this cut" unit="t REO/y" value={tpy} onChange={setTpy} />
            <Num label="Availability" unit="%" value={avail} onChange={setAvail} max={100} />
            <Num label="Feed liquor" unit="g/L REO" value={feedGL} onChange={setFeedGL} />
            <Num label="Loaded organic" unit="g/L REO" value={orgLoad} onChange={setOrgLoad} />
            <Num label="Organic residence time per stage" unit="min" value={tau} onChange={setTau} />
            <Pick label="Alkali for saponification" value={alkali} onChange={(v) => setAlkali(v as Alkali)} options={Object.entries(ALKALIS).map(([id, a]) => [id, a.name])} />
            <Num label="Strip acid above stoichiometric" unit="%" value={excess} onChange={setExcess} />
          </div>
        </details>
        <Note>Example values; replace them with your own. β changes with acidity, loading and diluent, so use a value measured on your feed for design.</Note>
      </section>

      <div className="flex min-w-0 flex-col gap-5">
        {fromTests && cut && (
          <BetaTests light={cut.light} heavy={cut.heavy} tests={tests[cut.id] ?? []} onTests={(t) => setTests({ ...tests, [cut.id]: t })} err={assay} onErr={setAssay} onExample={example}
            stages={(b) => { const x = solve({ beta: b }); return x.ok ? x.stagesReal : null }} />
        )}
        {!r.ok || !p || !cut ? (
          <section role="alert" className={`${card} text-sm text-amber-300`}>{beta ? r.error : fromTests ? 'Fill in at least one test to get a separation factor and size the circuit.' : `Enter a separation factor for ${cut ? `${cut.heavy}/${cut.light}` : 'the cut'} to size the circuit.`}</section>
        ) : (
          <>
            <section className={card}>
              <h2 className="mb-3 text-sm font-bold">Stages for the {cut.light} and {cut.heavy} cut</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Big label="Stages to install" value={String(r.stagesReal)} accent />
                <Big label="Extraction" value={String(r.extractionReal)} unit="stages" />
                <Big label="Scrubbing" value={String(r.scrubReal)} unit="stages" />
                <Big label="Theoretical stages" value={String(r.stages)} />
                <Big label="Minimum, total reflux" value={fmt(r.nMin, 1)} unit="stages" />
                <Big label="Loaded and stripped" value={fmt(r.loadT, 2)} unit="t per t fed" />
                <Big label={`${heavyName(feed, cut.heavy)} recovery`} value={fmt(r.heavyYield, 2)} unit="%" />
                <Big label={`${lightName(feed, cut.light)} recovery`} value={fmt(r.lightYield, 2)} unit="%" />
                <Big label={`${cut.heavy} in feed, with heavier`} value={fmt(r.feedHeavy, 2)} unit="%" />
              </div>
              <p className="mt-3 text-xs text-slate-400">Stripping, washing and saponification stages come on top.{r.refluxMin === 0 ? ' This cut reaches the purity without scrub reflux.' : ''}</p>
            </section>

            <Profile r={r} heavy={cut.heavy} />

            <section className={card}>
              <h2 className="text-sm font-bold">Fewer stages or less reagent</h2>
              <p className="mb-3 mt-1 text-xs text-slate-400">More reflux shortens the train but loads and strips more metal. Select a row to use it.</p>
              <div className="grid grid-cols-[52px_1fr_52px_70px_70px] gap-3 px-1 pb-1 text-right text-xs font-semibold text-slate-400"><span>Reflux</span><span className="text-left">Stages to install</span><span /><span>Loaded, t/t</span><span>{alkali === 'NaOH' ? 'NaOH' : 'NH₃'}, t/t</span></div>
              {sweep.map(({ m, r: x }) => {
                const on = m === reflux
                const c = `text-right font-mono text-xs ${on ? 'font-bold text-white' : 'text-slate-300'}`
                return (
                  <button key={m} type="button" aria-pressed={on} onClick={() => setReflux(m)} className="grid h-8 w-full grid-cols-[52px_1fr_52px_70px_70px] items-center gap-3 rounded-md px-1 hover:bg-white/5">
                    <span className={c}>{num(m)}×</span>
                    <span className="h-3"><span className={`block h-full min-w-[2px] rounded-r ${on ? 'bg-[#93D419]' : 'bg-slate-500'}`} style={{ width: `${(x.stagesReal / maxStages) * 100}%` }} /></span>
                    <span className={c}>{x.stagesReal}</span><span className={c}>{fmt(x.loadT, 2)}</span><span className={c}>{fmt(flows(x).alkaliT, 2)}</span>
                  </button>
                )
              })}
            </section>

            {inputsOk ? (
              <section className={card}>
                <h2 className="mb-3 text-sm font-bold">Reagents and flows at {fmt(tpy, 0)} t REO/y</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Big label={k.name} value={fmt(p.alkaliT, 2)} unit="t/t REO fed" accent />
                  <Big label="Hydrochloric acid, as 100%" value={fmt(p.acidT, 2)} unit="t/t REO fed" />
                  <Big label={`${k.salt} formed`} value={fmt(p.saltT, 2)} unit="t/t REO fed" />
                  <Big label={k.name} value={fmtS(p.alkaliY, 0)} unit="t/y" />
                  <Big label="Hydrochloric acid, as 100%" value={fmtS(p.acidY, 0)} unit="t/y" />
                  <Big label={k.salt} value={fmtS(p.saltY, 0)} unit="t/y" />
                  <Big label="Feed liquor" value={fmtS(p.feedFlow, 1)} unit="m³/h" />
                  <Big label="Organic flow" value={fmtS(p.orgFlow, 1)} unit="m³/h" />
                  <Big label="Organic in the train" value={fmtS(p.orgVolume, 0)} unit="m³" />
                  <Big label="Rare earths held in organic" value={fmtS(p.heldT, 1)} unit="t REO" />
                  <Big label="Held, in days of feed" value={fmtS(p.heldDays, 1)} unit="days" />
                  <Big label={`${heavyName(feed, cut.heavy)} product`} value={fmtS(p.heavyT, 0)} unit="t REO/y" />
                </div>
              </section>
            ) : <section role="alert" className={`${card} text-sm text-amber-300`}>Feed, availability, feed liquor and loaded organic must be above zero to calculate flows.</section>}

            <section className={`${card} overflow-x-auto`}>
              <h2 className="text-sm font-bold">If β turns out different</h2>
              <p className="mb-3 mt-1 text-xs text-slate-400">Same purities and the same multiple of minimum reflux.</p>
              <table className="w-full min-w-[420px] text-sm">
                <thead><tr className="text-xs text-slate-400"><th className="pb-2 text-left font-semibold">β</th><th className={th}>Stages to install</th><th className={th}>Loaded, t/t</th><th className={th}>{k.name}, t/t</th></tr></thead>
                <tbody>{sens.map(({ s, b, r: x }) => (
                  <tr key={s} className="border-t border-[#1f2b45]"><td className={`py-2 ${s === 1 ? 'font-bold text-white' : 'text-slate-300'}`}>{fmt(b, 2)} <span className="text-xs font-normal text-slate-400">{s === 1 ? 'your value' : `${s > 1 ? '+' : '−'}${Math.round(Math.abs(s - 1) * 100)}%`}</span></td><td className={td}>{x.ok ? x.stagesReal : '—'}</td><td className={td}>{x.ok ? fmt(x.loadT, 2) : '—'}</td><td className={td}>{x.ok ? fmt(flows(x).alkaliT, 2) : '—'}</td></tr>
                ))}</tbody>
              </table>
            </section>
          </>
        )}

        {cuts.length > 1 && cut && (
          <section className={`${card} overflow-x-auto`}>
            <h2 className="text-sm font-bold">Every cut in this feed</h2>
            <p className="mb-3 mt-1 text-xs text-slate-400">Each one sized on the whole feed at the same purities and reflux, to compare how hard the cuts are. Select a cut to open it.</p>
            <table className="w-full min-w-[460px] text-sm">
              <thead><tr className="text-xs text-slate-400"><th className="pb-2 text-left font-semibold">Cut</th><th className={th}>β</th><th className={th}>Heavier side, % of feed</th><th className={th}>Stages to install</th><th className={th}>Loaded, t/t</th></tr></thead>
              <tbody>{cuts.map((c) => {
                const b = betaOf(c.id), x = solve({ id: c.id, beta: b }), i = present(feed).findIndex((q) => q.sym === c.heavy)
                const share = (present(feed).slice(i).reduce((a, q) => a + feed[q.sym], 0) / total) * 100
                return <tr key={c.id} className="border-t border-[#1f2b45]"><td className="py-2"><button type="button" aria-pressed={c.id === cut.id} onClick={() => setCut(c.id)} className={`font-semibold hover:underline ${c.id === cut.id ? 'text-[#93D419]' : 'text-white'}`}>{c.light} | {c.heavy}</button></td><td className={td}>{b ? fmt(b, 2) : fromTests ? 'no tests' : 'enter'}</td><td className={td}>{fmt(share, 2)}</td><td className={td}>{x.ok ? x.stagesReal : '—'}</td><td className={td}>{x.ok ? fmt(x.loadT, 2) : '—'}</td></tr>
              })}</tbody>
            </table>
          </section>
        )}

        {extractant?.source && <Note>β source: {extractant.source} Ore compositions: USGS Minerals Yearbook.</Note>}
        <Note>The cut is treated as two groups with one constant β, that of the pair next to the cut. Stages are stepped one by one in an ideal cascade with metal reflux to the scrub section; the minimum at total reflux is the Fenske equation. Three mol of alkali and acid per mol of rare earth loaded, with no credit for reusing loaded organic between circuits. Yttrium is placed next to holmium; its position changes with the extractant.</Note>
      </div>
    </div>
  )
}

const groupName = (syms: string[], side: 'heavy' | 'light') => (syms.length === 1 ? syms[0] : side === 'heavy' ? `${syms[0]} and heavier` : `${syms[syms.length - 1]} and lighter`)
const heavyName = (feed: Feed, sym: string) => { const s = present(feed).map((r) => r.sym); return groupName(s.slice(s.indexOf(sym)), 'heavy') }
const lightName = (feed: Feed, sym: string) => { const s = present(feed).map((r) => r.sym); return groupName(s.slice(0, s.indexOf(sym) + 1), 'light') }

/** Purity along the theoretical stages, with a pointer readout. */
function Profile({ r, heavy }: { r: CutResult; heavy: string }) {
  const [at, setAt] = useState<number | null>(null)
  const W = 860, H = 300, x0 = 52, x1 = 846, y0 = 252, y1 = 34, n = r.rows.length
  const px = (i: number) => (n < 2 ? (x0 + x1) / 2 : x0 + 14 + (i / (n - 1)) * (x1 - x0 - 28)), py = (v: number) => y0 - (v / 100) * (y0 - y1)
  const line = (k: 'aq' | 'org') => r.rows.map((s, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(s[k]).toFixed(1)}`).join('')
  const step = Math.max(1, Math.ceil(n / 12)), feedAt = r.scrub, s = at === null ? null : r.rows[at]
  return (
    <section className={card}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-sm font-bold">{heavy} and heavier along the train</h2>
        <div className="flex gap-4 text-xs text-slate-300"><span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-[#fbbf24]" />Organic</span><span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-[#38bdf8]" />Aqueous</span></div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Share of ${heavy} and heavier in both phases over ${n} theoretical stages`} className="w-full" onPointerLeave={() => setAt(null)}
        onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width) * W; setAt(Math.max(0, Math.min(n - 1, Math.round(((x - x0 - 14) / (x1 - x0 - 28)) * (n - 1))))) }}>
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><path d={`M${x0} ${py(v)}H${x1}`} stroke="#24324f" /><text x={x0 - 8} y={py(v) + 4} fontSize="12" fill="#94a3b8" textAnchor="end">{v}%</text></g>)}
        {feedAt > 0 && <path d={`M${(px(feedAt - 1) + px(feedAt)) / 2} ${y1}V${y0}`} stroke="#94a3b8" strokeDasharray="4 4" />}
        {feedAt > 0 && <><text x={(px(feedAt - 1) + px(feedAt)) / 2 - 8} y={y1 - 12} fontSize="12" fill="#94a3b8" textAnchor="end">Scrubbing, {r.scrub}</text><text x={(px(feedAt - 1) + px(feedAt)) / 2 + 8} y={y1 - 12} fontSize="12" fill="#94a3b8">Feed in · Extraction, {r.extraction}</text></>}
        <path d={line('org')} fill="none" stroke="#fbbf24" strokeWidth="2" /><path d={line('aq')} fill="none" stroke="#38bdf8" strokeWidth="2" />
        {r.rows.map((q, i) => (i % step === 0 ? <text key={i} x={px(i)} y={y0 + 20} fontSize="12" fill="#94a3b8" textAnchor="middle">{q.n}</text> : null))}
        <text x={(x0 + x1) / 2} y={H - 8} fontSize="12" fill="#94a3b8" textAnchor="middle">Theoretical stage, from the loaded organic to the raffinate</text>
        {s && at !== null && <><path d={`M${px(at)} ${y1}V${y0}`} stroke="#94a3b8" /><circle cx={px(at)} cy={py(s.org)} r="4.5" fill="#fbbf24" /><circle cx={px(at)} cy={py(s.aq)} r="4.5" fill="#38bdf8" /></>}
      </svg>
      <p className="mt-1 min-h-[18px] font-mono text-xs text-slate-300" aria-live="polite">{s ? `Stage ${s.n}, ${s.section}: organic ${fmt(s.org, 2)}%, aqueous ${fmt(s.aq, 2)}%` : 'Move over the chart to read a stage.'}</p>
    </section>
  )
}
