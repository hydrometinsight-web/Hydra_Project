// Reads line work out of SVG elements that are on the page: for the DXF export, and to turn ready symbols or SVG files into editable shapes.
import { pathToPolys, thinOut, type Poly } from '@/lib/hydrocore/svgGeom'
import type { Ent } from '@/lib/hydrocore/dxf'
import type { Pt, Shape } from '@/lib/hydrocore/drawingModel'

const GEO = 'path,line,rect,circle,ellipse,polyline,polygon'
const n = (e: Element, a: string) => parseFloat(e.getAttribute(a) || '0') || 0
function polysOf(e: Element): Poly[] {
  const pl = (s: string) => { const v = (s.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number), out: Pt[] = []; for (let i = 0; i + 1 < v.length; i += 2) out.push({ x: v[i], y: v[i + 1] }); return out }
  switch (e.tagName.toLowerCase()) {
    case 'path': return pathToPolys(e.getAttribute('d') || '')
    case 'line': return [{ pts: [{ x: n(e, 'x1'), y: n(e, 'y1') }, { x: n(e, 'x2'), y: n(e, 'y2') }], closed: false }]
    case 'polyline': case 'polygon': { const p = pl(e.getAttribute('points') || ''); return p.length > 1 ? [{ pts: p, closed: e.tagName.toLowerCase() === 'polygon' }] : [] }
    case 'rect': { const x = n(e, 'x'), y = n(e, 'y'), w = n(e, 'width'), h = n(e, 'height'); return w && h ? [{ pts: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], closed: true }] : [] }
    default: { const c = e.tagName.toLowerCase() === 'circle', rx = n(e, c ? 'r' : 'rx'), ry = n(e, c ? 'r' : 'ry'), x = n(e, 'cx'), y = n(e, 'cy'); return rx && ry ? pathToPolys(`M${x + rx} ${y}A${rx} ${ry} 0 1 1 ${x - rx} ${y}A${rx} ${ry} 0 1 1 ${x + rx} ${y}Z`) : [] }
  }
}
const matrix = (svg: SVGSVGElement, e: Element) => svg.getScreenCTM()!.inverse().multiply((e as SVGGraphicsElement).getScreenCTM()!)
const map = (m: DOMMatrix, p: Pt): Pt => ({ x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f })
const none = (c: string) => !c || c === 'none' || c === 'transparent' || /rgba\([^)]*, 0\)/.test(c)

/** The sheet as DXF entities, in sheet units. Helpers of the editor (data-ui) are left out. */
export function sheetEntities(svg: SVGSVGElement): Ent[] {
  const out: Ent[] = []
  svg.querySelectorAll(`${GEO},text`).forEach((e) => {
    if (e.closest('[data-ui],defs')) return
    const cs = getComputedStyle(e), m = matrix(svg, e), layer = e.closest('[data-layer]')?.getAttribute('data-layer') || '0', scale = Math.hypot(m.a, m.b)
    if (e.tagName === 'text') {
      const a = cs.textAnchor
      out.push({ t: 'text', layer: layer === 'FRAME' || layer === 'TABLE' || layer === 'MARKUP' ? layer : 'TEXT', p: map(m, { x: n(e, 'x'), y: n(e, 'y') }), h: n(e, 'font-size') * scale * 0.72, text: e.textContent || '', align: a === 'middle' || a === 'end' ? a : 'start', angle: Math.round((-Math.atan2(m.b, m.a) * 180) / Math.PI) })
      return
    }
    const line = !none(cs.stroke), solid = !none(cs.fill) && /rgb\(17, 24, 39\)|rgb\(220, 38, 38\)|rgb\(29, 78, 216\)/.test(cs.fill)
    if (!line && !solid) return
    if (e.tagName === 'circle' && Math.abs(Math.hypot(m.c, m.d) - scale) < 1e-6) { out.push({ t: 'circle', layer, c: map(m, { x: n(e, 'cx'), y: n(e, 'cy') }), r: n(e, 'r') * scale }); return }
    for (const p of polysOf(e)) {
      const pts = p.pts.map((q) => map(m, q))
      out.push(solid && p.pts.length <= 4 && p.closed && e.tagName === 'path' && new Set(p.pts.map((q) => `${q.x},${q.y}`)).size === 3 ? { t: 'solid', layer, pts: pts.slice(0, 3) } : { t: 'poly', layer, pts, closed: p.closed })
    }
    if (e.getAttribute('marker-end')) {
      const last = polysOf(e).pop()?.pts
      if (last && last.length > 1) {
        const b = last[last.length - 1], a = last[last.length - 2], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, w = parseFloat(cs.strokeWidth) || 1, k = 8.1 * w, s = 3.6 * w
        out.push({ t: 'solid', layer, pts: [b, { x: b.x - ux * k - uy * s, y: b.y - uy * k + ux * s }, { x: b.x - ux * k + uy * s, y: b.y - uy * k - ux * s }].map((q) => map(m, q)) })
      }
    }
  })
  return out
}

/** Editable shapes from an SVG on the page. */
export function shapesFrom(svg: SVGSVGElement): Shape[] {
  const out: Shape[] = [], r1 = (v: number) => Math.round(v * 10) / 10
  svg.querySelectorAll(`${GEO},text`).forEach((e) => {
    if (out.length >= 200 || e.closest('defs')) return
    const cs = getComputedStyle(e), m = matrix(svg, e), line = !none(cs.stroke), flat = Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6
    const ink = !line || /rgb\(17, 24, 39\)/.test(cs.fill)
    const st = { ...(parseFloat(cs.strokeWidth) < 1.6 && line ? { thin: true as const } : {}), ...(cs.strokeDasharray !== 'none' && cs.strokeDasharray ? { dash: true as const } : {}), ...(none(cs.fill) ? {} : { fill: ink ? ('ink' as const) : ('paper' as const) }) }
    if (e.tagName === 'text') { const t = (e.textContent || '').trim().slice(0, 20), p = map(m, { x: n(e, 'x'), y: n(e, 'y') }); if (t) out.push({ t: 'text', x: r1(p.x), y: r1(p.y), text: t, size: r1(Math.max(5, Math.min(40, n(e, 'font-size') * Math.hypot(m.a, m.b)))) }); return }
    if (flat && (e.tagName === 'rect' || e.tagName === 'circle' || e.tagName === 'ellipse')) {
      const c = e.tagName === 'circle', [x, y, w, h] = e.tagName === 'rect' ? [n(e, 'x'), n(e, 'y'), n(e, 'width'), n(e, 'height')] : [n(e, 'cx') - n(e, c ? 'r' : 'rx'), n(e, 'cy') - n(e, c ? 'r' : 'ry'), 2 * n(e, c ? 'r' : 'rx'), 2 * n(e, c ? 'r' : 'ry')]
      const a = map(m, { x, y }), b = map(m, { x: x + w, y: y + h })
      if (w && h) out.push({ t: e.tagName === 'rect' ? 'rect' : 'ellipse', x: r1(Math.min(a.x, b.x)), y: r1(Math.min(a.y, b.y)), w: r1(Math.abs(b.x - a.x)), h: r1(Math.abs(b.y - a.y)), ...st })
      return
    }
    for (const p of polysOf(e)) {
      const all = p.pts.map((q) => map(m, q)), pts = thinOut(all, 0.15).slice(0, 200).map((q) => ({ x: r1(q.x), y: r1(q.y) }))
      if (pts.length > 1 && out.length < 200) out.push({ t: 'poly', pts, ...(p.closed ? { closed: true as const } : {}), ...st })
    }
  })
  return out
}

const NS = 'http://www.w3.org/2000/svg'
const COPY = ['d', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'points', 'transform', 'stroke-dasharray']
/** Reads an SVG file. Only the geometry is copied into the page, never the file itself, so scripts and links in it are ignored. */
export function shapesFromFile(text: string, box: number): Shape[] {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  if (doc.querySelector('parsererror') || doc.documentElement.tagName.toLowerCase() !== 'svg') return []
  const host = document.createElementNS(NS, 'svg')
  host.setAttribute('width', '1000'); host.setAttribute('height', '1000')
  host.style.cssText = 'position:fixed;left:-3000px;top:0'
  const skip = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'style', 'script', 'title', 'desc', 'metadata', 'text', 'image', 'foreignobject'])
  let count = 0
  const walk = (from: Element, to: Element) => {
    for (const c of Array.from(from.children)) {
      const t = c.tagName.toLowerCase()
      if (skip.has(t) || c.getAttribute('display') === 'none' || count++ > 3000) continue
      const geo = GEO.split(',').includes(t)
      const x = document.createElementNS(NS, geo ? t : 'g')
      for (const a of geo ? COPY : ['transform']) { const v = c.getAttribute(a); if (v && v.length < 60000) x.setAttribute(a, v) }
      if (geo) { x.setAttribute('fill', 'none'); x.setAttribute('stroke', '#000'); x.setAttribute('stroke-width', '2') }
      to.appendChild(x)
      if (!geo) walk(c, x)
    }
  }
  walk(doc.documentElement, host)
  document.body.appendChild(host)
  try {
    // Scale the picture to the symbol size first, so the tolerance for curves suits it
    const polys = Array.from(host.querySelectorAll(GEO)).flatMap((e) => { const m = matrix(host, e); return polysOf(e).flatMap((p) => p.pts.map((q) => map(m, q))) })
    if (!polys.length) return []
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of polys) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
    const k = box / Math.max(x1 - x0, y1 - y0, 1e-6), g = document.createElementNS(NS, 'g')
    while (host.firstChild) g.appendChild(host.firstChild)
    g.setAttribute('transform', `scale(${k}) translate(${-x0} ${-y0})`)
    host.appendChild(g)
    return shapesFrom(host)
  } finally { host.remove() }
}
