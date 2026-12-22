'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'

export function DesktopOnly() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0b1220] px-6 text-center text-white">
      <Image src="/logo1.png" alt="" width={64} height={64} priority className="h-16 w-16 object-contain" />
      <h1 className="mt-6 text-2xl font-bold tracking-tight">HydroCore runs on a computer</h1>
      <p className="mt-3 max-w-xs text-base leading-relaxed text-slate-300">Open this link on a Windows, Mac or Linux computer to use it.</p>
      <Link href="/" className="mt-8 flex h-12 items-center rounded-xl border border-[#2a3a5c] px-6 text-base font-semibold text-white">Read the news on HydroMetInsight</Link>
    </main>
  )
}

/** iPads introduce themselves as Macs, so they can only be recognised in the browser. */
export function TabletGate({ children }: { children: React.ReactNode }) {
  const [ipad, setIpad] = useState(false)
  useEffect(() => setIpad(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), [])
  return ipad ? <DesktopOnly /> : <>{children}</>
}
