'use client'

import { useRouter } from 'next/navigation'

export default function DemoSignOut() {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch('/api/hydrocore/demo/session', { method: 'DELETE' })
        router.refresh()
      }}
      className="rounded-lg border border-white/15 px-3 py-1.5 text-sm hover:bg-white/10"
    >
      Sign out
    </button>
  )
}
