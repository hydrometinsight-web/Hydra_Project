'use client'

import { useEffect, useState } from 'react'

type InstallEvent = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

// Chrome and Edge offer the install event once, soon after the first page loads, so it is caught
// by the layout and kept here until someone opens Settings.
let saved: InstallEvent | null = null
const CHANGED = 'hc-install-changed'
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    saved = e as InstallEvent
    window.dispatchEvent(new Event(CHANGED))
  })
  window.addEventListener('appinstalled', () => {
    saved = null
    window.dispatchEvent(new CustomEvent(CHANGED, { detail: 'installed' }))
  })
}

/** Loads this module on every HydroCore page. */
export function InstallListener() {
  return null
}

export type Platform = 'windows' | 'mac' | 'linux' | 'ios' | 'android' | 'other'
export function platform(): Platform {
  const ua = navigator.userAgent
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  if (/Windows/.test(ua)) return 'windows'
  if (/Macintosh/.test(ua)) return 'mac'
  if (/Linux|CrOS/.test(ua)) return 'linux'
  return 'other'
}

function steps(): string {
  const ua = navigator.userAgent
  const os = platform()
  if (os === 'ios') return 'Tap the Share button, then “Add to Home Screen”.'
  if (os === 'android') return 'Open the browser menu, then choose “Install app” or “Add to Home screen”.'
  if (/Edg\//.test(ua)) return 'Open the Edge menu (…), then Apps, then “Install this site as an app”. If HydroCore is already installed, open it from your apps.'
  if (/Chrome\//.test(ua)) return 'Click the install icon at the right of the address bar, or open the Chrome menu (⋮), then “Cast, save and share”, then “Install page as app”. If HydroCore is already installed, open it from your apps.'
  if (/Firefox\//.test(ua)) return 'Firefox may not be able to install web apps on this computer. Open this page in Chrome or Edge and install it from there.'
  if (/Safari\//.test(ua)) return 'In the menu bar choose File, then “Add to Dock”.'
  return 'Open this page in Chrome or Edge and install it from there.'
}

/** Install state and action, shared by Settings and the download page. */
export function useInstall() {
  const [inApp, setInApp] = useState(false)
  const [done, setDone] = useState(false)
  const [help, setHelp] = useState('')
  useEffect(() => {
    setInApp(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)
    const on = (e: Event) => { if ((e as CustomEvent).detail === 'installed') { setDone(true); setHelp('') } }
    window.addEventListener(CHANGED, on)
    return () => window.removeEventListener(CHANGED, on)
  }, [])
  async function install() {
    const e = saved
    if (!e) return setHelp(steps())
    saved = null // an install event can only be used once
    try {
      await e.prompt()
      await e.userChoice
    } catch {
      setHelp(steps())
    }
  }
  return { inApp, done, help, install }
}

export function InstallApp() {
  const { inApp, done, help, install } = useInstall()
  if (inApp) return <p className="text-sm text-slate-300">You are using the HydroCore app. It updates by itself.</p>
  if (done) return <p role="status" className="text-sm text-slate-300">HydroCore is installed. Open it from your apps, like any other program.</p>
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={install} className="h-10 self-start rounded-lg bg-[#93D419] px-5 text-sm font-bold text-[#0b1220] hover:bg-[#a3e02c]">Install app</button>
      <p role="status" className="text-sm text-slate-300 empty:hidden">{help}</p>
    </div>
  )
}
