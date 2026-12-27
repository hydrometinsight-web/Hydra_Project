'use client'

import IsoTable from './IsoTable'
import TestTable, { countText } from './TestTable'
import DataPopup from './DataPopup'
import { scrubRows, scrubTests, withScrubTests, payScrubD, payPoints, impModel, EXAMPLE_SCRUB, SCRUB_REAGENTS, DEFAULT_SCRUB, fillScrub, hasStrength, type Impurity, type ScrubBank, type ScrubCase, type ScrubChain, type ScrubMode } from '@/lib/hydrocore/sx'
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

type Shared = { /** Metals whose loading comes from the extraction tests. */ linked: boolean[]; chain: ScrubChain; metal: string; extOk: boolean; loaded: number; totalStages: number; chart: (i: number) => React.ReactNode; stageTable: (i: number) => React.ReactNode }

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
      {on && all.length < MAX_BANKS && <button type="button" onClick={() => onMore([...more, { ...fillScrub(undefined), mode: 'wash', reagent: 'water', to: 'bleed', imps: first.imps.map((c) => ({ ...c })), tests: first.tests, stages: DEFAULT_SCRUB.stages }])} className={addButton}>+ Add another scrub / wash</button>}
    </>
  )
}

function Bank({ linked, i, n, s, names, onChange, onRemove, chain, metal, extOk, loaded, totalStages, chart, stageTable }: Shared & { i: number; n: number; s: ScrubCase; names: Impurity[]; onChange: (s: ScrubCase) => void; onRemove?: () => void }) {
  const set = <K extends keyof ScrubCase>(key: K, v: ScrubCase[K]) => onChange({ ...s, [key]: v })
  const b: ScrubBank | undefined = chain.banks[i]
  // Later banks take their metals from the bank before; only D is typed in
  const imps: Impurity[] = b ? b.s.imps : names.map((c, j) => ({ ...c, pls: NaN, org: NaN, ...(s.imps[j] ? { D: s.imps[j].D, iso: s.imps[j].iso, model: s.imps[j].model } : {}) }))
  const setImp = (j: number, patch: Partial<Impurity>) => onChange({ ...s, imps: (i ? imps.map((c) => ({ ...c, name: '', pls: 0, org: 0 })) : s.imps).map((c, q) => (q === j ? { ...c, ...patch } : c)) })
  const scrub = s.mode === 'scrub', name = bankName(s, i, n), ok = chain.ok && !!b, lastBank = i === n - 1
  const keyI = Math.min(s.key, imps.length - 1), keyName = imps[keyI]?.name || 'impurity', targetMode = s.size === 'target'
  const key = imps[keyI], model = key && impModel(key)
  // Metals that arrive from the extraction tests still need their own scrub equilibrium
  // All scrub tests of this bank in one table. The pay metal gives its D, the others their isotherm
  const own = scrubTests(s, imps.length), rowsOf = (j: number) => (s.imps[j]?.iso ?? imps[j]?.iso)?.length ?? 0, payN = payPoints(own.tests).length
  const saveTests = (t: ScrubCase['tests'] & object, list: Impurity[]) => {
    const base = i ? imps.map((c, j) => ({ ...c, name: '', pls: 0, org: 0, st: s.imps[j]?.st })) : s.imps, D = payScrubD(t)
    onChange({ ...s, tests: t, ...(D !== null && D !== payScrubD(own.tests) ? { metalD: D } : {}), imps: base.map((c, j) => (list[j]?.ext ? withScrubTests(c, t, list[j].ext!) : c)) })
  }
  const setD = (j: number, v: number) => setImp(j, { D: v, model: { ...impModel(imps[j]), kind: 'linear', D: v } })
  const guessed = imps.filter((c, j) => linked[j] && c.D === 0.1 && !c.iso?.length && impModel(c).kind === 'linear').map((c) => c.name || `Impurity ${imps.indexOf(c) + 1}`)
  const addMetal = () => set('imps', [...s.imps, { name: '', pls: 0, org: 0, D: 0.1 }])
  const mg = (v: number) => +(v * 1000).toPrecision(6)
  const from = i ? (chain.banks[i - 1]?.s.mode === 'wash' ? 'the wash before' : 'the scrub before') : 'extraction'
  const arriving = i ? chain.banks[i - 1]?.metalOrg ?? NaN : loaded
  const stages = b?.s.stages ?? s.stages, size = b?.size
  // After whole stages, not at the target: the same basis as the figures that go on to stripping
  const left = b?.rows[keyI] && size && size.yIn > 0 ? (scrub ? b.rows[keyI].after * 1000 : b.s.ppm * 1e-6 * b.rows[keyI].ent * 1000) : NaN
  const kgd = size ? ((size.yIn - left) * chain.orgFlow * 24) / 1000 : NaN
  const taken = size && size.yIn > 0 ? (1 - left / size.yIn) * 100 : NaN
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
              {!i && <button type="button" onClick={() => onChange({ ...DEFAULT_SCRUB, mode: 'scrub', last: 'scrub' })} title="Replaces the scrub inputs with an example: iron scrubbed off a copper organic" className="ml-auto text-xs text-slate-400 hover:text-white">Load example</button>}
              {onRemove && <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} className="ml-auto text-xs text-slate-400 hover:text-red-300">Remove</button>}
            </div>
            <div role="radiogroup" aria-label={`Scrub or wash${i ? `, bank ${i + 1}` : ''}`} className="grid grid-cols-2 gap-1">
              {MODES.map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={s.mode === v} title={ABOUT[v]} onClick={() => onChange({ ...s, mode: v, last: v })}
                  className={`h-9 rounded-md text-xs font-semibold ${s.mode === v ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-300 hover:text-white'}`}>{l}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 items-end gap-3">
              {imps.length > 1 || i
                ? <Pick label="Metal removed" value={String(keyI)} onChange={(v) => set('key', Number(v))} options={imps.map((c, j) => [String(j), c.name || `Impurity ${j + 1}`])} />
                : <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">Metal removed<input value={key?.name ?? ''} maxLength={12} onChange={(e) => setImp(keyI, { name: e.target.value })} className="h-10 min-w-0 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none" /></label>}
              {targetMode
                ? <Num label="Removal target" unit="%" value={s.target} onChange={(v) => set('target', v)} min={0.1} max={99.9} />
                : <Pick label="Stages, set by hand" value={String(s.stages)} onChange={(v) => set('stages', Number(v))} options={Array.from({ length: Math.max(10, s.stages) }, (_, j) => [String(j + 1), String(j + 1)])} />}
              {!i && (scrub
                ? linked[keyI] ? <div className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">{keyName} on organic, from tests<span title="Calculated from the extraction tests" className="flex h-10 items-center justify-between rounded-lg border border-dashed border-[#1f2b45] px-3 font-mono text-sm font-normal text-slate-200">{extOk && key ? fmt(key.org * 1000, 2) : '—'}<span className="font-sans text-[11px] text-slate-400">mg/L</span></span></div> : <Num label={`${keyName} on organic`} unit="mg/L" value={mg(key?.org ?? 0)} onChange={(v) => setImp(keyI, { org: v / 1000 })} />
                : <><Num label={`${keyName} in PLS`} unit="g/L" value={key?.pls ?? 0} onChange={(v) => setImp(keyI, { pls: v })} /><Num label="PLS entrained in organic" unit="ppm" value={s.ppm} onChange={(v) => set('ppm', v)} max={100000} /></>)}
              <Num label={`${scrub ? 'Scrub' : 'Wash'} O/A`} value={s.oa} onChange={(v) => set('oa', v)} />
              <Num label="Stage efficiency" unit="%" value={s.eff} onChange={(v) => set('eff', v)} min={1} max={100} />
              <div className={scrub && !i ? '' : 'col-span-2'}><Pick label={scrub ? 'Scrub reagent' : 'Wash liquor'} value={s.reagent} onChange={(v) => set('reagent', v)} options={SCRUB_REAGENTS} /></div>
              {s.reagent === 'other' && <label className="col-span-2 flex flex-col gap-1.5 text-xs font-semibold text-slate-300">Reagent name<input value={s.reagentName} maxLength={60} onChange={(e) => set('reagentName', e.target.value)} className="h-10 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none" /></label>}
            </div>
            <p className="text-xs text-slate-500">Loaded organic comes from {from}: <b className="font-mono text-slate-300">{fmt(arriving, 2)} g/L</b> {metal}{size && size.yIn > 0 && <>, <b className="font-mono text-slate-300">{fmt(size.yIn, 2)} mg/L</b> {keyName}{scrub ? '' : ' in droplets'}</>}.</p>
            <button type="button" onClick={() => onChange({ ...s, size: targetMode ? 'fixed' : 'target', stages })} className="self-start text-xs font-semibold text-[#38bdf8] hover:underline">{targetMode ? 'Set the number of stages by hand' : 'Calculate the stages from a removal target'}</button>
            <details className="border-t border-[#1f2b45] pt-3">
              <summary className="cursor-pointer text-xs font-semibold text-slate-300 hover:text-white">More settings</summary>
              <div className="mt-3 grid grid-cols-2 items-end gap-3">
                <div className="col-span-2"><Pick label="Spent liquor goes to" value={s.to} onChange={(v) => set('to', v as ScrubCase['to'])} options={[['pls', 'PLS (back to extraction)'], ['bleed', 'Bleed / leach circuit']]} /></div>
                {hasStrength(s) && <Num label="Reagent strength" unit="g/L" value={s.strength} onChange={(v) => set('strength', v)} />}
                {scrub && !i && <Num label="PLS entrained in organic" unit="ppm" value={s.ppm} onChange={(v) => set('ppm', v)} max={100000} />}
                {scrub && <Num label={`${metal} in scrub liquor`} unit="g/L" value={s.metalIn} onChange={(v) => set('metalIn', v)} />}
                {scrub && <Num label={`D of ${metal} (org/aq)`} value={s.metalD} onChange={(v) => set('metalD', v)} />}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">{i ? 'Entrainment is taken from the first bank.' : 'ppm is mL of PLS per m³ of organic.'}{scrub && ` D of ${metal} says how much of it stays on the organic in the scrub.`}</p>
            </details>
          </section>
          {scrub && key ? (
            <IsoTable key={keyI} title={n > 1 ? `${name} tests` : 'Scrub tests'} unit="mg/L" pts={key.iso ?? []} onChange={() => {}} onReset={() => {}} model={model} onModel={(m) => setImp(keyI, { model: m, D: m.D })}
              hint={`This curve is for ${keyName}, the metal chosen above. Each metal keeps its own.`}
              data={<DataPopup title={n > 1 ? `${name} tests` : 'Scrub tests'} empty={!imps.some((_, j) => rowsOf(j))} summary={countText(own.tests.rows.length, [[metal, payN], ...imps.map((c, j): [string, number] => [c.name, rowsOf(j)])])}>
                <TestTable fixed pay={metal} tests={own.tests} imps={imps.map((c, j) => ({ ...c, ext: own.metals[j] }))} intro={`One row per scrub test with this reagent, for every metal on the organic. ${metal} shows how much of it the scrub takes along.`} start="scrub liquor, loaded organic" onChange={saveTests}
                  dRow={[{ value: payN ? null : s.metalD, set: (v) => set('metalD', v) }, ...imps.map((c, j) => ({ value: rowsOf(j) ? null : c.D, set: (v: number) => setD(j, v) }))]}
                  onExample={() => { const e = scrubTests({ ...s, tests: undefined, imps: imps.map((c, j) => ({ ...c, st: undefined, iso: j === keyI ? EXAMPLE_SCRUB : [] })) }); saveTests(e.tests, imps.map((c, j) => ({ ...c, ext: e.metals[j] }))); return `Example points loaded for ${keyName}. Not design data.` }} />
              </DataPopup>} />
          ) : (
            <section className={card}>
              <h2 className="text-sm font-bold">Wash line</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">A wash needs no test data: it only dilutes the PLS droplets, and co-extracted metals stay on the organic. If your wash also takes metal off the organic, use Scrub and enter its test points.</p>
            </section>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-5 min-[1800px]:grid min-[1800px]:grid-cols-2 min-[1800px]:items-start">
          <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
            {(!size || !isFinite(size.xOut)) && (
              <section className={card}>
                <h2 className="text-sm font-bold">{name} · McCabe-Thiele</h2>
                <p className="py-6 text-sm text-slate-400">The diagram shows here once {scrub ? `${keyName} on the organic and its test points are` : `${keyName} in the PLS is`} entered.</p>
              </section>
            )}
            {size && isFinite(size.xOut) && (
              <section className={card}>
                <h2 className="mb-2 text-sm font-bold">{name} · McCabe-Thiele for {keyName}</h2>
                {chart(i)}
                <p className="mt-1 text-[11px] text-slate-500">{size.ok ? `Stage 1 is the loaded-organic / spent-liquor end. ${scrub ? 'Organic includes the entrained droplets.' : 'Organic is the metal in the droplets only.'} The last step runs to its full length; the dotted line marks the outlet.` : 'The operating line crosses the isotherm here, so no steps can be drawn.'}</p>
              </section>
            )}
          </div>
          <div className="contents min-[1800px]:flex min-[1800px]:flex-col min-[1800px]:gap-5">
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
                  <Big label={scrub ? 'Scrubbing' : 'Washing'} value={fmt(taken, 1)} unit="%" />
                  <Big label={scrub ? `${keyName} left on organic` : `${keyName} left in droplets`} value={fmt(left, 2)} unit="mg/L" />
                  <Big label={`${scrub ? 'Scrub' : 'Wash'} liquor flow`} value={fmtS(b.liquorFlow, 0)} unit="m³/h" />
                  <Big label={`${keyName} to spent liquor`} value={fmtS(kgd, 1)} unit="kg/d" />
                  <Big label="Total SX stages" value={isFinite(totalStages) ? String(totalStages) : '—'} />
                </div>
              )}
              {scrub && guessed.length > 0 && <p className="mt-3 text-xs text-amber-200">⚠ D of {guessed.join(', ')} in this scrub is still the starting value of 0.1. Enter its scrub tests, or its D in the last row of the test table.</p>}
              {ok && size && !size.ok && size.errors.map((e) => <p key={e} className="mt-3 text-xs text-amber-200">⚠ {e}</p>)}
              {ok && size?.warnings.map((e) => <p key={e} className="mt-3 text-xs text-amber-200">⚠ {e}</p>)}
              {ok && s.to === 'bleed' && b.metalOutTd > 0.005 && <p className="mt-3 text-xs text-amber-200/80">⚠ {fmt(b.metalOutTd, 2)} t/d of {metal} leaves with the bleed. It is counted as lost unless the bleed returns to leaching.</p>}
            </section>
            {ok && size?.ok && stageTable(i)}
            <details className={card}>
              <summary className="cursor-pointer text-sm font-bold hover:text-white">More results: all metals, {metal} loss and reagent</summary>
              {ok && (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <Big label={lastBank ? 'Impurities to stripping' : 'Impurities leaving'} value={fmtS(total, 1)} unit="kg/d" />
                  <Big label={i ? 'Impurities arriving' : `Without ${s.mode}`} value={fmtS(before, 1)} unit="kg/d" />
                  <Big label={lastBank ? `${metal} on organic to strip` : `${metal} on organic out`} value={extOk ? fmt(b.metalOrg, 2) : '—'} unit="g/L" />
                  {scrub && <Big label={b.metalOutTd < 0 ? `${metal} loaded from liquor` : `${metal} leaving with liquor`} value={extOk ? fmtS(Math.abs(b.metalOutTd), 2) : '—'} unit="t/d" />}
                  {hasStrength(s) && <Big label="Reagent in fresh liquor" value={fmtS((b.liquorFlow * s.strength * 24) / 1000, 2)} unit="t/d" />}
                  <Big label="Aqueous to extraction" value={fmtS(chain.aqFlow, 0)} unit="m³/h" />
                </div>
              )}
              <h3 className="mb-2 mt-5 text-sm font-bold">{i ? 'Metals arriving from the bank before' : 'Metals on the organic'}</h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs">
                  <thead><tr className="text-right text-slate-400">
                    <th className="w-24 pb-2 text-left font-semibold">Metal</th>{!i && <><th className="w-24 pb-2 font-semibold">PLS g/L</th><th className="w-24 pb-2 pl-2 font-semibold">On organic mg/L</th></>}{scrub && <th className="w-24 pb-2 pl-2 font-semibold">D (org/aq)</th>}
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
                          <td className="py-1 pl-2">{linked[j] ? <span title="Calculated from the extraction tests" className="block pr-2 font-mono text-slate-200">{extOk ? fmt(c.org * 1000, 2) : '—'}</span> : <IsoIn value={mg(c.org)} onChange={(v) => setImp(j, { org: v / 1000 })} label={`${c.name} on loaded organic`} />}</td>
                          </>}
                          {scrub && <td className="py-1 pl-2">{impModel(c).kind === 'linear' ? <IsoIn value={c.D} onChange={(v) => setImp(j, { D: v })} label={`${c.name} D at scrub`} /> : <button type="button" onClick={() => set('key', j)} className="text-slate-300 underline decoration-dotted underline-offset-4 hover:text-white">{impModel(c).kind === 'points' ? 'Test points' : 'Model'}</button>}</td>}
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmt(x.before * 1000, 2) : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmt(x.after * 1000, 2) : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-[#93D419]">{x && isFinite(x.removal) ? `${fmt(x.removal, 0)}%` : '—'}</td>
                          <td className="py-1 pl-3 font-mono text-slate-200">{x ? fmtS(x.toStripKgd, 1) : '—'}</td>
                          <td className="py-1 pl-1">{!i && s.imps.length > 1 && <button type="button" aria-label={`Remove ${c.name || 'impurity'}`} onClick={() => set('imps', s.imps.filter((_, q) => q !== j))} className="px-1 text-slate-400 hover:text-red-300">×</button>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {!i && s.imps.length < 8 && <button type="button" onClick={addMetal} className="mt-3 h-9 rounded-md border border-[#1f2b45] px-4 text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add metal</button>}
              {!i && <p className="mt-3 text-[11px] text-slate-400">PLS g/L sets what the entrained droplets carry. On organic is the metal co-extracted by the reagent{linked.some(Boolean) ? '; metals in the extraction tests are calculated there' : ''}. Before and after add both, per litre of organic.</p>}
              {ok && imps.length > 0 && <>
                <h3 className="mb-2 mt-5 text-sm font-bold">Removal by number of stages</h3>
                <div className="overflow-x-auto">
                  <table className="w-full font-mono text-xs">
                    <thead><tr className="text-right font-sans text-slate-400"><th className="py-1 text-left font-semibold">Stages</th>{imps.map((c, j) => <th key={j} className="py-1 pl-3 font-semibold">{c.name || '—'} removed</th>)}<th className="py-1 pl-3 font-semibold">Impurities {lastBank ? 'to strip' : 'leaving'} kg/d</th></tr></thead>
                    <tbody>{byStages.map((q) => <tr key={q.stages} className={`border-t border-[#1f2b45] text-right ${q.stages === stages ? 'font-bold text-[#93D419]' : 'text-slate-200'}`}><td className="py-1.5 text-left">{q.stages}</td>{q.rows.map((x, j) => <td key={j} className="py-1.5 pl-3">{isFinite(x.removal) ? `${fmt(x.removal, 1)}%` : '—'}</td>)}<td className="py-1.5 pl-3">{fmtS(q.rows.reduce((a, c) => a + c.toStripKgd, 0), 1)}</td></tr>)}</tbody>
                  </table>
                </div>
              </>}
              {ok && s.to === 'pls' && <p className="mt-3 text-xs text-slate-400">The spent liquor joins the PLS, so extraction runs on {fmtS(chain.aqFlow, 0)} m³/h at {fmt(chain.feedAq, 2)} g/L. Its O/A applies to this mixed flow.</p>}
            </details>
          </div>
        </div>
      </div>
    </>
  )
}
