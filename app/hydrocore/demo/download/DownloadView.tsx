'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { platform, useInstall, type Platform } from '../install'

const NAMES: Record<Platform, string> = { windows: 'Windows', mac: 'Mac', linux: 'Linux', ios: 'iPhone and iPad', android: 'Android', other: 'this device' }

const DESKTOP: { os: Platform; title: string; how: string; icon: string }[] = [
  { os: 'windows', title: 'Windows', how: 'Open this page in Chrome or Edge on your Windows computer and select Install.', icon: 'Look for the HydroCore icon on your desktop. Not there? Open Start, find HydroCore and drag it onto the desktop. In Edge you can also tick “Create Desktop shortcut” when it asks.' },
  { os: 'mac', title: 'macOS', how: 'Open this page on your Mac. In Chrome or Edge select Install; in Safari choose File, then “Add to Dock”.', icon: 'HydroCore goes to your Applications. To keep it at hand, open it, right-click its Dock icon and choose Options, then “Keep in Dock”.' },
  { os: 'linux', title: 'Linux', how: 'Open this page in Chrome or Chromium on your Linux computer and select Install.', icon: 'HydroCore appears in your application menu. From there you can pin it or add it to the desktop.' },
]

const DownIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></svg>
)

export default function DownloadView() {
  const { inApp, done, help, install } = useInstall()
  const [os, setOs] = useState<Platform>('other')
  const [open, setOpen] = useState<Platform | null>(null)
  useEffect(() => setOs(platform()), [])

  const small = 'h-10 rounded-lg border border-[#2a3a5c] px-4 text-sm font-semibold text-white hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#93D419]'
  const mine = DESKTOP.find((d) => d.os === os)

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Link href="/hydrocore/demo" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <Image src="/logo1.png" alt="" width={32} height={32} className="h-8 w-8 object-contain" />HydroCore
        </Link>
        <Link href="/hydrocore/demo" className="py-2 text-sm font-semibold text-slate-300 hover:text-white">Open in browser</Link>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-20">
        <section className="flex flex-col items-center py-14 text-center sm:py-20">
          <Image src="/icon-512.png" alt="" width={112} height={112} priority className="h-28 w-28 rounded-[26px] border border-[#2a3a5c]" />
          <h1 className="mt-8 text-4xl font-bold tracking-tight sm:text-5xl">Download HydroCore</h1>
          <p className="mt-4 max-w-md text-lg text-slate-300">Flowsheets, mass balance and process calculators in their own window.</p>
          <div className="mt-8 flex flex-col items-center gap-4">
            {inApp ? (
              <p className="text-slate-300">You are already using the HydroCore app.</p>
            ) : done ? (
              <p role="status" className="max-w-md text-slate-300"><span className="block font-bold text-white">HydroCore is installed.</span>{mine ? mine.icon : 'Open it from your apps.'}</p>
            ) : (
              <>
                <button type="button" onClick={install} className="flex h-12 items-center gap-2.5 rounded-xl bg-[#93D419] px-7 text-base font-bold text-[#0b1220] hover:bg-[#a3e02c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  <DownIcon />{os === 'other' ? 'Install HydroCore' : `Install for ${NAMES[os]}`}
                </button>
                <p role="status" className="max-w-md text-sm leading-relaxed text-slate-300 empty:hidden">{help}</p>
              </>
            )}
            <p className="text-sm text-slate-400">Private preview. You need an invite code to sign in.</p>
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-[1.5fr_1fr]">
          <section className="rounded-3xl border border-[#1f2b45] bg-[#111c33] p-6 sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight">Desktop</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Its own window and icon. It updates by itself and needs an internet connection.</p>
            <ul className="mt-5">
              {DESKTOP.map((d) => {
                const here = d.os === os && !inApp && !done
                return (
                  <li key={d.os} className="border-t border-[#1f2b45] py-3.5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-base text-slate-200">{d.title}</span>
                      <span className="flex gap-2">
                        {here && <button type="button" onClick={install} aria-label={`Install for ${d.title}`} className={small}>Install</button>}
                        <button type="button" aria-expanded={open === d.os} aria-label={`How to install on ${d.title}`} onClick={() => setOpen(open === d.os ? null : d.os)} className={here ? 'h-10 px-2 text-sm font-semibold text-slate-300 hover:text-white' : small}>How to</button>
                      </span>
                    </div>
                    {open === d.os && (
                      <div className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-slate-300">
                        <p>{d.how}</p>
                        <p>{d.icon}</p>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="flex flex-col rounded-3xl border border-[#1f2b45] bg-[#111c33] p-6 sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight">Mobile</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">The calculators and the library work well on a phone. Flowsheets are easier on a computer.</p>
            <div className="mt-6 flex flex-1 flex-col items-center justify-center gap-4 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hydrocore-qr.svg" alt="QR code that opens this page" width={148} height={148} className="rounded-xl" />
              <p className="text-sm text-slate-300">Scan with your phone, then add HydroCore to the home screen.</p>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
