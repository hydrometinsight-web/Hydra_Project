'use client'

import { useDeferredValue, useMemo, useState } from 'react'
import { useCalc, useSaved } from '../../calc/store'
import { BASES_, CLASSES, DELIVERABLES, LINES, STATUS, capex, cashFlow, classOf, gapsFor, monteCarlo, opexOf, revenueOf, supported, tornado, type Capex, type ClassNo, type CostLine, type EconInput, type Equip, type OpLine, type Product } from '@/lib/hydrocore/economics'
import { toXlsx } from '@/lib/hydrocore/xlsx'
import { Big, Note, Num, Pick, card } from './Tools'

// A small black mass plant with round figures, only to show how the tool works
const PRODUCTS: Product[] = [{ name: 'Nickel in sulfate', tpy: 1900, price: 15000, pay: 95 }, { name: 'Cobalt in sulfate', tpy: 660, price: 30000, pay: 95 }, { name: 'Lithium carbonate', tpy: 1650, price: 11000, pay: 97 }]
const OPEX: OpLine[] = [{ name: 'Sulfuric acid', kind: 'feed', use: 1.1, price: 130, unit: 't' }, { name: 'Caustic soda, 50%', kind: 'feed', use: 1.6, price: 300, unit: 't' }, { name: 'Hydrogen peroxide, 30%', kind: 'feed', use: 0.6, price: 450, unit: 't' }, { name: 'Power', kind: 'feed', use: 1.8, price: 100, unit: 'MWh' }, { name: 'Extractants and other reagents', kind: 'feed', use: 1, price: 180, unit: 'lot' }, { name: 'Residue and effluent', kind: 'feed', use: 0.7, price: 120, unit: 't' }]
const EQUIP: Equip[] = [
  ['Leach tanks, lined, with agitators', 4, 420, 'budget'], ['Filter presses', 4, 650, 'budget'], ['Precipitation tanks', 5, 210, 'database'], ['Mixer-settlers', 26, 170, 'budget'], ['Crystallisers with centrifuge', 2, 2900, 'budget'], ['Lithium carbonate line', 1, 2100, 'database'], ['Evaporator for sodium sulfate', 1, 3400, 'budget'], ['Storage tanks and pumps', 1, 1900, 'database'], ['Gas scrubber', 1, 480, 'factor'],
].map(([name, n, price, basis]) => ({ name, n, price, basis }) as Equip)
const REF = { cost: 60, cap: 8000, exp: 0.65, i0: 100, i1: 108, loc: 1 }
const READY: Record<string, number> = { feed: 1, test: 1, bfd: 2, mb: 1 }

const m1 = (v: number) => (!isFinite(v) ? '–' : `${v < 0 ? '−' : ''}${Math.abs(v) >= 100 ? Math.abs(v).toFixed(0) : Math.abs(v) >= 0.095 || v === 0 ? Math.abs(v).toFixed(1) : Math.abs(v).toFixed(2)}`)
const pc = (v: number | null) => (v === null ? '–' : `${(v * 100).toFixed(1)}`)
const signed = (v: number) => (v < 0 ? `−${Math.abs(v)}` : `+${v}`)
const inp = 'h-8 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-sm text-white focus:border-[#93D419] focus:outline-none'

function Cell({ label, value, onChange, min = 0, max = 1e9 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const [t, setT] = useState(String(value)), [was, setWas] = useState(value)
  if (value !== was) { setWas(value); if (Number(t.replace(',', '.')) !== value) setT(String(value)) }
  return <input aria-label={label} inputMode="decimal" value={t} onBlur={() => setT(String(value))} onChange={(e) => { setT(e.target.value); const v = Number(e.target.value.replace(',', '.')); if (e.target.value.trim() !== '' && isFinite(v) && v >= min && v <= max) onChange(v) }} className={`${inp} text-right font-mono`} />
}
const Text = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => <input aria-label={label} value={value} maxLength={60} onChange={(e) => onChange(e.target.value)} className={inp} />
const Drop = ({ label, onClick }: { label: string; onClick: () => void }) => <button type="button" aria-label={label} onClick={onClick} className="h-8 w-7 rounded-md text-slate-400 hover:bg-white/5 hover:text-red-300">×</button>
const Add = ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => <button type="button" onClick={onClick} className="h-8 rounded-md border border-dashed border-[#2a3a5c] px-3 text-xs font-semibold text-slate-300 hover:border-[#93D419] hover:text-white">{children}</button>
const Head = ({ cols }: { cols: [string, string][] }) => <thead><tr className="text-xs text-slate-400">{cols.map(([h, c], i) => <th key={i} className={`pb-1.5 font-semibold ${c}`}>{h}</th>)}</tr></thead>
const put = <T,>(list: T[], i: number, v: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...v } : x))
const listOf = <T extends object>(v: T[], start: T[]) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : start)

/** The five classes, from rough to firm. The bar is the accuracy around the estimate. */
function Steps({ cls, best, onPick }: { cls: ClassNo; best?: ClassNo; onPick: (c: ClassNo) => void }) {
  return (
    <div role="group" aria-label="Estimate class" className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {CLASSES.map((c) => {
        const on = c.no === cls, x = (v: number) => 20 + ((v + 50) / 150) * 160
        return (
          <button key={c.no} type="button" aria-pressed={on} onClick={() => onPick(c.no)} className={`flex flex-col rounded-xl border p-3 text-left ${on ? 'border-[#93D419] bg-[#93D419]/10' : 'border-[#1f2b45] bg-[#0b1220] hover:border-[#2f4a7a]'}`}>
            <span className="flex items-baseline justify-between"><b className="text-sm text-white">Class {c.no}</b>{best === c.no && <span className="text-[11px] font-semibold text-[#93D419]">your data fits</span>}</span>
            <span className="mt-0.5 text-xs font-semibold text-slate-200">{c.study}</span>
            <span className="mt-1 text-[11px] leading-snug text-slate-400">{c.use}</span>
            <svg aria-hidden viewBox="0 0 200 20" className="mt-auto block w-full pt-2"><path d={`M${x(0)} 1V19`} stroke="#94a3b8" strokeWidth="1.5" /><rect x={x(c.low[0])} y="7" width={x(c.high[0]) - x(c.low[0])} height="6" rx="3" fill={on ? '#93D419' : '#64748b'} fillOpacity=".45" /><rect x={x(c.low[1])} y="7" width={x(c.high[1]) - x(c.low[1])} height="6" rx="3" fill={on ? '#93D419' : '#64748b'} /></svg>
            <span className="font-mono text-[11px] text-slate-400">{signed(c.low[0])}% to {signed(c.high[0])}% at worst</span>
          </button>
        )
      })}
    </div>
  )
}

function Tornado({ bars, base, cur }: { bars: ReturnType<typeof tornado>; base: number; cur: string }) {
  const lo = Math.min(base, ...bars.map((b) => b.low)), hi = Math.max(base, ...bars.map((b) => b.high)), W = 520, X0 = 150, X1 = 506, x = (v: number) => Math.round(X0 + 26 + ((v - lo) / (hi - lo || 1)) * (X1 - X0 - 56)), H = bars.length * 42 + 26
  return (
    <svg data-chart="tornado" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={bars.map((b) => `${b.name}: NPV ${m1(b.low)} to ${m1(b.high)}`).join('; ')} className="block w-full">
      {lo < 0 && hi > 0 && <><path d={`M${x(0)} 6V${H - 18}`} stroke="#f87171" strokeDasharray="3 3" /><text x={x(0)} y={H - 5} fontSize="11" fill="#94a3b8" textAnchor="middle">0</text></>}
      {bars.map((b, i) => { const y = 10 + i * 42; return (
        <g key={b.key}>
          <text x="0" y={y + 12} fontSize="12" fill="#e2e8f0">{b.name.split(',')[0]}</text>{b.name.includes(',') && <text x="0" y={y + 25} fontSize="10.5" fill="#94a3b8">{b.name.split(', ')[1]}</text>}
          <rect x={x(b.low)} y={y} width={Math.max(1, x(base) - x(b.low))} height="18" fill="#f59e0b" fillOpacity=".75" /><rect x={x(base)} y={y} width={Math.max(1, x(b.high) - x(base))} height="18" fill="#38bdf8" fillOpacity=".8" />
          <text x={x(b.low) - 4} y={y + 13} fontSize="11.5" fill="#cbd5e1" textAnchor="end">{m1(b.low)}</text><text x={x(b.high) + 4} y={y + 13} fontSize="11.5" fill="#cbd5e1">{m1(b.high)}</text>
          <text x={x(b.low)} y={y + 30} fontSize="10" fill="#94a3b8">{b.lowText}</text><text x={x(b.high)} y={y + 30} fontSize="10" fill="#94a3b8" textAnchor="end">{b.highText}</text>
        </g>) })}
      <path d={`M${x(base)} 4V${H - 18}`} stroke="#e2e8f0" strokeWidth="1.5" /><text x={X1} y={H - 5} fontSize="11" fill="#94a3b8" textAnchor="end">NPV, M{cur}</text>
    </svg>
  )
}
function Histogram({ r, cur }: { r: ReturnType<typeof monteCarlo>; cur: string }) {
  const lo = r.bins[0].from, hi = r.bins[r.bins.length - 1].to, top = Math.max(1, ...r.bins.map((b) => b.n)), r1 = (v: number) => Math.round(v * 10) / 10, x = (v: number) => r1(14 + ((v - lo) / (hi - lo || 1)) * 492), y = (n: number) => r1(176 - (n / top) * 140)
  return (
    <svg data-chart="risk" viewBox="0 0 520 214" role="img" aria-label={`NPV of ${r.n} cases: P10 ${m1(r.p10)}, P50 ${m1(r.p50)}, P90 ${m1(r.p90)}`} className="block w-full">
      {r.bins.map((b, i) => <rect key={i} x={x(b.from) + 1} y={y(b.n)} width={r1(Math.max(1, x(b.to) - x(b.from) - 2))} height={r1(176 - y(b.n))} fill={(b.from + b.to) / 2 < 0 ? '#f59e0b' : '#38bdf8'} fillOpacity=".8" />)}
      <path d="M14 176H506" stroke="#475569" />{lo < 0 && hi > 0 && <><path d={`M${x(0)} 26V180`} stroke="#f87171" strokeDasharray="3 3" /><text x={x(0)} y="193" fontSize="11.5" fill="#94a3b8" textAnchor="middle">0</text></>}
      {([['P10', r.p10], ['P50', r.p50], ['P90', r.p90]] as const).map(([t, v]) => <g key={t}><path d={`M${x(v)} 30V176`} stroke="#e2e8f0" strokeWidth="1" /><text x={x(v)} y="12" fontSize="11" fill="#94a3b8" textAnchor="middle">{t}</text><text x={x(v)} y="25" fontSize="12" fontWeight="700" fill="#e2e8f0" textAnchor="middle">{m1(v)}</text></g>)}
      <text x="506" y="209" fontSize="11" fill="#94a3b8" textAnchor="end">NPV, M{cur}</text>
    </svg>
  )
}
function CashChart({ years, build, cur }: { years: ReturnType<typeof cashFlow>['years']; build: number; cur: string }) {
  const hi = Math.max(0.1, ...years.flatMap((v) => [v.net, v.cum])), lo = Math.min(-0.1, ...years.flatMap((v) => [v.net, v.cum])), W = 960, X0 = 56, w = (W - X0 - 10) / years.length, r1 = (v: number) => Math.round(v * 10) / 10, y = (v: number) => r1(14 + ((hi - v) / (hi - lo)) * 206), x = (i: number) => r1(X0 + i * w), st = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find((s) => (hi - lo) / s <= 7) ?? 10000
  return (
    <svg data-chart="cash" viewBox={`0 0 ${W} 262`} role="img" aria-label={`Yearly and cumulative cash flow over ${years.length} years, ending at ${m1(years[years.length - 1].cum)} million`} className="block w-full">
      {Array.from({ length: Math.floor(hi / st) - Math.ceil(lo / st) + 1 }, (_, i) => (Math.ceil(lo / st) + i) * st).map((v) => <g key={v}><path d={`M${X0} ${y(v)}H${W - 10}`} stroke={v === 0 ? '#94a3b8' : '#1f2b45'} /><text x={X0 - 8} y={y(v) + 4} fontSize="12" fill="#94a3b8" textAnchor="end">{v < 0 ? `−${-v}` : v}</text></g>)}
      {years.map((v, i) => <g key={i}><rect x={r1(x(i) + w * 0.18)} y={Math.min(y(0), y(v.net))} width={r1(w * 0.64)} height={r1(Math.max(1, Math.abs(y(v.net) - y(0))))} fill={v.net < 0 ? '#f59e0b' : '#38bdf8'} fillOpacity=".8"><title>{`Year ${v.y}: ${m1(v.net)}, cumulative ${m1(v.cum)}`}</title></rect>{(years.length < 24 || i % 2 === 0) && <text x={r1(x(i) + w / 2)} y="238" fontSize="12" fill="#94a3b8" textAnchor="middle">{v.y}</text>}</g>)}
      <path d={years.map((v, i) => `${i ? 'L' : 'M'}${(x(i) + w / 2).toFixed(1)} ${y(v.cum).toFixed(1)}`).join('')} fill="none" stroke="#93D419" strokeWidth="2.5" />
      <text x={X0} y="257" fontSize="12" fill="#94a3b8">year, {build} of building first</text><text x={W - 10} y="257" fontSize="12" fill="#94a3b8" textAnchor="end">M{cur}</text>
    </svg>
  )
}

/** Units of a flowsheet as equipment lines without a price. */
function FromFlowsheet({ onTake }: { onTake: (e: Equip[]) => void }) {
  const [list, setList] = useState<{ id: string; name: string }[] | null>(null), [msg, setMsg] = useState('')
  const load = async () => { const j = await fetch('/api/hydrocore/projects').then((r) => (r.ok ? r.json() : null)).catch(() => null); if (!j) return setMsg('The projects could not be loaded. Try again.'); setMsg(j.projects.length ? '' : 'There is no flowsheet yet.'); setList(j.projects) }
  const take = async (id: string) => {
    const j = await fetch(`/api/hydrocore/projects/${id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null), units = (j?.project?.data ?? j?.data)?.units as { type: string; name: string }[] | undefined
    if (!units) return setMsg('This flowsheet could not be read.')
    const e = units.filter((u) => !/^(feed|product|mixer|splitter|pass)$/.test(u.type)).map((u) => ({ name: String(u.name).slice(0, 60), n: 1, price: 0, basis: 'factor' }))
    if (!e.length) return setMsg('This flowsheet has no equipment.')
    onTake(e); setList(null); setMsg(`${e.length} pieces added at the end. Give each a price.`)
  }
  return <>{list?.length ? <select aria-label="Flowsheet to take the equipment from" defaultValue="" onChange={(e) => { if (e.target.value) void take(e.target.value) }} className="h-8 rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-xs text-white"><option value="">Choose a flowsheet…</option>{list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select> : <Add onClick={() => { void load() }}>Take the equipment of a flowsheet…</Add>}{msg && <span role="status" className="text-xs text-slate-400">{msg}</span>}</>
}

export default function EconTool() {
  const calc = useCalc()
  const [cls0, setCls] = useSaved<number>('cls', 5), cls = classOf(cls0).no, def = classOf(cls)
  const [cur, setCur] = useSaved('cur', '$'), [feedTpy, setFeedT] = useSaved('feedTpy', 10000), [feedCost, setFeedC] = useSaved('feedCost', 1900)
  const [prod0, setProd] = useSaved<Product[]>('products', PRODUCTS), [op0, setOp] = useSaved<OpLine[]>('opex', OPEX), [people, setPeople] = useSaved('people', 65), [perPerson, setPer] = useSaved('perPerson', 60), [maint, setMaint] = useSaved('maint', 3), [ga, setGa] = useSaved('ga', 1.5)
  const [method0, setMethod] = useSaved<string>('method', 'scale'), [ref, setRef] = useSaved('ref', REF), [eq0, setEq] = useSaved<Equip[]>('equipment', EQUIP), [freight, setFreight] = useSaved('freight', 10), [lines0, setLines] = useSaved<CostLine[]>('lines', LINES), [owner, setOwner] = useSaved('owner', 5), [contingency, setCont] = useSaved('contingency', 35)
  const [build, setBuild] = useSaved('build', 2), [life, setLife] = useSaved('life', 15), [ramp, setRamp] = useSaved<number[]>('ramp', [60, 85, 100]), [sustain, setSus] = useSaved('sustain', 2), [closure, setClo] = useSaved('closure', 5), [wcMonths, setWc] = useSaved('wcMonths', 2), [royalty, setRoy] = useSaved('royalty', 0), [tax, setTax] = useSaved('tax', 25), [depr, setDepr] = useSaved('depr', 10), [rate, setRate] = useSaved('rate', 10)
  const [sp, setSp] = useSaved('sPrice', 20), [so, setSo] = useSaved('sOutput', 5), [status, setStatus] = useSaved<Record<string, number>>('status', READY)
  const products = listOf(prod0, PRODUCTS), opex = listOf(op0, OPEX), equipment = listOf(eq0, EQUIP), lines = LINES.map((l) => ({ ...l, ...(listOf(lines0, LINES).find((x) => x.id === l.id) ?? {}) })), method = method0 === 'equipment' ? 'equipment' : 'scale'
  const key = JSON.stringify([cls, cur, feedTpy, feedCost, products, opex, people, perPerson, maint, ga, method, ref, equipment, freight, lines, owner, contingency, build, life, ramp, sustain, closure, wcMonths, royalty, tax, depr, rate])
  const p: EconInput = useMemo(() => ({ cls, cur, feedTpy, feedCost, products, opex, people, perPerson, maint, ga, method, ref, equipment, freight, lines, owner, contingency, build, life, ramp, sustain, closure, wcMonths, royalty, tax, depr, rate }), [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const late = useDeferredValue(p), c: Capex = useMemo(() => capex(p), [p]), o = useMemo(() => opexOf(p, c), [p, c]), f = useMemo(() => cashFlow(p), [p]), rev = revenueOf(p)
  const bars = useMemo(() => tornado(late, def, { price: sp, output: so }), [late, def, sp, so]), risk = useMemo(() => monteCarlo(late, def, { price: sp, output: so }), [late, def, sp, so])
  const best = useMemo(() => supported(status, p, c), [status, p, c]), gaps = useMemo(() => gapsFor(cls, status, p, c), [cls, status, p, c]), next = best === undefined ? 5 : best > 1 ? ((best - 1) as ClassNo) : undefined
  const pickClass = (n: ClassNo) => { setCls(n); setCont(classOf(n).contingency); setMethod(n === 5 ? 'scale' : 'equipment') }
  const M = `M${cur}`, perT = (v: number) => (feedTpy > 0 ? ((v * 1e6) / feedTpy).toFixed(0) : '–')
  const range = `${m1(c.total * (1 + def.low[0] / 100))} to ${m1(c.total * (1 + def.high[0] / 100))}`

  const save = () => {
    const n = (v: number) => Number(v.toFixed(4)), info = calc?.info
    const bytes = toXlsx([
      { name: 'Summary', head: ['Item', 'Value', 'Unit'], rows: [['Project', calc?.name ?? '', ''], ...(info?.project ? [['For', info.project, '']] : []), ['Estimate', `Class ${cls}, ${def.study}`, ''], ['Class the data supports', best ? `Class ${best}` : 'Below Class 5', ''], ['NPV after tax', n(f.npv), M], ['Discount rate', rate, '%'], ['IRR after tax', f.irr === null ? '-' : n(f.irr * 100), '%'], ['IRR before tax', f.irrPre === null ? '-' : n(f.irrPre * 100), '%'], ['Payback from first production', f.payback === null ? '-' : n(f.payback), 'years'], ['Capital with contingency', n(c.total), M], ['Accuracy, widest', `${def.low[0]}% to +${def.high[0]}%`, ''], ['Operating cost, full rate', n(o.total), `${M}/y`], ['Revenue, full rate', n(rev), `${M}/y`], ['P10 / P50 / P90 of NPV', `${m1(risk.p10)} / ${m1(risk.p50)} / ${m1(risk.p90)}`, M], ['Chance of NPV above zero', n(risk.positive * 100), '%']] },
      { name: 'Capital', head: ['Item', M, 'Basis'], rows: [...(p.method === 'scale' ? [['Scaled from a known plant', n(c.base), `${ref.cost} ${M} at ${ref.cap} t/y, exponent ${ref.exp}`]] : [...c.lines.map((l) => [l.name, n(l.cost), l.id === 'eq' ? 'Equipment list' : BASES_.find((b) => b[0] === l.basis)?.[1] ?? '']), ['Owner costs', n(c.owner), `${owner}%`]]), ['Contingency', n(c.contingency), `${contingency}%`], ['Total', n(c.total), '']] as (string | number)[][] },
      ...(p.method === 'equipment' ? [{ name: 'Equipment', head: ['Equipment', 'Number', `Each, k${cur}`, `Total, k${cur}`, 'Price basis'], rows: equipment.map((e) => [e.name, e.n, e.price, e.n * e.price, BASES_.find((b) => b[0] === e.basis)?.[1] ?? '']) }] : []),
      { name: 'Operating cost', head: ['Item', `${M} per year`, `${cur} per t of feed`], rows: [...o.items.map((i) => [i.name, n(i.cost), n((i.cost * 1e6) / Math.max(1, feedTpy))]), ['Total', n(o.total), n((o.total * 1e6) / Math.max(1, feedTpy))]] },
      { name: 'Cash flow', head: ['Year', 'Rate, %', 'Revenue', 'Operating cost', 'Royalty', 'Capital', 'Working capital', 'Tax', 'Net', 'Cumulative', 'Discounted'], rows: f.years.map((y) => [y.y, n(y.rate * 100), n(y.revenue), n(y.opex), n(y.royalty), n(y.capital), n(y.working), n(y.tax), n(y.net), n(y.cum), n(y.disc)]) },
      { name: 'Readiness', head: ['Information', 'Now', `Needed for Class ${cls}`], rows: DELIVERABLES.map((d) => [d.name, STATUS[status[d.id] ?? 0], STATUS[d.need[5 - cls]]]) },
    ])
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = `${(calc?.name || 'Project economics').replace(/[\\/:*?"<>|#&'%]/g, '')}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  return (
    <div className="flex flex-col gap-5">
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-bold">How far is the project?</h2><nav aria-label="Go to" className="ml-auto flex flex-wrap gap-1 text-xs font-semibold">{[['econ-products', 'Products'], ['econ-capital', 'Capital'], ['econ-opex', 'Operating cost'], ['econ-ready', 'What is ready?']].map(([id, t]) => <a key={id} href={`#${id}`} className="rounded-md px-2.5 py-2 text-slate-300 hover:bg-white/5 hover:text-white">{t}</a>)}</nav><button type="button" onClick={save} className="h-8 rounded-md border border-[#1f2b45] px-3 text-xs font-semibold text-[#38bdf8] hover:bg-white/5">Download as Excel</button></div>
        <Steps cls={cls} best={best} onPick={pickClass} />
        <p className={`mt-3 text-[13px] leading-relaxed ${gaps.length ? 'text-amber-200' : 'text-slate-300'}`}>{gaps.length ? <>⚠ Class {cls} is chosen, but your information {best ? `supports Class ${best}` : 'is not enough for Class 5 yet'}. {gaps.length === 1 ? 'One thing is' : `${gaps.length} things are`} missing; <a href="#econ-ready" className="font-semibold underline">see the list</a>. Until then, expect the accuracy of {best ? `Class ${best}` : 'a first guess'}.</> : <>Your information supports Class {cls}{next ? `. To reach Class ${next}, ` : '.'}{next && <a href="#econ-ready" className="font-semibold text-[#38bdf8] underline">see what is still missing</a>}</>}</p>
      </section>
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <section className={`${card} flex flex-col gap-4 self-start`}>
          <h2 className="text-sm font-bold">Production</h2>
          <div className="grid grid-cols-[minmax(0,1fr)_72px] gap-3 [&_select]:w-full [&_select]:min-w-0"><Num label="Feed at full rate" unit="t/y" value={feedTpy} onChange={(v) => v > 0 && setFeedT(v)} /><Pick label="Currency" value={cur} onChange={setCur} options={[['$', '$'], ['€', '€'], ['£', '£']]} /></div>
          <Num label="Feed price, negative if you are paid for it" unit={`${cur}/t`} value={feedCost} onChange={setFeedC} min={-1e6} />
          <h2 className="border-t border-[#1f2b45] pt-4 text-sm font-bold">Time</h2>
          <div className="grid grid-cols-2 gap-3"><Num label="Building" unit="years" value={build} onChange={(v) => v >= 1 && setBuild(Math.round(v))} max={8} /><Num label="Operation" unit="years" value={life} onChange={(v) => v >= 1 && setLife(Math.round(v))} max={40} /></div>
          <div><div className="mb-1.5 text-xs font-semibold text-slate-300">Output in years 1, 2 and 3 <span className="font-normal text-slate-400">% of full</span></div><div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <Cell key={i} label={`Output in year ${i + 1}, %`} value={ramp[i] ?? 100} max={100} onChange={(v) => setRamp([0, 1, 2].map((j) => (j === i ? v : ramp[j] ?? 100)))} />)}</div></div>
          <h2 className="border-t border-[#1f2b45] pt-4 text-sm font-bold">Money</h2>
          <div className="grid grid-cols-2 gap-3"><Num label="Discount rate" unit="%" value={rate} onChange={setRate} max={60} /><Num label="Tax on profit" unit="%" value={tax} onChange={setTax} max={80} /></div>
          <div className="grid grid-cols-2 gap-3"><Num label="Royalty" unit="% sales" value={royalty} onChange={setRoy} max={50} /><Num label="Written off over" unit="years" value={depr} onChange={(v) => v >= 1 && setDepr(Math.round(v))} max={40} /></div>
          <div className="grid grid-cols-2 gap-3"><Num label="Yearly renewal" unit="% capital" value={sustain} onChange={setSus} max={30} /><Num label="Closure" unit="% capital" value={closure} onChange={setClo} max={100} /></div>
          <Num label="Working capital, months of cost" value={wcMonths} onChange={setWc} max={24} />
          <Note>All figures are an invented example, prices included. Replace them with your own. Money is constant, without inflation or loans.</Note>
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="mb-3 text-sm font-bold">Result</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Big label={`NPV after tax at ${rate}%`} value={m1(f.npv)} unit={M} accent={f.npv >= 0} />
              <Big label="IRR after tax" value={pc(f.irr)} unit={f.irr === null ? '' : '%'} />
              <Big label="Payback from first output" value={f.payback === null ? '–' : f.payback.toFixed(1)} unit={f.payback === null ? 'not in its life' : 'years'} />
              <Big label={`Capital, Class ${cls}`} value={m1(c.total)} unit={M} />
              <Big label="Sales at full rate" value={m1(rev)} unit={`${M}/y`} />
              <Big label="Operating cost" value={m1(o.total)} unit={`${M}/y`} />
              <Big label={`Cost per ${cur}1 of sales, all in`} value={isFinite(f.unit) ? f.unit.toFixed(2) : '–'} unit="over its life" />
              <Big label="NPV before tax" value={m1(f.npvPre)} unit={M} />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">Capital is {range} {M} at the widest accuracy of Class {cls}. {f.irr === null && 'There is no IRR, because the project never earns back what it costs.'}</p>
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <section className={card}><h2 className="mb-1 text-sm font-bold">What moves the result</h2><p className="mb-3 text-xs text-slate-400">One input at a time. Capital and operating cost move by the accuracy of Class {cls}.</p><Tornado bars={bars} base={cashFlow(late).npv} cur={cur} />
              <div className="mt-3 grid grid-cols-2 gap-3"><Num label="Prices may be off by" unit="%" value={sp} onChange={setSp} max={80} /><Num label="Output may be off by" unit="%" value={so} onChange={setSo} max={50} /></div></section>
            <section className={card}><h2 className="mb-1 text-sm font-bold">How sure is it?</h2><p className="mb-3 text-xs text-slate-400">{risk.n.toLocaleString('en-GB')} cases with all inputs moving together.</p><Histogram r={risk} cur={cur} />
              <p className="mt-2 text-[13px] text-slate-300"><b className="font-mono text-white">{Math.round(risk.positive * 100)}%</b> of the cases have an NPV above zero. One case in ten is below {m1(risk.p10)} {M}.</p></section>
          </div>

          <section className={card}><h2 className="mb-2 text-sm font-bold">Cash flow <span className="ml-2 text-xs font-normal text-slate-400">bars: each year · <span className="text-[#93D419]">line</span>: total so far</span></h2><CashChart years={f.years} build={Math.max(1, Math.round(build))} cur={cur} /></section>

          <section id="econ-products" className={`${card} scroll-mt-4 overflow-x-auto`}>
            <h2 className="mb-3 text-sm font-bold">Products</h2>
            <table className="w-full min-w-[560px] border-separate border-spacing-x-2 border-spacing-y-1 text-sm"><Head cols={[['Product', 'text-left'], ['t per year', 'w-28 text-right'], [`Price, ${cur}/t`, 'w-28 text-right'], ['Paid, %', 'w-20 text-right'], [`Sales, ${M}/y`, 'w-24 text-right'], ['', 'w-7']]} />
              <tbody>{products.map((x, i) => <tr key={i}><td><Text label={`Product ${i + 1}`} value={x.name} onChange={(name) => setProd(put(products, i, { name }))} /></td><td><Cell label={`${x.name}, t per year`} value={x.tpy} onChange={(tpy) => setProd(put(products, i, { tpy }))} /></td><td><Cell label={`${x.name}, price`} value={x.price} onChange={(price) => setProd(put(products, i, { price }))} /></td><td><Cell label={`${x.name}, % paid`} value={x.pay} max={100} onChange={(pay) => setProd(put(products, i, { pay }))} /></td><td className="text-right font-mono text-white">{m1((x.tpy * x.price * x.pay) / 1e8)}</td><td><Drop label={`Remove ${x.name}`} onClick={() => setProd(products.filter((_, j) => j !== i))} /></td></tr>)}</tbody></table>
            <div className="mt-2 pl-2"><Add onClick={() => setProd([...products, { name: 'New product', tpy: 0, price: 0, pay: 100 }])}>+ Add a product</Add></div>
          </section>

          <section id="econ-capital" className={`${card} scroll-mt-4 overflow-x-auto`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-bold">Capital</h2>
              <div role="group" aria-label="Capital from" className="flex gap-1 rounded-lg border border-[#1f2b45] p-0.5 text-xs font-semibold">{([['scale', 'Scale a known plant'], ['equipment', 'Equipment list']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={method === k} onClick={() => setMethod(k)} className={`h-8 rounded-md px-3 ${method === k ? 'bg-[#1a2744] text-white' : 'text-slate-400 hover:text-white'}`}>{t}</button>)}</div></div>
            {method === 'scale' ? <>
              <div className="grid gap-3 sm:grid-cols-3"><Num label="Cost of a similar plant" unit={M} value={ref.cost} onChange={(cost) => setRef({ ...ref, cost })} /><Num label="Its size" unit="t/y feed" value={ref.cap} onChange={(cap) => cap > 0 && setRef({ ...ref, cap })} /><Num label="Size exponent" value={ref.exp} onChange={(exp) => exp > 0 && setRef({ ...ref, exp })} max={1.2} /><Num label="Cost index then" value={ref.i0} onChange={(i0) => i0 > 0 && setRef({ ...ref, i0 })} /><Num label="Cost index now" value={ref.i1} onChange={(i1) => i1 > 0 && setRef({ ...ref, i1 })} /><Num label="Location factor" value={ref.loc} onChange={(loc) => loc > 0 && setRef({ ...ref, loc })} max={5} /></div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">Cost = known cost × (size ratio)^exponent × index ratio × location. 0.6 to 0.7 is usual for process plants. Use the same published index for both years, and a plant with a similar flowsheet.</p>
            </> : <>
              <table className="w-full min-w-[620px] border-separate border-spacing-x-2 border-spacing-y-1 text-sm"><Head cols={[['Equipment', 'text-left'], ['Number', 'w-20 text-right'], [`Each, k${cur}`, 'w-28 text-right'], ['Price from', 'w-44 text-left'], [`Total, k${cur}`, 'w-24 text-right'], ['', 'w-7']]} />
                <tbody>{equipment.map((e, i) => <tr key={i}><td><Text label={`Equipment ${i + 1}`} value={e.name} onChange={(name) => setEq(put(equipment, i, { name }))} /></td><td><Cell label={`${e.name}, number`} value={e.n} onChange={(n) => setEq(put(equipment, i, { n }))} /></td><td><Cell label={`${e.name}, price each`} value={e.price} onChange={(price) => setEq(put(equipment, i, { price }))} /></td><td><select aria-label={`${e.name}, price from`} value={e.basis} onChange={(q) => setEq(put(equipment, i, { basis: q.target.value }))} className={inp}>{BASES_.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td><td className={`text-right font-mono ${e.price > 0 ? 'text-white' : 'text-amber-200'}`}>{e.price > 0 ? Math.round(e.n * e.price).toLocaleString('en-GB') : 'no price'}</td><td><Drop label={`Remove ${e.name}`} onClick={() => setEq(equipment.filter((_, j) => j !== i))} /></td></tr>)}</tbody></table>
              <div className="mb-4 mt-2 flex flex-wrap items-center gap-2 pl-2"><Add onClick={() => setEq([...equipment, { name: 'New equipment', n: 1, price: 0, basis: 'factor' }])}>+ Add equipment</Add><FromFlowsheet onTake={(e) => setEq([...equipment, ...e].slice(0, 200))} /></div>
              <table className="w-full min-w-[620px] border-separate border-spacing-x-2 border-spacing-y-1 border-t border-[#1f2b45] pt-3 text-sm"><Head cols={[['On top of the equipment', 'text-left'], ['Worked out by', 'w-36 text-left'], ['% of equipment', 'w-28 text-right'], [`Own figure, ${M}`, 'w-28 text-right'], ['Basis', 'w-40 text-left'], [M, 'w-16 text-right']]} />
                <tbody>{lines.map((l) => { const set = (v: Partial<CostLine>) => setLines(lines.map((x) => (x.id === l.id ? { ...x, ...v } : x))), cost = c.lines.find((x) => x.id === l.id)?.cost ?? 0; return <tr key={l.id}><td className="text-slate-300">{l.name}{l.group === 'indirect' && <span className="ml-1.5 text-[11px] text-slate-500">indirect</span>}</td><td><select aria-label={`${l.name}, worked out by`} value={l.own ? 'own' : 'pct'} onChange={(e) => set(e.target.value === 'own' ? { own: true, amount: l.amount || Number(cost.toFixed(2)), basis: l.basis === 'factor' ? 'database' : l.basis } : { own: false })} className={inp}><option value="pct">Factor</option><option value="own">Own figure</option></select></td><td>{l.own ? <span className="block text-right text-slate-500">–</span> : <Cell label={`${l.name}, % of equipment`} value={l.pct} max={400} onChange={(pct) => set({ pct })} />}</td><td>{l.own ? <Cell label={`${l.name}, own figure`} value={l.amount} onChange={(amount) => set({ amount })} /> : <span className="block text-right text-slate-500">–</span>}</td><td>{l.own ? <select aria-label={`${l.name}, basis`} value={l.basis} onChange={(e) => set({ basis: e.target.value })} className={inp}>{BASES_.slice(1).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select> : <span className="text-slate-500">–</span>}</td><td className="text-right font-mono text-white">{m1(cost)}</td></tr> })}</tbody></table>
              <p className="mt-2 pl-2 text-xs text-slate-400">The factors are for plants with solids and liquids (Peters, Timmerhaus and West). Freight is added to the equipment first.</p>
            </>}
            <div className="mt-4 grid gap-3 border-t border-[#1f2b45] pt-4 sm:grid-cols-3">{method === 'equipment' && <><Num label="Freight and duties" unit="% of price" value={freight} onChange={setFreight} max={100} /><Num label="Owner costs" unit="% of plant" value={owner} onChange={setOwner} max={100} /></>}<Num label={`Contingency, ${def.contingency}% is a start for Class ${cls}`} unit="%" value={contingency} onChange={setCont} max={150} /></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">{([...(method === 'equipment' ? [['Direct', c.direct], ['Indirect', c.indirect], ['Owner', c.owner]] : [['Plant', c.base]]), ['Contingency', c.contingency], ['Total', c.total]] as [string, number][]).map(([a, b]) => <div key={a}><dt className="text-slate-400">{a}</dt><dd className={`mt-0.5 font-mono text-sm ${a === 'Total' ? 'font-bold text-[#93D419]' : 'text-white'}`}>{m1(b)} {M}</dd></div>)}</dl>
          </section>

          <section id="econ-opex" className={`${card} scroll-mt-4 overflow-x-auto`}>
            <h2 className="mb-3 text-sm font-bold">Operating cost</h2>
            <table className="w-full min-w-[620px] border-separate border-spacing-x-2 border-spacing-y-1 text-sm"><Head cols={[['Item', 'text-left'], ['Counted', 'w-36 text-left'], ['Use per t of feed', 'w-28 text-right'], [`Price, ${cur}`, 'w-24 text-right'], [`${M}/y`, 'w-16 text-right'], ['', 'w-7']]} />
              <tbody>{opex.map((x, i) => { const y = x.kind === 'year', cost = y ? x.use : (feedTpy * x.use * x.price) / 1e6; return <tr key={i}><td><Text label={`Cost ${i + 1}`} value={x.name} onChange={(name) => setOp(put(opex, i, { name }))} /></td><td><select aria-label={`${x.name}, counted`} value={y ? 'year' : 'feed'} onChange={(e) => setOp(put(opex, i, e.target.value === 'year' ? { kind: 'year', use: Number(cost.toFixed(3)), price: 0 } : { kind: 'feed', use: 1, price: Math.round((cost * 1e6) / Math.max(1, feedTpy)) }))} className={inp}><option value="feed">per t of feed</option><option value="year">per year, {M}</option></select></td><td><Cell label={`${x.name}, ${y ? 'per year' : 'use per t of feed'}`} value={x.use} onChange={(use) => setOp(put(opex, i, { use }))} /></td><td>{y ? <span className="block text-right text-slate-500">–</span> : <Cell label={`${x.name}, price`} value={x.price} onChange={(price) => setOp(put(opex, i, { price }))} />}</td><td className="text-right font-mono text-white">{m1(cost)}</td><td><Drop label={`Remove ${x.name}`} onClick={() => setOp(opex.filter((_, j) => j !== i))} /></td></tr> })}</tbody></table>
            <div className="mt-2 pl-2"><Add onClick={() => setOp([...opex, { name: 'New cost', kind: 'feed', use: 0, price: 0 }])}>+ Add a cost</Add></div>
            <div className="mt-4 grid gap-3 border-t border-[#1f2b45] pt-4 sm:grid-cols-4"><Num label="People" value={people} onChange={setPeople} /><Num label="Cost of one" unit={`k${cur}/y`} value={perPerson} onChange={setPer} /><Num label="Maintenance" unit="% direct" value={maint} onChange={setMaint} max={50} /><Num label="Administration" unit={`${M}/y`} value={ga} onChange={setGa} /></div>
            <div className="mt-4 flex flex-col gap-1">{[...o.items].sort((a, b) => b.cost - a.cost).map((i) => <div key={i.name} className="grid h-7 grid-cols-[190px_1fr_120px] items-center gap-3 text-xs"><span className="truncate text-slate-300">{i.name}</span><span className="h-3"><span className="block h-full min-w-[2px] rounded-r bg-[#38bdf8]/80" style={{ width: `${(Math.max(0, i.cost) / Math.max(1e-9, ...o.items.map((q) => q.cost))) * 100}%` }} /></span><span className="text-right font-mono text-white">{m1(i.cost)} <span className="text-slate-400">· {perT(i.cost)} {cur}/t</span></span></div>)}</div>
            <p className="mt-2 text-xs text-slate-400">Total {m1(o.total)} {M} a year, {perT(o.total)} {cur} per t of feed. Accuracy at Class {cls}: about ±{def.opex}%.</p>
          </section>

          <section id="econ-ready" className={`${card} scroll-mt-4`}>
            <h2 className="mb-1 text-sm font-bold">What is ready?</h2>
            <p className="mb-3 text-xs text-slate-400">The class follows from the information behind the estimate, not from the care taken with the numbers. Set what you really have.</p>
            <div className="grid gap-x-8 gap-y-1 xl:grid-cols-2">{DELIVERABLES.map((d) => { const now = status[d.id] ?? 0, need = d.need[5 - cls], ok = now >= need, idle = need === 0 && now === 0; return (
              <label key={d.id} className="grid min-h-10 grid-cols-[18px_1fr_132px] items-center gap-2 border-b border-[#1f2b45] py-1 text-[13px]"><span aria-hidden className={idle ? 'text-slate-500' : ok ? 'text-[#93D419]' : 'text-amber-200'}>{idle ? '–' : ok ? '✓' : '○'}</span><span className="text-slate-200">{d.name}<span className="block text-[11px] leading-snug text-slate-400">{idle ? `Not needed for Class ${cls}` : ok ? d.hint : `Class ${cls} needs: ${STATUS[need].toLowerCase()}`}</span></span><select value={now} onChange={(e) => setStatus({ ...status, [d.id]: Number(e.target.value) })} className={inp}>{STATUS.map((t, i) => <option key={t} value={i}>{t}</option>)}</select></label>) })}</div>
            {(() => { const target = gaps.length ? cls : next, list = target ? gapsFor(target, status, p, c) : []; return target && list.length > 0 ? <div className="mt-4"><h3 className="text-xs font-bold text-slate-200">Still needed for Class {target}, {classOf(target).study.toLowerCase()}</h3><ul className="mt-2 grid gap-1 text-[13px] text-slate-300 xl:grid-cols-2">{list.map((g) => <li key={g.text} className="flex gap-2"><span aria-hidden className="text-amber-200">○</span>{g.text}</li>)}</ul></div> : null })()}
          </section>
          <Note>Accuracy ranges after AACE International 47R-11 and 18R-97; study levels after the CIM guidelines for mineral processing (2022). The table of what is ready and the shares of quoted prices are our own summary. This tool organises an estimate and its cash flow. A bankable study also needs engineering, signed quotes, reserves or supply contracts and an independent review, and public reports need a qualified person. It is not investment advice.</Note>
        </div>
      </div>
    </div>
  )
}
