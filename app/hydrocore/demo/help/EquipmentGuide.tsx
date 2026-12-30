'use client'

import { useEffect, useMemo, useState } from 'react'
import { EQUIPMENT, UNIT_TYPES, solveBalance, type Flowsheet, type Unit } from '@/lib/hydrocore/flowsheet'
import { ENTERS, EQUIP_GUIDE, exampleFlowsheet, exampleOf, exampleOwner, searchGuide } from '@/lib/hydrocore/equipGuide'
import { PHASES, drawStreams, labelSpot, routeStreams, streamPhases, type Box, type Wire } from '@/lib/hydrocore/flowLines'
import { UNIT_ICON_DEFS, unitIcon, unitIconEdges, unitPorts } from '@/lib/hydrocore/unitIcons'
import { parKey, parsOf } from '@/lib/hydrocore/unitPars'
import { openDoc } from '@/lib/hydrocore/tabs'
import { fieldHelp } from '@/lib/hydrocore/fieldHelp'
import { useLang } from './lang'

const K = 0.94, UW = 150, UH = 72, TW = 150
const isTag = (u: Unit) => u.type === 'feed' || u.type === 'product'
const n3 = (v: number) => (v === 0 ? '0' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : Math.abs(v) < 0.001 ? v.toExponential(1) : String(Number(v.toPrecision(3))))
const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + '…' : t)
/** What the flowsheet offers to the guide in the other tab. */
export type EquipHost = { name: string; add: (id: string) => void; whyNot: (id: string) => string }
/** Opens the guide of one piece of equipment in its own tab, the same one each time. When the browser blocks it, it opens over the flowsheet. */
export function openEquipment(id = '') {
  const w = window.open(`/hydrocore/demo/help/equipment${id ? `?e=${encodeURIComponent(id)}` : ''}`, `hc-equip-${window.name || 'guide'}`)
  if (w) w.focus()
  else window.dispatchEvent(new CustomEvent('hc-equip', { detail: id }))
}

type Tr = typeof import('@/lib/hydrocore/equipGuideTr')
/** The Turkish text, loaded when Turkish is chosen; until then and in English, null. */
function useTr(): Tr | null {
  const lang = useLang(), [tr, setTr] = useState<Tr | null>(null)
  useEffect(() => { let on = true; if (lang === 'tr') import('@/lib/hydrocore/equipGuideTr').then((m) => { if (on) setTr(m) }, () => {}); return () => { on = false } }, [lang])
  return lang === 'tr' ? tr : null
}

/** The example as a small drawing, with numbered streams. */
function Mini({ fs, main }: { fs: Flowsheet; main: string }) {
  const v = useMemo(() => {
    const phases = streamPhases(fs), at = Object.fromEntries(fs.units.map((u) => [u.id, u])), on = (u: Unit, p: readonly [number, number, string?]) => ({ x: Math.round(u.x + UW / 2 + (p[0] - 80) * K), y: Math.round(u.y + UH / 2 + (p[1] - 68) * K) })
    const boxes: Box[] = fs.units.flatMap((u): Box[] => { if (isTag(u)) return [{ id: u.id, x0: u.x, x1: u.x + TW, y0: u.y + 18, y1: u.y + 54 }]; const e = unitIconEdges(u.type, u.equip) ?? [20, 140]; return [{ id: u.id, x0: on(u, [e[0], 0]).x, x1: on(u, [e[1], 0]).x, y0: u.y - 26, y1: u.y + UH + 40 }] })
    const wires = fs.streams.map((s): Wire => {
      const a = at[s.from!.unit], b = at[s.to!], out = isTag(a) ? undefined : unitPorts(a.type, a.equip)?.out[s.from!.port], ins = isTag(b) ? undefined : unitPorts(b.type, b.equip)?.in, ph = phases[s.id][0]
      const p = isTag(a) ? { x: a.x + TW, y: a.y + 36 } : out ? on(a, out) : { x: a.x + UW, y: a.y + 36 }, inn = ins?.find((q) => q[2]?.includes(ph)) ?? ins?.[0], q = isTag(b) ? { x: b.x, y: b.y + 36 } : inn ? on(b, inn) : { x: b.x, y: b.y + 36 }
      return { id: s.id, a: p, b: q, from: a.id, to: b.id, inlet: `${b.id}:${q.x},${q.y}` }
    })
    const paths = routeStreams(wires, boxes), all = Object.values(paths), xs = [...fs.units.flatMap((u) => [u.x, u.x + UW]), ...all.flat().map((p) => p.x)], ys = [...fs.units.flatMap((u) => [u.y + (isTag(u) ? 10 : -30), u.y + (isTag(u) ? 60 : UH + 44)]), ...all.flat().map((p) => p.y)]
    return { phases, d: drawStreams(paths), spots: Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, labelSpot(p, all)])), box: [Math.min(...xs) - 12, Math.min(...ys) - 8, Math.max(...xs) - Math.min(...xs) + 24, Math.max(...ys) - Math.min(...ys) + 16] }
  }, [fs])
  return (
    <svg data-example viewBox={v.box.join(' ')} role="img" aria-label={`Example: ${fs.streams.map((s, i) => `${i + 1} ${s.name}`).join(', ')}`} className="block w-full rounded-lg bg-[#0b1220] p-1" style={{ maxHeight: 300 }}>
      <defs dangerouslySetInnerHTML={{ __html: UNIT_ICON_DEFS }} />
      <defs>{Object.entries(PHASES).map(([p, q]) => <marker key={p} id={`eg-${p}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" style={{ fill: q.css }} /></marker>)}</defs>
      {fs.streams.map((s) => <path key={s.id} d={v.d[s.id]} fill="none" strokeWidth="2.2" style={{ stroke: PHASES[v.phases[s.id]].css }} strokeDasharray={v.phases[s.id] === 'gas' ? '7 4' : undefined} markerEnd={`url(#eg-${v.phases[s.id]})`} />)}
      {fs.units.map((u) => isTag(u) ? (
        <g key={u.id}><path d={`M${u.x} ${u.y + 18}H${u.x + TW - 14}L${u.x + TW} ${u.y + 36}L${u.x + TW - 14} ${u.y + 54}H${u.x}z`} fill="#111c33" strokeWidth="1.5" style={{ stroke: `var(--io-${u.type})` }} /><text x={u.x + 9} y={u.y + 40.5} fontSize="12.5" fontWeight="600" fill="#fff">{cut(u.name, 18)}</text></g>
      ) : (
        <g key={u.id}>{u.id === main && <rect x={u.x - 2} y={u.y - 30} width={UW + 4} height={UH + 70} rx="10" fill="#93D419" fillOpacity="0.08" stroke="#93D419" strokeDasharray="5 4" />}<g transform={`translate(${u.x + UW / 2 - 80 * K} ${u.y + UH / 2 - 68 * K}) scale(${K})`} dangerouslySetInnerHTML={{ __html: unitIcon(u.type, u.equip) ?? '' }} /><text x={u.x + UW / 2} y={u.y + UH + 30} textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">{cut(u.name, 20)}</text></g>
      ))}
      {fs.streams.map((s, i) => { const p = v.spots[s.id]; return <g key={s.id}><rect x={p.x + 8} y={p.y - 9} width="18" height="18" rx="9" fill="#0b1220" strokeWidth="1.5" style={{ stroke: PHASES[v.phases[s.id]].css }} /><text x={p.x + 17} y={p.y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{i + 1}</text></g> })}
    </svg>
  )
}

/** Streams of the example: flows, and each component in g/L or % of the solids. */
function Streams({ fs, unit }: { fs: Flowsheet; unit: string }) {
  const r = useMemo(() => solveBalance(fs), [fs]), info = r.units?.[unit], extra = [...(info?.duty && Math.abs(info.duty) >= 1 ? [`${info.duty > 0 ? 'Heat to add' : 'Heat to take away'}: ${n3(Math.abs(info.duty))} kW.`] : []), ...(info?.power ? [`${info.power > 0 ? 'Power' : 'Electricity made'}: ${n3(Math.abs(info.power))} kW.`] : []), ...(info?.more ?? []).map(([a, v, m]) => `${a}: ${n3(v)} ${m}.`)], ph = fs.streams.map((s) => r.streams[s.id].ph!), th = 'px-2 py-1 text-right font-semibold', td = 'whitespace-nowrap px-2 py-1 text-right'
  const cols = ([['Aqueous m³/h', (p) => p.aq], ['Organic m³/h', (p) => p.org], ['Solids kg/h', (p) => p.sol], ['Gas kg/h', (p) => p.gas + p.vap]] as [string, (p: (typeof ph)[number]) => number][]).filter(([, f]) => ph.some((p) => f(p) > 1e-9)), comps = fs.components.map((c, i) => ({ c, i })).filter(({ i }) => ph.some((p) => p.m.aq[i] + p.m.org[i] + p.m.sol[i] > 1e-9))
  return (
    <div className="overflow-x-auto">{extra.length > 0 && <p className="mb-1.5">{extra.join(' ')}</p>}<table className="w-full font-mono text-[11.5px]">
      <thead><tr className="text-slate-400"><th className="px-2 py-1 text-left font-sans font-semibold">Stream</th>{cols.map(([t]) => <th key={t} className={th}>{t}</th>)}{comps.map(({ c }) => <th key={c} className={th}>{c}</th>)}</tr></thead>
      <tbody>{fs.streams.map((s, k) => { const p = ph[k], liq = p.aq + p.org; return (
        <tr key={s.id} className="border-t border-[#1f2b45] text-slate-200"><td className="whitespace-nowrap px-2 py-1 font-sans">{k + 1}. {s.name}</td>{cols.map(([t, f]) => <td key={t} className={td}>{f(p) > 1e-9 ? n3(f(p)) : ''}</td>)}
          {comps.map(({ c, i }) => { const l = p.m.aq[i] + p.m.org[i], t = [...(l > 1e-9 && liq > 0 ? [`${n3(l / liq)} g/L`] : []), ...(p.m.sol[i] > 1e-9 && p.sol > 0 ? [`${n3((100 * p.m.sol[i]) / p.sol)}%`] : [])]; return <td key={c} className={td}>{t.join(' · ')}</td> })}</tr>) })}</tbody>
    </table></div>
  )
}

/** Settings of the unit with the figures of the example. */
function Settings({ unit, components, none }: { unit: Unit; components: string[]; none: string }) {
  const rows = parsOf(unit).flatMap((p) => {
    const v = p.per ? components.flatMap((c) => { const x = unit.par?.[parKey(p, c)]; return x ? [`${c} ${n3(x)}`] : [] }).join(', ') : unit.par?.[p.k] === undefined ? '' : n3(unit.par[p.k])
    return v ? [{ k: p.k, label: p.label, v: `${v}${p.unit === 'flow' ? ' m³/h' : p.unit ? ` ${p.unit}` : ''}`, hint: p.hint }] : []
  })
  if (!rows.length) return <p className="text-slate-400">{none}</p>
  return <dl className="flex flex-col gap-2">{rows.map((r) => <div key={r.k} className="grid gap-x-4 sm:grid-cols-[1fr_auto]"><dt className="text-slate-200">{r.label}{r.hint && <span className="block text-xs text-slate-400">{r.hint}</span>}</dt><dd className="font-mono text-[13px] font-semibold text-white">{r.v}</dd></div>)}</dl>
}

const btn = 'h-9 rounded-md px-3.5 text-[13px] font-semibold disabled:opacity-50'
/** Search, list and page of each piece of equipment. onAdd: puts the example in the open flowsheet; it says why not when that is not possible. */
export default function EquipmentGuide({ start = '', compact, onAdd, whyNot }: { start?: string; compact?: boolean; onAdd?: (id: string) => void; whyNot?: (id: string) => string }) {
  const [q, setQ] = useState(''), [id, setId] = useState(start), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const tr = useTr(), lang = useLang(), t = (en: string, x: string) => (tr ? x : en)
  const found = useMemo(() => { const a = searchGuide(q); if (!tr || !q.trim()) return a; const ids = tr.searchTr(q); return [...a, ...EQUIPMENT.filter((e) => ids.includes(e.id) && !a.includes(e))] }, [q, tr]), eq = EQUIPMENT.find((e) => e.id === id), own = eq && exampleOwner(eq.id), fs = useMemo(() => (own ? exampleFlowsheet(own) : null), [own])
  const pick = (x: string) => { setId(x); setErr('') }
  async function open() {
    if (!eq || !fs || !own) return
    setBusy(true); setErr('')
    const label = EQUIPMENT.find((e) => e.id === own)!.label, r = await fetch('/api/hydrocore/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `Example: ${label}`, data: fs }) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}
    setBusy(false)
    if (r?.ok && j.id) openDoc('p', j.id)
    else setErr(j.error || 'Could not open the example. Check your connection and try again.')
  }
  const main = fs && eq ? fs.units.find((u) => u.equip === eq.id) ?? fs.units.find((u) => u.equip === own) : undefined, why = eq && whyNot ? whyNot(eq.id) : ''
  const h = 'mb-1.5 text-sm font-bold text-white'
  const list = (
    <div className={compact ? '' : 'flex min-h-0 flex-col border-b border-[#1f2b45] md:w-[270px] md:shrink-0 md:border-b-0 md:border-r'}>
      <div className={compact ? 'mb-2' : 'p-3'}><input value={q} onChange={(e) => { setQ(e.target.value); if (compact) setId('') }} autoFocus={!compact && !start} type="search" aria-label={t('Search the equipment guide', 'Ekipman kılavuzunda ara')} placeholder={t('Search: filter, gypsum, organic…', 'Ara: filtre, jips, organik…')} className="h-10 w-full rounded-md border border-[#1f2b45] bg-[#111c33] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none" /></div>
      <ul aria-label="Equipment" className={`flex flex-col overflow-y-auto ${compact ? 'max-h-60 rounded-md border border-[#1f2b45] p-1' : 'max-h-44 px-2 pb-3 md:max-h-none md:flex-1'}`}>
        {found.map((e, i) => (
          <li key={e.id}>
            {!q.trim() && (i === 0 || found[i - 1].category !== e.category) && <div className="px-2 pb-1 pt-3 text-xs font-bold text-slate-400">{e.category}</div>}
            <button type="button" aria-current={e.id === id ? 'true' : undefined} onClick={() => pick(e.id)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-[13px] ${e.id === id ? 'bg-[#1a2744] font-semibold text-white' : 'text-slate-300 hover:bg-white/5'}`}><svg aria-hidden="true" viewBox="0 0 160 126" className="h-7 w-9 shrink-0" dangerouslySetInnerHTML={{ __html: unitIcon(e.type, e.id) ?? '' }} />{e.label}</button>
          </li>
        ))}
        {!found.length && <li className="px-2 py-3 text-[13px] text-slate-400">{t('Nothing found. Try the metal, the product or what the unit does.', 'Sonuç yok. Metali, ürünü veya ünitenin ne yaptığını dene.')}</li>}
      </ul>
    </div>
  )
  return (
    <div className={compact ? 'flex flex-col gap-4' : 'flex min-h-0 flex-1 flex-col md:flex-row'}>
      {list}
      {eq && fs && main ? (
        <article key={eq.id} aria-label={eq.label} className={`flex flex-col gap-5 text-[13.5px] leading-relaxed text-slate-300 ${compact ? '' : 'min-h-0 min-w-0 flex-1 overflow-y-auto p-5'}`}>
          <header className="flex items-center gap-4"><svg aria-hidden="true" viewBox="0 0 160 126" className="h-16 w-20 shrink-0" dangerouslySetInnerHTML={{ __html: unitIcon(eq.type, eq.id) ?? '' }} /><div><h3 className="text-lg font-bold text-white">{eq.label}</h3><p>{tr?.GUIDE_TR[eq.id]?.use ?? EQUIP_GUIDE[eq.id].use}</p></div></header>
          <section><h4 className={h}>{t('Connect', 'Bağlantı')}</h4><p><b className="text-slate-200">{t('In:', 'Giren:')}</b> {tr?.ENTERS_TR[eq.type] ?? ENTERS[eq.type]}</p>{UNIT_TYPES[eq.type].outlets.length > 0 && <p><b className="text-slate-200">{t('Out:', 'Çıkan:')}</b> {UNIT_TYPES[eq.type].outlets.join(', ')}.</p>}</section>
          <section><h4 className={h}>{t('Ready example', 'Hazır örnek')}</h4><p className="mb-2">{(own && tr?.GUIDE_TR[own]?.shows) || exampleOf(eq.id).shows}</p><Mini fs={fs} main={main.id} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onAdd && !why && <button type="button" onClick={() => onAdd(eq.id)} className={`${btn} bg-[#93D419] text-[#0b1220] hover:brightness-110`}>{t('Add to my flowsheet', 'Akım şemama ekle')}</button>}
              <button type="button" disabled={busy} onClick={() => { void open() }} className={`${btn} ${onAdd && !why ? 'border border-[#1f2b45] text-slate-200 hover:bg-white/5' : 'bg-[#93D419] text-[#0b1220] hover:brightness-110'}`}>{busy ? t('Opening…', 'Açılıyor…') : t('Open as a new project', 'Yeni proje olarak aç')}</button>
              {onAdd && why && <span className="text-xs text-slate-400">{why}</span>}
            </div>
            {err && <p role="alert" className="mt-2 text-red-300">{err}</p>}
          </section>
          {fieldHelp(eq, lang).length > 0 && (
            <section aria-label={t('What each input means', 'Girdiler ne anlama geliyor')}><h4 className={h}>{t('What each input means', 'Girdiler ne anlama geliyor')}</h4>
              <dl className="divide-y divide-[#1f2b45] rounded-lg border border-[#1f2b45]">{fieldHelp(eq, lang).map((x) => (
                <div key={x.k} className="px-3.5 py-3"><dt lang="en" className="font-semibold text-white">{x.label}</dt><dd className="mt-0.5"><p className="text-slate-200">{x.s}</p><p className="mt-1">{x.d}</p>{x.ex && <p className="mt-1.5 border-l-2 border-[#93D419] pl-2.5"><b className="font-semibold text-slate-200">{t('Example:', 'Örnek:')}</b> {x.ex}</p>}</dd></div>
              ))}</dl>
            </section>
          )}
          {!isTag(main) && <section><h4 className={h}>{t('Settings in the example', 'Örnekteki ayarlar')}</h4><Settings none={t('Nothing. It has no settings.', 'Yok. Bu ünitenin ayarı bulunmuyor.')} unit={main} components={fs.components} /></section>}
          <section><h4 className={h}>{t('What comes out', 'Çıkan sonuç')}</h4><Streams fs={fs} unit={main.id} /></section>
          <section className="rounded-lg bg-[#111c33] p-3.5"><h4 className={h}>{t('Good to know', 'Bilmekte fayda var')}</h4><p>{tr?.GUIDE_TR[eq.id]?.tip ?? EQUIP_GUIDE[eq.id].tip}</p></section>
          <p className="text-xs text-slate-400">{t('The figures show how the unit works. They are not design values.', 'Rakamlar ünitenin nasıl çalıştığını gösterir. Tasarım değeri değildir.')}</p>
        </article>
      ) : !compact && <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-400">{t('Pick a piece of equipment, or search by what it does.', 'Bir ekipman seç ya da ne yaptığını yazarak ara.')}</div>}
    </div>
  )
}
