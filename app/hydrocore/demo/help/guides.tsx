'use client'

import dynamic from 'next/dynamic'

/** Guides by tool. Each body has sections with ids "guide-<name>". */
export const GUIDES: Record<string, { title: string; Body: React.ComponentType; tr?: { title: string; Body: React.ComponentType } }> = {
  'mass-balance': { title: 'How to use Mass balance', Body: dynamic(() => import('./MassBalanceGuide'), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }), tr: { title: 'Mass balance nasıl kullanılır', Body: dynamic(() => import('./MassBalanceGuideTr'), { loading: () => <p className="p-5 text-sm text-slate-400">Yükleniyor…</p> }) } },
  'pfd-pid': { title: 'How to use PFD & P&ID', Body: dynamic(() => import('./DrawingGuide'), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
  ccd: { title: 'How to use CCD washing', Body: dynamic(() => import('./CcdGuide'), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
  cementation: { title: 'How to use Cementation', Body: dynamic(() => import('./CementationGuide'), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
  ph: { title: 'How to use pH & speciation', Body: dynamic(() => import('./AqueousGuides').then((m) => m.PhGuide), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
  neutralisation: { title: 'How to use Neutralisation', Body: dynamic(() => import('./AqueousGuides').then((m) => m.NeutGuide), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
  precipitation: { title: 'How to use Precipitation', Body: dynamic(() => import('./AqueousGuides').then((m) => m.PrecipGuide), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
  'project-economics': { title: 'How to use Project economics', Body: dynamic(() => import('./EconomicsGuide'), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
  'ree-separation': { title: 'How to use REE separation', Body: dynamic(() => import('./ReeGuide'), { loading: () => <p className="p-5 text-sm text-slate-400">Loading…</p> }) },
}

/** Scrolls to a section; the text loads on first use, so it waits until the section exists. Returns a cancel function. */
export function showSection(root: () => ParentNode | null | undefined, name: string) {
  if (!name) return () => {}
  let tries = 0
  const t = window.setInterval(() => {
    const el = root()?.querySelector(`#guide-${CSS.escape(name)}`)
    if (el) el.scrollIntoView({ block: 'start' })
    if (el || ++tries > 40) window.clearInterval(t)
  }, 100)
  return () => window.clearInterval(t)
}
