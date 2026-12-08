'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function DemoLogin() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/hydrocore/demo/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Sign-in failed')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-8">
      <label htmlFor="demo-code" className="text-sm font-medium text-gray-200">
        Invite code
      </label>
      <input
        id="demo-code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="HC-XXXX-XXXX"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 px-4 py-3 font-mono text-lg tracking-wider text-white placeholder:text-gray-500 focus:border-[#93D419] focus:outline-none"
      />
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !code.trim()}
        className="mt-4 w-full rounded-lg bg-[#93D419] px-4 py-3 font-semibold text-gray-900 hover:bg-[#7fb315] disabled:opacity-50"
      >
        {busy ? 'Checking…' : 'Open the demo'}
      </button>
    </form>
  )
}
