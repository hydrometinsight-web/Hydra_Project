import { useEffect, useRef, useState } from 'react'

const KEY = 'hc-side-panel', MIN = 340
type Place = { docked: boolean; x: number; y: number; w: number }
/** The drawing keeps 380 px next to a docked panel; the list of equipment takes 250. */
const fit = (w: number, docked: boolean) => Math.round(Math.min(Math.max(MIN, w), Math.max(MIN, Math.min(900, window.innerWidth - (docked ? 630 : 40)))))
const usual = () => (typeof window === 'undefined' ? 560 : fit(Math.min(560, window.innerWidth * 0.38), true))
const start = (): Place => {
  const d: Place = { docked: true, x: typeof window === 'undefined' ? 900 : Math.max(8, window.innerWidth - usual() - 60), y: 110, w: usual() }
  try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return p && typeof p.docked === 'boolean' && isFinite(p.x) && isFinite(p.y) ? inside({ docked: p.docked, x: p.x, y: p.y, w: isFinite(p.w) ? p.w : d.w }) : d } catch { return d }
}
/** Keeps the title bar on the screen, with room for some fields below it. */
const inside = (p: Place): Place => ({ ...p, w: fit(p.w, p.docked), x: Math.min(Math.max(8 - p.w + 120, p.x), window.innerWidth - 120), y: Math.min(Math.max(56, p.y), window.innerHeight - 300) })

/** Where the panel with inputs is: a column on the right, or a window that floats over the drawing. Dragging its title moves it; at the right edge it docks. Kept in this browser. */
export function useSidePanel() {
  const [at, setAt] = useState<Place>(start), [near, setNear] = useState(false), [moving, setMoving] = useState(false)
  const drag = useRef<{ px: number; py: number; dx: number; dy: number; free: boolean } | null>(null)
  const save = (p: Place) => { setAt(p); try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* lasts until the page closes */ } }
  const edge = (e: React.PointerEvent) => e.clientX > window.innerWidth - 60
  const grip = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || (e.target as Element).closest('button')) return
      const b = e.currentTarget.getBoundingClientRect()
      drag.current = { px: e.clientX, py: e.clientY, dx: e.clientX - b.left, dy: e.clientY - b.top, free: !at.docked }
      e.currentTarget.setPointerCapture(e.pointerId); setMoving(true)
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d) return
      // A docked column comes loose after a clear pull, not after a click
      if (!d.free && Math.hypot(e.clientX - d.px, e.clientY - d.py) < 24) return
      d.free = true
      setAt(inside({ ...at, docked: false, x: e.clientX - d.dx, y: e.clientY - d.dy })); setNear(edge(e))
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current
      drag.current = null; setMoving(false); setNear(false)
      if (d?.free) save(edge(e) ? inside({ ...at, docked: true }) : at)
    },
    onPointerCancel: () => { drag.current = null; setMoving(false); setNear(false) },
    onDoubleClick: (e: React.MouseEvent) => { if (!(e.target as Element).closest('button')) toggle() },
  }
  // Floating again starts wholly on the screen
  const toggle = () => save(inside({ ...at, docked: !at.docked, x: Math.min(at.x, window.innerWidth - at.w - 40) }))
  // The left edge sets the width; the right edge stays where it is
  const pull = useRef<{ px: number; x: number; w: number } | null>(null)
  const sized = (w0: number, from = at) => { const w = fit(w0, from.docked); return { ...from, w, x: from.docked ? from.x : from.x + from.w - w } }
  const edgeGrip = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { if (e.button !== 0) return; e.preventDefault(); pull.current = { px: e.clientX, x: at.x, w: at.w }; e.currentTarget.setPointerCapture(e.pointerId) },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => { const p = pull.current; if (p) setAt(sized(p.w + p.px - e.clientX, { ...at, x: p.x, w: p.w })) },
    onPointerUp: () => { if (pull.current) { pull.current = null; save(at) } },
    onPointerCancel: () => { pull.current = null },
    onDoubleClick: () => save(sized(usual())),
    onKeyDown: (e: React.KeyboardEvent) => { const d = e.key === 'ArrowLeft' ? 20 : e.key === 'ArrowRight' ? -20 : 0; if (d) { e.preventDefault(); save(sized(at.w + d)) } },
  }
  useEffect(() => { const f = () => setAt((p) => inside(p)); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  return { w: at.w, edgeGrip, docked: at.docked, x: at.x, y: at.y, near, moving, grip, toggle }
}
