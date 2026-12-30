'use client'

// What a leach tank is kept at, in the order it is designed: pulp, then chemistry.
import { useState } from 'react'
import type { BalanceResult, Flowsheet, Unit } from '@/lib/hydrocore/flowsheet'
import { DENS } from '@/lib/hydrocore/balance'
import { SALTS, aimNow, aimStates, feedsFor, h2o2For, heldBy, isNoble, leachIon, rhoOf, silverLimit, type Aim, type AimKind, type Aims, type SolidsAs } from '@/lib/hydrocore/leachDesign'
import { REAGENTS, acidOf } from '@/lib/hydrocore/unitPars'
import { Opt, type Fmt } from './parts'

/** A new feed: its name, the equipment and g/L of what it brings. */
export type NewFeed = { name: string; equip: string; set: Record<string, number> }
const pick = 'h-8 min-w-0 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-1.5 text-xs text-white focus:border-[#93D419] focus:outline-none'
const HOLDS: Record<AimKind, string> = { solids: 'solids at the start', ion: 'total chloride or sulfate', acid: 'free acid', ox: 'H2O2' }

export function LeachDesign({ unit, fs, result, fmt, full, onAims, onNew }: { unit: Unit; fs: Flowsheet; result: BalanceResult; fmt: Fmt; full: boolean; onAims: (a: Aims) => void; onNew: (kind: AimKind, feed: NewFeed, aim: Aim) => void }) {
  const { num, U } = fmt, comps = fs.components, acid = acidOf(comps), ion = leachIon(comps), l = result.converged ? result.units?.[unit.id]?.leach : undefined
  const rho = rhoOf(fs, unit) || DENS.aq, states = aimStates(fs, result, unit), [asked, setAs] = useState<SolidsAs>('pct'), as = unit.aims?.solids?.as ?? asked
  const noble = comps.filter((c, i) => isNoble(c) && (!l || l.gone[i] > 0)), need = l ? h2o2For(l, comps) : 0
  const put = (k: AimKind, a: Aim | undefined) => { const { [k]: _, ...rest } = unit.aims ?? {}; onAims(a ? { ...rest, [k]: a } : rest) }
  const news = (k: AimKind): NewFeed[] => {
    const strong = (c?: string) => REAGENTS.filter((r) => r.c === c).map((r) => ({ name: r.label, equip: 'reagent', set: { [r.c]: r.gl } }))
    return k === 'solids' ? [{ name: 'Water', equip: 'water', set: {} }] : k === 'ox' ? strong('H2O2') : k === 'acid' ? strong(acid) : ion === 'Cl' ? [...SALTS.map((s) => ({ name: s.label, equip: 'reagent', set: s.set })), ...strong(acid)] : strong(acid)
  }
  const row = (k: AimKind, label: React.ReactNode, title: string, max: number, note?: React.ReactNode, digits = 6) => {
    const aim = unit.aims?.[k], list = feedsFor(fs, unit, k), now = aimNow(k, l, comps, as, rho), st = states[k], by = fs.units.find((u) => u.id === aim?.by), fresh = news(k)
    // Only a feed that brings nothing but this is taken by itself: water for the solids, a salt for the chloride
    const sole = (q: Unit) => { const g = Object.entries(q.feed!.conc).filter(([, v]) => v > 0).map(([c]) => c); return k === 'solids' ? !g.length : k !== 'ion' || !acid || !g.includes(acid) }
    const free = (q: Unit) => { const h = heldBy(fs, q.id); return !h || (h.u.id === unit.id && h.kind === k) }
    return (
      <div key={k} className="flex flex-col gap-1.5 text-xs text-slate-300">
        <div className="grid grid-cols-[1fr_84px] items-center gap-x-3">
          <span>{label}</span>
          <Opt label={title} value={aim?.v} start={now === undefined ? undefined : Number(now.toPrecision(Math.min(digits, 3)))} max={max} onChange={(v) => put(k, v === undefined ? undefined : { ...(k === 'solids' ? { as } : {}), by: list.some((q) => q.id === aim?.by) ? aim!.by : (list.find((q) => sole(q) && free(q)) ?? { id: '' }).id, ...{ v } })} />
        </div>
        {aim && (
          <label className="grid grid-cols-[72px_1fr] items-center gap-2 text-slate-400"><span>Held by</span>
            <select aria-label={`${title}: held by`} value={by && list.includes(by) ? by.id : ''} onChange={(e) => { const v = e.target.value; if (v.startsWith('new:')) onNew(k, fresh[Number(v.slice(4))], aim); else put(k, { ...aim, by: v }) }} className={`${pick} ${st?.ok ? '' : 'border-amber-400'}`}>
              {!(by && list.includes(by)) && <option value="">Choose a feed</option>}
              {list.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
              {!full && fresh.length > 0 && <optgroup label="Add a feed">{fresh.map((q, i) => <option key={q.name} value={`new:${i}`}>+ {q.name}</option>)}</optgroup>}
            </select>
          </label>
        )}
        {aim && st && (st.ok ? <p role="status" className="text-[11px] leading-snug text-slate-400"><span className="text-[#93D419]">✓</span> {by?.name} runs at {num(U.flowOut(by?.feed?.flow ?? 0))} {U.flowUnit}.</p> : <p role="status" className="text-[11px] leading-snug text-amber-200">{st.text}{st.now !== undefined && ` Now ${num(st.now)}.`}</p>)}
        {note && <p className="text-[11px] leading-snug text-slate-500">{note}</p>}
      </div>
    )
  }
  const cl = l && ion ? aimNow('ion', l, comps, as, rho) : undefined, ag = comps.indexOf('Ag'), agNow = l && ag >= 0 && l.out.aq > 0 ? l.out.m[ag] / l.out.aq : 0, limit = ion === 'Cl' && cl !== undefined ? silverLimit(cl) : undefined
  const box = 'flex flex-col gap-3 rounded-lg border border-[#1f2b45] p-3'
  return (
    <>
      <fieldset className={box}>
        <legend className="px-1 text-xs font-semibold text-slate-200">Pulp</legend>
        {row('solids', <span className="flex items-center gap-2">Solids at the start
          <select aria-label="Solids given as" value={as} onChange={(e) => { const n = e.target.value as SolidsAs, now = aimNow('solids', l, comps, n, rho); setAs(n); if (unit.aims?.solids) put('solids', { ...unit.aims.solids, as: n, v: now === undefined ? unit.aims.solids.v : Number(now.toPrecision(4)) }) }} className="h-7 rounded-md border border-[#1f2b45] bg-[#0b1220] px-1 text-xs text-white"><option value="pct">wt %</option><option value="ls">L/S, m³/t</option><option value="gl">g/L</option></select>
        </span>, 'Solids at the start', as === 'pct' ? 90 : 5000)}
      </fieldset>
      {(ion || acid || noble.length > 0) && (
        <fieldset className={box}>
          <legend className="px-1 text-xs font-semibold text-slate-200">Liquor at the end of the leach</legend>
          {ion && row('ion', <>Total {ion}<span className="text-slate-500">, g/L</span></>, `Total ${ion}`, 700, <>{cl !== undefined && ion === 'Cl' ? `${num((unit.aims?.ion ? unit.aims.ion.v : cl) / 35.45)} mol/L. ` : ''}Free {acid ?? 'acid'} and metal salts together.</>)}
          {acid && row('acid', <>Free {acid}<span className="text-slate-500">, g/L</span></>, `Free ${acid}`, 1000)}
          {noble.length > 0 && row('ox', <>H2O2 fed<span className="text-slate-500">, times the need</span></>, 'H2O2 fed, times the need', 100, need > 0 ? `${noble.join(', ')} as metal need ${num(U.massOut(need))} ${U.massUnit}. Leave empty if they are oxides.` : undefined)}
          {ion === 'Cl' && agNow > 0 && (limit === undefined ? <p className="text-[11px] leading-snug text-slate-500">Silver stays dissolved only with enough chloride; with little it falls out as AgCl. The extraction above does not follow this by itself.</p>
            : <p role="note" className={`text-[11px] leading-snug ${agNow > limit ? 'text-amber-200' : 'text-slate-500'}`}>{agNow > limit ? `Silver at ${num(agNow)} g/L is more than the liquor can hold` : `Silver is at ${num(agNow)} g/L`}: about {num(limit)} g/L at this chloride and 100 °C (AgCl in HCl). Cooler liquor holds less.</p>)}
        </fieldset>
      )}
    </>
  )
}

/** In the panel of a feed whose flow a leach tank sets. */
export function HeldFlow({ fs, feed, onFree, onOpen }: { fs: Flowsheet; feed: Unit; onFree: (unit: string, kind: AimKind) => void; onOpen: (unit: string) => void }) {
  const h = heldBy(fs, feed.id)
  if (!h) return null
  return (
    <section aria-label="Flow is held" className="rounded-lg border border-[#93D419]/50 p-3 text-xs leading-relaxed text-slate-300">
      The flow is set for you: it holds the {HOLDS[h.kind]} in <button type="button" onClick={() => onOpen(h.u.id)} className="font-semibold text-white underline">{h.u.name}</button>.
      <button type="button" onClick={() => onFree(h.u.id, h.kind)} className="mt-2 block text-slate-400 underline hover:text-white">Set the flow by hand</button>
    </section>
  )
}
