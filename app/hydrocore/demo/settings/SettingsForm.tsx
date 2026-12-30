'use client'

import { keepTheme } from '@/lib/hydrocore/theme'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { COMMODITIES } from '@/lib/hydrocore/projectInfo'
import { InstallApp } from '../install'
import { makeNum, units, type HcSettings } from '@/lib/hydrocore/settings'

const field =
  'h-10 w-full rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#93D419] focus:outline-none'
const lbl = 'mb-1.5 block text-xs font-semibold text-slate-300'

function Card({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#1f2b45] bg-[#111c33] p-5 sm:p-6">
      <h2 className="text-base font-bold text-white">{title}</h2>
      {desc && <p className="mt-1 text-sm text-slate-400">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Choice<T extends string | number>({ value, options, onChange, name }: { value: T; options: { v: T; t: string; d?: string; disabled?: boolean }[]; onChange: (v: T) => void; name: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((o) => (
        <label
          key={String(o.v)}
          className={`flex gap-3 rounded-xl border p-3 ${o.disabled ? 'cursor-not-allowed border-[#1f2b45] opacity-50' : value === o.v ? 'cursor-pointer border-[#93D419] bg-[#93D419]/5' : 'cursor-pointer border-[#1f2b45] hover:bg-white/5'}`}
        >
          <input type="radio" name={name} checked={value === o.v} disabled={o.disabled} onChange={() => onChange(o.v)} className="mt-1 accent-[#93D419]" />
          <span>
            <span className="block text-sm font-semibold text-white">{o.t}</span>
            {o.d && <span className="block text-xs text-slate-400">{o.d}</span>}
          </span>
        </label>
      ))}
    </div>
  )
}

export default function SettingsForm({ initial, label, projectCount }: { initial: HcSettings; label: string; projectCount: number }) {
  const router = useRouter()
  const [s, setS] = useState<HcSettings>(initial)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const set = <K extends keyof HcSettings>(k: K, v: HcSettings[K]) => {
    setS((x) => ({ ...x, [k]: v }))
    setState('idle')
  }
  const dirty = JSON.stringify(s) !== JSON.stringify(initial)

  async function save() {
    setState('saving')
    const r = await fetch('/api/hydrocore/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: s }),
    }).catch(() => null)
    if (r && r.ok) {
      setState('saved')
      keepTheme(s.theme)
      router.refresh()
    } else setState('error')
  }

  async function signOut() {
    await fetch('/api/hydrocore/demo/session', { method: 'DELETE' })
    router.push('/hydrocore/demo')
    router.refresh()
  }

  const n = makeNum(s)
  const u = units(s.units)

  return (
    <div className="flex flex-col gap-5 pb-24">
      <Card title="Profile" desc="Shown in the sidebar and used as “Prepared by” on new projects.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="st-name" className={lbl}>Full name</label>
            <input id="st-name" value={s.name} maxLength={60} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Emre Kaçaner" className={field} />
          </div>
          <div>
            <label htmlFor="st-role" className={lbl}>Role</label>
            <input id="st-role" value={s.role} maxLength={60} onChange={(e) => set('role', e.target.value)} placeholder="e.g. Process engineer" className={field} />
          </div>
          <div>
            <label htmlFor="st-company" className={lbl}>Company</label>
            <input id="st-company" value={s.company} maxLength={80} onChange={(e) => set('company', e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="st-email" className={lbl}>Email</label>
            <input id="st-email" type="email" value={s.email} maxLength={120} onChange={(e) => set('email', e.target.value)} placeholder="For HydroCore updates" className={field} />
          </div>
        </div>
      </Card>

      <Card title="Units & number format" desc="Values are stored in metric; this changes how flows and masses are shown and entered. Concentrations stay in g/L.">
        <Choice
          name="st-units"
          value={s.units}
          onChange={(v) => set('units', v)}
          options={[
            { v: 'metric', t: 'Metric (SI)', d: 'm³/h · kg/h · g/L' },
            { v: 'us', t: 'US customary', d: 'US gpm · lb/h · g/L' },
          ]}
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="st-dec" className={lbl}>Significant figures in results</label>
            <select id="st-dec" value={s.decimals} onChange={(e) => set('decimals', Number(e.target.value) as 2 | 3 | 4)} className={field}>
              <option value={2}>2</option>
              <option value={3}>3 (default)</option>
              <option value={4}>4</option>
            </select>
          </div>
          <div>
            <label htmlFor="st-sep" className={lbl}>Decimal separator</label>
            <select id="st-sep" value={s.decimalSep} onChange={(e) => set('decimalSep', e.target.value as '.' | ',')} className={field}>
              <option value=".">Point · 1,234.5</option>
              <option value=",">Comma · 1.234,5</option>
            </select>
          </div>
        </div>
        <div className="mt-4 rounded-lg border border-[#1f2b45] bg-[#0b1220] px-4 py-3 font-mono text-sm text-slate-300">
          <span className="text-slate-500">Preview: </span>
          {n(u.flowOut(125.5))} {u.flowUnit} · {n(u.massOut(977.3))} {u.massUnit} · {n(0.04567)} g/L · {n(u.massOut(18250))} {u.massUnit}
        </div>
      </Card>

      <Card title="Appearance">
        <Choice
          name="st-theme"
          value={s.theme}
          onChange={(v) => {
            set('theme', v)
            // Preview straight away; saved with the other settings
            document.querySelector('[data-hc-root]')?.classList.toggle('hc-light', v === 'light')
          }}
          options={[
            { v: 'dark', t: 'Dark', d: 'Default HydroCore theme' },
            { v: 'light', t: 'Light', d: 'Bright background for daylight and printing' },
          ]}
        />
        <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#1f2b45] p-3">
          <span>
            <span className="block text-sm font-semibold text-white">Grid dots on the flowsheet canvas</span>
            <span className="block text-xs text-slate-400">Helps line up units; turn off for clean screenshots.</span>
          </span>
          <input type="checkbox" checked={s.gridDots} onChange={(e) => set('gridDots', e.target.checked)} className="h-5 w-5 accent-[#93D419]" />
        </label>
      </Card>

      <Card title="Home page" desc="Both have the same tools. You can switch back at any time.">
        <div className="grid gap-3 sm:grid-cols-2">
          {([['plant', 'Plant', 'One picture of a plant with your last work and every tool on it'], ['cards', 'Cards', 'Left menu and a card with a description for each tool']] as const).map(([v, t, d]) => (
            <label key={v} className={`cursor-pointer overflow-hidden rounded-xl border ${s.home === v ? 'border-[#93D419] bg-[#93D419]/5' : 'border-[#1f2b45] hover:bg-white/5'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/hydrocore/home/preview-${v}-${s.theme}.webp`} alt="" width={640} height={347} className="h-auto w-full" />
              <span className="flex gap-3 p-3">
                <input type="radio" name="st-home" checked={s.home === v} onChange={() => set('home', v)} className="mt-1 accent-[#93D419]" />
                <span>
                  <span className="block text-sm font-semibold text-white">{t}</span>
                  <span className="block text-xs text-slate-400">{d}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </Card>

      <Card title="New project defaults" desc="Pre-filled in the New project dialog. You can still change them per project.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="st-comm" className={lbl}>Default commodity / process</label>
            <select id="st-comm" value={s.defaultCommodity} onChange={(e) => set('defaultCommodity', e.target.value)} className={field}>
              <option value="">None</option>
              {COMMODITIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="st-hrs" className={lbl}>Default operating hours per year</label>
            <input id="st-hrs" type="number" min={1} max={8784} value={s.defaultHours} onChange={(e) => set('defaultHours', Number(e.target.value))} className={field} />
          </div>
        </div>
      </Card>

      <Card title="HydroCore app" desc="Opens HydroCore in its own window with its own icon. An internet connection is still needed.">
        <InstallApp />
      </Card>

      <Card title="Access">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="min-w-0 flex-1">
            <div className="text-slate-300">Invite: <span className="font-semibold text-white">{label}</span></div>
            <div className="text-xs text-slate-500">{projectCount} {projectCount === 1 ? 'project' : 'projects'} · private preview. Projects are private to this invite.</div>
          </div>
          <button type="button" onClick={signOut} className="h-10 rounded-lg border border-[#1f2b45] px-4 text-sm font-semibold text-slate-200 hover:bg-white/5">Sign out</button>
        </div>
      </Card>

      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#1f2b45] bg-[#0b1220]/95 backdrop-blur lg:left-[260px]">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
          <span className="text-sm" aria-live="polite">
            {state === 'saving' ? <span className="text-slate-400">Saving…</span>
              : state === 'saved' ? <span className="text-[#93D419]">Settings saved</span>
              : state === 'error' ? <span className="text-red-300">Could not save. Try again.</span>
              : dirty ? <span className="text-amber-300">Unsaved changes</span> : <span className="text-slate-500">All settings saved</span>}
          </span>
          <button type="button" disabled={!dirty && state !== 'error'} onClick={() => { setS(initial); document.querySelector('[data-hc-root]')?.classList.toggle('hc-light', initial.theme === 'light') }} className="ml-auto h-10 rounded-lg px-4 text-sm font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-40">Discard</button>
          <button type="button" disabled={(!dirty && state !== 'error') || state === 'saving'} onClick={save} className="h-10 rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c] disabled:opacity-40">Save settings</button>
        </div>
      </div>
    </div>
  )
}
