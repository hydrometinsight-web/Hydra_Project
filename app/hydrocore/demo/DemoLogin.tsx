'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

// Groups typed or pasted input as HC-XXXX-XXXX.
function formatCode(raw: string) {
  let s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (s === 'H' || s === 'HC') return s // still typing the prefix
  if (s.startsWith('HC')) s = s.slice(2)
  s = s.slice(0, 8)
  if (!s) return ''
  return 'HC-' + (s.length > 4 ? `${s.slice(0, 4)}-${s.slice(4)}` : s)
}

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

  async function paste() {
    try {
      const t = await navigator.clipboard.readText()
      setCode(formatCode(t))
      setError('')
    } catch {
      document.getElementById('demo-code')?.focus()
    }
  }

  const complete = /^HC-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor="demo-code" className="text-sm font-semibold text-slate-200">
          Invite code
        </label>
        <div
          className={`flex h-14 items-center gap-2 rounded-[10px] border-[1.5px] bg-[#0b1220] px-3.5 focus-within:border-[#93D419] ${
            error ? 'border-red-400' : 'border-[#1f2b45]'
          }`}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
          </svg>
          <input
            id="demo-code"
            value={code}
            onChange={(e) => {
              setCode(formatCode(e.target.value))
              setError('')
            }}
            placeholder="HC-XXXX-XXXX"
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={!!error}
            aria-describedby="demo-code-help"
            className="min-w-0 flex-1 border-0 bg-transparent font-mono text-xl tracking-[2px] text-white placeholder:text-slate-600 focus:outline-none"
          />
          <button
            type="button"
            onClick={paste}
            className="h-8 rounded-md border border-[#1f2b45] px-2.5 text-xs text-slate-400 hover:text-white"
          >
            Paste
          </button>
        </div>
        {error ? (
          <p id="demo-code-help" role="alert" className="text-sm text-red-300">
            {error}
          </p>
        ) : (
          <p id="demo-code-help" className="text-xs text-slate-400">
            Format HC-XXXX-XXXX · dashes are added for you
          </p>
        )}
      </div>
      <p className="text-sm text-slate-300">You stay signed in on this device for 30 days.</p>
      <button
        type="submit"
        disabled={busy || !complete}
        className="h-[52px] w-full rounded-[10px] bg-[#93D419] text-base font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-50"
      >
        {busy ? 'Checking…' : 'Open workspace →'}
      </button>
    </form>
  )
}
