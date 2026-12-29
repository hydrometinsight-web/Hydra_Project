'use client'

import { useRef, useState } from 'react'

const src = (n: string) => ({ src: `/hydrocore/landing/plant-${n}.webp`, srcSet: `/hydrocore/landing/plant-${n}-1200.webp 1200w, /hydrocore/landing/plant-${n}.webp 2400w` })

/** One plant, two shifts: drag the line to move from night (left) to day (right). Both pictures use the same camera. */
export default function DayNight({ start = 62, min = 2, sizes = '100vw', position = '78% 50%', className = '', children }: { start?: number; min?: number; sizes?: string; position?: string; className?: string; children?: React.ReactNode }) {
  const [x, setX] = useState(start)
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef(false)
  const set = (v: number) => setX(Math.min(98, Math.max(min, v)))
  const move = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect()
    if (drag.current && r) set(((e.clientX - r.left) / r.width) * 100)
  }
  const img = 'pointer-events-none absolute inset-0 h-full w-full select-none object-cover'
  return (
    <div ref={box} className={`relative overflow-hidden ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...src('night')} sizes={sizes} alt="Illustration of a hydrometallurgical plant at night: leach tanks, thickener, solvent extraction and tankhouse" fetchPriority="high" className={img} style={{ objectPosition: position }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...src('day')} sizes={sizes} alt="The same plant in daylight" className={img} style={{ objectPosition: position, clipPath: `inset(0 0 0 ${x}%)` }} />
      {children}
      <div
        role="slider" tabIndex={0} aria-label="Share of the picture shown at night" aria-orientation="horizontal" aria-valuemin={min} aria-valuemax={98} aria-valuenow={Math.round(x)} aria-valuetext={`${Math.round(x)}% night, ${Math.round(100 - x)}% day`}
        onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={move}
        onPointerUp={() => { drag.current = false }}
        onPointerCancel={() => { drag.current = false }}
        onKeyDown={(e) => {
          const d = { ArrowLeft: -3, ArrowDown: -3, ArrowRight: 3, ArrowUp: 3 }[e.key]
          if (d) { e.preventDefault(); set(x + d) } else if (e.key === 'Home') { e.preventDefault(); set(0) } else if (e.key === 'End') { e.preventDefault(); set(100) }
        }}
        className="group absolute inset-y-0 z-20 w-12 -translate-x-1/2 cursor-ew-resize touch-pan-y focus:outline-none"
        style={{ left: `${x}%` }}
      >
        <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/90" />
        <span aria-hidden="true" className="absolute left-1/2 top-[74%] flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#0b1220] shadow-lg ring-[#93D419] group-hover:ring-4 group-focus-visible:ring-4">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" /></svg>
        </span>
      </div>
      <span className="pointer-events-none absolute bottom-3 right-4 z-10 rounded bg-black/45 px-2 py-0.5 text-xs text-white">Illustration: HydroMetInsight</span>
    </div>
  )
}
