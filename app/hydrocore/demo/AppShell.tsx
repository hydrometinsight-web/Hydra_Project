import Link from 'next/link'
import { Logo, Badge } from './ui'
import DemoSignOut from './DemoSignOut'
import NewProjectButton from './NewProjectModal'

type P = { id: string; name: string; updatedAt: Date }

const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** Signed-in layout: projects and tools in a left column, the page on the right. */
export default function AppShell({ label, projects, active, children }: { label: string; projects: P[]; active?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#0b1220] text-white">
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-[#1f2b45] bg-[#0b1220] lg:flex">
        <div className="flex items-center gap-2 px-4 py-4">
          <Logo />
        </div>
        <div className="px-4"><Badge /></div>
        <div className="px-3 pt-5">
          <NewProjectButton className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#93D419] text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c]" />
        </div>
        <nav aria-label="Projects and tools" className="mt-5 flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ scrollbarColor: '#1f2b45 #0b1220', scrollbarWidth: 'thin' }}>
          <div className="flex items-center px-4 pb-2 text-[11px] font-bold tracking-widest text-slate-500">
            PROJECTS <span className="ml-auto font-normal">{projects.length}</span>
          </div>
          <ul className="px-2 pb-3">
            {projects.length === 0 && <li className="px-2 py-2 text-xs text-slate-500">No projects yet.</li>}
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/hydrocore/demo/p/${p.id}`} className="group flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-white/5">
                  <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#93D419" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M4 6h5v4H4zM15 14h5v4h-5zM9 8h4v8h2" /></svg>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-slate-200 group-hover:text-white">{p.name}</span>
                    <span className="block text-[11px] text-slate-500">{ago(p.updatedAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2 border-t border-[#1f2b45] px-4 py-3 text-xs text-slate-400">
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <DemoSignOut />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-[#1f2b45] bg-[#111c33] px-4 py-3 lg:hidden">
          <Logo />
          <div className="ml-auto"><DemoSignOut /></div>
        </header>
        {children}
      </div>
    </div>
  )
}
