'use client'

import { useEffect, useState } from 'react'
import { dPoints, emptyMetal, parseGrid, payPoints, testOrg, type ExtTests, type Impurity, type MetalTests, type TestCell } from '@/lib/hydrocore/sx'

type Maybe = number | null
const MAX_METALS = 8, MAX_TESTS = 20
const round = (v: number) => +v.toPrecision(8)
const box = 'h-8 w-full rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-right font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none'

/** A number that may be empty. `by` turns the stored g/L into what is shown. */
function Cell({ value, onChange, label, by = 1, ghost, onGrid }: { value: Maybe; onChange: (v: Maybe) => void; label: string; by?: number; ghost?: string; onGrid?: (text: string) => void }) {
  const show = value === null ? '' : String(round(value * by))
  const [t, setT] = useState(show)
  const read = (x: string): Maybe | undefined => { const s = x.trim().replace(',', '.'); if (s === '') return null; const v = Number(s); return isFinite(v) && v >= 0 ? v / by : undefined }
  useEffect(() => { const r = read(t); if (r === undefined || r === null || value === null ? r !== value : Math.abs(r - value) > 1e-12) setT(show) }, [value, by]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input aria-label={label} inputMode="decimal" value={t} placeholder={ghost} className={box}
      onChange={(e) => { setT(e.target.value); const v = read(e.target.value); if (v !== undefined) onChange(v) }}
      onBlur={() => { if (read(t) === undefined) setT(show) }}
      onPaste={(e) => { const x = e.clipboardData.getData('text'); if (onGrid && /[\t\n;]/.test(x.trim())) { e.preventDefault(); onGrid(x) } }} />
  )
}

/** Shake-out tests with every metal: one row per test, two columns per metal. The pay metal comes first. */
export default function TestTable({ pay, tests: t, imps, plant, dRow, start, intro, fixed, onExample, onChange, onRemoveMetal }: {
  pay: string; tests: ExtTests; imps: Impurity[]; intro: string; start: string
  /** Plant grades of the pay metal, for extraction. */
  plant?: { feed: number; barren: number; onFeed: (v: number) => void; onBarren: (v: number) => void }
  /** Constant D for metals without tests; the first is the pay metal. */
  dRow?: { value: number | null; set: (v: number) => void }[]
  /** The metals are chosen elsewhere. */
  fixed?: boolean; onExample?: () => string
  onChange: (t: ExtTests, imps: Impurity[]) => void; onRemoveMetal?: (j: number) => void
}) {
  const [msg, setMsg] = useState('')
  const n = t.rows.length, analysed = t.by === 'assay'
  const extOf = (c: Impurity): MetalTests => { const e = c.ext ?? emptyMetal(n); return e.rows.length === n ? e : { ...e, rows: Array.from({ length: n }, (_, i) => e.rows[i] ?? { aq: null, org: null }) } }
  const exts = imps.map(extOf)
  const setExt = (j: number, e: Partial<MetalTests>) => onChange(t, imps.map((c, q) => (q === j ? { ...c, ext: { ...exts[j], ...e } } : c)))
  const setCell = (j: number, i: number, p: Partial<TestCell>) => setExt(j, { rows: exts[j].rows.map((r, q) => (q === i ? { ...r, ...p } : r)) })
  const setRow = (i: number, p: Partial<ExtTests['rows'][number]>) => onChange({ ...t, rows: t.rows.map((r, q) => (q === i ? { ...r, ...p } : r)) }, imps)
  const resize = (keep: (i: number) => boolean, add = 0) => onChange(
    { ...t, rows: [...t.rows.filter((_, i) => keep(i)), ...Array.from({ length: add }, () => ({ oa: null, aq: null, org: null }))] },
    imps.map((c, j) => (c.ext ? { ...c, ext: { ...exts[j], rows: [...exts[j].rows.filter((_, i) => keep(i)), ...Array.from({ length: add }, () => ({ aq: null, org: null }))] } } : c)),
  )
  const unitBy = (j: number) => (exts[j].unit === 'g' ? 1 : 1000)

  // Columns in the order they are shown, for a block pasted from a spreadsheet. -2 is O/A and -1 the pay metal
  type Col = { m: number; f: 'aq' | 'org'; by: number }
  const cols: Col[] = [{ m: -2, f: 'aq', by: 1 }, ...[-1, ...imps.map((_, j) => j)].flatMap((m): Col[] => { const by = m < 0 ? 1 : unitBy(m); return [{ m, f: 'aq', by }, ...(analysed ? [{ m, f: 'org' as const, by }] : [])] })]
  const fill = (rows: Maybe[][], at: number, use: (Col | null)[], t0: ExtTests, imps0: Impurity[]) => {
    const count = Math.min(MAX_TESTS, Math.max(t0.rows.length, at + rows.length))
    const nt = { ...t0, rows: Array.from({ length: count }, (_, i) => ({ ...(t0.rows[i] ?? { oa: null, aq: null, org: null }) })) }
    const ni = imps0.map((c) => ({ ...c, ext: { ...(c.ext ?? emptyMetal(count)), rows: Array.from({ length: count }, (_, i) => ({ ...(c.ext?.rows[i] ?? { aq: null, org: null }) })) } }))
    rows.forEach((r, q) => r.forEach((v, k) => {
      const c = use[k], i = at + q
      if (!c || i >= count) return
      const x = v === null ? null : v / c.by
      if (c.m === -2) nt.rows[i].oa = x; else if (c.m === -1) nt.rows[i][c.f] = x; else if (ni[c.m]) ni[c.m].ext.rows[i][c.f] = x
    }))
    onChange(nt, ni)
  }
  const pasteAt = (text: string, row: number, col: number) => {
    const g = parseGrid(text)
    if (!g || !g.rows.length) { setMsg('Could not read numbers in the copied cells.'); return }
    if (!g.heads) { fill(g.rows, row, cols.slice(col), t, imps); setMsg(`${g.rows.length} ${g.rows.length === 1 ? 'row' : 'rows'} pasted.`); return }
    // With headings the metals are found by name, and the pasted table replaces the tests
    const list = imps.map((c) => ({ ...c, ext: { ...extOf(c), rows: [] as TestCell[] } })), seen = new Set<string>(), left: string[] = [], got = new Set<string>()
    let last = ''
    const use = g.heads.map((h): Col | null => {
      if (/^\s*(o\s*[/:]\s*a|a\s*[/:]\s*o)/i.test(h)) return /^\s*a/i.test(h) ? null : { m: -2, f: 'aq', by: 1 }
      const name = h.replace(/\(.*?\)|\[.*?\]|\b(aqueous|aq|raffinate|raff|organic|org|m?g\s*\/\s*l|ppm)\b/gi, ' ').replace(/[,_.\-\s]+/g, ' ').trim().slice(0, 12) || last
      if (!name || /^(#|no|test|sample|ph)$/i.test(name)) return null
      last = name
      const key = name.toLowerCase(), f = /org/i.test(h) || (seen.has(key) && !/aq|raff/i.test(h)) ? 'org' as const : 'aq' as const
      seen.add(key)
      const said = /mg\s*\/\s*l|ppm/i.test(h) ? 1000 : /g\s*\/\s*l/i.test(h) ? 1 : 0
      if (key === pay.toLowerCase()) { got.add(name); return { m: -1, f, by: said || 1 } }
      let m = list.findIndex((c) => c.name.trim().toLowerCase() === key)
      if (m < 0) {
        // An untouched column is used before a new one is added
        if (fixed || list.length >= MAX_METALS) { if (!left.includes(name)) left.push(name); return null }
        m = list.push({ name, pls: 0, org: 0, D: 0.1, ext: { ...emptyMetal(0), unit: said === 1 ? 'g' : 'mg' } }) - 1
      }
      got.add(list[m].name)
      if (said) list[m].ext.unit = said === 1 ? 'g' : 'mg'
      return { m, f, by: said || (list[m].ext.unit === 'g' ? 1 : 1000) }
    })
    if (!got.size) { setMsg(`No metal names found in the first row. Use headings such as O/A, ${pay} g/L, Fe mg/L.`); return }
    fill(g.rows, 0, use, { ...t, by: use.some((c) => c?.f === 'org') ? 'assay' : 'balance', rows: [] }, list)
    setMsg(`${g.rows.length} tests pasted: ${Array.from(got).join(', ')}.${got.has(pay) || Array.from(got).some((x) => x.toLowerCase() === pay.toLowerCase()) ? '' : ` ${pay} was not in the table.`}${left.length ? fixed ? ` ${left.join(', ')} left out: add it in the extraction tests first.` : ` No room for ${left.join(', ')}.` : ''} Check the units above each metal.`)
  }

  const calc = (i: number, m: { sol: Maybe; fresh: Maybe }, c: TestCell, by: number) => { const v = testOrg({ ...t, by: 'balance' }, i, m, c); return isFinite(v) ? { text: String(+(v * by).toPrecision(3)), bad: v < 0 } : { text: '', bad: false } }
  // Organic by difference is only as good as the assay when little is extracted
  const weak = t.from ? [] : imps.filter((c, j) => { const e = exts[j]; if (!e.sol) return false; const diff = e.rows.filter((r) => r.aq !== null && !(analysed && r.org !== null)); return diff.length > 0 && Math.max(...diff.map((r) => Math.abs(e.sol! - r.aq!) / e.sol!)) < 0.05 }).map((c) => c.name || 'a metal')
  const paid = payPoints(t).length, bad = t.rows.some((r, i) => calc(i, t, r, 1).bad && !(analysed && r.org !== null)) || imps.some((_, j) => exts[j].rows.some((r, i) => calc(i, exts[j], r, 1).bad && !(analysed && r.org !== null)))
  const th = 'pb-1 text-right font-semibold text-slate-400', td = 'py-1 pl-2', group = 'border-l border-[#1f2b45]'
  const orgCell = (i: number, m: { sol: Maybe; fresh: Maybe }, c: TestCell, by: number, label: string, set: (v: Maybe) => void, col: number) => {
    const x = calc(i, m, c, by)
    return analysed ? <Cell value={c.org} by={by} ghost={x.text} label={label} onChange={set} onGrid={(v) => pasteAt(v, i, col)} /> : <span className={`block h-8 px-2 text-right font-mono text-xs leading-8 ${x.bad ? 'text-red-300' : 'text-slate-300'}`}>{x.text || '–'}</span>
  }
  const colOf = (m: number, f: 'aq' | 'org') => cols.findIndex((c) => c.m === m && c.f === f)
  return (
    <section aria-label="Test table">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="mr-auto">
          <p className="max-w-[70ch] text-xs leading-relaxed text-slate-400">{intro}</p>
        </div>
        <div role="radiogroup" aria-label="Organic values" className="flex items-center gap-1 text-xs"><span className="mr-1 font-semibold text-slate-300">Organic</span>
          {([['assay', 'Analysed'], ['balance', 'By difference']] as const).map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={t.by === v} title={v === 'assay' ? 'Type the organic assay. An empty cell is filled from the mass balance' : 'Worked out from the start of the test, the aqueous and O/A'} onClick={() => onChange({ ...t, by: v }, imps)} className={`h-8 rounded-md px-3 font-semibold ${t.by === v ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-300 hover:text-white'}`}>{l}</button>)}
        </div>
        {onExample && <button type="button" title="Replaces the tests in this table" onClick={() => setMsg(onExample())} className="text-xs text-slate-400 hover:text-white">Load example</button>}
      </div>
      <div className="overflow-x-auto">
        <table className="text-xs" style={{ minWidth: 230 + 190 * (imps.length + 1) }}>
          <thead>
            <tr>
              <th className="w-36" /><th className="w-20" />
              <th colSpan={2} className={`${group} px-2 pb-1 text-center`}><span className="block h-8 text-sm font-bold leading-8 text-[#93D419]">{pay} <span className="text-xs font-semibold text-slate-400">g/L</span></span></th>
              {imps.map((c, j) => (
                <th key={j} colSpan={2} className={`${group} px-2 pb-1`}><span className="flex items-center gap-1">
                  <input aria-label={`Metal ${j + 2} name`} value={c.name} maxLength={12} placeholder="Metal" readOnly={fixed} onChange={(e) => onChange(t, imps.map((q, z) => (z === j ? { ...q, name: e.target.value } : q)))} className="h-8 min-w-0 flex-1 rounded-md border border-[#1f2b45] bg-[#0b1220] px-2 text-center text-sm font-bold text-white focus:border-[#93D419] focus:outline-none" />
                  <button type="button" title="Switch between g/L and mg/L" aria-label={`Unit of ${c.name || 'metal'}: ${exts[j].unit === 'g' ? 'g/L' : 'mg/L'}`} onClick={() => setExt(j, { unit: exts[j].unit === 'g' ? 'mg' : 'g' })} className="h-8 rounded-md border border-[#1f2b45] px-1.5 font-semibold text-slate-300 hover:text-white">{exts[j].unit === 'g' ? 'g/L' : 'mg/L'}</button>
                  {onRemoveMetal && imps.length > 1 && <button type="button" aria-label={`Remove ${c.name || 'metal'}`} onClick={() => onRemoveMetal(j)} className="px-0.5 text-slate-400 hover:text-red-300">×</button>}
                </span></th>
              ))}
            </tr>
            <tr><th className={`${th} text-left`} /><th className={th}>O/A</th>{[-1, ...imps.map((_, j) => j)].flatMap((m) => [<th key={`${m}a`} className={`${th} ${group} w-24 pl-2`}>Aqueous</th>, <th key={`${m}o`} className={`${th} w-24 pl-2`}>Organic</th>])}</tr>
          </thead>
          <tbody>
            {plant && <tr>
              <td className="pr-2 font-semibold text-slate-200" title="Grade of the plant PLS, and what is left on the organic that comes back from stripping">Plant<span className="block text-[10.5px] font-normal text-slate-400">PLS, barren organic</span></td><td className="text-right text-slate-400">–</td>
              <td className={`${td} ${group}`}><Cell value={plant.feed} label={`${pay} in PLS`} onChange={(v) => { if (v !== null) plant.onFeed(v) }} /></td><td className={td}><Cell value={plant.barren} label={`${pay} on barren organic`} onChange={(v) => { if (v !== null) plant.onBarren(v) }} /></td>
              {imps.map((c, j) => [
                <td key={`${j}a`} className={`${td} ${group}`}><Cell value={c.pls} by={unitBy(j)} label={`${c.name || 'Metal'} in PLS`} onChange={(v) => onChange(t, imps.map((q, z) => (z === j ? { ...q, pls: v ?? 0 } : q)))} /></td>,
                <td key={`${j}o`} className={td}><Cell value={exts[j].barren} by={unitBy(j)} ghost="0" label={`${c.name || 'Metal'} on barren organic`} onChange={(v) => setExt(j, { barren: v })} /></td>,
              ])}
            </tr>}
            <tr className="border-b border-[#1f2b45]">
              <td className="pb-2 pr-2 font-semibold text-slate-200" title="Solution and organic before the test">Test start<span className="block text-[10.5px] font-normal text-slate-400">{start}</span></td><td className="pb-2 text-right text-slate-400">–</td>
              <td className={`${td} ${group} pb-2`}><Cell value={t.sol} ghost={t.from && '0'} label={`${pay} in test solution`} onChange={(v) => onChange({ ...t, sol: v }, imps)} /></td><td className={`${td} pb-2`}><Cell value={t.fresh} ghost={t.from ? undefined : '0'} label={`${pay} on fresh organic`} onChange={(v) => onChange({ ...t, fresh: v }, imps)} /></td>
              {imps.map((c, j) => [
                <td key={`${j}a`} className={`${td} ${group} pb-2`}><Cell value={exts[j].sol} by={unitBy(j)} ghost={t.from && '0'} label={`${c.name || 'Metal'} in test solution`} onChange={(v) => setExt(j, { sol: v })} /></td>,
                <td key={`${j}o`} className={`${td} pb-2`}><Cell value={exts[j].fresh} by={unitBy(j)} ghost={t.from ? undefined : '0'} label={`${c.name || 'Metal'} on fresh organic`} onChange={(v) => setExt(j, { fresh: v })} /></td>,
              ])}
            </tr>
            {t.rows.map((r, i) => (
              <tr key={i}>
                <td className="whitespace-nowrap py-1 pr-2 text-slate-400">Test {i + 1}<button type="button" aria-label={`Remove test ${i + 1}`} onClick={() => resize((q) => q !== i)} className="ml-1 px-1 text-slate-400 hover:text-red-300">×</button></td>
                <td className="w-20 py-1"><Cell value={r.oa} label={`Test ${i + 1} O/A`} onChange={(v) => setRow(i, { oa: v })} onGrid={(v) => pasteAt(v, i, 0)} /></td>
                <td className={`${td} ${group}`}><Cell value={r.aq} label={`Test ${i + 1} ${pay} aqueous`} onChange={(v) => setRow(i, { aq: v })} onGrid={(v) => pasteAt(v, i, 1)} /></td>
                <td className={td}>{orgCell(i, t, r, 1, `Test ${i + 1} ${pay} organic`, (v) => setRow(i, { org: v }), colOf(-1, 'org'))}</td>
                {imps.map((c, j) => { const e = exts[j].rows[i], by = unitBy(j); return [
                  <td key={`${j}a`} className={`${td} ${group}`}><Cell value={e.aq} by={by} label={`Test ${i + 1} ${c.name || 'metal'} aqueous`} onChange={(v) => setCell(j, i, { aq: v })} onGrid={(v) => pasteAt(v, i, colOf(j, 'aq'))} /></td>,
                  <td key={`${j}o`} className={td}>{orgCell(i, exts[j], e, by, `Test ${i + 1} ${c.name || 'metal'} organic`, (v) => setCell(j, i, { org: v }), colOf(j, 'org'))}</td>,
                ] })}
              </tr>
            ))}
            {dRow && <tr className="border-t border-[#1f2b45]">
              <td className="pr-2 pt-2 font-semibold text-slate-200">D without tests<span className="block text-[10.5px] font-normal text-slate-400">organic / aqueous</span></td><td />
              {dRow.map((d, k) => <td key={k} colSpan={2} className={`${td} ${group} pt-2`}>{d.value === null ? <span className="block h-8 text-center leading-8 text-slate-400">from the tests</span> : <Cell value={d.value} label={`D of ${k ? imps[k - 1]?.name || 'metal' : pay}`} onChange={(v) => { if (v !== null) d.set(v) }} />}</td>)}
            </tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={n >= MAX_TESTS} onClick={() => resize(() => true, 1)} className="h-9 rounded-md border border-[#1f2b45] px-4 text-sm font-semibold text-[#38bdf8] hover:bg-white/5 disabled:opacity-40">+ Add test</button>
        {!fixed && <button type="button" disabled={imps.length >= MAX_METALS} onClick={() => onChange(t, [...imps, { name: '', pls: 0, org: 0, D: 0.1, ext: emptyMetal(n) }])} className="h-9 rounded-md border border-[#1f2b45] px-4 text-sm font-semibold text-[#38bdf8] hover:bg-white/5 disabled:opacity-40">+ Add metal</button>}
        <textarea rows={1} aria-label="Paste tests from a spreadsheet" value="" onChange={() => {}} onPaste={(e) => { e.preventDefault(); pasteAt(e.clipboardData.getData('text'), 0, 0) }} placeholder={`Paste a table from Excel here, with its headings: O/A, ${[`${pay} g/L`, ...(fixed ? imps.filter((c) => c.name).slice(0, 3).map((c) => `${c.name} mg/L`) : ['Fe mg/L', 'Mn mg/L …'])].join(', ')}`} className="h-9 min-w-[260px] flex-1 resize-none rounded-md border border-dashed border-[#1f2b45] bg-transparent px-3 py-2 text-xs text-slate-300 placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none" />
      </div>
      {msg && <p role="status" className="mt-2 text-xs text-slate-300">{msg}</p>}
      {bad && <p className="mt-2 text-xs text-amber-200">⚠ In some tests the organic by difference is negative. These tests are left out. Check the assays.</p>}
      {weak.length > 0 && <p className="mt-2 text-xs text-amber-200">⚠ Less than 5% of {weak.join(', ')} is extracted, so the organic by difference is mostly assay error. Analyse the organic for {weak.length > 1 ? 'these metals' : 'this metal'}.</p>}
      {imps.some((c, j) => c.name && exts[j].rows.some((r) => r.aq !== null || r.org !== null) && !dPoints(t, exts[j]).length) && paid > 0 && !t.from && <p className="mt-2 text-xs text-amber-200">⚠ {imps.filter((c, j) => c.name && exts[j].rows.some((r) => r.aq !== null || r.org !== null) && !dPoints(t, exts[j]).length).map((c) => c.name).join(', ')}: a test needs both aqueous and organic, or the test solution and O/A, before it counts.</p>}
      <p className="mt-2 text-[11px] text-slate-400">{analysed ? 'An empty organic cell is filled from the start of the test, the aqueous and O/A, shown in grey. ' : t.from ? 'Organic = organic at the start − (aqueous − liquor at the start) ÷ O/A. ' : 'Organic = fresh organic + (test solution − aqueous) ÷ O/A. '}You can paste a block of cells into any cell of the tests.</p>
    </section>
  )
}

/** "8 tests · Cu 8 · Fe 6": how much is entered for each metal. */
export const countText = (n: number, m: [string, number][]) => (n
  ? <><b className="font-semibold text-white">{n} {n === 1 ? 'test' : 'tests'}</b>{m.filter(([name]) => name).map(([name, q], i) => <span key={i} className={q ? '' : 'text-slate-400'}>{i ? ', ' : ': '}{name} {q || 'none'}</span>)}</>
  : <>No tests entered yet.</>)
