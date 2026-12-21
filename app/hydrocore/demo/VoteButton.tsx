'use client'

import { useState } from 'react'

/** "I want this" toggle for a planned tool. One vote per invite, stored on the server. */
export default function VoteButton({ slug, initialCount, initialVoted }: { slug: string; initialCount: number; initialVoted: boolean }) {
  const [count, setCount] = useState(initialCount)
  const [voted, setVoted] = useState(initialVoted)
  const [busy, setBusy] = useState(false)
  async function toggle() {
    setBusy(true)
    const next = !voted
    setVoted(next)
    setCount((c) => Math.max(0, c + (next ? 1 : -1)))
    try {
      const r = await fetch('/api/hydrocore/votes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, on: next }),
      })
      const d = await r.json().catch(() => null)
      if (!r.ok || !d) throw new Error()
      setVoted(!!d.voted)
      setCount(Number(d.count) || 0)
    } catch {
      setVoted(!next)
      setCount((c) => Math.max(0, c + (next ? -1 : 1)))
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={voted}
      className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[13px] font-semibold ${
        voted ? 'border-[#93D419] bg-[#93D419]/10 text-[#93D419]' : 'border-[#2a3a5c] text-white hover:border-[#93D419]'
      }`}
    >
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill={voted ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
      {voted ? 'You want this' : 'I want this'}
      <span className="rounded bg-white/10 px-1.5 text-xs font-bold text-slate-200">{count}</span>
    </button>
  )
}
