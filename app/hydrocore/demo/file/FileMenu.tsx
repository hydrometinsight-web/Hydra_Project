'use client'

import { useEffect, useRef, useState } from 'react'
import { TOOLS } from '@/lib/hydrocore/tools'
import { LIST_TAB } from '@/lib/hydrocore/tabs'
import { Btn, Field, inputCls } from '../d/[id]/ui'
import type { Doc } from './useDocument'

export type Extra = { label: string; run: () => void }

/** File menu and the Save as window, the same in every tool. */
export default function FileMenu({ doc, name, tool, extra = [] }: { doc: Doc; name: string; tool: string; extra?: Extra[] }) {
  const [open, setOpen] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('[data-filemenu]')) setOpen(false) }
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off)
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off) }
  }, [open])
  const row = 'flex w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-white/10'
  const Item = ({ run, keys, children }: { run: () => void; keys?: string; children: React.ReactNode }) => <button type="button" className={row} onClick={() => { setOpen(false); run() }}><span>{children}</span>{keys && <span className="text-[10.5px] text-slate-400">{keys}</span>}</button>
  const t = TOOLS.find((x) => x.slug === tool), { noun, auto } = doc
  const line = <div className="my-1 border-t border-[#1f2b45]" />
  return (
    <div data-filemenu className="relative shrink-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`h-8 rounded-md px-2.5 text-xs font-semibold ${open ? 'bg-[#1a2744] text-white' : 'text-slate-200 hover:bg-white/10'}`}>File ▾</button>
      {open && (
        <div className="absolute left-0 top-9 z-50 w-60 rounded-md border border-[#2a3a5c] bg-[#111c33] p-1 shadow-2xl">
          <a className={row} href={`${doc.list}#new`} target={LIST_TAB} onClick={() => setOpen(false)}>New {noun}…</a>
          <a className={row} href={doc.list} target={LIST_TAB} onClick={() => setOpen(false)}>Open a saved {noun}…</a>
          {line}
          <Item run={() => { void doc.save() }} keys="Ctrl+S">Save</Item>
          <Item run={() => doc.setAsking(true)} keys="Ctrl+Shift+S">Save as…</Item>
          <button type="button" role="menuitemcheckbox" aria-checked={auto} className={row} onClick={() => doc.setAuto(!auto)}><span>Save automatically</span><span className={auto ? 'font-bold text-[#93D419]' : 'text-slate-400'}>{auto ? 'On' : 'Off'}</span></button>
          {line}
          {extra.length > 0 && <>{extra.map((x) => <Item key={x.label} run={x.run}>{x.label}</Item>)}{line}</>}
          <Item run={doc.download}>Download a copy to this computer</Item>
          <Item run={() => file.current?.click()}>Open a file from this computer…</Item>
          {line}
          <Item run={() => { void doc.close() }}>Close this {noun}</Item>
          <a className={row} href="/hydrocore/demo" target="hc-home" onClick={() => setOpen(false)}>HydroCore home</a>
          {line}
          <div className="px-3 py-1 text-[10.5px] text-slate-400">{t?.title} version {t?.version}</div>
        </div>
      )}
      <input ref={file} type="file" accept=".hydrocore,application/json" aria-label="HydroCore file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void doc.openFile(f) }} />
      {doc.asking && <SaveAs name={name} noun={noun} auto={auto} onSaveAs={doc.saveAs} onClose={() => doc.setAsking(false)} />}
    </div>
  )
}

function SaveAs({ name, noun, auto, onSaveAs, onClose }: { name: string; noun: string; auto: boolean; onSaveAs: (name: string) => Promise<string | null>; onClose: () => void }) {
  const [v, setV] = useState(`${name.slice(0, 73)} copy`)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onPointerDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <form role="dialog" aria-label="Save as" className="w-full max-w-sm space-y-3 rounded-xl border border-[#2a3a5c] bg-[#111c33] p-5 shadow-2xl"
        onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onClose(); e.stopPropagation() }}
        onSubmit={async (e) => { e.preventDefault(); if (busy) return; if (!v.trim()) { setErr(`Give the ${noun} a name.`); return } setBusy(true); setErr(''); const x = await onSaveAs(v.trim()); if (x) { setErr(x); setBusy(false) } }}>
        <div className="text-sm font-bold text-white">Save as a new {noun}</div>
        <Field label="Name"><input autoFocus value={v} onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value.slice(0, 80))} className={inputCls} /></Field>
        <p className="text-[11px] leading-relaxed text-slate-400">{auto ? `You continue in the new ${noun}. The original stays as it is now.` : `You continue in the new ${noun}. The original stays as you last saved it.`}</p>
        {err && <p role="alert" className="text-xs text-red-300">{err}</p>}
        <div className="flex gap-2"><Btn onClick={onClose} disabled={busy}>Cancel</Btn><button type="submit" disabled={busy} className="h-8 flex-1 rounded-md bg-[#93D419] px-2.5 text-xs font-semibold text-[#0b1220] hover:brightness-110 disabled:opacity-40">{busy ? 'Saving…' : 'Save as new'}</button></div>
      </form>
    </div>
  )
}
