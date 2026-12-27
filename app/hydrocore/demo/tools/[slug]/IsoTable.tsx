'use client'

import { useState } from 'react'
import { fitModel, r2, parsePoints, type IsoKind, type IsoModel, type IsoPoint } from '@/lib/hydrocore/sx'
import { Num, card, IsoIn } from './Tools'

const MODEL_OPTS: [IsoKind, string][] = [['points', 'Test points'], ['langmuir', 'Langmuir'], ['freundlich', 'Freundlich'], ['linear', 'Linear D']]
const MODEL_EQ: Record<IsoKind, string> = { points: '', langmuir: 'org = qmax·K·aq / (1 + K·aq)', freundlich: 'org = Kf · aq^(1/n)', linear: 'org = D · aq' }

/** Test points of an isotherm, typed or pasted, with the model used to draw it. */
export default function IsoTable({ title, pts, onChange, onReset, hint, model, onModel, unit = 'g/L', data }: { /** The points are entered in the test table; this shows what is there and opens it. */ data?: React.ReactNode; unit?: string; title: string; pts: IsoPoint[]; onChange: (v: IsoPoint[]) => void; onReset: () => void; hint: string; model: IsoModel; onModel: (m: IsoModel) => void }) {
  const [fitMsg, setFitMsg] = useState('')
  const fit = (kind: Exclude<IsoKind, 'points'>) => { const m = fitModel(pts, kind, model); if (m) { onModel(m); setFitMsg('') } else setFitMsg('These points do not support this model (check that organic rises with aqueous).') }
  const R2 = model.kind === 'points' ? NaN : r2(pts, model)
  const sorted = [...pts].sort((a, b) => a.aq - b.aq)
  const paste = (text: string) => { const rows = parsePoints(text); if (rows.length >= 2) onChange(rows) }
  return (
    <section className={card}>
      <div className="mb-3 flex items-center">
        <h2 className="text-sm font-bold">{title}</h2>
        {!data && <button type="button" onClick={onReset} className="ml-auto text-xs text-slate-400 hover:text-white">Reset example</button>}
      </div>
      {data}
      {!data && <><table className="w-full text-xs">
        <thead><tr className="text-slate-500"><th className="pb-1 text-left font-semibold">#</th><th className="pb-1 text-right font-semibold">Aqueous {unit}</th><th className="pb-1 text-right font-semibold">Organic {unit}</th><th /></tr></thead>
        <tbody>
          {pts.map((p, i) => (
            <tr key={i}>
              <td className="py-1 text-slate-500">{i + 1}</td>
              <td className="py-1 pl-2"><IsoIn value={p.aq} onChange={(v) => onChange(pts.map((q, j) => (j === i ? { ...q, aq: v } : q)))} label={`${title} point ${i + 1} aqueous`} /></td>
              <td className="py-1 pl-2"><IsoIn value={p.org} onChange={(v) => onChange(pts.map((q, j) => (j === i ? { ...q, org: v } : q)))} label={`${title} point ${i + 1} organic`} /></td>
              <td className="py-1 pl-1 text-right"><button type="button" aria-label={`Remove point ${i + 1}`} onClick={() => onChange(pts.filter((_, j) => j !== i))} className="px-1 text-slate-500 hover:text-red-300">×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={() => onChange([...pts, { aq: +((sorted[sorted.length - 1]?.aq ?? 0) * 1.2 + 0.5).toPrecision(3), org: sorted[sorted.length - 1]?.org ?? 0 }])} className="mt-3 h-9 w-full rounded-md border border-[#1f2b45] text-sm font-semibold text-[#38bdf8] hover:bg-white/5">+ Add point</button>
      <textarea rows={2} onPaste={(e) => { e.preventDefault(); paste(e.clipboardData.getData('text')) }} placeholder="Or paste two columns from Excel (aqueous, organic)" className="mt-2 w-full rounded-md border border-dashed border-[#1f2b45] bg-transparent px-2 py-1.5 text-xs text-slate-300 placeholder:text-slate-600 focus:border-[#93D419] focus:outline-none" />
      </>}
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
      <div className="mt-4 border-t border-[#1f2b45] pt-4">
        <div className="mb-2 text-xs font-semibold text-slate-300">Draw the isotherm from</div>
        <div role="radiogroup" aria-label={`${title} model`} className="grid grid-cols-4 gap-1">
          {MODEL_OPTS.map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={model.kind === v}
              onClick={() => { if (v === 'points') onModel({ ...model, kind: 'points' }); else { const m = fitModel(pts, v, model); onModel(m ?? { ...model, kind: v }); setFitMsg(m ? '' : 'These points do not support this model; enter the parameters by hand.') } }}
              className={`h-8 rounded-md text-[11px] font-semibold ${model.kind === v ? 'bg-[#93D419] text-[#0b1220]' : 'border border-[#1f2b45] text-slate-400 hover:text-white'}`}>{l}</button>
          ))}
        </div>
        {model.kind !== 'points' && (
          <div className="mt-3 space-y-2">
            <p className="font-mono text-[11px] text-slate-400">{MODEL_EQ[model.kind]}</p>
            <div className="grid grid-cols-2 gap-2">
              {model.kind === 'langmuir' && <><Num label="qmax" unit={unit} value={+model.qmax.toPrecision(4)} onChange={(v) => onModel({ ...model, qmax: v })} /><Num label="K" unit={`L/${unit.split('/')[0]}`} value={+model.K.toPrecision(4)} onChange={(v) => onModel({ ...model, K: v })} /></>}
              {model.kind === 'freundlich' && <><Num label="Kf" value={+model.Kf.toPrecision(4)} onChange={(v) => onModel({ ...model, Kf: v })} /><Num label="n" value={+model.n.toPrecision(4)} onChange={(v) => onModel({ ...model, n: v })} /></>}
              {model.kind === 'linear' && <Num label="D (org/aq)" value={+model.D.toPrecision(4)} onChange={(v) => onModel({ ...model, D: v })} />}
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => fit(model.kind as Exclude<IsoKind, 'points'>)} className="h-8 rounded-md border border-[#1f2b45] px-3 text-xs font-semibold text-[#38bdf8] hover:bg-white/5">Fit to test points</button>
              <span className="text-[11px] text-slate-400">R² = <b className="font-mono text-slate-200">{isFinite(R2) ? R2.toFixed(3) : '—'}</b></span>
            </div>
            {fitMsg && <p className="text-[11px] text-amber-200">{fitMsg}</p>}
            <p className="text-[11px] text-slate-500">The model curve is used for staging; the test points stay on the chart for comparison.</p>
          </div>
        )}
      </div>
    </section>

  )
}
