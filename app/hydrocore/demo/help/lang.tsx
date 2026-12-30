'use client'

import { useSyncExternalStore } from 'react'

// Language of the guides, kept in this browser. The rest of the app stays in English.
export type Lang = 'en' | 'tr'
const KEY = 'hc-guide-lang', EV = 'hc-guide-lang'
const read = (): Lang => { try { return localStorage.getItem(KEY) === 'tr' ? 'tr' : 'en' } catch { return 'en' } }
const watch = (f: () => void) => { window.addEventListener(EV, f); window.addEventListener('storage', f); return () => { window.removeEventListener(EV, f); window.removeEventListener('storage', f) } }
export const useLang = (): Lang => useSyncExternalStore(watch, read, () => 'en')

export function LangSwitch({ className = '' }: { className?: string }) {
  const now = useLang()
  const set = (l: Lang) => { try { localStorage.setItem(KEY, l) } catch { /* the choice then lasts for this page only */ } window.dispatchEvent(new Event(EV)) }
  return (
    <div role="group" aria-label="Language of the guide" className={`flex shrink-0 rounded-lg border border-[#1f2b45] p-0.5 text-xs font-semibold ${className}`}>
      {([['en', 'English'], ['tr', 'Türkçe']] as const).map(([l, t]) => <button key={l} type="button" lang={l} aria-pressed={now === l} onClick={() => set(l)} className={`h-7 rounded-md px-2.5 ${now === l ? 'bg-[#1a2744] text-white' : 'text-slate-400 hover:text-white'}`}>{t}</button>)}
    </div>
  )
}
