'use client'

import { useEffect, useState } from 'react'
import EquipmentGuide, { type EquipHost } from './EquipmentGuide'
import { LangSwitch, useLang } from './lang'

/** The flowsheet that opened this tab, while it is still open. */
function hostOf(): EquipHost | undefined { try { return window.opener && !window.opener.closed ? (window.opener as { hcEquipHost?: EquipHost }).hcEquipHost : undefined } catch { return undefined } }

export default function EquipmentTab({ start }: { start: string }) {
  const tr = useLang() === 'tr', [host, setHost] = useState<EquipHost | undefined>(), [added, setAdded] = useState('')
  useEffect(() => {
    const look = () => setHost(() => hostOf())
    look(); window.addEventListener('focus', look)
    return () => window.removeEventListener('focus', look)
  }, [])
  const add = (id: string) => { const h = hostOf(); setHost(() => h); if (h && !h.whyNot(id)) { h.add(id); setAdded(h.name); setHost(() => hostOf()) } }
  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#1f2b45] px-5"><h1 className="text-base font-bold text-white">{tr ? 'Ekipman kılavuzu' : 'Equipment guide'}</h1>{added && <p role="status" className="text-sm text-[#93D419]">{tr ? `Örnek "${added}" projesine eklendi. Görmek için o sekmeye geç.` : `The example is in "${added}". Go to that tab to see it.`}</p>}<LangSwitch className="ml-auto" /></header>
      <main className="flex min-h-0 flex-1 flex-col"><EquipmentGuide start={start} onAdd={host ? add : undefined} whyNot={host ? (id) => host.whyNot(id) : undefined} /></main>
    </>
  )
}
