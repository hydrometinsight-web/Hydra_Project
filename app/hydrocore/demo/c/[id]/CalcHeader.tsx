'use client'

import { useCallback, useState } from 'react'
import { commodityLabel } from '@/lib/hydrocore/projectInfo'
import type { Details } from '@/lib/hydrocore/calcInfo'
import AppBar from '../../file/AppBar'
import { useCalc } from '../../calc/store'
import DetailsFields from '../../calc/DetailsFields'
import Modal from '../../calc/Modal'
import HowTo from '../../help/HowTo'

export default function CalcHeader({ tool }: { tool: { slug: string; title: string } }) {
  const calc = useCalc()!
  const [edit, setEdit] = useState(false)
  const close = useCallback(() => setEdit(false), [])
  return (
    <>
      <AppBar doc={calc.doc} tool={tool.slug} name={calc.name} onName={calc.setName} extra={[{ label: 'Project details…', run: () => setEdit(true) }]}>
        <HowTo slug={tool.slug} small />
        <button type="button" onClick={() => setEdit(true)} className="h-8 shrink-0 rounded-md px-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10">Project details</button>
      </AppBar>
      {edit && <EditDialog onClose={close} />}
    </>
  )
}

/** Tool, project and note above the inputs. */
export function CalcLine({ title, color }: { title: string; color: string }) {
  const { info } = useCalc()!
  const line = [info.project, info.site, commodityLabel(info.commodity), info.preparedBy && `Prepared by ${info.preparedBy}`].filter(Boolean).join(' · ')
  return (
    <div>
      <h1 className="text-lg font-bold tracking-tight" style={{ color }}>{title}</h1>
      {line && <p className="mt-0.5 text-sm text-slate-300">{line}</p>}
      {info.note && <p className="mt-0.5 max-w-3xl whitespace-pre-line text-sm text-slate-400">{info.note}</p>}
    </div>
  )
}

function EditDialog({ onClose }: { onClose: () => void }) {
  const calc = useCalc()!
  const [d, setD] = useState<Details>({ ...calc.info, name: calc.name })
  return (
    <Modal title="Project details" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); const { name, ...info } = d; calc.setDetails(name.trim() || calc.name, info); onClose() }}>
        <DetailsFields value={d} onChange={setD} />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-lg px-4 text-sm font-semibold text-slate-300 hover:bg-white/5">Cancel</button>
          <button type="submit" className="h-10 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c]">Apply</button>
        </div>
      </form>
    </Modal>
  )
}
