'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { CalcInfo, Details } from '@/lib/hydrocore/calcInfo'
import { openDoc } from '@/lib/hydrocore/tabs'
import DetailsFields from './DetailsFields'
import { StartScreen, primary, type SavedItem } from './StartScreen'

// These two tools used to keep their inputs in the browser only. The first new calculation can take them over.
const OLD: Record<string, { key: string; as: string }> = {
  'sx-staging': { key: 'hc-sx-case-v1', as: 'case' },
  acid: { key: 'hc-acid-rows-v1', as: 'rows' },
}

export default function CalcStart({ tool, title, details, items }: { tool: string; title: string; details: CalcInfo; items: SavedItem[] }) {
  const router = useRouter()
  const [d, setD] = useState<Details>({ ...details, name: `${title} ${items.length + 1}` })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [old, setOld] = useState<unknown>(null)
  const [useOld, setUseOld] = useState(true)
  useEffect(() => {
    try { setOld(OLD[tool] ? JSON.parse(localStorage.getItem(OLD[tool].key) || 'null') : null) } catch { /* ignore */ }
  }, [tool])

  async function submit(e: React.FormEvent, close: () => void) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr('')
    const { name, ...info } = d
    const take = old && useOld
    const r = await fetch('/api/hydrocore/calcs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool, name, info, data: take ? { [OLD[tool].as]: old } : {} }),
    }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r || !r.ok || !j.id) { setErr(j.error || 'Could not start the calculation. Please try again.'); setBusy(false); return }
    if (take) try { localStorage.removeItem(OLD[tool].key) } catch { /* ignore */ }
    openDoc('c', j.id)
    setBusy(false); setOld(null); close()
    router.refresh()
  }

  return (
    <StartScreen
      title="New calculation"
      newLabel="+ New calculation"
      listTitle="Saved calculations"
      empty="Nothing saved for this tool yet. Inputs are saved to your account as you type, so you can close a calculation and continue later."
      items={items}
      form={(close) => (
        <form onSubmit={(e) => submit(e, close)} className="grid gap-5">
          <DetailsFields value={d} onChange={setD} />
          {old ? (
            <label className="flex items-start gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={useOld} onChange={(e) => setUseOld(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#93D419]" />
              Use the inputs I last entered in this browser
            </label>
          ) : null}
          {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
          <button type="submit" disabled={busy} className={primary}>{busy ? 'Opening…' : 'Start calculation'}</button>
        </form>
      )}
    />
  )
}
