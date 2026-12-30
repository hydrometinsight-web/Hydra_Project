import { useRef, useState } from 'react'

const KEY = 'hc-side-panel', W = 360
type Place = { docked: boolean; x: number; y: number }
const start = (): Place => {
  const d: Place = { docked: true, x: typeof window === 'undefined' ? 900 : Math.max(8, window.innerWidth - W - 60), y: 110 }
  try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return p && typeof p.docked === 'boolean' && isFinite(p.x) && isFinite(p.y) ? inside({ docked: p.docked, x: p.x, y: p.y }) : d } catch { return d }
}
/** Keeps the title bar on the screen, with room for some fields below it. */
const inside = (p: Place): Place => ({ ...p, x: Math.min(Math.max(8 - W + 120, p.x), window.innerWidth - 120), y: Math.min(Math.max(56, p.y), window.innerHeight - 300) })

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
      setAt(inside({ docked: false, x: e.clientX - d.dx, y: e.clientY - d.dy })); setNear(edge(e))
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current
      drag.current = null; setMoving(false); setNear(false)
      if (d?.free) save(edge(e) ? { docked: true, x: at.x, y: at.y } : at)
    },
    onPointerCancel: () => { drag.current = null; setMoving(false); setNear(false) },
    onDoubleClick: (e: React.MouseEvent) => { if (!(e.target as Element).closest('button')) toggle() },
  }
  // Floating again starts wholly on the screen
  const toggle = () => save(inside({ docked: !at.docked, x: Math.min(at.x, window.innerWidth - W - 40), y: at.y }))
  return { docked: at.docked, x: at.x, y: at.y, near, moving, grip, toggle }
}
