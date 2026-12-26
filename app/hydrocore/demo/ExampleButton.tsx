'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { openDoc } from '@/lib/hydrocore/tabs'

/** Creates the Cu heap leach + SX/EW example project and opens it. */
export default function ExampleButton({ className, label = 'Open Cu SX-EW example' }: { className?: string; label?: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function go() {
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/hydrocore/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: 'example' }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok || !d.id) throw new Error(d.error || 'Could not create the example.')
      openDoc('p', d.id)
      setBusy(false)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the example.')
      setBusy(false)
    }
  }
  return (
    <>
      <button type="button" onClick={go} disabled={busy} className={className}>
        {busy ? 'Opening…' : label}
      </button>
      {error && <span role="alert" className="text-xs text-red-300">{error}</span>}
    </>
  )
}
