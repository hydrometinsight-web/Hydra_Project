'use client'

// The recipe of a leach tank: solids, acid, oxidant and chloride, one line each, with the feed that sets it.
import { useState } from 'react'
import type { BalanceResult, Flowsheet, Unit } from '@/lib/hydrocore/flowsheet'
import { SALTS, aimNow, aimStates, feedsFor, h2o2For, heldBy, isNoble, leachIon, rhoOf, silverLimit, wayOf, type Aim, type AimAs, type AimKind, type Aims } from '@/lib/hydrocore/leachDesign'
import { REAGENTS, acidOf } from '@/lib/hydrocore/unitPars'
import { Opt, type Fmt } from './parts'

/** A new feed: its name, the equipment and g/L of what it brings. */
export type NewFeed = { name: string; equip: string; set: Record<string, number> }
const pick = 'h-8 min-w-0 w-full rounded-md border bg-[#0b1220] px-1.5 text-xs text-white focus:border-[#93D419] focus:outline-none'
const SETS: Record<AimKind, string> = { solids: 'solids at the start', ion: 'chloride or sulfate', acid: 'acid', ox: 'H2O2' }
/** The way a figure is given until the user picks another. */
const FIRST: Record<AimKind, AimAs> = { solids: 'pct', ion: 'gls', acid: 'kgt', ox: 'kgt' }

export function LeachDesign({ unit, fs, result, fmt, full, onAims, onNew }: { unit: Unit; fs: Flowsheet; result: BalanceResult; fmt: Fmt; full: boolean; onAims: (a: Aims) => void; onNew: (kind: AimKind, feed: NewFeed, aim: Aim) => void }) {
  const { num, U } = fmt, comps = fs.components, acid = acidOf(comps), ion = leachIon(comps), l = result.converged ? result.units?.[unit.id]?.leach : undefined
  const rho = rhoOf(fs, unit), states = aimStates(fs, result, unit), [asked, setAsked] = useState<Partial<Record<AimKind, AimAs>>>({})
  const noble = comps.filter((c, i) => isNoble(c) && (!l || l.gone[i] > 0)), oxNeed = l ? h2o2For(l, comps) : 0, t = l ? l.inn.sol / 1000 : 0
  const now = (k: AimKind, as: AimAs) => aimNow(k, l, comps, as, rho)
  const put = (k: AimKind, a: Aim | undefined) => { const { [k]: _, ...rest } = unit.aims ?? {}; onAims(a ? { ...rest, [k]: a } : rest) }
  const news = (k: AimKind): NewFeed[] => {
    const strong = (c?: string) => REAGENTS.filter((r) => r.c === c).map((r) => ({ name: r.label, equip: 'reagent', set: { [r.c]: r.gl } }))
    return k === 'solids' ? [{ name: 'Water', equip: 'water', set: {} }] : k === 'ox' ? strong('H2O2') : k === 'acid' ? strong(acid) : ion === 'Cl' ? SALTS.map((s) => ({ name: s.label, equip: 'reagent', set: s.set })) : []
  }
  const row = (k: AimKind, label: string, ways: [AimAs, string][], fact?: string, warn?: string) => {
    const aim = unit.aims?.[k], as = aim ? wayOf(k, aim) : asked[k] ?? FIRST[k], v = now(k, as), list = feedsFor(fs, unit, k), by = list.find((u) => u.id === aim?.by), st = states[k], fresh = full ? [] : news(k)
    // Taken by itself only when it brings nothing but this: water for the solids, a salt for the chloride
    const sole = (q: Unit) => { const g = Object.entries(q.feed!.conc).filter(([, x]) => x > 0).map(([c]) => c), h = heldBy(fs, q.id); return (!h || (h.u.id === unit.id && h.kind === k)) && (k === 'solids' ? q.equip === 'water' && !g.length : k !== 'ion' || !acid || !g.includes(acid)) }
    const start = (x?: number) => (x === undefined ? undefined : Number(x.toPrecision(3)))
    const choose = (x: string) => {
      if (!x) { put(k, undefined); return }
      const a: Aim = { v: aim?.v ?? start(v) ?? 0, as, by: x }
      if (x.startsWith('new:')) onNew(k, fresh[Number(x.slice(4))], a); else put(k, a)
    }
    const text = st && !st.ok ? st.text : warn, flow = by ? `${num(U.flowOut(by.feed!.flow))} ${U.flowUnit}. ` : ''
    return (
      <div key={k} className="grid grid-cols-[minmax(0,1fr)_76px_minmax(0,1.5fr)] items-center gap-x-2 gap-y-1 text-xs text-slate-300 [@container(min-width:500px)]:grid-cols-[84px_76px_minmax(0,1fr)_minmax(0,1fr)]">
        <span className="font-semibold text-slate-200">{label}</span>
        <Opt label={label} value={aim?.v} start={start(v)} max={5000} onChange={(x) => put(k, x === undefined ? undefined : { v: x, as, by: by?.id ?? list.find(sole)?.id ?? '' })} />
        <select aria-label={`${label}: unit`} value={as} onChange={(e) => { const n = e.target.value as AimAs, x = start(now(k, n)); setAsked((q) => ({ ...q, [k]: n })); if (aim) put(k, { ...aim, as: n, v: x ?? aim.v }) }} className={`${pick} border-[#1f2b45]`}>{ways.map(([w, name]) => <option key={w} value={w}>{name}</option>)}</select>
        <select aria-label={`${label}: set by`} value={by?.id ?? ''} onChange={(e) => choose(e.target.value)} className={`${pick} col-span-2 col-start-2 [@container(min-width:500px)]:col-span-1 [@container(min-width:500px)]:col-start-auto ${aim && !by ? 'border-amber-400' : 'border-[#1f2b45]'} ${aim ? '' : '!text-slate-400'}`}>
          <option value="">{aim ? (by ? 'Do not set it' : 'Choose a feed') : 'Not set'}</option>
          {list.map((q) => <option key={q.id} value={q.id}>by {q.name}</option>)}
          {fresh.length > 0 && <optgroup label="Add a feed">{fresh.map((q, i) => <option key={q.name} value={`new:${i}`}>+ {q.name}</option>)}</optgroup>}
        </select>
        {(text || fact || flow) && <p role={text ? 'status' : undefined} className={`col-span-full text-[11px] leading-snug [@container(min-width:500px)]:col-start-2 ${text ? 'text-amber-200' : 'text-slate-500'}`}>{!text && flow && <b className="font-mono font-semibold text-slate-200">{flow}</b>}{text ?? fact}</p>}
      </div>
    )
  }
  const uses = l && t > 0 ? (l.acid.metals + l.acid.gangue) / t : undefined, free = now('acid', 'gl'), end = now('ion', 'gl'), ox = now('ox', 'need')
  const ag = comps.indexOf('Ag'), agNow = l && ag >= 0 && l.out.aq > 0 ? l.out.m[ag] / l.out.aq : 0, limit = ion === 'Cl' && end !== undefined ? silverLimit(end) : undefined
  return (
    <fieldset aria-label="Recipe" className="flex flex-col gap-3 rounded-lg border border-[#1f2b45] p-3">
      <legend className="px-1 text-xs font-semibold text-slate-200">Recipe</legend>
      {row('solids', 'Solids', [['pct', 'wt % at start'], ['ls', 'L/S, m³/t'], ['gl', 'g/L of liquor']])}
      {acid ? row('acid', acid, [['kgt', 'kg/t of solids'], ['need', '× what is used'], ['gl', 'g/L free at end']],
        uses !== undefined ? `Metals and gangue use ${num(uses)} kg/t${free !== undefined ? `; ${num(free)} g/L is left` : ''}.` : undefined,
        l && l.acid.short > 1e-6 ? `Too little: the metals and gangue use ${num(uses ?? 0)} kg/t.` : undefined)
        : <p className="text-[11px] leading-snug text-slate-500">No acid yet. Add a reagent under Inputs.</p>}
      {(noble.length > 0 || comps.includes('H2O2')) && row('ox', 'H2O2', [['kgt', 'kg/t of solids'], ['need', '× the need']],
        ox !== undefined ? `${num(ox)} times what ${noble.join(', ')} need as metal.` : undefined,
        ox !== undefined && ox < 0.995 ? `Too little if ${noble.join(', ')} ${noble.length > 1 ? 'are' : 'is'} metal: ${num(t > 0 ? oxNeed / t : 0)} kg/t is needed.` : undefined)}
      {(ion === 'Cl' || (ion && unit.aims?.ion)) && row('ion', ion === 'Cl' ? 'Chloride' : ion, [['gls', 'g/L at start'], ['mol', 'mol/L at start'], ['gl', 'g/L at end']],
        end !== undefined ? `${num(end)} g/L at the end, from ${acid ?? 'acid'} and salts together.` : undefined,
        limit !== undefined && agNow > limit ? `Silver at ${num(agNow)} g/L will not stay dissolved: about ${num(limit)} g/L at 100 °C, less when cooler.` : undefined)}
    </fieldset>
  )
}

/** In the panel of a feed whose flow a leach tank sets. */
export function HeldFlow({ fs, feed, onFree, onOpen }: { fs: Flowsheet; feed: Unit; onFree: (unit: string, kind: AimKind) => void; onOpen: (unit: string) => void }) {
  const h = heldBy(fs, feed.id)
  if (!h) return null
  return (
    <section aria-label="Flow is held" className="rounded-lg border border-[#93D419]/50 p-3 text-xs leading-relaxed text-slate-300">
      The flow is set for you, from the {SETS[h.kind]} in <button type="button" onClick={() => onOpen(h.u.id)} className="font-semibold text-white underline">{h.u.name}</button>.
      <button type="button" onClick={() => onFree(h.u.id, h.kind)} className="mt-2 block text-slate-400 underline hover:text-white">Set the flow by hand</button>
    </section>
  )
}
