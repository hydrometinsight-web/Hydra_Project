'use client'

import IsoTable from './IsoTable'
import { scrubRows, impModel, EXAMPLE_SCRUB, SCRUB_REAGENTS, DEFAULT_SCRUB, fillScrub, hasStrength, type Impurity, type ScrubBank, type ScrubCase, type ScrubChain, type ScrubMode } from '@/lib/hydrocore/sx'
import { Num, Big, Pick, card, fmt, fmtS, IsoIn } from './Tools'

type On = Exclude<ScrubMode, 'off'>
const MODES: [On, string][] = [['scrub', 'Scrub'], ['wash', 'Wash']]
const ABOUT: Record<On, string> = {
  wash: 'Rinses out the PLS droplets carried over in the organic. Co-extracted metals stay on the organic.',
  scrub: 'Works like a mild strip: a weak acid or another reagent takes the impurities off the organic and leaves most of the pay metal on it.',
}

export const MAX_BANKS = 4
export const addButton = 'h-10 self-start rounded-lg border border-dashed border-[#2a3a5c] px-4 text-sm font-semibold text-[#38bdf8] hover:bg-white/5'
/** "Scrub", or "Scrub 2" when there is more than one bank. */
export const bankName = (s: ScrubCase, i: number, n: number) => `${s.mode === 'wash' ? 'Wash' : 'Scrub'}${n > 1 ? ` ${i + 1}` : ''}`

type Shared = { chain: ScrubChain; metal: string; extOk: boolean; chart: (i: number) => React.ReactNode; stageTable: (i: number) => React.ReactNode }

/** Optional scrub and wash banks between extraction and stripping. */
export default function ScrubSection({ first, more, onFirst, onMore, ...shared }: Shared & { first: ScrubCase; more: ScrubCase[]; onFirst: (s: ScrubCase) => void; onMore: (s: ScrubCase[]) => void }) {
  const on = first.mode !== 'off', all = [first, ...more]
  return (
    <>
      <section className={`${card} flex items-center gap-3`}>
        <label className="flex shrink-0 items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={on} onChange={(e) => onFirst({ ...first, mode: e.target.checked ? first.last ?? 'scrub' : 'off' })} className="h-4 w-4 accent-[#93D419]" />
          Include scrub / wash
        </label>
        <span className="text-xs text-slate-500">Cleans the loaded organic before stripping: removes co-extracted metals and entrained PLS, and returns the spent liquor to the PLS or a bleed.</span>
      </section>
      {on && all.map((s, i) => (
        <Bank key={i} i={i} n={all.length} s={s} names={first.imps} onChange={(v) => (i ? onMore(more.map((q, j) => (j === i - 1 ? v : q))) : onFirst(v))} onRemove={i ? () => onMore(more.filter((_, j) => j !== i - 1)) : undefined} {...shared} />
      ))}
      {on && all.length < MAX_BANKS && <button type="button" onClick={() => onMore([...more, { ...fillScrub(undefined), mode: 'wash', reagent: 'water', to: 'bleed', imps: first.imps.map((c) => ({ ...c })), stages: DEFAULT_SCRUB.stages }])} className={addButton}>+ Add another scrub / wash</button>}
    </>
  )
}

function Bank({ i, n, s, names, onChange, onRemove, chain, metal, extOk, chart, stageTable }: Shared & { i: number; n: number; s: ScrubCase; names: Impurity[]; onChange: (s: ScrubCase) => void; onRemove?: () => void }) {
  const set = <K extends keyof ScrubCase>(key: K, v: ScrubCase[K]) => onChange({ ...s, [key]: v })
  const b: ScrubBank | undefined = chain.banks[i]
  // Later banks take their metals from the bank before; only D is typed in
  const imps: Impurity[] = b ? b.s.imps : names.map((c, j) => ({ ...c, pls: NaN, org: NaN, ...(s.imps[j] ? { D: s.imps[j].D, iso: s.imps[j].iso, model: s.imps[j].model } : {}) }))
  const setImp = (j: number, patch: Partial<Impurity>) => onChange({ ...s, imps: (i ? imps.map((c) => ({ ...c, name: '', pls: 0, org: 0 })) : s.imps).map((c, q) => (q === j ? { ...c, ...patch } : c)) })
  const scrub = s.mode === 'scrub', name = bankName(s, i, n), ok = chain.ok && !!b, lastBank = i === n - 1
  const keyI = Math.min(s.key, imps.length - 1), keyName = imps[keyI]?.name || 'impurity', targetMode = s.size === 'target'
  const key = imps[keyI], model = key && impModel(key)
  // Points only count once the isotherm is drawn from them, so the first points entered switch it over
  const setPoints = (iso: Impurity['iso']) => setImp(keyI, { iso, ...(model.kind === 'linear' && (key.iso?.length ?? 0) < 2 && (iso?.length ?? 0) >= 2 ? { model: { ...model, kind: 'points' as const } } : {}) })
  const addMetal = () => set('imps', [...s.imps, { name: s.imps.length ? '' : 'Fe', pls: 0, org: 0, D: 0.1 }])
  const stages = b?.s.stages ?? s.stages, size = b?.size
  const total = b ? b.rows.reduce((a, c) => a + c.toStripKgd, 0) : NaN
  const before = b ? b.rows.reduce((a, c) => a + chain.orgFlow * c.before * 24, 0) : NaN
  const byStages = ok ? Array.from({ length: Math.min(8, Math.max(4, stages + 1)) }, (_, j) => j + 1).map((q) => ({ stages: q, rows: scrubRows({ ...b.s, stages: q }, chain.orgFlow) })) : []
  return (
    <>
        <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
          <div className="flex flex-col gap-5">
          <section className={`${card} flex flex-col gap-4`}>
            <div className="flex items-center">
              <h2 className="text-sm font-bold">{name} · operating conditions</h2>
              {onRemove && <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} className="ml-auto text-xs text-slate-400 hover:text-red-300">Remove</button>}
            </div>
            <div>
              <div role="radiogroup" aria-label={`Scrub or wash${i ? `, bank ${i + 1}` : ''}`} className="grid grid-cols-2 gap-1">
                {MODES.map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={s.mode === v} onClick={() => onChange({ ...s, mode: v, last: v })}
                    className={`h-9 rounded-md text-xs font-semibold ${s.mode === v ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-300 hover:text-white'}`}>{l}</button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{ABOUT[scrub ? 'scrub' : 'wash']}</p>
            </div>
            <div className="grid grid-cols-2 items-end gap-3">
              <div className="col-span-2 grid grid-cols-2 items-end gap-3">
                <Pick label="Number of stages" value={s.size} onChange={(v) => set('size', v as ScrubCase['size'])} options={[['target', 'Calculate'], ['fixed', 'Set by me']]} />
                {targetMode
                  ? <Num label={scrub ? `${keyName} removal target` : 'Droplet removal target'} unit="%" value={s.target} onChange={(v) => set('target', v)} min={0.1} max={99.9} />
                  : <Pick label="Stages" value={String(s.stages)} onChange={(v) => set('stages', Number(v))} options={Array.from({ length: Math.max(10, s.stages) }, (_, j) => [String(j + 1), String(j + 1)])} />}
              </div>
              {imps.length > 1 && <div className="col-span-2"><Pick label={targetMode ? 'Size the stages on' : 'Show the diagram for'} value={String(keyI)} onChange={(v) => set('key', Number(v))} options={imps.map((c, j) => [String(j), c.name || `Impurity ${j + 1}`])} /></div>}
              <div className="col-span-2"><Pick label={scrub ? 'Scrub reagent' : 'Wash liquor'} value={s.reagent} onChange={(v) => set('reagent', v)} options={SCRUB_REAGENTS} /></div>
              {s.reagent === 'other' && <label className="col-span-2 flex flex-col gap-1.5 text-xs font-semibold text-slate-300">Reagent name<input value={s.reagentName} maxLength={60} onChange={(e) => set('reagentName', e.target.value)} className="h-10 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none" /></label>}
              <Num label={`${scrub ? 'Scrub' : 'Wash'} O/A`} value={s.oa} onChange={(v) => set('oa', v)} />
              <Num label="Stage efficiency" unit="%" value={s.eff} onChange={(v) => set('eff', v)} min={1} max={100} />
              {!i && <Num label="PLS entrained in organic" unit="ppm" value={s.ppm} onChange={(v) => set('ppm', v)} max={100000} />}
              {scrub && <Num label={`${metal} in scrub liquor`} unit="g/L" value={s.metalIn} onChange={(v) => set('metalIn', v)} />}
              {scrub && <Num label={`D of ${metal} (org/aq)`} value={s.metalD} onChange={(v) => set('metalD', v)} />}
              {hasStrength(s) && <Num label="Reagent strength" unit="g/L" value={s.strength} onChange={(v) => set('strength', v)} />}
            </div>
            <Pick label="Spent liquor goes to" value={s.to} onChange={(v) => set('to', v as ScrubCase['to'])} options={[['pls', 'PLS (back to extraction)'], ['bleed', 'Bleed / leach circuit']]} />
            <p className="text-xs leading-relaxed text-slate-400">{i ? 'Entrainment is taken from the first bank.' : 'ppm is mL of PLS per m³ of organic.'}{scrub && ' Changing the reagent or its strength does not change the isotherm here: enter the tests you ran with that liquor.'}</p>
          </section>
          {scrub && (key ? (
            <IsoTable key={keyI} title={`Scrub isotherm · ${keyName}`} unit="mg/L" pts={key.iso ?? []} onChange={setPoints} onReset={() => setImp(keyI, { iso: EXAMPLE_SCRUB, model: { ...model, kind: 'points' } })} model={model} onModel={(m) => setImp(keyI, { model: m, D: m.D })}
              hint={`Shake the loaded organic with the scrub liquor at several O/A ratios and enter ${keyName} left in each phase. The stages are counted on this curve.`} />
          ) : (
            <section className={card}>
              <h2 className="text-sm font-bold">Scrub isotherm</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">Add the metal you want to scrub out first. Its test data goes here, and the stages are counted on it.</p>
              {!i && <button type="button" onClick={addMetal} className="mt-3 h-9 w-full rounded-md border border-[#1f2b45] text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add metal</button>}
            </section>
          ))}
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            {size && isFinite(size.xOut) && (
              <section className={card}>
                <h2 className="mb-2 text-sm font-bold">{name} · McCabe-Thiele for {keyName}</h2>
                {chart(i)}
                <p className="mt-1 text-[11px] text-slate-400">{scrub ? 'Organic is co-extracted metal plus entrained droplets.' : 'Organic is the metal carried in the entrained droplets only.'} Stage 1 is where the loaded organic enters and the spent liquor leaves. {size.ok ? `Steps are drawn at ${s.eff}% stage efficiency; the last one runs to its full length and the dotted line marks the outlet.` : 'The operating line crosses the isotherm here, so no steps can be drawn.'}</p>
              </section>
            )}
            <section className={card}>
              {!ok ? (
                chain.errorBank === i
                  ? <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{chain.errors.map((e) => <li key={e}>{e}</li>)}</ul>
                  : <p className="text-sm text-slate-400">Another scrub / wash bank does not solve yet. Results show here once it does.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-4">
                  <Big label="Theoretical stages" value={size?.ok ? fmt(size.ideal, 2) : '—'} />
                  <Big label={`Stages at ${s.eff}% eff.`} value={size?.ok ? fmt(size.stages, 2) : '—'} />
                  <Big label="Stages to install" value={String(stages)} accent />
                  <Big label="Max O/A (pinch)" value={size && isFinite(size.oaMax) ? fmt(size.oaMax, size.oaMax < 10 ? 2 : 0) : '—'} />
                  <Big label={lastBank ? 'Impurities to stripping' : 'Impurities leaving'} value={fmtS(total, 1)} unit="kg/d" />
                  <Big label={i ? 'Impurities arriving' : `Without ${s.mode}`} value={fmtS(before, 1)} unit="kg/d" />
                  <Big label={`${scrub ? 'Scrub' : 'Wash'} liquor flow`} value={fmtS(b.liquorFlow, 1)} unit="m³/h" />
                  <Big label={lastBank ? `${metal} on organic to strip` : `${metal} on organic out`} value={extOk ? fmt(b.metalOrg, 2) : '—'} unit="g/L" />
                  {scrub && <Big label={b.metalOutTd < 0 ? `${metal} loaded from liquor` : `${metal} leaving with liquor`} value={extOk ? fmtS(Math.abs(b.metalOutTd), 2) : '—'} unit="t/d" />}
                  {hasStrength(s) && <Big label="Reagent in fresh liquor" value={fmtS((b.liquorFlow * s.strength * 24) / 1000, 2)} unit="t/d" />}
                  <Big label="Aqueous to extraction" value={fmtS(chain.aqFlow, 0)} unit="m³/h" />
                  {b.rows[keyI] && <Big label={`${keyName} removed`} value={isFinite(b.rows[keyI].removal) ? fmt(b.rows[keyI].removal, 1) : '—'} unit="%" />}
                </div>
              )}
              {ok && size && !size.ok && size.errors.map((e) => <p key={e} className="mt-3 text-xs text-amber-200">⚠ {e}</p>)}
              {ok && size?.warnings.map((e) => <p key={e} className="mt-3 text-xs text-amber-200">⚠ {e}</p>)}
              {ok && s.to === 'pls' && <p className="mt-3 text-xs text-slate-400">The spent liquor joins the PLS, so extraction now runs on {fmtS(chain.aqFlow, 0)} m³/h at {fmt(chain.feedAq, 2)} g/L. Its O/A applies to this mixed flow.</p>}
              {ok && s.to === 'bleed' && b.metalOutTd > 0.005 && <p className="mt-3 text-xs text-amber-200/80">⚠ {fmt(b.metalOutTd, 2)} t/d of {metal} leaves with the bleed. It is counted as lost unless the bleed returns to leaching.</p>}
            </section>
            <section className={card}>
              <div className="mb-3 flex items-center">
                <h2 className="text-sm font-bold">Impurities</h2>
                <span className="ml-auto text-xs text-slate-400">{i ? 'Metals and grades arrive from the bank before.' : 'Example values. Replace with your assays.'}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs">
                  <thead><tr className="text-right text-slate-400">
                    <th className="w-24 pb-2 text-left font-semibold">Metal</th>{!i && <><th className="w-24 pb-2 font-semibold">PLS g/L</th><th className="w-24 pb-2 pl-2 font-semibold">On organic g/L</th></>}{scrub && <th className="w-24 pb-2 pl-2 font-semibold">D (org/aq)</th>}
                    <th className="pb-2 pl-3 font-semibold">Before mg/L</th><th className="pb-2 pl-3 font-semibold">After mg/L</th><th className="pb-2 pl-3 font-semibold">Removed</th><th className="pb-2 pl-3 font-semibold">{lastBank ? 'To strip' : 'Leaving'} kg/d</th><th />
                  </tr></thead>
                  <tbody>
                    {imps.map((c, j) => {
                      const x = b?.rows[j]
                      return (
                        <tr key={j} className="text-right">
                          {i ? <td className="h-10 py-1 text-left font-semibold text-slate-200">{c.name || '—'}</td> : <>
                          <td className="py-1"><input aria-label={`Impurity ${j + 1} name`} value={c.name} maxLength={12} onChange={(e) => setImp(j, { name: e.target.value })} className="h-8 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-left text-xs text-white focus:border-[#93D419] focus:outline-none" /></td>
                          <td className="py-1 pl-2"><IsoIn value={c.pls} onChange={(v) => setImp(j, { pls: v })} label={`${c.name} in PLS`} /></td>
                          <td className="py-1 pl-2"><IsoIn value={c.org} onChange={(v) => setImp(j, { org: v })} label={`${c.name} on loaded organic`} /></td>
                          </>}
                          {scrub && <td className="py-1 pl-2">{impModel(c).kind === 'linear' ? <IsoIn value={c.D} onChange={(v) => setImp(j, { D: v })} label={`${c.name} D at scrub`} /> : <button type="button" onClick={() => set('key', j)} className="text-slate-300 underline decoration-dotted underline-offset-4 hover:text-white">{impModel(c).kind === 'points' ? 'Test points' : 'Model'}</button>}</td>}
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmt(x.before * 1000, 2) : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmt(x.after * 1000, 2) : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-[#93D419]">{x && isFinite(x.removal) ? `${fmt(x.removal, 0)}%` : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmtS(x.toStripKgd, 1) : '—'}</td>
                          <td className="py-1 pl-1">{!i && <button type="button" aria-label={`Remove ${c.name || 'impurity'}`} onClick={() => set('imps', s.imps.filter((_, q) => q !== j))} className="px-1 text-slate-400 hover:text-red-300">×</button>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {!i && s.imps.length < 8 && <button type="button" onClick={addMetal} className="mt-3 h-9 rounded-md border border-[#1f2b45] px-4 text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add metal</button>}
              {!i && <p className="mt-3 text-[11px] text-slate-400">PLS g/L sets what the entrained droplets carry. On organic is the metal co-extracted by the reagent. Before and after add both, per litre of organic.</p>}
            </section>
            {ok && size?.ok && stageTable(i)}
            {ok && imps.length > 0 && (
              <section className={card}>
                <h2 className="mb-2 text-sm font-bold">Removal by number of stages</h2>
                <div className="overflow-x-auto">
                  <table className="w-full font-mono text-xs">
                    <thead><tr className="text-right font-sans text-slate-400"><th className="py-1 text-left font-semibold">Stages</th>{imps.map((c, j) => <th key={j} className="py-1 pl-3 font-semibold">{c.name || '—'} removed</th>)}<th className="py-1 pl-3 font-semibold">Impurities {lastBank ? 'to strip' : 'leaving'} kg/d</th></tr></thead>
                    <tbody>{byStages.map((q) => <tr key={q.stages} className={`border-t border-[#1f2b45] text-right ${q.stages === stages ? 'font-bold text-[#93D419]' : 'text-slate-200'}`}><td className="py-1.5 text-left">{q.stages}</td>{q.rows.map((x, j) => <td key={j} className="py-1.5 pl-3">{isFinite(x.removal) ? `${fmt(x.removal, 1)}%` : '—'}</td>)}<td className="py-1.5 pl-3">{fmtS(q.rows.reduce((a, c) => a + c.toStripKgd, 0), 1)}</td></tr>)}</tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        </div>
    </>
  )
}
