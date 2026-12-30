// Excel workbook and printable report of a mass balance.
import { equipmentLabel, type BalanceResult, type Flowsheet } from '@/lib/hydrocore/flowsheet'
import { DENS, pulp, solidsPct } from '@/lib/hydrocore/balance'
import { isAcid, parKey, parsOf, parValue } from '@/lib/hydrocore/unitPars'
import { toXlsx, type SheetData } from '@/lib/hydrocore/xlsx'
import type { Fmt } from './parts'

type Cell = string | number
const sig = (v: number) => (isFinite(v) ? Number(v.toPrecision(6)) : 0)

/** The tables of the report; the workbook holds them with full numbers, always in metric units. */
function tables(fs: Flowsheet, r: BalanceResult): SheetData[] {
  const d = { ...DENS, ...(fs.dens ?? {}) }, name = (id?: string | null) => fs.units.find((u) => u.id === id)?.name ?? 'outside', ok = r.converged
  const x = (v: number): Cell => (ok ? sig(v) : '')
  const streams: SheetData = {
    name: 'Streams',
    head: ['No.', 'Stream', 'From', 'To', 'Aqueous, m³/h', 'Organic, m³/h', 'Dry solids, t/h', 'Solids, % w/w', 'Solids SG, t/m³', 'Pulp, m³/h', 'Pulp SG, t/m³', 'Dry gas, kg/h', 'Water vapour, kg/h', 'Temperature, °C', ...fs.components.flatMap((c) => [`${c}, g/L in liquid`, `${c}, % of solids`, `${c}, kg/h`])],
    rows: fs.streams.map((s, i) => {
      const q = r.streams[s.id], p = q.ph!, liq = p.aq + p.org
      return [i + 1, s.name, name(s.from?.unit), name(s.to), x(p.aq), x(p.org), x(p.sol / 1000), x(p.sol ? solidsPct(p, d) : 0), x(p.sol ? pulp(p, d).solid : 0), x(pulp(p, d).vol), x(p.sol ? pulp(p, d).sg : 0), x(p.gas), x(p.vap), x(p.T), ...fs.components.flatMap((c, k) => [x(liq ? (p.m.aq[k] + p.m.org[k]) / liq : 0), x(p.sol ? (100 * p.m.sol[k]) / p.sol : 0), x(q.mass[c])])]
    }),
  }
  const set: SheetData = {
    name: 'Unit settings', head: ['Unit', 'Equipment', 'Setting', 'Value', 'Unit of measure', 'Source'],
    rows: fs.units.flatMap((u) => parsOf(u).flatMap((p) => (p.per ? fs.components.filter((c) => !p.only || p.only(c)) : ['']).flatMap((c): Cell[][] => {
      const v = parValue(u, p, c, fs.components.indexOf(c)), own = u.par?.[parKey(p, c)] !== undefined
      if (v === undefined || (isAcid(c) && !own && v === 0)) return []
      return [[u.name, equipmentLabel(u), c ? `${p.label}, ${c}` : p.label, sig(v), p.unit === 'flow' ? 'm³/h' : p.unit, own ? 'set' : p.ask ? 'starting value, not confirmed' : 'default']]
    }))),
  }
  const res: SheetData = {
    name: 'Unit results', head: ['Unit', 'Result', 'Value', 'Unit of measure'],
    rows: !ok ? [] : fs.units.flatMap((u): Cell[][] => {
      const i = r.units?.[u.id]
      if (!i) return []
      const out: Cell[][] = [], add = (t: string, v: number, m: string) => { if (Math.abs(v) > 1e-6) out.push([u.name, t, sig(v), m]) }
      if (i.duty !== undefined) add('Heat to add (below zero: remove)', i.duty, 'kW')
      add('Electric power (below zero: made)', i.power ?? 0, 'kW')
      i.more?.forEach(([a, v, m]) => add(a, v, m))
      if (i.h2) add('Hydrogen formed', i.h2, 'kg/h')
      Object.entries(i.used).forEach(([c, v]) => add(`${c} used (below zero: formed)`, v, 'kg/h'))
      add('Solids that stay', (i.held?.sol ?? 0) / 1000, 't/h')
      if (i.makeup) { add('Make-up liquor (below zero: bled)', i.makeup.aq, 'm³/h'); add('Make-up organic (below zero: bled)', i.makeup.org, 'm³/h'); Object.entries(i.makeup.m).forEach(([c, v]) => add(`${c} added (below zero: bled)`, v, 'kg/h')) }
      return out
    }),
  }
  const t = r.totals, sum: SheetData = {
    name: 'Balance', head: ['Balance over the plant', 'In', 'Out', 'Unit of measure'],
    rows: [['Volume', x(t.inFlow), x(t.outFlow), 'm³/h'], ...fs.components.map((c): Cell[] => [c, x(t.inMass[c]), x(t.outMass[c]), 'kg/h']), ...(r.phases ? [['Dry solids', x(r.phases.solids.in / 1000), x(r.phases.solids.out / 1000), 't/h'], ['Heat to add, sum of units', x(r.phases.heat), '', 'kW'], ['Electric power', x(r.phases.power), x(r.phases.made), 'kW'], ['Heat of fuel', x(r.phases.fuel), '', 'kW']] as Cell[][] : [])],
  }
  return [sum, streams, res, set]
}
const NOTES = [
  'Steady state with ideal mixing in every unit. Conversions are given by the user; there is no chemical equilibrium.',
  'Volumes do not change when something dissolves. The liquid has one density; the solids of each feed can have their own.',
  'In and out of a component include what is used or formed in reactions, what stays in a heap, and make-up in tanks.',
  'Solids in and out differ by what dissolves, what forms, and what stays in a heap.',
  'Heat follows from flows, temperatures and evaporation. Heat of reaction and heat losses are not included.',
]
const notes = (fs: Flowsheet, r: BalanceResult) => { const d = { ...DENS, ...(fs.dens ?? {}) }; return [...NOTES, `Densities: aqueous ${d.aq}, organic ${d.org}, solids ${d.sol} t/m³.`, ...(r.assumed?.length ? [`Starting values not confirmed yet in: ${r.assumed.map((id) => fs.units.find((u) => u.id === id)?.name).join(', ')}.`] : [])] }

export function workbook(fs: Flowsheet, r: BalanceResult, name: string, version: string): Blob {
  const about: SheetData = { name: 'About', head: ['Mass balance', name], rows: [['Client', fs.info?.client ?? ''], ['Site', fs.info?.site ?? ''], ['Revision', fs.info?.revision ?? ''], ['Prepared by', fs.info?.preparedBy ?? ''], ['Date', new Date().toISOString().slice(0, 10)], ['Tool', `HydroCore mass balance ${version}`], ['Status', r.converged ? 'The balance closes.' : 'The balance does not settle; no figures are given.'], ...notes(fs, r).map((n) => ['Note', n]), ...r.warnings.map((w) => ['Warning', w])] }
  return new Blob([toXlsx([about, ...tables(fs, r)]) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** The drawing with its colours written into it, as it looks in the light theme. */
export function picture(svg: SVGSVGElement, root: HTMLElement): string {
  const dark = !root.classList.contains('hc-light')
  if (dark) root.classList.add('hc-light')
  const copy = svg.cloneNode(true) as SVGSVGElement, from = Array.from(svg.querySelectorAll<SVGElement>('*')), to = Array.from(copy.querySelectorAll<SVGElement>('*'))
  from.forEach((e, i) => { const c = getComputedStyle(e); for (const k of ['fill', 'stroke'] as const) if (e.hasAttribute(k) || e.style[k]) { const v = c[k]; to[i].style[k] = /url\(/.test(v) ? `url(#${/#([^")]+)/.exec(v)?.[1]})` : v } if (e.tagName === 'text') to[i].style.fontFamily = 'Arial, sans-serif' })
  if (dark) root.classList.remove('hc-light')
  copy.querySelectorAll('[data-bg]').forEach((e) => e.remove())
  return copy.innerHTML
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Opens the report in a window of its own and starts printing, where it can be saved as a PDF. */
export function printReport(o: { w: Window; fs: Flowsheet; result: BalanceResult; name: string; version: string; fmt: Fmt; pics: { title: string; html: string; view: number[] }[] }) {
  const { w, fs, result: r, name, fmt } = o, info = fs.info, n = (v: Cell) => (typeof v === 'number' ? fmt.num(v) : esc(v))
  const [sum, streams, res, set] = tables(fs, r)
  // Columns without a figure are left out on paper
  const slim = (t: SheetData): SheetData => { const keep = t.head.map((_, i) => i < 4 || t.rows.some((q) => q[i] !== 0 && q[i] !== '')); return { ...t, head: t.head.filter((_, i) => keep[i]), rows: t.rows.map((q) => q.filter((_, i) => keep[i])) } }
  const table = (t: SheetData, blank = false) => `<table${t.rows.length < 14 ? ' class="k"' : ''}><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((q) => `<tr>${q.map((v) => `<td${typeof v === 'number' ? ' class="n"' : ''}>${blank && v === 0 ? '' : n(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  const facts = [['Client', info?.client], ['Site', info?.site], ['Revision', info?.revision], ['Prepared by', info?.preparedBy], ['Date', new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })]].filter(([, v]) => v)
  w.document.open()
  w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(name)} - mass balance</title><style>
@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:9.5pt/1.4 Arial,sans-serif;color:#111827;margin:0}h1{font-size:18pt;margin:0 0 2mm}h2{font-size:12pt;margin:7mm 0 2mm;break-after:avoid}
.f{display:flex;gap:9mm;margin:0 0 4mm;color:#374151}.f b{display:block;color:#111827}.p{border:1px solid #cbd5e1;border-radius:2mm;break-inside:avoid}.p svg{display:block;width:100%}.g{break-before:page}.k{break-inside:avoid}
table{border-collapse:collapse;width:100%;font-size:7.5pt}th{background:#eef2f7;text-align:left;vertical-align:bottom}th,td{border:1px solid #d5dce6;padding:1mm 1.4mm}.n{text-align:right;white-space:nowrap}thead{display:table-header-group}tr{break-inside:avoid}li{margin:.6mm 0}.w{color:#9a3412}
</style></head><body><h1>${esc(name)}</h1><div class="f">${facts.map(([a, b]) => `<span>${a}<b>${esc(b!)}</b></span>`).join('')}<span>Result<b>${r.converged ? 'The balance closes' : 'The balance does not settle'}</b></span></div>
${o.pics.map((p, i) => `<div${i ? ' class="g"' : ''}>${o.pics.length > 1 ? `<h2>${esc(p.title)}</h2>` : ''}<div class="p"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${p.view.join(' ')}" style="height:${Math.min(i ? 165 : 130, (271 * p.view[3]) / p.view[2]).toFixed(0)}mm">${p.html}</svg></div></div>`).join('')}
<h2>Balance over the plant</h2>${table(sum)}<h2>Streams</h2>${table({ ...slim(streams), rows: slim(streams).rows.map((q) => [String(q[0]), ...q.slice(1)]) }, true)}${res.rows.length ? `<h2>Unit results</h2>${table(res)}` : ''}<h2>Unit settings</h2>${table(set)}
<h2>Basis</h2><ul>${notes(fs, r).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${r.warnings.length ? `<h2>Warnings</h2><ul class="w">${r.warnings.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
<p style="color:#6b7280">Made with HydroCore mass balance ${esc(o.version)}, hydrometinsight.com. Concept-level figures; check them before design or purchase.</p></body></html>`)
  w.document.close()
  setTimeout(() => { w.focus(); w.print() }, 400)
}
