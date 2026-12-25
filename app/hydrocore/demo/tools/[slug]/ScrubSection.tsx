'use client'

import { useMemo } from 'react'
import { scrubCircuit, type Impurity, type ScrubCase, type ScrubMode, type ScrubResult } from '@/lib/hydrocore/sx'
import { Num, Big, Pick, card, fmt, IsoIn } from './Tools'

type On = Exclude<ScrubMode, 'off'>
const MODES: [On, string][] = [['scrub', 'Scrub'], ['wash', 'Wash']]
const ABOUT: Record<On, string> = {
  wash: 'Dilutes the PLS droplets carried over in the organic. Co-extracted metals stay on the organic.',
  scrub: 'Moves co-extracted metals back to the scrub liquor and dilutes the PLS droplets. Some pay metal leaves with the liquor.',
}

type Circuit = { flow: number; feed: number; raff: number; oa: number; barren: number }

/** Optional scrub or wash between extraction and stripping. */
export default function ScrubSection({ s, onChange, r, circuit, metal, extOk }: { s: ScrubCase; onChange: (s: ScrubCase) => void; r: ScrubResult; circuit: Circuit; metal: string; extOk: boolean }) {
  const set = <K extends keyof ScrubCase>(key: K, v: ScrubCase[K]) => onChange({ ...s, [key]: v })
  const setImp = (i: number, patch: Partial<Impurity>) => set('imps', s.imps.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const scrub = s.mode === 'scrub'
  const byStages = useMemo(() => (s.mode === 'off' ? [] : [1, 2, 3, 4].map((stages) => ({ stages, r: scrubCircuit({ ...circuit, s: { ...s, stages } }) }))), [s, circuit])
  const total = (x: ScrubResult) => x.rows.reduce((a, c) => a + c.toStripKgd, 0)
  const before = r.rows.reduce((a, c) => a + r.orgFlow * c.before * 24, 0)
  return (
    <>
      <section className={`${card} flex items-center gap-3`}>
        <label className="flex shrink-0 items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={s.mode !== 'off'} onChange={(e) => set('mode', e.target.checked ? s.last ?? 'scrub' : 'off')} className="h-4 w-4 accent-[#93D419]" />
          Include scrub / wash
        </label>
        <span className="text-xs text-slate-500">Cleans the loaded organic before stripping: removes co-extracted metals and entrained PLS, and returns the spent liquor to the PLS or a bleed.</span>
      </section>
      {s.mode !== 'off' && (
        <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
          <section className={`${card} flex flex-col gap-4 self-start`}>
            <h2 className="text-sm font-bold">{scrub ? 'Scrub' : 'Wash'} · operating conditions</h2>
            <div>
              <div role="radiogroup" aria-label="Scrub or wash" className="grid grid-cols-2 gap-1">
                {MODES.map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={s.mode === v} onClick={() => onChange({ ...s, mode: v, last: v })}
                    className={`h-9 rounded-md text-xs font-semibold ${s.mode === v ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-300 hover:text-white'}`}>{l}</button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{ABOUT[s.mode]}</p>
            </div>
            <div className="grid grid-cols-2 items-end gap-3">
              <Pick label="Stages" value={String(s.stages)} onChange={(v) => set('stages', Number(v))} options={[1, 2, 3, 4, 5, 6].map((n) => [String(n), String(n)])} />
              <Num label={`${scrub ? 'Scrub' : 'Wash'} O/A`} value={s.oa} onChange={(v) => set('oa', v)} />
              <Num label="Stage efficiency" unit="%" value={s.eff} onChange={(v) => set('eff', v)} min={1} max={100} />
              <Num label="PLS entrained in organic" unit="ppm" value={s.ppm} onChange={(v) => set('ppm', v)} max={100000} />
              {scrub && <Num label={`${metal} in scrub liquor`} unit="g/L" value={s.metalIn} onChange={(v) => set('metalIn', v)} />}
              {scrub && <Num label={`D of ${metal} (org/aq)`} value={s.metalD} onChange={(v) => set('metalD', v)} />}
            </div>
            <Pick label="Spent liquor goes to" value={s.to} onChange={(v) => set('to', v as ScrubCase['to'])} options={[['pls', 'PLS (back to extraction)'], ['bleed', 'Bleed / leach circuit']]} />
            <p className="text-xs leading-relaxed text-slate-400">ppm is mL of PLS per m³ of organic.{scrub && ' D is the organic-to-aqueous ratio measured at your scrub acidity, not at extraction pH.'}</p>
          </section>
          <div className="flex min-w-0 flex-col gap-5">
            <section className={card}>
              <div className="mb-3 flex items-center">
                <h2 className="text-sm font-bold">Impurities</h2>
                <span className="ml-auto text-xs text-slate-400">Example values. Replace with your assays.</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs">
                  <thead><tr className="text-right text-slate-400">
                    <th className="w-24 pb-2 text-left font-semibold">Metal</th><th className="w-24 pb-2 font-semibold">PLS g/L</th><th className="w-24 pb-2 pl-2 font-semibold">On organic g/L</th>{scrub && <th className="w-24 pb-2 pl-2 font-semibold">D (org/aq)</th>}
                    <th className="pb-2 pl-3 font-semibold">Before mg/L</th><th className="pb-2 pl-3 font-semibold">After mg/L</th><th className="pb-2 pl-3 font-semibold">Removed</th><th className="pb-2 pl-3 font-semibold">To strip kg/d</th><th />
                  </tr></thead>
                  <tbody>
                    {s.imps.map((c, i) => {
                      const x = r.rows[i]
                      return (
                        <tr key={i} className="text-right">
                          <td className="py-1"><input aria-label={`Impurity ${i + 1} name`} value={c.name} maxLength={12} onChange={(e) => setImp(i, { name: e.target.value })} className="h-8 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-left text-xs text-white focus:border-[#93D419] focus:outline-none" /></td>
                          <td className="py-1 pl-2"><IsoIn value={c.pls} onChange={(v) => setImp(i, { pls: v })} label={`${c.name} in PLS`} /></td>
                          <td className="py-1 pl-2"><IsoIn value={c.org} onChange={(v) => setImp(i, { org: v })} label={`${c.name} on loaded organic`} /></td>
                          {scrub && <td className="py-1 pl-2"><IsoIn value={c.D} onChange={(v) => setImp(i, { D: v })} label={`${c.name} D at scrub`} /></td>}
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmt(x.before * 1000, 2) : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmt(x.after * 1000, 2) : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-[#93D419]">{x && isFinite(x.removal) ? `${fmt(x.removal, 0)}%` : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmt(x.toStripKgd, 1) : '—'}</td>
                          <td className="py-1 pl-1"><button type="button" aria-label={`Remove ${c.name || 'impurity'}`} onClick={() => set('imps', s.imps.filter((_, j) => j !== i))} className="px-1 text-slate-400 hover:text-red-300">×</button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {s.imps.length < 8 && <button type="button" onClick={() => set('imps', [...s.imps, { name: '', pls: 0, org: 0, D: 0.1 }])} className="mt-3 h-9 rounded-md border border-[#1f2b45] px-4 text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add metal</button>}
              <p className="mt-3 text-[11px] text-slate-400">PLS g/L sets what the entrained droplets carry. On organic is the metal co-extracted by the reagent. Before and after add both, per litre of organic.</p>
            </section>
            <section className={card}>
              {r.errors.length ? (
                <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{r.errors.map((e) => <li key={e}>{e}</li>)}</ul>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Big label="Impurities to stripping" value={fmt(total(r), 1)} unit="kg/d" accent />
                  <Big label={`Without ${s.mode}`} value={fmt(before, 1)} unit="kg/d" />
                  <Big label={`${scrub ? 'Scrub' : 'Wash'} liquor flow`} value={fmt(r.liquorFlow, 1)} unit="m³/h" />
                  <Big label={`${metal} on organic to strip`} value={extOk ? fmt(r.metalOrg, 2) : '—'} unit="g/L" />
                  <Big label={r.metalOutTd < 0 ? `${metal} loaded from liquor` : `${metal} leaving with liquor`} value={extOk ? fmt(Math.abs(r.metalOutTd), 2) : '—'} unit="t/d" />
                  <Big label="Aqueous to extraction" value={fmt(r.aqFlow, 0)} unit="m³/h" />
                </div>
              )}
              {!r.errors.length && s.to === 'pls' && <p className="mt-3 text-xs text-slate-400">The spent liquor joins the PLS, so extraction now runs on {fmt(r.aqFlow, 0)} m³/h at {fmt(r.feedAq, 2)} g/L. Its O/A applies to this mixed flow.</p>}
              {!r.errors.length && s.to === 'bleed' && r.metalOutTd > 0.005 && <p className="mt-3 text-xs text-amber-200/80">⚠ {fmt(r.metalOutTd, 2)} t/d of {metal} leaves with the bleed. It is counted as lost unless the bleed returns to leaching.</p>}
            </section>
            {!r.errors.length && s.imps.length > 0 && (
              <section className={card}>
                <h2 className="mb-2 text-sm font-bold">What more stages would give</h2>
                <div className="overflow-x-auto">
                  <table className="w-full font-mono text-xs">
                    <thead><tr className="text-right font-sans text-slate-400"><th className="py-1 text-left font-semibold">Stages</th>{s.imps.map((c, i) => <th key={i} className="py-1 pl-3 font-semibold">{c.name || '—'} removed</th>)}<th className="py-1 pl-3 font-semibold">Impurities to strip kg/d</th></tr></thead>
                    <tbody>{byStages.map((b) => <tr key={b.stages} className={`border-t border-[#1f2b45] text-right ${b.stages === s.stages ? 'font-bold text-[#93D419]' : 'text-slate-200'}`}><td className="py-1.5 text-left">{b.stages}</td>{b.r.rows.map((x, i) => <td key={i} className="py-1.5 pl-3">{isFinite(x.removal) ? `${fmt(x.removal, 1)}%` : '—'}</td>)}<td className="py-1.5 pl-3">{fmt(total(b.r), 1)}</td></tr>)}</tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  )
}
