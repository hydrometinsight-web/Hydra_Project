'use client'

import Image from 'next/image'
import '../hc-light.css'
import FileMenu, { type Extra } from './FileMenu'
import type { Doc } from './useDocument'

/** Top bar of everything that opens in its own tab: logo, File, name and one save button that also shows the state. */
export default function AppBar({ doc, tool, name, onName, extra, children }: { doc: Doc; tool: string; name: string; onName: (v: string) => void; extra?: Extra[]; children?: React.ReactNode }) {
  const { noun, status, elsewhere, pending } = doc, Noun = noun[0].toUpperCase() + noun.slice(1)
  const btn = 'h-8 rounded-md border border-[#1f2b45] px-3'
  return (
    <>
      <header className="flex h-11 shrink-0 items-center gap-1.5 border-b border-[#1f2b45] bg-[#0b1220] px-2">
        <a href={doc.list} title={`All ${noun}s`} aria-label={`All ${noun}s`} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); void doc.leave(() => { doc.drop(); window.location.assign(doc.list) }) }}
          className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-white/10">
          <Image src="/logo1.png" alt="" width={28} height={28} priority className="h-7 w-7 object-contain" />
        </a>
        <FileMenu doc={doc} name={name} tool={tool} extra={extra} />
        <input
          aria-label={`${Noun} name`} title="Click to rename"
          value={name}
          onChange={(e) => onName(e.target.value.slice(0, 80))}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur() }}
          style={{ width: `calc(${Math.max(8, name.length)}ch + 1.25rem)` }}
          className="h-8 min-w-0 max-w-[50vw] truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-semibold text-white hover:border-[#1f2b45] focus:border-[#93D419] focus:outline-none"
        />
        <span className="min-w-0 flex-1" />
        {children}
        <span role="status" className="shrink-0 text-xs text-red-300">{!elsewhere && status === 'error' ? doc.error : ''}</span>
        <button type="button" onClick={() => { void doc.save() }} disabled={elsewhere || !!doc.newer || status === 'saving' || status === 'saved'} title={status === 'saved' ? `All changes saved${doc.savedAt ? ` at ${doc.savedAt}` : ''}` : 'Save (Ctrl+S)'}
          className="h-8 w-[84px] shrink-0 rounded-md bg-[#93D419] text-xs font-bold text-[#0b1220] hover:brightness-110 disabled:bg-transparent disabled:font-semibold disabled:text-slate-400">{elsewhere ? 'Not saving' : status === 'saving' ? 'Saving…' : status === 'saved' ? '✓ Saved' : 'Save'}</button>
      </header>
      {pending && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div role="alertdialog" aria-label="Unsaved changes" className="w-full max-w-sm rounded-xl border border-[#2a3a5c] bg-[#111c33] p-5 shadow-2xl" onKeyDown={(e) => { if (e.key === 'Escape') doc.setPending(null); e.stopPropagation() }}>
            <div className="text-sm font-bold text-white">Save the changes to “{name}”?</div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{status === 'error' ? doc.error : 'Changes you do not save are lost.'}</p>
            <div className="mt-4 flex gap-2 text-xs font-semibold">
              <button type="button" onClick={() => { doc.drop(); pending.go() }} className={`${btn} text-red-300 hover:bg-red-500/10`}>Do not save</button>
              <button type="button" onClick={() => doc.setPending(null)} className={`${btn} ml-auto text-slate-200 hover:bg-white/5`}>Cancel</button>
              <button type="button" autoFocus onClick={async () => { if (await doc.save()) pending.go() }} className="h-8 rounded-md bg-[#93D419] px-3 text-[#0b1220] hover:brightness-110">Save and close</button>
            </div>
          </div>
        </div>
      )}
      {elsewhere && <div role="alert" className="flex items-center gap-3 border-b border-[#1f2b45] bg-[#3b2a0f] px-4 py-2 text-xs text-amber-200">This {noun} was opened in another tab, so changes here are no longer saved.<button type="button" onClick={() => window.location.reload()} className="rounded-md border border-amber-300/50 px-2.5 py-1 font-semibold hover:bg-white/10">Continue in this tab</button></div>}
      {!elsewhere && doc.newer && <div role="alert" className="flex flex-wrap items-center gap-2 border-b border-[#1f2b45] bg-[#3b2a0f] px-4 py-2 text-xs text-amber-200"><span className="mr-1">This {noun} was changed on another computer at {new Date(doc.newer).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. Your last changes are not saved yet.</span>
        <button type="button" onClick={() => { void doc.keepMine() }} title="The other state stays in the version history" className="rounded-md border border-amber-300/50 px-2.5 py-1 font-semibold hover:bg-white/10">Keep mine</button>
        <button type="button" onClick={() => { doc.drop(); window.location.reload() }} title="Your changes since the last save are lost" className="rounded-md border border-amber-300/50 px-2.5 py-1 font-semibold hover:bg-white/10">Open the other one</button></div>}
      {doc.notice && <div role="status" className="flex items-center gap-3 border-b border-[#1f2b45] bg-[#1a2744] px-4 py-2 text-xs text-slate-200">{doc.notice}<button type="button" aria-label="Close message" onClick={() => doc.setNotice('')} className="ml-auto text-base leading-none">×</button></div>}
    </>
  )
}
