'use client'

import { useEffect, useRef, useState } from 'react'
import { toolVersion } from '@/lib/hydrocore/tools'
import { Btn, Field, inputCls } from './ui'

/** File menu and the Save as window. */
export default function FileMenu({ name, auto, onAuto, onSave, onSaveAs, onDownload, onOpenFile, asking, onAsk, onClose }: {
  name: string; auto: boolean; onAuto: (on: boolean) => void
  onSave: () => void; onSaveAs: (name: string) => Promise<string | null>
  onDownload: () => void; onOpenFile: (f: File) => void
  /** The Save as window, also opened with Ctrl+Shift+S. */
  asking: boolean; onAsk: (on: boolean) => void
  onClose: () => void
}) {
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
  const line = <div className="my-1 border-t border-[#1f2b45]" />
  return (
    <div data-filemenu className="relative shrink-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`h-8 rounded-md px-2.5 text-xs font-semibold ${open ? 'bg-[#1a2744] text-white' : 'text-slate-200 hover:bg-white/10'}`}>File ▾</button>
      {open && (
        <div className="absolute left-0 top-9 z-50 w-60 rounded-md border border-[#2a3a5c] bg-[#111c33] p-1 shadow-2xl">
          <a className={row} href="/hydrocore/demo/tools/pfd-pid#new" target="hc-drawings" onClick={() => setOpen(false)}>New drawing…</a>
          <a className={row} href="/hydrocore/demo/tools/pfd-pid" target="hc-drawings" onClick={() => setOpen(false)}>Open a saved drawing…</a>
          {line}
          <Item run={onSave} keys="Ctrl+S">Save</Item>
          <Item run={() => onAsk(true)} keys="Ctrl+Shift+S">Save as…</Item>
          <button type="button" role="menuitemcheckbox" aria-checked={auto} className={row} onClick={() => onAuto(!auto)}><span>Save automatically</span><span className={auto ? 'font-bold text-[#93D419]' : 'text-slate-400'}>{auto ? 'On' : 'Off'}</span></button>
          {line}
          <Item run={onDownload}>Download a copy to this computer</Item>
          <Item run={() => file.current?.click()}>Open a file from this computer…</Item>
          {line}
          <Item run={onClose}>Close this drawing</Item>
          <a className={row} href="/hydrocore/demo" target="hc-home" onClick={() => setOpen(false)}>HydroCore home</a>
          {line}
          <div className="px-3 py-1 text-[10.5px] text-slate-400">PFD &amp; P&amp;ID version {toolVersion('pfd-pid')}</div>
        </div>
      )}
      <input ref={file} type="file" accept=".hydrocore,application/json" aria-label="Drawing file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onOpenFile(f) }} />
      {asking && <SaveAs name={name} auto={auto} onSaveAs={onSaveAs} onClose={() => onAsk(false)} />}
    </div>
  )
}

function SaveAs({ name, auto, onSaveAs, onClose }: { name: string; auto: boolean; onSaveAs: (name: string) => Promise<string | null>; onClose: () => void }) {
  const [v, setV] = useState(`${name.slice(0, 73)} copy`)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onPointerDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <form role="dialog" aria-label="Save as" className="w-full max-w-sm space-y-3 rounded-xl border border-[#2a3a5c] bg-[#111c33] p-5 shadow-2xl"
        onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onClose(); e.stopPropagation() }}
        onSubmit={async (e) => { e.preventDefault(); if (busy) return; if (!v.trim()) { setErr('Give the drawing a name.'); return } setBusy(true); setErr(''); const x = await onSaveAs(v.trim()); if (x) { setErr(x); setBusy(false) } }}>
        <div className="text-sm font-bold text-white">Save as a new drawing</div>
        <Field label="Name"><input autoFocus value={v} onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value.slice(0, 80))} className={inputCls} /></Field>
        <p className="text-[11px] leading-relaxed text-slate-400">{auto ? 'You continue in the new drawing. The original stays as it is now.' : 'You continue in the new drawing. The original stays as you last saved it.'}</p>
        {err && <p role="alert" className="text-xs text-red-300">{err}</p>}
        <div className="flex gap-2"><Btn onClick={onClose} disabled={busy}>Cancel</Btn><button type="submit" disabled={busy} className="h-8 flex-1 rounded-md bg-[#93D419] px-2.5 text-xs font-semibold text-[#0b1220] hover:brightness-110 disabled:opacity-40">{busy ? 'Saving…' : 'Save as new'}</button></div>
      </form>
    </div>
  )
}
