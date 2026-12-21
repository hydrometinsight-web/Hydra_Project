'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import NewProjectButton from './NewProjectModal'
import ExampleButton from './ExampleButton'

type P = { id: string; name: string; updatedAt: string }

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Projects({ projects }: { projects: P[] }) {
  const router = useRouter()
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
          <p className="mt-1 text-sm text-slate-300">Each project holds one flowsheet and its mass balance. Projects are private to your invite.</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <NewProjectButton className="h-11 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c]" />
        <ExampleButton className="h-11 rounded-lg border border-[#2c4a1c] px-5 text-sm font-semibold text-white hover:border-[#93D419] disabled:opacity-60" />
      </div>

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
