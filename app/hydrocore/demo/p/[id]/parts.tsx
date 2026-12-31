'use client'

// Panels and tables of the phase balance (calc 2).
import { useEffect, useState } from 'react'
import { MAX_COMPONENTS, UNIT_TYPES, type BalanceResult, type Feed, type Flowsheet, type Stream, type StreamResult, type Unit } from '@/lib/hydrocore/flowsheet'
import { PHASES } from '@/lib/hydrocore/flowLines'
import { MATERIALS, PACKS, SOLID_FEEDS, moistureOf, perDay, withMoisture, withPacks, type Material } from '@/lib/hydrocore/materials'
import type { Phase } from '@/lib/hydrocore/flowsheet'
import { SALTS, aimNow, isLeachTank, isNoble, leachIon, rhoOf, solidsAs } from '@/lib/hydrocore/leachDesign'
import { anionFor, ionBalance, openOf, pulp, solidsPct, DENS, type Check, type LeachInfo } from '@/lib/hydrocore/balance'
import { REAGENTS, acidOf, assumedOf, isAcid, isAnion, isMetal, parKey, parsOf, parValue, type Par } from '@/lib/hydrocore/unitPars'
import { freeAcid, goalStreams, strengthOf, type Adjusted } from '@/lib/hydrocore/goals'
import { acidAt, pHOf } from '@/lib/hydrocore/blockPh'
import { fromCalc, toolsFor, type SavedCalc } from '@/lib/hydrocore/fromCalc'
import type { units } from '@/lib/hydrocore/settings'

/** Number format and units of the user. */
export type Fmt = { num: (v: number) => string; U: ReturnType<typeof units> }
const cell = 'h-8 w-full rounded-md border bg-[#0b1220] px-2 text-right font-mono text-sm text-white focus:border-[#93D419] focus:outline-none'
const box = 'rounded-lg border border-[#1f2b45] p-3'
/** One decimal, for temperatures and percentages. */
const d1 = (v: number) => String(Math.round(v * 10) / 10)
const d2 = (v: number) => (Math.round(v * 100) / 100).toFixed(2)
const r6 = (v: number) => Number(v.toPrecision(6))

/** Number box that can be empty: then the grey starting value counts, or nothing for an optional setting. */
export function Opt({ value, start, label, onChange, open, min = 0, max }: { value?: number; start?: number; label: string; onChange: (v: number | undefined) => void; open?: boolean; min?: number; max?: number }) {
  const [txt, setTxt] = useState(value === undefined ? '' : String(value))
  useEffect(() => { if ((txt === '' ? undefined : Number(txt.replace(',', '.'))) !== value) setTxt(value === undefined ? '' : String(value)) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  const bad = txt !== '' && !isFinite(Number(txt.replace(',', '.')))
  return (
    <input
      aria-label={label} aria-invalid={bad} inputMode="decimal" value={txt} placeholder={start === undefined ? 'none' : String(r6(start))}
      onChange={(e) => {
        setTxt(e.target.value)
        const t = e.target.value.trim().replace(',', '.')
        if (t === '') onChange(undefined)
        else if (isFinite(Number(t))) onChange(Math.min(max ?? 1e7, Math.max(min, Number(t))))
      }}
      onBlur={() => setTxt(value === undefined ? '' : String(value))}
      className={`${cell} ${bad ? 'border-red-400' : open ? 'border-amber-400 placeholder:text-amber-300' : 'border-[#1f2b45] placeholder:text-slate-500'}`}
    />
  )
}

/** What the unit does, as an engineer would give it. */
export function UnitSettings({ unit, components, fmt, onChange, onAdd, leach, design, results }: { leach?: LeachInfo; design?: React.ReactNode; results?: React.ReactNode; unit: Unit; components: string[]; fmt: Fmt; onChange: (u: Unit) => void; onAdd: (c: string) => void }) {
  const pars = parsOf(unit), { U } = fmt, acid = acidOf(components), open = openOf(unit, components, leach && { used: {}, leach }), tank = isLeachTank(unit)
  // A leach lists what its solids bring; the rest is one click away
  const [every, setEvery] = useState(false), inSolids = (c: string) => (leach && leach.inn.sol > 0 ? leach.inn.ms[components.indexOf(c)] > 0 : !isAnion(c))
  const isOpen = (p: Par, c?: string) => open.some((q) => q.p.k === p.k && q.c === c)
  const set = (key: string, v: number | undefined) => { const par = { ...unit.par }; if (v === undefined) delete par[key]; else par[key] = v; onChange({ ...unit, par: Object.keys(par).length ? par : undefined }) }
  const unitOf = (p: Par) => (p.unit === 'flow' ? U.flowUnit : p.unit)
  const toUi = (p: Par, v?: number) => (v === undefined ? undefined : p.unit === 'flow' ? r6(U.flowOut(v)) : r6(v)), fromUi = (p: Par, v?: number) => (v !== undefined && p.unit === 'flow' ? U.flowIn(v) : v)
  const ions = components.some(isAnion)
  const one = pars.filter((p) => !p.per && !((p.k === 'an' || p.k === 'gs') && !ions) && !(p.k === 'hx' && !acid) && !(p.k === 'gang' && !acid) && !((p.k === 'ac' || p.k === 'hs') && !acid)), sx = unit.type.startsWith('sx_'), stages = sx ? parValue(unit, pars[0]) ?? 1 : 1, many = pars.filter((p) => p.per && !((p.k === 'rx' || p.k === 'h2') && !components.some((c) => p.only!(c))))
  const line = (p: Par, _i?: number, _l?: Par[], short = false) => (
    <label key={p.k} className="grid grid-cols-[1fr_84px] items-center gap-x-3 text-xs text-slate-300">
      <span>{p.label}{unitOf(p) && <span className="text-slate-500">, {unitOf(p)}</span>}{p.hint && !short && <span className="block text-[11px] leading-snug text-slate-500">{p.hint}</span>}</span>
      <Opt label={p.label} value={toUi(p, unit.par?.[p.k])} start={toUi(p, parValue({ par: undefined }, p))} min={p.min} max={p.max} open={isOpen(p)} onChange={(v) => set(p.k, fromUi(p, v))} />
    </label>
  )
  const fields = (p: Par) => {
        const could = components.filter((c) => !p.only || p.only(c)), brief = unit.type === 'leach' && p.k !== 'rx' && !every, list = brief ? could.filter((c) => inSolids(c) && !(p.k === 'h2' && isNoble(c) && !unit.par?.[parKey(p, c)])) : could, off = could.filter((c) => !list.includes(c))
        return (
          <fieldset key={p.k} className={box}>
            <legend className="px-1 text-xs font-semibold text-slate-200">{p.label}, {unitOf(p)}{stages > 1 ? ' in each stage' : ''}</legend>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {list.map((c) => (
                <label key={c} className="grid grid-cols-[1fr_64px] items-center gap-1.5 text-xs text-slate-300"><span className="truncate" title={c}>{c}</span>
                  <Opt label={`${p.label} ${c}`} value={unit.par?.[parKey(p, c)]} start={typeof p.d === 'function' ? p.d(c, components.indexOf(c)) : p.d} min={p.min} max={p.max} open={isOpen(p, c)} onChange={(v) => set(parKey(p, c), v)} />
                </label>
              ))}
            </div>
            {list.length === 0 && <p className="text-[11px] leading-relaxed text-slate-500">No metals yet. Add them in a feed: right-click it.</p>}
            {off.length > 0 && p.k === 'ext' && <p className="mt-2 text-[11px] text-slate-500">Not in the solids: {off.join(', ')}. <button type="button" onClick={() => setEvery(true)} className="underline hover:text-white">Show</button></p>}
            {p.hint && <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{p.hint}</p>}
            {p.k === 'hold' && <div className="mt-2"><AddComponent have={components} all={components} label="+ Hold another component, such as an acid" onAdd={onAdd} /></div>}
          </fieldset>
        )
      }
  const group = (title: string, ks: string[], short = false) => <fieldset className={`${box} flex flex-col gap-2.5`}><legend className="px-1 text-xs font-semibold text-slate-200">{title}</legend>{one.filter((p) => ks.includes(p.k)).map((p) => line(p, 0, [], short))}</fieldset>
  // The main view of a leach tank holds what is decided first; a starting value further down opens the rest
  const MAIN = ['ext', 'tout', 'tau', 'gang'], [more, setMore] = useState(() => tank && open.some((q) => !MAIN.includes(q.p.k)))
  if (!pars.length) return <p className="text-xs leading-relaxed text-slate-500">{UNIT_TYPES[unit.type].hint} It mixes what enters and has nothing to set.</p>
  return (
    <section aria-label="Settings" className="flex flex-col gap-3">
      {!tank && <p className="text-xs leading-relaxed text-slate-500">{UNIT_TYPES[unit.type].hint}</p>}
      {open.length > 0 && (
        <div className="flex items-center gap-2 rounded-md border border-amber-400/60 bg-amber-400/10 px-2.5 py-2 text-xs text-amber-200">
          <span className="flex-1">{open.length === 1 ? 'One setting is' : `${open.length} settings are`} still a starting value, marked in orange.</span>
          <button type="button" onClick={() => onChange({ ...unit, par: { ...unit.par, ...Object.fromEntries(open.map(({ p, c }) => [parKey(p, c), parValue(unit, p, c, c ? components.indexOf(c) : 0)!])) } })} className="shrink-0 rounded border border-amber-300/60 px-2 py-1 font-semibold hover:bg-white/10">Accept them</button>
        </div>
      )}
      {sx && <div className={box}>{line(pars[0])}</div>}
      {tank ? (
        <>
          {design}
          <div className="grid items-start gap-3 [@container(min-width:500px)]:grid-cols-2">{many.filter((p) => p.k === 'ext').map(fields)}{group('Tank', ['tout', 'tau', 'gang'], true)}</div>
          {results}
          <details open={more} onToggle={(e) => setMore(e.currentTarget.open)} className={box}>
            <summary className="cursor-pointer text-xs font-semibold text-slate-200">More settings<span className="font-normal text-slate-500">: hydrogen, reagent used up, residue, density, tank row</span></summary>
            <div className="mt-3 grid items-start gap-3 [@container(min-width:500px)]:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-3">{many.filter((p) => p.k !== 'ext').map(fields)}{group('Tank row', ['nt', 'fill'])}</div>
              <div className="flex min-w-0 flex-col gap-3">{group('Acid and residue', ['hx', 'gs', 'loss'])}{group('Density', ['sg', 'rl'])}</div>
            </div>
            <div className="mt-3"><FromCalc unit={unit} components={components} onApply={(par) => onChange({ ...unit, par: { ...unit.par, ...par } })} /></div>
          </details>
        </>
      ) : many.map(fields)}
      {!tank && one.length > 0 && (
        <div className={`${box} flex flex-col gap-2.5`}>
          {one.filter((p) => !(sx && p.k === 'n')).map((p) => line(p))}
        </div>
      )}
      {!tank && <FromCalc unit={unit} components={components} onApply={(par) => onChange({ ...unit, par: { ...unit.par, ...par } })} />}
    </section>
  )
}

/** Takes a saved calculation of another tool over into the settings. */
function FromCalc({ unit, components, onApply }: { unit: Unit; components: string[]; onApply: (p: Record<string, number>) => void }) {
  const tools = toolsFor(unit).join(','), [list, setList] = useState<SavedCalc[] | null>(null), [pick, setPick] = useState(''), [done, setDone] = useState(''), [err, setErr] = useState('')
  if (!tools) return null
  const load = async () => {
    setErr(''); setDone('')
    const r = await fetch(`/api/hydrocore/calcs?tools=${tools}`).catch(() => null), j = r?.ok ? await r.json().catch(() => null) : null
    if (!j) { setErr('The saved calculations could not be loaded. Try again.'); return }
    setList(j.calcs); setPick(j.calcs[0]?.id ?? '')
  }
  const chosen = list?.find((c) => c.id === pick), res = chosen && fromCalc(chosen, unit, components)
  return (
    <div className={`${box} flex flex-col gap-2 text-xs`}>
      {!list ? <button type="button" onClick={() => { void load() }} className="h-8 rounded-md border border-[#1f2b45] font-semibold text-[#38bdf8] hover:bg-white/5">Take over a saved calculation…</button>
        : list.length === 0 ? <p className="text-slate-400">No saved calculation fits this unit yet. Save one in the {tools === 'ccd' ? 'CCD washing' : tools === 'acid' ? 'Acid consumption' : tools === 'electrowinning' ? 'Electrowinning' : tools === 'precipitation' ? 'Precipitation' : 'SX staging'} tool first.</p>
          : <>
            <select aria-label="Saved calculation" value={pick} onChange={(e) => { setPick(e.target.value); setDone('') }} className="h-8 rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-white">{list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <p className="leading-relaxed text-slate-400">{res?.text}</p>
            {res?.par && <button type="button" onClick={() => { onApply(res.par!); setDone('Taken over.') }} className="h-8 rounded-md bg-[#93D419] font-semibold text-[#0b1220] hover:brightness-110">Use these figures</button>}
          </>}
      {(done || err) && <p role="status" className={err ? 'text-red-300' : 'text-[#93D419]'}>{err || done}</p>}
    </div>
  )
}

const Row = ({ a, b }: { a: string; b: string }) => <div className="flex justify-between gap-3 py-0.5"><span className="text-slate-400">{a}</span><span className="text-right">{b}</span></div>

/** A pH turned into the free acid of this liquor. */
function PhGoal({ acidFor, onSet }: { acidFor: (pH: number) => number | undefined; onSet: (gl: number) => void }) {
  const [pH, setPH] = useState<number | undefined>(), a = pH === undefined ? undefined : acidFor(pH)
  return (
    <div className="flex flex-col gap-1">
      <label className="grid grid-cols-[1fr_84px] items-center gap-3"><span>or the pH to reach</span><Opt label="pH to reach" value={pH} max={7} onChange={(v) => { setPH(v); const g = v === undefined ? undefined : acidFor(v); if (g) onSet(Number(g.toPrecision(3))) }} /></label>
      {a !== undefined && <p className="leading-relaxed text-slate-400">{a > 0 ? `pH ${pH} is about ${Number(a.toPrecision(3))} g/L of free acid in this liquor.` : 'There is no free acid left at this pH: metals take up the alkali. Use Work out from pH in the precipitation tank.'}</p>}
    </div>
  )
}

/** Target for an acid or alkali feed: the free acid of a liquor, from which the flow follows. */
export function FlowGoal({ unit, fs, result, fmt, onGoal, onAdjust }: { unit: Unit; fs: Flowsheet; result: BalanceResult; fmt: Fmt; onGoal: (g: Feed['goal']) => void; onAdjust: (g: NonNullable<Feed['goal']>) => Adjusted }) {
  const [told, setTold] = useState<Adjusted | null>(null), { num, U } = fmt, k = strengthOf(unit.feed, fs.components), list = goalStreams(fs, unit.id, result), acid = acidOf(fs.components)
  const g = unit.feed?.goal, s = list.find((q) => q.id === g?.s) ?? list[0]
  if (!k || !acid || !s) return null
  const gl = g?.gl ?? (k < 0 ? 0.05 : 10), now = result.converged ? freeAcid(result.streams[s.id]?.ph, fs.components) : undefined, set = (v: Partial<NonNullable<Feed['goal']>>) => { setTold(null); onGoal({ s: s.id, gl, ...v }) }
  const ph = result.converged ? result.streams[s.id]?.ph : undefined, nowPH = pHOf(ph, fs.components)
  const mine = told?.changed.find((c) => c.id === unit.id), rest = told?.changed.filter((c) => c.id !== unit.id) ?? [], miss = told?.missed.find((c) => c.id === unit.id), fl = (v: number) => num(U.flowOut(v))
  return (
    <section aria-label="Flow from a target" className={`${box} flex flex-col gap-2.5 text-xs text-slate-300`}>
      <h3 className="font-semibold text-slate-200">Find the flow for me</h3>
      <label className="grid grid-cols-[1fr_84px] items-center gap-3"><span>Free {acid} to reach<span className="text-slate-500">, g/L</span></span><Opt label="Free acid to reach" value={g?.gl} start={gl} max={2000} onChange={(v) => set({ gl: v ?? (k < 0 ? 0.05 : 10) })} /></label>
      {nowPH !== undefined && <PhGoal key={s.id} acidFor={(v) => acidAt(ph, fs.components, v)} onSet={(v) => set({ gl: v })} />}
      <label className="grid grid-cols-[1fr_170px] items-center gap-3"><span>In this stream</span><select aria-label="In this stream" value={s.id} onChange={(e) => set({ s: e.target.value })} className="h-8 min-w-0 rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-white">{list.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</select></label>
      <div className="flex items-center gap-3">
        <span className="flex-1 text-slate-400">{now === undefined ? '' : now < -1e-6 ? 'Now: alkali left over' : `Now: ${now < 0.001 ? '0' : num(now)} g/L`}{now !== undefined && nowPH !== undefined ? `, about pH ${nowPH.toFixed(1)}` : ''}</span>
        <button type="button" disabled={!result.converged} onClick={() => setTold(onAdjust({ s: s.id, gl }))} className="h-8 rounded-md bg-[#93D419] px-3 font-bold text-[#0b1220] hover:brightness-110 disabled:opacity-40">Set the flow</button>
      </div>
      {told && <p role="status" className={`leading-relaxed ${miss ? 'text-amber-200' : 'text-slate-300'}`}>{miss ? miss.text : mine ? `Changed from ${fl(mine.from)} to ${fl(mine.to)} ${U.flowUnit}.` : 'The flow is right as it is.'}{rest.length > 0 && ` To keep their own targets, these changed too: ${rest.map((c) => c.name).join(', ')}.`}</p>}
      {g && <button type="button" onClick={() => { setTold(null); onGoal(undefined) }} className="self-start text-slate-400 underline hover:text-white">Forget the target</button>}
    </section>
  )
}

/** What is still to do, then what to look at; each line leads to its unit. */
export function Checks({ list, full, onOpen, onOutputs, onAdjust }: { list: Check[]; full: boolean; onOpen: (unit: string) => void; onOutputs: (unit: string) => void; onAdjust: () => void }) {
  const off = list.filter((c) => c.adjust).length
  if (!list.length) return <p className="text-sm text-slate-400">Nothing to do. Everything is connected and the balance closes.</p>
  return (
    <div className="flex flex-col gap-4 text-[13px]">
      {([['check', 'Look at these', 'text-amber-200'], ['todo', 'Still to do', 'text-slate-200']] as const).map(([kind, title, tone]) => {
        const part = list.filter((c) => c.kind === kind)
        return part.length > 0 && (
          <section key={kind} aria-label={title}>
            <div className="mb-1 flex items-center gap-3"><h3 className="text-xs font-bold text-slate-400">{title}</h3>{kind === 'check' && off > 0 && <button type="button" onClick={onAdjust} title="Finds the flows that meet the targets of the acid and alkali feeds" className="h-7 rounded bg-[#93D419] px-2.5 text-xs font-bold text-[#0b1220] hover:brightness-110">{off === 1 ? 'Adjust the flow' : 'Adjust all'}</button>}</div>
            <ul className="flex flex-col">
              {part.map((c, i) => (
                <li key={i} className="flex min-h-8 items-center gap-3 rounded-md px-2 hover:bg-white/5">
                  {c.unit ? <button type="button" onClick={() => onOpen(c.unit!)} className={`py-1.5 text-left ${tone} hover:underline`}>{c.text}</button> : <span className={`py-1.5 ${tone}`}>{c.text}</span>}
                  {c.open && !full && <button type="button" onClick={() => onOutputs(c.unit!)} title="Adds a product to each outlet that goes nowhere" className="h-7 shrink-0 rounded border border-[#1f2b45] px-2 text-xs font-semibold text-[#38bdf8] hover:bg-white/5">Add products</button>}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** Solvent extraction at a glance: O/A, loading and what is left. */
function SxSummary({ unit, sx, components, num }: { unit: Unit; sx: NonNullable<NonNullable<BalanceResult['units']>[string]['sx']>; components: string[]; num: (v: number) => string }) {
  const load = unit.type === 'sx_extract', acid = acidOf(components), ai = acid ? components.indexOf(acid) : -1, m = components.map((c, i) => ({ c, i })).filter(({ c, i }) => isMetal(c) && !isAcid(c) && (sx.aqIn[i] > 0 || sx.orgIn[i] > 0))
  const total = m.reduce((a, { i }) => a + sx.orgOut[i], 0), g = (v: number) => (v !== 0 && Math.abs(v) < 0.001 ? '< 0.001' : num(v))
  const big = [['O/A', num(sx.oa)], [load ? 'Metal on organic' : 'Metal left on organic', `${g(total)} g/L`], ...(ai >= 0 ? [[`${acid} in aqueous out`, `${g(sx.aqOut[ai])} g/L`]] : [])]
  return (
    <section aria-label="SX results" className="rounded-lg bg-[#111c33] p-3 text-xs">
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${big.length}, 1fr)` }}>{big.map(([a, b]) => <div key={a}><div className="text-[11px] leading-tight text-slate-400">{a}</div><div className="mt-0.5 font-mono text-[15px] font-bold text-white">{b}</div></div>)}</div>
      <table className="mt-3 w-full font-mono">
        <thead><tr className="font-sans text-[11px] text-slate-400"><th className="pb-1 text-left font-semibold">g/L</th><th className="pb-1 text-right font-semibold">{load ? 'Aqueous in' : 'Organic in'}</th><th className="pb-1 text-right font-semibold">{load ? 'Raffinate' : 'Organic out'}</th><th className="pb-1 text-right font-semibold">{load ? 'Organic' : 'Aqueous out'}</th><th className="pb-1 text-right font-semibold">{sx.n > 1 ? `In ${sx.n} stages` : 'Moved'}</th></tr></thead>
        <tbody>{m.map(({ c, i }) => { const a = load ? sx.aqIn[i] : sx.orgIn[i], b = load ? sx.aqOut[i] : sx.orgOut[i]; return <tr key={c} className="border-t border-[#1f2b45]"><td className="py-1 font-sans text-slate-300">{c}</td><td className="py-1 text-right text-slate-200">{g(a)}</td><td className="py-1 text-right text-slate-200">{g(b)}</td><td className="py-1 text-right text-slate-200">{g(load ? sx.orgOut[i] : sx.aqOut[i])}</td><td className="py-1 text-right font-bold text-white">{a > 0 ? `${Math.floor((1 - b / a) * 1e4) / 100}%` : '–'}</td></tr> })}</tbody>
      </table>
    </section>
  )
}

/** Heat, power, acid and make-up of a unit. */
export function UnitResults({ unit, result, components, fmt, fs }: { unit: Unit; result: BalanceResult; components: string[]; fmt: Fmt; fs?: Flowsheet }) {
  const i = result.units?.[unit.id], { num, U } = fmt
  if (!i || !result.converged) return null
  const small = (v: number) => Math.abs(v) < 1e-6
  const rows: [string, string][] = []
  const s = fs?.streams.find((q) => q.from?.unit === unit.id), ph = s && result.streams[s.id]?.ph
  if (i.leach && fs && isLeachTank(unit)) {
    const l = i.leach, dens = { ...DENS, ...(fs.dens ?? {}) }, rho = rhoOf(fs, unit), pct = solidsAs(l, 'pct', rho), ls = solidsAs(l, 'ls', rho), acid = acidOf(components), ion = leachIon(components), get = (k: 'ion' | 'acid') => aimNow(k, l, components, 'gl', rho)
    if (pct !== undefined && ls !== undefined) rows.push(['Solids at the start', `${num(pct)} %, L/S ${num(ls)}`])
    if (ph) { const p = pulp(ph, dens); rows.push(['Slurry out', `${num(U.flowOut(p.vol))} ${U.flowUnit}, SG ${d2(p.sg)}`], ['Solids in the slurry', `${num(solidsPct(ph, dens))} %`]) }
    const free = get('acid'), tot = ion ? get('ion') : undefined, pH = ph && pHOf(ph, components)
    if (acid && free !== undefined) rows.push([`Free ${acid}`, `${num(free)} g/L${pH !== undefined ? `, about pH ${pH.toFixed(1)}` : ''}`])
    if (ion && tot !== undefined) rows.push([`Total ${ion}`, `${num(tot)} g/L${ion === 'Cl' ? `, ${num(tot / 35.45)} mol/L` : ''}`])
    if (l.out.aq > 0) components.forEach((c, k) => { if (isMetal(c) && l.out.m[k] > 0) rows.push([`${c} in the liquor`, `${num(l.out.m[k] / l.out.aq)} g/L`]) })
  }
  if (i.duty !== undefined) rows.push([i.duty >= 0 ? 'Heat to add' : 'Heat to remove', `${num(Math.abs(i.duty))} kW`])
  if (i.power) rows.push([i.power > 0 ? 'Electric power' : 'Electricity made', `${num(Math.abs(i.power))} kW`])
  i.more?.forEach(([a, v, m]) => rows.push([a, `${num(v)} ${m}`]))
  components.forEach((c) => { const u = i.used[c] ?? 0; if (!small(u)) rows.push([u > 0 ? `${c} used` : isAnion(c) && acidOf(components) ? `${c} left by the ${acidOf(components)}` : `${c} formed`, `${num(U.massOut(Math.abs(u)))} ${U.massUnit}`]) })
  if (i.h2) rows.push(['Hydrogen formed', `${num((i.h2 / 2.016) * 22.414)} Nm³/h`])
  if (i.held?.sol) rows.push(['Solids that stay', `${num(i.held.sol / 1000)} t/h`])
  if (i.makeup) {
    for (const [k, v] of [['liquor', i.makeup.aq], ['organic', i.makeup.org]] as const) if (!small(v)) rows.push([v > 0 ? `Make-up ${k}` : `Bled ${k}`, `${num(U.flowOut(Math.abs(v)))} ${U.flowUnit}`])
    components.forEach((c) => { const v = i.makeup!.m[c] ?? 0; if (!small(v)) rows.push([v > 0 ? `${c} added` : `${c} bled`, `${num(U.massOut(Math.abs(v)))} ${U.massUnit}`]) })
  }
  const table = i.sx && <SxSummary unit={unit} sx={i.sx} components={components} num={num} />
  if (!rows.length) return table ?? null
  const show = (l: typeof rows) => <div className="grid gap-x-8 [@container(min-width:500px)]:grid-cols-2">{l.map(([a, b]) => <Row key={a} a={a} b={b} />)}</div>
  // A leach tank shows what a design is judged by; the rest is one click away
  const main = i.leach && isLeachTank(unit) ? (a: string) => /^(Slurry out|Free |Total |Volume|Heat )| in the liquor$/.test(a) : () => true, rest = rows.filter(([a]) => !main(a))
  return <>{table}<div aria-label="Results" className="rounded-lg bg-[#111c33] p-3 font-mono text-xs"><div className="mb-1.5 font-sans text-xs font-semibold text-slate-300">Results</div>{show(rows.filter(([a]) => main(a)))}{rest.length > 0 && <details className="mt-1.5"><summary className="cursor-pointer font-sans text-slate-400 hover:text-white">All results</summary><div className="mt-1.5">{show(rest)}</div></details>}</div></>
}

/** Heat, fuel and electricity of the whole plant, in one line. */
export function Utilities({ t, num }: { t: BalanceResult['phases']; num: Fmt['num'] }) {
  if (!t) return null
  const list = ([['Heat to add', t.heat], ['Fuel', t.fuel], ['Power used', t.power], ['Power made', t.made]] as const).filter(([, v]) => v >= 0.5)
  if (!list.length) return null
  return <div aria-label="Heat and power of the plant" className="flex flex-wrap items-center gap-x-4 pb-1.5 font-mono text-xs text-slate-400">{list.map(([a, v]) => <span key={a}><span className="font-sans">{a}</span> <b className="font-semibold text-slate-200">{num(v)} kW</b></span>)}</div>
}

/** One stream, or the sum of a few, by phase. */
export function StreamPhases({ list, components, dens, fmt, title }: { list: StreamResult[]; components: string[]; dens: typeof DENS; fmt: Fmt; title: string }) {
  const p = list.map((s) => s.ph!).filter(Boolean), { num, U } = fmt, sum = (f: (x: (typeof p)[number]) => number) => p.reduce((a, x) => a + f(x), 0)
  if (!p.length) return null
  const aq = sum((x) => x.aq), org = sum((x) => x.org), sol = sum((x) => x.sol), gas = sum((x) => x.gas), vap = sum((x) => x.vap), one = p.length === 1 ? p[0] : null
  return (
    <div className="rounded-lg bg-[#111c33] p-3 font-mono text-xs">
      <div className="mb-1.5 font-sans text-xs font-semibold text-slate-300">{title}</div>
      {(aq > 0 || (!org && !sol && !gas && !vap)) && <Row a="Aqueous" b={`${num(U.flowOut(aq))} ${U.flowUnit}`} />}
      {org > 0 && <Row a="Organic" b={`${num(U.flowOut(org))} ${U.flowUnit}`} />}
      {sol > 0 && <Row a="Dry solids" b={`${sol < 100 ? `${num(sol)} kg/h` : `${num(sol / 1000)} t/h`}${one && (aq || org) ? ` · ${d1(solidsPct(one, dens))}% w/w` : ''}`} />}
      {sol > 0 && (() => { const V = p.reduce((a, x) => { const q = pulp(x, dens), w = x.sol > 0 && q.solid > 0 ? x.sol / 1000 / q.solid : 0; return { s: a.s + w, v: a.v + q.vol, m: a.m + q.vol * q.sg } }, { s: 0, v: 0, m: 0 }); return <><Row a="Volume of solids" b={`${num(V.s)} m³/h · SG ${num(sol / 1000 / V.s)}`} />{aq + org > 0 && <Row a="Pulp" b={`${num(U.flowOut(V.v))} ${U.flowUnit} · SG ${num(V.m / V.v)}`} />}</> })()}
      {gas > 0 && <Row a="Dry gas" b={`${num(gas)} kg/h`} />}
      {vap > 0 && <Row a="Water vapour" b={`${num(vap)} kg/h`} />}
      {one && <Row a="Temperature" b={`${d1(one.T)} °C`} />}
      {components.map((c, i) => {
        const parts = [aq > 0 && sum((x) => x.m.aq[i]) > 0 ? `${num(sum((x) => x.m.aq[i]) / aq)} g/L` : '', org > 0 && sum((x) => x.m.org[i]) > 0 ? `${num(sum((x) => x.m.org[i]) / org)} g/L org` : '', sol > 0 && sum((x) => x.m.sol[i]) > 0 ? `${num((100 * sum((x) => x.m.sol[i])) / sol)}% of solids` : ''].filter(Boolean)
        const kg = sum((x) => x.m.aq[i] + x.m.org[i] + x.m.sol[i] + x.m.gas[i])
        return <Row key={c} a={c} b={[...parts, `${num(U.massOut(kg))} ${U.massUnit}`].join(' · ')} />
      })}
      {one && <Ions p={one} components={components} num={num} />}
    </div>
  )
}

/** Charge of the followed ions; a gap means an ion that is not in the list. */
function Ions({ p, components, num }: { p: NonNullable<StreamResult['ph']>; components: string[]; num: Fmt['num'] }) {
  const q = ionBalance(p, components)
  if (!q || q.plus + q.minus < 1e-6) return null
  const gap = q.plus - q.minus, ok = Math.abs(gap) <= 0.02 * Math.max(q.plus, q.minus)
  return (
    <div className="mt-1.5 border-t border-[#1f2b45] pt-1.5">
      <Row a="Ion balance" b={`+${num(q.plus)} / −${num(q.minus)} eq/L`} />
      {!ok && <p className="font-sans text-[11px] leading-snug text-amber-300">{num(Math.abs(gap))} eq/L of {gap > 0 ? 'anions' : 'cations, such as Na or gangue metals,'} is not in the list of components, or a figure is off.</p>}
    </div>
  )
}

const PICK: [string, string[]][] = [
  ['Metals', ['Cu', 'Ni', 'Co', 'Mn', 'Li', 'Zn', 'Fe', 'Al', 'Ag', 'Au', 'Mg', 'Ca', 'Nd', 'Pr', 'Dy', 'Tb', 'La', 'Ce']],
  ['Acids and reagents', ['H2SO4', 'HCl', 'HNO3', 'NaOH', 'H2O2', 'NH3', 'Na2CO3', 'NaHS', 'SO2']],
  ['Ions', ['SO4', 'Cl', 'NO3', 'F', 'CO3', 'PO4', 'Na', 'K']],
]
/** Adds a metal, reagent or ion: one the flowsheet has already, a usual one, or any name. */
export function AddComponent({ have, all, onAdd, label = '+ Add metal, reagent or ion' }: { have: string[]; all: string[]; onAdd: (c: string) => void; label?: string }) {
  const [open, setOpen] = useState(false), [txt, setTxt] = useState(''), full = all.length >= MAX_COMPONENTS
  const add = (v: string) => {
    const t = v.trim().slice(0, 24)
    if (!t) return
    // One spelling for each component, however it is typed
    const known = [...all, ...PICK.flatMap(([, l]) => l)], c = known.find((x) => x === t) ?? known.find((x) => x.toLowerCase() === t.toLowerCase()) ?? t
    if (have.includes(c) || (full && !all.includes(c))) return
    onAdd(c); setTxt('')
  }
  const chip = (c: string, own = false) => <button key={c} type="button" disabled={full && !own} onClick={() => add(c)} className={`h-7 rounded-full border px-2.5 text-xs hover:bg-white/5 disabled:opacity-40 ${own ? 'border-[#93D419] text-white' : 'border-[#1f2b45] text-slate-300'}`}>{c}</button>
  const mine = all.filter((c) => !have.includes(c))
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="h-8 w-full rounded-md border border-dashed border-slate-400/60 text-xs font-semibold text-slate-200 hover:bg-white/5">{label}</button>
  return (
    <div role="group" aria-label="Add a component" className="flex flex-col gap-2 rounded-md bg-[#111c33] p-2.5">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(txt) }}>
        <input autoFocus value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Any name, e.g. Ga" aria-label="Component name" className="h-8 min-w-0 flex-1 rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-sm text-white focus:border-[#93D419] focus:outline-none" />
        <button type="submit" className="h-8 rounded-md bg-[#93D419] px-3 text-xs font-bold text-[#0b1220]">Add</button>
        <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-md px-2 text-xs text-slate-400 hover:text-white">Done</button>
      </form>
      {mine.length > 0 && <div><div className="mb-1 text-[11px] text-slate-500">Already in this flowsheet</div><div className="flex flex-wrap gap-1.5">{mine.map((c) => chip(c, true))}</div></div>}
      {PICK.map(([t, l]) => { const rest = l.filter((c) => !all.includes(c)); return rest.length > 0 && <div key={t}><div className="mb-1 text-[11px] text-slate-500">{t}</div><div className="flex flex-wrap gap-1.5">{rest.map((c) => chip(c))}</div></div> })}
      {full && <p className="text-[11px] text-amber-300">A flowsheet follows up to {MAX_COMPONENTS} components. Remove one that you do not need.</p>}
    </div>
  )
}

/** What a solid feed is made of, how it is delivered and how wet it is. */
export function FeedSupply({ unit, dens, num, onMaterial, onFeed, onPar }: { unit: Unit; dens: typeof DENS; num: Fmt['num']; onMaterial: (m: Material) => void; onFeed: (f: Feed) => void; onPar: (k: string, v?: number, feed?: Feed) => void }) {
  const f = unit.feed ?? { flow: 0, conc: {} }, solid = SOLID_FEEDS.includes(unit.equip ?? ''), pack = PACKS[unit.equip ?? ''], size = unit.par?.pack ?? pack?.size
  if (!solid && !pack) return null
  const same = (x: Material) => { const g = Object.entries(f.grade ?? {}).filter(([, v]) => v > 0); return g.length === Object.keys(x.grade).length && g.every(([c, v]) => x.grade[c] === v) }
  const now = MATERIALS.find(same), changed = !now && Object.values(f.grade ?? {}).some((v) => v > 0), groups = Array.from(new Set(MATERIALS.map((x) => x.group)))
  const rate = pack?.unit === 'm³' ? f.flow : ((f.solids ?? 0) + f.flow * dens.aq) * 1000, n = pack ? perDay(rate, size) : 0, moist = f.solids ? moistureOf(f, dens.aq) : unit.par?.moist ?? 0
  const row = (label: React.ReactNode, input: React.ReactNode) => <label className="grid grid-cols-[1fr_96px] items-center gap-3 text-xs text-slate-300"><span>{label}</span>{input}</label>
  return (
    <div className={`${box} flex flex-col gap-2.5`}>
      {solid && (
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-200">Material
          <select value={now?.id ?? ''} onChange={(e) => { const x = MATERIALS.find((q) => q.id === e.target.value); if (x) onMaterial(x) }} className="h-9 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2.5 text-sm font-normal text-white focus:border-[#93D419] focus:outline-none">
            <option value="">{changed ? 'Your own composition' : 'Choose, or enter your own below'}</option>
            {groups.map((g) => <optgroup key={g} label={g}>{MATERIALS.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>)}
          </select>
          {now && <span className="text-[11px] font-normal leading-relaxed text-slate-400">Round starting values. Replace them below with your own analysis.</span>}
        </label>
      )}
      {pack && <>
        {row(<>{pack.many}<span className="text-slate-500"> used in 24 h</span></>, <Opt label={`${pack.many} used in 24 h`} value={n > 0 ? r6(n) : undefined} start={0} onChange={(v) => onFeed(withPacks(f.solids || pack.unit === 'm³' ? f : withMoisture({ ...f, solids: 1 }, moist, dens.aq), v ?? 0, size, pack.unit, dens.aq))} />)}
        {row(<>One {pack.one}<span className="text-slate-500">, {pack.unit}{solid && ' as weighed'}</span></>, <Opt label={`Size of one ${pack.one}`} value={unit.par?.pack} start={pack.size} min={0.001} onChange={(v) => onPar('pack', v, n > 0 ? withPacks(f, n, v ?? pack.size, pack.unit, dens.aq) : undefined)} />)}
      </>}
      {solid && row(<>Moisture<span className="text-slate-500">, % of the wet weight</span></>, <Opt label="Moisture %" value={moist > 0 ? r6(moist) : undefined} start={0} max={95} onChange={(v) => { if (!f.solids) onPar('moist', v); else { const g = withMoisture(f, v ?? 0, dens.aq); onFeed(pack ? withPacks(g, n, size, 'kg', dens.aq) : g) } }} />)}
      {solid && rate > 0 && <p className="text-[11px] leading-relaxed text-slate-400">{num(rate)} kg/h as delivered, {num((f.solids ?? 0) * 1000)} kg/h dry.</p>}
    </div>
  )
}

/** How many bags, drums, trucks or tankers a product fills in 24 hours. */
export function ProductPacks({ unit, list, dens, num, onPar }: { unit: Unit; list: StreamResult[]; dens: typeof DENS; num: Fmt['num']; onPar: (k: string, v?: number) => void }) {
  const pack = PACKS[unit.equip ?? '']
  if (!pack) return null
  const size = unit.par?.pack ?? pack.size, sum = (g: (p: NonNullable<StreamResult['ph']>) => number) => list.reduce((t, s) => t + (s.ph ? g(s.ph) : 0), 0)
  const n = perDay(pack.unit === 'm³' ? sum((p) => p.aq + p.org) : sum((p) => p.sol + (p.aq * dens.aq + p.org * dens.org) * 1000), size)
  return (
    <div className={`${box} flex flex-col gap-2.5`}>
      <div className="flex items-baseline justify-between text-xs text-slate-300"><span>{pack.many} filled in 24 h</span><span className="font-mono text-sm font-semibold text-white">{num(n)}</span></div>
      <label className="grid grid-cols-[1fr_96px] items-center gap-3 text-xs text-slate-300"><span>One {pack.one}<span className="text-slate-500">, {pack.unit}</span></span><Opt label={`Size of one ${pack.one}`} value={unit.par?.pack} start={pack.size} min={0.001} onChange={(v) => onPar('pack', v)} /></label>
    </div>
  )
}

/** What a feed brings: liquid and solids, or a gas, with its own metals, reagents and ions. */
export function FeedPhases({ sol, feed: f, equip, components: all, fmt, onChange, onDrop }: { sol: number; feed: Feed; equip?: string; components: string[]; fmt: Fmt; onChange: (f: Feed, add?: string | string[]) => void; onDrop: (c: string) => void }) {
  const gas = equip === 'gas_feed', { U } = fmt, [more, setMore] = useState(Object.values(f.addMass ?? {}).some((v) => v > 0)), [added, setAdded] = useState<string[]>([])
  // Only what this feed brings; the others are one click away
  const components = all.filter((c) => (f.conc[c] ?? 0) > 0 || (f.grade?.[c] ?? 0) > 0 || (f.addMass?.[c] ?? 0) > 0 || added.includes(c))
  const put = (k: 'conc' | 'grade' | 'addMass', c: string, v: number) => { setAdded((l) => (l.includes(c) ? l : [...l, c])); onChange({ ...f, [k]: { ...(f[k] ?? {}), [c]: v } }) }
  const line = (label: string, unit: string, value: number, set: (v: number) => void, start = 0, min = 0, max?: number) => (
    <label key={label} className="grid grid-cols-[1fr_96px] items-center gap-3 text-xs text-slate-300"><span>{label}<span className="text-slate-500">, {unit}</span></span><Opt label={`${label} ${unit}`} value={value === start ? (start === 25 ? undefined : value || undefined) : value} start={start} min={min} max={max} onChange={(v) => set(v ?? start)} /></label>
  )
  const temp = line('Temperature', '°C', f.T ?? 25, (v) => onChange({ ...f, T: v }), 25, -20, 2000)
  const drop = (c: string) => <button key={`${c}x`} type="button" aria-label={`Remove ${c}`} title="Take it out of this feed. When no other feed or tank has it, it also leaves the flowsheet." onClick={() => { setAdded((l) => l.filter((x) => x !== c)); onDrop(c) }} className="h-6 w-6 rounded text-slate-400 hover:bg-white/10 hover:text-red-300">×</button>
  const picker = <AddComponent have={components} all={all} onAdd={(c) => { setAdded((l) => [...l, c]); if (!all.includes(c)) onChange(f, c) }} />
  if (gas) {
    const g = { ...f, gas: f.gas ?? 0, steam: f.steam ?? 0 }
    return (
      <div className={`${box} flex flex-col gap-2.5`}>
        {line('Dry gas', 'kg/h', g.gas, (v) => onChange({ ...g, gas: v }))}
        {line('Steam', 'kg/h', g.steam, (v) => onChange({ ...g, steam: v }))}
        {temp}
        {components.map((c) => <div key={c} className="flex items-center gap-1"><div className="flex-1">{line(`${c} carried`, U.massUnit, r6(U.massOut(f.addMass?.[c] ?? 0)), (v) => put('addMass', c, U.massIn(v)))}</div>{drop(c)}</div>)}
        {picker}
      </div>
    )
  }
  const org = f.liquid === 'org', cols = org ? 'grid-cols-[1fr_84px_24px]' : more ? 'grid-cols-[1fr_64px_64px_64px_24px]' : 'grid-cols-[1fr_78px_78px_24px]'
  return (
    <div className={`${box} flex flex-col gap-2.5`}>
      {equip === 'reagent' || equip === 'feed_tanker' ? (
        <div>
          <div className="mb-1.5 text-[11px] text-slate-500">Usual strengths</div>
          <div className="flex flex-wrap gap-1.5">{REAGENTS.map((q) => { const on = f.conc[q.c] === q.gl; return <button key={q.label} type="button" aria-pressed={on} disabled={!all.includes(q.c) && all.length >= MAX_COMPONENTS} onClick={() => { setAdded([q.c]); onChange({ ...f, liquid: 'aq', conc: { ...Object.fromEntries(all.map((c) => [c, 0])), [q.c]: q.gl } }, all.includes(q.c) ? undefined : q.c) }} className={`h-7 rounded-full border px-2.5 text-xs disabled:opacity-40 ${on ? 'border-[#93D419] text-white' : 'border-[#1f2b45] text-slate-300 hover:bg-white/5'}`}>{q.label}</button> })}
            {(leachIon(all) === 'Cl') && SALTS.map((q) => { const cs = Object.keys(q.set), on = cs.every((c) => f.conc[c] === q.set[c]), extra = cs.filter((c) => !all.includes(c)); return <button key={q.label} type="button" aria-pressed={on} disabled={all.length + extra.length > MAX_COMPONENTS} onClick={() => { setAdded(cs); onChange({ ...f, liquid: 'aq', conc: { ...Object.fromEntries(all.map((c) => [c, 0])), ...q.set } }, extra) }} className={`h-7 rounded-full border px-2.5 text-xs disabled:opacity-40 ${on ? 'border-[#93D419] text-white' : 'border-[#1f2b45] text-slate-300 hover:bg-white/5'}`}>{q.label}</button> })}
          </div>
        </div>
      ) : equip !== 'water' && (
        <div role="group" aria-label="Liquid" className="grid grid-cols-2 gap-1 rounded-md bg-[#111c33] p-1 text-xs font-semibold">
          {([['aq', 'Aqueous'], ['org', 'Organic']] as const).map(([v, t]) => <button key={v} type="button" aria-pressed={org === (v === 'org')} onClick={() => onChange({ ...f, liquid: v })} className={`h-7 rounded ${org === (v === 'org') ? 'bg-[#1a2744] text-white' : 'text-slate-400 hover:text-white'}`}>{t}</button>)}
        </div>
      )}
      {line('Liquid', U.flowUnit, r6(U.flowOut(f.flow)), (v) => onChange({ ...f, flow: U.flowIn(v) }))}
      {!org && line('Dry solids', 't/h', r6(f.solids ?? 0), (v) => onChange({ ...f, solids: v }))}
      {!org && equip !== 'water' && ((f.solids ?? 0) > 0 || SOLID_FEEDS.includes(equip ?? '')) && <>
        <label className="grid grid-cols-[1fr_96px] items-center gap-3 text-xs text-slate-300"><span>SG of the dry solids<span className="text-slate-500">, t/m³</span></span><Opt label="SG of the dry solids" value={f.sg} start={sol} min={0.1} max={25} onChange={(v) => onChange({ ...f, sg: v })} /></label>
        {(f.solids ?? 0) > 0 && (() => { const s = f.solids!, vs = s / (f.sg ?? sol); return <p className="text-[11px] leading-relaxed text-slate-400">Solids {fmt.num(vs)} m³/h{f.flow > 0 && <>, with the liquid {fmt.num(vs + f.flow)} m³/h of pulp</>}.</p> })()}
      </>}
      {temp}
      <div className="flex flex-col gap-2 border-t border-[#1f2b45] pt-2.5">
        <div className="text-xs font-semibold text-slate-200">Metals, reagents and ions</div>
        {components.length === 0 ? <p className="text-[11px] leading-relaxed text-slate-500">{equip === 'water' ? 'Clean water. Add a component if it brings something.' : 'Nothing yet. Add what this feed brings; the balance follows it through the plant.'}</p> : (
          <div className={`grid ${cols} items-center gap-2 text-xs text-slate-300`}>
            <span className="text-[11px] text-slate-500">Component</span><span className="text-right text-[11px] text-slate-500">g/L</span>{!org && <span className="text-right text-[11px] text-slate-500">% of solids</span>}{!org && more && <span className="text-right text-[11px] text-slate-500">+ {U.massUnit}</span>}<span />
            {components.map((c) => [
              <span key={c} className="truncate" title={c}>{c}</span>,
              <Opt key={`${c}g`} label={`${c} g/L`} value={f.conc[c] || undefined} start={0} onChange={(v) => put('conc', c, v ?? 0)} />,
              !org && <Opt key={`${c}s`} label={`${c} % of solids`} value={f.grade?.[c] || undefined} start={0} max={100} onChange={(v) => put('grade', c, v ?? 0)} />,
              !org && more && <Opt key={`${c}m`} label={`${c} added ${U.massUnit}`} value={f.addMass?.[c] ? r6(U.massOut(f.addMass[c])) : undefined} start={0} onChange={(v) => put('addMass', c, U.massIn(v ?? 0))} />,
              drop(c),
            ])}
          </div>
        )}
        {picker}
      </div>
      {!org && f.flow > 0 && components.filter(isAnion).map((a) => <button key={a} type="button" onClick={() => put('conc', a, r6(anionFor(f.conc, components, a)))} className="self-start text-[11px] text-[#38bdf8] hover:underline">Set {a} to balance the metals</button>)}
      {!org && !more && components.length > 0 && <button type="button" onClick={() => setMore(true)} className="self-start text-[11px] text-[#38bdf8] hover:underline">Add a dissolved mass without volume</button>}
    </div>
  )
}

/** All streams, with a column for each phase that is present. */
export function PhaseTable({ only, fs, result, phases, dens, fmt, selected, onSelect, onOpen, nameOf }: {
  only?: string[]; fs: Flowsheet; result: BalanceResult; phases: Record<string, Phase>; dens: typeof DENS; fmt: Fmt; selected?: string
  onSelect: (id: string) => void; onOpen: (e: React.MouseEvent, id: string) => void; nameOf: (id: string) => string | undefined
}) {
  const { num, U } = fmt, ok = result.converged, all = Object.values(result.streams).map((s) => s.ph!), has = { org: all.some((s) => s.org > 0), sol: all.some((s) => s.sol > 0), gas: all.some((s) => s.gas > 0 || s.vap > 0) }
  const v = (x: number, unitless = false) => (!ok ? '—' : x === 0 && !unitless ? '' : num(x)), th = 'whitespace-nowrap px-2 py-1.5 text-right font-semibold'
  return (
    <table className="w-full min-w-[860px] font-mono text-xs">
      <thead><tr className="border-b border-[#1f2b45] text-left text-slate-500">
        <th className="w-8 px-2 py-1.5 font-semibold">#</th><th className="px-2 py-1.5 font-semibold">Stream</th><th className="px-2 py-1.5 font-semibold">From → To</th>
        <th className={th}>Aqueous {U.flowUnit}</th>{has.org && <th className={th}>Organic {U.flowUnit}</th>}{has.sol && <><th className={th}>Solids t/h</th><th className={th}>% solids</th><th className={th} title="Density of the dry solids, t/m³">Solids SG</th><th className={th} title="Liquid and solids together">Pulp {U.flowUnit}</th><th className={th} title="Density of liquid and solids together, t/m³">Pulp SG</th></>}{has.gas && <th className={th}>Gas, steam kg/h</th>}<th className={th}>°C</th>
        {fs.components.map((c) => <th key={c} className={th}>{c} g/L · {U.massUnit}</th>)}
      </tr></thead>
      <tbody>
        {fs.streams.map((s, i) => {
          const r = result.streams[s.id], p = r?.ph
          if (!p || (only && !only.includes(s.id))) return null
          const liq = p.aq + p.org, open = !!s.from && !!result.assumed?.includes(s.from.unit)
          return (
            <tr key={s.id} onClick={() => onSelect(s.id)} onDoubleClick={(e) => onOpen(e, s.id)} onContextMenu={(e) => { e.preventDefault(); onOpen(e, s.id) }} className={`cursor-pointer border-b border-[#1f2b45]/60 ${selected === s.id ? 'bg-[#1a2744]' : 'hover:bg-white/5'}`}>
              <td className="px-2 py-1.5 text-slate-400">{i + 1}</td>
              <td className="whitespace-nowrap px-2 py-1.5 text-white"><span title={PHASES[phases[s.id]].label} className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-[-1px]" style={{ background: PHASES[phases[s.id]].css }} />{s.name}{open && <span title="Leaves a unit with a starting value that is not confirmed" className="ml-1.5 text-amber-300">≈</span>}</td>
              <td className="whitespace-nowrap px-2 py-1.5 text-slate-400">{s.from ? nameOf(s.from.unit) : 'outside'} → {s.to ? nameOf(s.to) : 'outside'}</td>
              <td className="px-2 py-1.5 text-right">{v(U.flowOut(p.aq))}</td>{has.org && <td className="px-2 py-1.5 text-right">{v(U.flowOut(p.org))}</td>}
              {has.sol && <><td className="px-2 py-1.5 text-right">{v(p.sol / 1000)}</td><td className="px-2 py-1.5 text-right">{p.sol > 0 ? (ok ? d1(solidsPct(p, dens)) : '—') : ''}</td>{(() => { const q = pulp(p, dens); return [p.sol > 0 ? d2(q.solid) : '', q.vol > 0 ? num(U.flowOut(q.vol)) : '', p.sol > 0 ? d2(q.sg) : ''].map((t, k) => <td key={`q${k}`} className="px-2 py-1.5 text-right">{ok || !t ? t : '—'}</td>) })()}</>}
              {has.gas && <td className="px-2 py-1.5 text-right">{v(p.gas + p.vap)}</td>}
              <td className="px-2 py-1.5 text-right">{ok && (liq || p.sol || p.gas || p.vap) ? d1(p.T) : ''}</td>
              {fs.components.map((c, k) => <td key={c} className="whitespace-nowrap px-2 py-1.5 text-right">{!ok ? '—' : r.mass[c] === 0 ? '' : `${liq > 0 ? num((p.m.aq[k] + p.m.org[k]) / liq) : '–'} · ${num(U.massOut(r.mass[c]))}`}</td>)}
            </tr>
          )
        })}
        <tr className="text-slate-300">
          <td className="px-2 py-1.5 font-semibold" colSpan={3}>In / out of the plant</td>
          <td className="px-2 py-1.5 text-right" colSpan={1 + (has.org ? 1 : 0)}>{ok ? `${num(U.flowOut(result.totals.inFlow))} / ${num(U.flowOut(result.totals.outFlow))}` : '—'}</td>
          {has.sol && <td className="px-2 py-1.5 text-right" colSpan={2} title="Solids that enter / leave. The difference dissolves, stays in a heap, or forms in a unit.">{ok && result.phases ? `${num(result.phases.solids.in / 1000)} / ${num(result.phases.solids.out / 1000)}` : '—'}</td>}
          {has.sol && <><td /><td className="px-2 py-1.5 text-right" title="Liquid and solids that enter / leave. The liquid closes; the volume of solids changes when they dissolve or form.">{ok && result.phases ? `${num(U.flowOut(result.totals.inFlow + result.phases.solids.vin))} / ${num(U.flowOut(result.totals.outFlow + result.phases.solids.vout))}` : '—'}</td><td /></>}
          {has.gas && <td />}<td />
          {fs.components.map((c) => <td key={c} className="whitespace-nowrap px-2 py-1.5 text-right" title="Includes what is used, formed, or stays in a unit">{ok ? `${num(U.massOut(result.totals.inMass[c]))} / ${num(U.massOut(result.totals.outMass[c]))}` : '—'}</td>)}
        </tr>
      </tbody>
    </table>
  )
}

/** Streams that go back upstream, how much they bring, and a quick way to give a loop a tank or a bleed. */
export function Recycles({ list, fs, result, fmt, full, nameOf, onOpen, onTank, onBleed }: {
  list: Stream[]; fs: Flowsheet; result: BalanceResult; fmt: Fmt; full: boolean; nameOf: (id: string) => string | undefined
  onOpen: (e: React.MouseEvent, id: string) => void; onTank: (id: string) => void; onBleed: (id: string) => void
}) {
  const { num, U } = fmt, th = 'whitespace-nowrap px-2 py-1.5 text-right font-semibold', btn = 'h-7 rounded-md border border-[#1f2b45] px-2 font-sans text-xs font-semibold text-slate-200 hover:bg-white/5 disabled:opacity-40'
  if (!list.length) return <p className="text-sm text-slate-400">No recycles. Connect an outlet to a unit further upstream to make one.</p>
  return (
    <>
      <table className="w-full min-w-[860px] font-mono text-xs">
        <thead><tr className="border-b border-[#1f2b45] text-left text-slate-500">
          <th className="w-8 px-2 py-1.5 font-semibold">#</th><th className="px-2 py-1.5 font-semibold">Recycle</th><th className="px-2 py-1.5 font-semibold">From → Back to</th><th className={th}>Liquid {U.flowUnit}</th><th className={th}>Solids t/h</th>
          <th className={th} title="How much of the aqueous, the organic or the solids that enters the unit comes from this recycle">Share of inlet</th>{fs.components.map((c) => <th key={c} className={th} title="Share of this component that enters the unit through the recycle">{c}</th>)}<th className={th}>Add to the loop</th>
        </tr></thead>
        <tbody>
          {list.map((s) => {
            const r = result.streams[s.id], inn = fs.streams.filter((q) => q.to === s.to).flatMap((q) => result.streams[q.id] ?? []), ok = result.converged && !!r?.ph
            const pc = (a: number, b: number) => (!ok ? '—' : b > 0 ? `${d1((100 * a) / b)}%` : ''), dry = ok && r.flow === 0 && r.ph!.sol > 0
            const main = r?.ph && r.ph.org > r.ph.aq ? 'org' as const : 'aq' as const
            const none = ok && r.flow === 0 && r.ph!.sol === 0 && r.ph!.gas + r.ph!.vap === 0
            return (
              <tr key={s.id} className="border-b border-[#1f2b45]/60">
                <td className="px-2 py-1.5 text-slate-400">{fs.streams.indexOf(s) + 1}</td>
                <td className="whitespace-nowrap px-2 py-1.5"><button type="button" onClick={(e) => onOpen(e, s.id)} className="text-white hover:underline">{s.name}</button>{none && <span className="ml-2 font-sans text-amber-300">carries nothing: needs a tank with a held flow</span>}</td>
                <td className="whitespace-nowrap px-2 py-1.5 text-slate-400">{nameOf(s.from!.unit)} → {nameOf(s.to!)}</td>
                <td className="px-2 py-1.5 text-right">{ok ? num(U.flowOut(r.flow)) : '—'}</td><td className="px-2 py-1.5 text-right">{ok ? (r.ph!.sol > 0 ? num(r.ph!.sol / 1000) : '') : '—'}</td>
                <td className="px-2 py-1.5 text-right">{dry ? pc(r.ph!.sol, inn.reduce((a, q) => a + q.ph!.sol, 0)) : pc(r?.ph?.[main] ?? 0, inn.reduce((a, q) => a + q.ph![main], 0))}</td>
                {fs.components.map((c) => <td key={c} className="px-2 py-1.5 text-right">{pc(r?.mass[c] ?? 0, inn.reduce((a, q) => a + q.mass[c], 0))}</td>)}
                <td className="whitespace-nowrap px-2 py-1 text-right"><button type="button" disabled={full} onClick={() => onTank(s.id)} title="Puts a tank in this stream. Then set the flow it holds." className={btn}>Tank</button> <button type="button" disabled={full} onClick={() => onBleed(s.id)} title="Puts a splitter in this stream that takes 5% out. Change the share in its settings." className={btn}>Bleed</button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-500">The percentages show how much of what enters the unit comes back through the recycle. An impurity with a high share builds up in the loop: give it a larger bleed or another way out.</p>
    </>
  )
}

/** Old and new figures side by side, before a project changes its method. */
export function Compare({ streams, components, before, after, fmt, onSwitch, onClose }: { streams: Stream[]; components: string[]; before: BalanceResult; after: BalanceResult; fmt: Fmt; onSwitch: () => void; onClose: () => void }) {
  const { num, U } = fmt, td = 'px-2 py-1.5 text-right'
  const far = (a: number, b: number) => Math.abs(a - b) > 0.005 * Math.max(Math.abs(a), Math.abs(b), 1e-9)
  const pair = (a: number, b: number, key: string) => [<td key={`${key}a`} className={`${td} border-l border-[#1f2b45] text-slate-400`}>{before.converged ? num(a) : '—'}</td>, <td key={`${key}b`} className={`${td} ${far(a, b) ? 'font-bold text-amber-300' : 'text-slate-200'}`}>{after.converged ? num(b) : '—'}</td>]
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onClose])
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-label="Compare the calculation methods" className="flex max-h-[88vh] w-full max-w-5xl flex-col rounded-xl border border-[#2a3a5c] bg-[#0f1a2e] shadow-2xl">
        <div className="border-b border-[#1f2b45] p-5">
          <h2 className="text-base font-bold text-white">Compare before you switch</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">The new method keeps aqueous, organic, solids and gas apart. Settings with the same meaning are taken over; the others start from a marked starting value. Figures that change by more than 0.5% are orange. You can undo the switch with Ctrl+Z.</p>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-5">
          <table className="w-full font-mono text-xs">
            <thead className="sticky top-0 bg-[#0f1a2e]"><tr className="text-slate-300"><th className="py-2 text-left" rowSpan={2}>Stream</th><th className="border-l border-[#1f2b45] px-2 pt-2" colSpan={2}>Liquid {U.flowUnit}</th>{components.map((c) => <th key={c} className="border-l border-[#1f2b45] px-2 pt-2" colSpan={2}>{c} {U.massUnit}</th>)}</tr>
              <tr className="border-b border-[#1f2b45] text-slate-500">{['', ...components].map((c) => [<th key={`${c}o`} className={`${td} border-l border-[#1f2b45]`}>now</th>, <th key={`${c}n`} className={td}>new</th>])}</tr></thead>
            <tbody>{streams.map((s) => <tr key={s.id} className="border-b border-[#1f2b45]/60"><td className="py-1.5 pr-2 text-slate-200">{s.name}</td>{pair(U.flowOut(before.streams[s.id]?.flow ?? 0), U.flowOut(after.streams[s.id]?.flow ?? 0), 'f')}{components.map((c) => pair(U.massOut(before.streams[s.id]?.mass[c] ?? 0), U.massOut(after.streams[s.id]?.mass[c] ?? 0), c))}</tr>)}</tbody>
          </table>
          {after.warnings.length > 0 && <ul className="my-4 list-disc space-y-1 pl-5 text-xs text-slate-400">{after.warnings.slice(0, 12).map((w) => <li key={w}>{w}</li>)}</ul>}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#1f2b45] p-4 text-sm font-semibold">
          <button type="button" onClick={onClose} className="h-9 rounded-md border border-[#1f2b45] px-4 text-slate-200 hover:bg-white/5">Keep the old method</button>
          <button type="button" onClick={onSwitch} className="h-9 rounded-md bg-[#93D419] px-4 text-[#0b1220] hover:brightness-110">Switch to the new method</button>
        </div>
      </div>
    </div>
  )
}
