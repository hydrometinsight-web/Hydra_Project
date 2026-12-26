// Drawings, flowsheets and calculations open in their own browser tab. Each has a named tab, so a second click brings back the one that is open.
export type DocType = 'd' | 'p' | 'c'
export const DOCS: Record<DocType, { noun: string; api: string; app: string }> = {
  d: { noun: 'drawing', api: '/api/hydrocore/drawings', app: 'hydrocore-drawing' },
  p: { noun: 'flowsheet', api: '/api/hydrocore/projects', app: 'hydrocore-flowsheet' },
  c: { noun: 'calculation', api: '/api/hydrocore/calcs', app: 'hydrocore-calculation' },
}
/** The tab that shows the lists of saved work. */
export const LIST_TAB = 'hc-list'
export const docTab = (type: DocType, id: string) => `hc-${type}-${id}`
/** Link attributes for a page: saved work gets its own tab, everything else stays in this one. */
export const tabFor = (href: string): { target?: string } => { const m = href.match(/\/demo\/([dpc])\/([^/?#]+)/); return m ? { target: docTab(m[1] as DocType, m[2]) } : {} }
/** Opens saved work in its tab. When the browser blocks the new tab, it opens in this one. */
export function openDoc(type: DocType, id: string) { const url = `/hydrocore/demo/${type}/${id}`; if (!window.open(url, docTab(type, id))) window.location.assign(url) }
