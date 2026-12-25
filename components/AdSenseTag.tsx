'use client'

import { usePathname } from 'next/navigation'

/** Google's ad code, for the public site only: HydroCore and the admin panel show no ads. */
export default function AdSenseTag() {
  const path = usePathname()
  if (path?.startsWith('/hydrocore/demo') || path?.startsWith('/admin')) return null
  return <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2342049878330495" crossOrigin="anonymous" />
}
