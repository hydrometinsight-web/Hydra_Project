'use client'

import { useId, useState } from 'react'
import { fieldHelp } from '@/lib/hydrocore/fieldHelp'
import { useLang } from './lang'

/** Explanation of one field: a "?" for its label, a short line, and the full text below when it is open. */
export function useFieldHelp(equip: string | undefined, name: string) {
  const lang = useLang(), id = useId(), [open, setOpen] = useState(''), tr = lang === 'tr'
  return (k: string, label = name) => {
    const t = fieldHelp(equip, k, lang)
    if (!t) return null
    const on = open === k
    return {
      short: t.s,
      button: <button type="button" aria-expanded={on} aria-controls={`${id}${k}`} aria-label={tr ? `${label} açıklaması` : `Explain ${label}`} title={tr ? 'Açıklama' : 'Explain'} onClick={(e) => { e.preventDefault(); setOpen(on ? '' : k) }} className={`ml-1.5 inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border align-[1px] text-[11px] font-bold leading-none ${on ? 'border-[#38bdf8] bg-[#38bdf8] text-[#0b1220]' : 'border-[#38bdf8] text-[#38bdf8] hover:bg-white/10'}`}>?</button>,
      full: on ? (
        <div id={`${id}${k}`} lang={lang} className="mt-1.5 rounded-md border-l-2 border-[#38bdf8] bg-[#0b1220] px-3 py-2 text-xs font-normal leading-relaxed text-slate-300">
          <p>{t.d}</p>
          {t.ex && <p className="mt-1.5"><b className="font-semibold text-slate-200">{tr ? 'Örnek:' : 'Example:'}</b> {t.ex}</p>}
        </div>
      ) : null,
    }
  }
}
