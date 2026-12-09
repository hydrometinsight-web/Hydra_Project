'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

type P = { id: string; name: string; updatedAt: string }

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Projects({ projects }: { projects: P[] }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState<'' | 'blank' | 'example'>('')
  const [error, setError] = useState('')

  async function create(template: 'blank' | 'example') {
    setBusy(template)
    setError('')
    const res = await fetch('/api/hydrocore/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, template }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(data.error || 'Could not create the project.')
      setBusy('')
      return
    }
    router.push(`/hydrocore/demo/p/${data.id}`)
  }

  async function remove(p: P) {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return
    await fetch(`/api/hydrocore/projects/${p.id}`, { method: 'DELETE' })
    router.refresh()
  }

  return (
    <section id="projects" className="scroll-mt-6 rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Projects</h2>
          <p className="mt-1 text-sm text-slate-400">Each project holds one flowsheet and its mass balance. Your projects also appear in the left column. They are private to your invite.</p>
        </div>
      </div>

      <form
        id="new"
        className="mt-5 flex scroll-mt-6 flex-col gap-3 rounded-xl border border-[#1f2b45] bg-[#0b1220] p-4 lg:flex-row lg:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          create('blank')
        }}
      >
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="pname" className="text-xs font-semibold text-slate-300">New project name</label>
          <input
            id="pname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Cu SX circuit, option 2"
            maxLength={80}
            className="h-11 rounded-lg border border-[#1f2b45] bg-[#111c33] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!!busy}
          className="h-11 rounded-lg bg-[#93D419] px-4 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-50"
        >
          {busy === 'blank' ? 'Creating…' : '+ Blank flowsheet'}
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => create('example')}
          className="h-11 rounded-lg border border-[#1f2b45] px-4 text-sm font-semibold text-white hover:bg-white/5 disabled:opacity-50"
        >
          {busy === 'example' ? 'Creating…' : 'Start from Cu SX/EW example'}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}

      {projects.length === 0 ? (
        <p className="mt-5 text-sm text-slate-400">No projects yet. Start with the example to see how a balance closes, then change the numbers.</p>
      ) : (
        <ul className="mt-5 divide-y divide-[#1f2b45]">
          {projects.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1a2744]">
                <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#93D419" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 6h5v4H4zM15 14h5v4h-5zM9 8h4v8h2" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`/hydrocore/demo/p/${p.id}`} className="block truncate text-sm font-semibold text-white hover:text-[#93D419]">
                  {p.name}
                </Link>
                <span className="text-xs text-slate-500">Mass balance · edited {fmt(p.updatedAt)}</span>
              </div>
              <Link href={`/hydrocore/demo/p/${p.id}`} className="text-sm font-semibold text-[#93D419]">Open →</Link>
              <button type="button" onClick={() => remove(p)} className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-white/5 hover:text-red-300" aria-label={`Delete ${p.name}`}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
