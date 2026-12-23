'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { commodityLabel } from '@/lib/hydrocore/projectInfo'
import type { Details } from '@/lib/hydrocore/calcInfo'
import { useCalc } from '../../calc/store'
import DetailsFields from '../../calc/DetailsFields'

export default function CalcHeader({ tool }: { tool: { slug: string; title: string; color: string } }) {
  const calc = useCalc()!
  const [edit, setEdit] = useState(false)
  const { info } = calc
  const line = [info.project, info.site, commodityLabel(info.commodity), info.preparedBy && `Prepared by ${info.preparedBy}`].filter(Boolean).join(' · ')
  return (
    <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
      <div className="min-w-0 flex-1">
        <Link href={`/hydrocore/demo/tools/${tool.slug}`} className="text-sm font-semibold hover:underline" style={{ color: tool.color }}>← {tool.title}</Link>
        <h1 className="mt-1 break-words text-2xl font-bold tracking-tight">{calc.name}</h1>
        {line && <p className="mt-1 text-sm text-slate-300">{line}</p>}
        {info.note && <p className="mt-1 max-w-3xl whitespace-pre-line text-sm text-slate-400">{info.note}</p>}
      </div>
      <div className="flex items-center gap-4">
        <span role="status" className={`text-sm ${calc.status === 'error' ? 'text-amber-300' : 'text-slate-400'}`}>
          {calc.status === 'saved' ? 'Saved' : calc.status === 'saving' ? 'Saving…' : `Not saved. ${calc.error}`}
        </span>
        {calc.status === 'error' && <button type="button" onClick={calc.retry} className="h-10 rounded-lg px-2 text-sm font-semibold text-[#93D419] hover:bg-white/5">Try again</button>}
        <button type="button" onClick={() => setEdit(true)} className="h-10 rounded-lg border border-[#1f2b45] px-4 text-sm font-semibold text-slate-200 hover:bg-white/5">Edit details</button>
      </div>
      {edit && <EditDialog onClose={() => setEdit(false)} />}
    </div>
  )
}

function EditDialog({ onClose }: { onClose: () => void }) {
  const calc = useCalc()!
  const router = useRouter()
  const [d, setD] = useState<Details>({ ...calc.info, name: calc.name })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    const { name, ...info } = d
    const r = await fetch(`/api/hydrocore/calcs/${calc.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, info }) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r || !r.ok) { setErr(j.error || 'Could not save. Please try again.'); setBusy(false); return }
    calc.setDetails(j.calc.name, j.calc.info)
    router.refresh() // the sidebar shows the name too
    onClose()
  }
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60">
      <div className="flex min-h-full items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <form role="dialog" aria-modal="true" aria-labelledby="ed-title" onSubmit={save} className="w-full max-w-md rounded-2xl border border-[#1f2b45] bg-[#111c33] p-6">
          <h2 id="ed-title" className="mb-4 text-lg font-bold text-white">Edit details</h2>
          <DetailsFields value={d} onChange={setD} />
          {err && <p role="alert" className="mt-4 text-sm text-red-300">{err}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-lg px-4 text-sm font-semibold text-slate-300 hover:bg-white/5">Cancel</button>
            <button type="submit" disabled={busy} className="h-10 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-60">{busy ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
