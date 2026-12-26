// Drawings open in their own browser tab. Each has a named tab, so a second click brings back the one that is open.
export const drawingTabName = (id: string) => `hc-drawing-${id}`
/** Link attributes for a page: drawings get their own tab, everything else stays in this one. */
export const tabFor = (href: string): { target?: string } => { const id = href.match(/\/demo\/d\/([^/?#]+)/)?.[1]; return id ? { target: drawingTabName(id) } : {} }
/** Opens a drawing in its tab. When the browser blocks the new tab, it opens in this one. */
export function openDrawing(id: string) { const url = `/hydrocore/demo/d/${id}`; if (!window.open(url, drawingTabName(id))) window.location.assign(url) }
