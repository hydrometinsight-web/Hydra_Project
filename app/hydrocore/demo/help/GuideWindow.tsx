'use client'

import { useEffect } from 'react'
import { GUIDES, showSection } from './guides'
import { LangSwitch, useLang } from './lang'

export default function GuideWindow({ slug }: { slug: string }) {
  const g = GUIDES[slug], lang = useLang(), shown = lang === 'tr' && g?.tr ? g.tr : g
  useEffect(() => {
    let stop = () => {}
    const go = () => { stop(); stop = showSection(() => document, decodeURIComponent(window.location.hash.replace(/^#guide-/, ''))) }
    go()
    window.addEventListener('hashchange', go)
    return () => { stop(); window.removeEventListener('hashchange', go) }
  }, [])
  if (!g) return null
  return (
    <>
      <header className="flex items-center gap-3 border-b border-[#1f2b45] px-5 py-3"><h1 className="text-base font-bold text-white">{shown.title}</h1>{g.tr && <LangSwitch className="ml-auto" />}</header>
      <main className="min-h-0 flex-1 overflow-y-auto"><shown.Body /></main>
    </>
  )
}
