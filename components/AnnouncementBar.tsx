'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'

const KEY = 'hmi-announce-hydrocore-v2'

/** Which design the live site shows. Options A-D are drawn by HydroCoreBar below. */
export const LIVE_VARIANT: Variant = 'D3'
export type Variant = 'A' | 'B' | 'C' | 'D' | 'D1' | 'D2' | 'D3' | 'D4'

const FEATURES = ['Mass balance with recycles', 'SX McCabe-Thiele staging', 'PFD & P&ID drawings', 'Electrowinning & reagent dosing']

export default function AnnouncementBar() {
  const pathname = usePathname()
  const [show, setShow] = useState(false)

  useEffect(() => {
    try {
      setShow(localStorage.getItem(KEY) !== 'dismissed')
    } catch {
      setShow(true)
    }
  }, [])

  if (!show || pathname?.startsWith('/hydrocore')) return null

  const dismiss = () => {
    setShow(false)
    try {
      localStorage.setItem(KEY, 'dismissed')
    } catch {
      /* storage unavailable: hide for this visit only */
    }
  }

  return <HydroCoreBar variant={LIVE_VARIANT} onDismiss={dismiss} />
}

function Logo({ size = 22, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-md ${dark ? 'bg-[#0b1220]' : 'bg-[#93D419]'}`} style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke={dark ? '#93D419' : '#0b1220'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 3h6M10 3v6L4 19a2 2 0 002 3h12a2 2 0 002-3l-6-10V3" />
      </svg>
    </span>
  )
}

function Close({ onClick, dark = false }: { onClick: () => void; dark?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label="Dismiss announcement"
      className={`absolute right-2 top-1/2 -translate-y-1/2 p-2 ${dark ? 'text-[#0b1220]/60 hover:text-[#0b1220]' : 'text-slate-500 hover:text-slate-200'}`}>
      <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth={2} d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  )
}

/** Small animated flowsheet: leach tank -> SX column -> EW cell, with moving dots on the streams. */
function MiniFlow() {
  return (
    <svg aria-hidden="true" width="132" height="30" viewBox="0 0 132 30" className="hidden shrink-0 md:block">
      <style>{`.hc-dot{animation:hcflow 2.4s linear infinite}@keyframes hcflow{from{stroke-dashoffset:24}to{stroke-dashoffset:0}}@media (prefers-reduced-motion: reduce){.hc-dot{animation:none}}`}</style>
      <path d="M4 6V26H26V6" fill="none" stroke="#93D419" strokeWidth="1.6" />
      <path d="M15 3V18M10 16L15 18L20 16" fill="none" stroke="#93D419" strokeWidth="1.4" />
      <rect x="54" y="3" width="14" height="24" rx="6" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
      <rect x="98" y="9" width="30" height="16" fill="none" stroke="#93D419" strokeWidth="1.6" />
      {[104, 110, 116, 122].map((x) => <path key={x} d={`M${x} 11V23`} stroke="#93D419" strokeWidth="1" />)}
      <path className="hc-dot" d="M26 16H54" stroke="#e5e7eb" strokeWidth="2" strokeDasharray="3 9" />
      <path className="hc-dot" d="M68 16H98" stroke="#e5e7eb" strokeWidth="2" strokeDasharray="3 9" />
    </svg>
  )
}

export function HydroCoreBar({ variant, onDismiss }: { variant: Variant; onDismiss: () => void }) {
  // A: bright lime strip, dark text and a dark button. Loudest option.
  if (variant === 'A') {
    return (
      <div className="relative bg-[#93D419] text-[#0b1220]">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-10 py-2.5 text-sm">
          <Logo dark />
          <span className="font-extrabold tracking-tight">HydroCore</span>
          <span className="hidden font-medium md:inline">The flowsheet simulator built for hydrometallurgy: mass balance, SX staging, PFD &amp; P&amp;ID in your browser.</span>
          <span className="hidden font-medium sm:inline md:hidden">Flowsheet simulator for hydromet.</span>
          <Link href="/hydrocore" className="whitespace-nowrap rounded-full bg-[#0b1220] px-3.5 py-1 text-xs font-bold text-[#93D419] shadow-sm hover:bg-black">
            Join the waitlist →
          </Link>
        </div>
        <Close onClick={onDismiss} dark />
      </div>
    )
  }

  // B: dark strip with a live mini flowsheet and an outlined lime button.
  if (variant === 'B') {
    return (
      <div className="relative border-b border-[#93D419]/30 bg-[#0b1220] text-slate-200">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-4 px-10 py-2 text-sm">
          <MiniFlow />
          <span className="hidden sm:inline"><b className="text-white">HydroCore</b> · Draw a leach, SX and EW flowsheet and get the mass balance in seconds.</span>
          <span className="sm:hidden"><b className="text-white">HydroCore</b> simulator</span>
          <Link href="/hydrocore" className="whitespace-nowrap rounded-md border border-[#93D419] px-3 py-1 text-xs font-bold text-[#93D419] hover:bg-[#93D419] hover:text-[#0b1220]">
            Join the waitlist →
          </Link>
        </div>
        <Close onClick={onDismiss} />
      </div>
    )
  }

  // C: dark strip with a rotating feature line and a solid lime button.
  if (variant === 'C') return <BarC onDismiss={onDismiss} />
  if (variant === 'D1' || variant === 'D2' || variant === 'D3' || variant === 'D4') return <BarD variant={variant} onDismiss={onDismiss} />

  // D: taller two-tone banner with logo, tagline and two buttons.
  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-[#0b1220] via-[#0f2238] to-[#12324a] text-slate-200">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.15]" style={{ backgroundImage: 'radial-gradient(#93D419 1px, transparent 1px)', backgroundSize: '14px 14px', maskImage: 'linear-gradient(90deg, transparent 40%, #000)' }} />
      <div className="relative mx-auto flex max-w-7xl items-center gap-4 px-6 py-3 pr-12 sm:px-10">
        <Logo size={34} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold text-white">HydroCore</span>
            <span className="hidden whitespace-nowrap rounded bg-[#93D419]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#93D419] sm:inline">Early access</span>
          </div>
          <p className="hidden truncate text-xs text-slate-400 sm:block">Flowsheet simulator for hydrometallurgy · mass balance · SX staging · PFD &amp; P&amp;ID</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Link href="/hydrocore" className="hidden rounded-md border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-400 md:inline-block">See what it does</Link>
          <Link href="/hydrocore" className="rounded-md bg-[#93D419] px-3.5 py-1.5 text-xs font-bold text-[#0b1220] hover:brightness-110">Join the waitlist →</Link>
        </div>
      </div>
      <Close onClick={onDismiss} />
    </div>
  )
}

function BarC({ onDismiss }: { onDismiss: () => void }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % FEATURES.length), 2800)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="relative border-b border-gray-800 bg-[#0b1220] text-slate-200">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-10 py-2 text-sm">
        <span className="flex items-center gap-1.5 rounded-full bg-[#93D419]/10 py-0.5 pl-0.5 pr-2.5 ring-1 ring-[#93D419]/40">
          <Logo size={20} />
          <b className="text-[#93D419]">HydroCore</b>
        </span>
        <span className="hidden text-slate-400 sm:inline">is coming:</span>
        <span key={i} className="hidden min-w-[15rem] font-semibold text-white motion-safe:animate-[hcfade_.5s_ease-out] sm:inline">{FEATURES[i]}</span>
        <style>{'@keyframes hcfade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'}</style>
        <Link href="/hydrocore" className="whitespace-nowrap rounded-md bg-[#93D419] px-3 py-1 text-xs font-bold text-[#0b1220] hover:brightness-110">
          Join the waitlist →
        </Link>
      </div>
      <Close onClick={onDismiss} />
    </div>
  )
}

const SiteLogo = ({ size }: { size: number }) => (
  <Image src="/logo1.png" alt="" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} />
)
const Badge = ({ className = '' }: { className?: string }) => (
  <span className={`whitespace-nowrap rounded bg-[#93D419]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#93D419] ${className}`}>Early access</span>
)
const BtnGhost = ({ className = '' }: { className?: string }) => (
  <Link href="/hydrocore" className={`whitespace-nowrap rounded-md border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-400 ${className}`}>See what it does</Link>
)
const BtnMain = ({ className = '' }: { className?: string }) => (
  <Link href="/hydrocore" className={`whitespace-nowrap rounded-md bg-[#93D419] px-3.5 py-1.5 text-xs font-bold text-[#0b1220] hover:brightness-110 ${className}`}>Join the waitlist →</Link>
)
const Dots = ({ mask }: { mask: string }) => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.15]" style={{ backgroundImage: 'radial-gradient(#93D419 1px, transparent 1px)', backgroundSize: '14px 14px', maskImage: mask, WebkitMaskImage: mask }} />
)
const BG = 'relative overflow-hidden bg-gradient-to-r from-[#0b1220] via-[#0f2238] to-[#0b1220] text-slate-200'

/** Variants of D, centred, with the site logo. */
function BarD({ variant, onDismiss }: { variant: 'D1' | 'D2' | 'D3' | 'D4'; onDismiss: () => void }) {
  // D1: one centred row - logo, name, badge, tagline, two buttons.
  if (variant === 'D1') {
    return (
      <div className={BG}>
        <Dots mask="linear-gradient(90deg, #000, transparent 30%, transparent 70%, #000)" />
        <div className="relative mx-auto flex max-w-7xl items-center justify-center gap-3 px-10 py-2.5">
          <SiteLogo size={26} />
          <span className="text-[15px] font-extrabold text-white">HydroCore</span>
          <Badge className="hidden sm:inline" />
          <span className="hidden text-sm text-slate-400 lg:inline">Flowsheet simulator for hydrometallurgy · mass balance · SX staging · PFD &amp; P&amp;ID</span>
          <BtnGhost className="hidden md:inline-block" />
          <BtnMain />
        </div>
        <Close onClick={onDismiss} />
      </div>
    )
  }

  // D2: centred group - logo | two lines of text | buttons, split by thin dividers.
  if (variant === 'D2') {
    return (
      <div className={BG}>
        <Dots mask="radial-gradient(ellipse at center, #000 0%, transparent 60%)" />
        <div className="relative mx-auto flex max-w-7xl items-center justify-center gap-4 px-10 py-3">
          <SiteLogo size={36} />
          <div className="h-9 w-px bg-slate-700" />
          <div className="min-w-0 text-center">
            <div className="flex items-center justify-center gap-2">
              <span className="text-base font-extrabold text-white">HydroCore</span>
              <Badge className="hidden sm:inline" />
            </div>
            <p className="hidden text-xs text-slate-400 sm:block">Flowsheet simulator for hydrometallurgy · mass balance · SX staging · PFD &amp; P&amp;ID</p>
          </div>
          <div className="hidden h-9 w-px bg-slate-700 md:block" />
          <div className="flex shrink-0 items-center gap-2">
            <BtnGhost className="hidden md:inline-block" />
            <BtnMain />
          </div>
        </div>
        <Close onClick={onDismiss} />
      </div>
    )
  }

  // D3: centred stack - small "from HydroMetInsight" line, big name, tagline, buttons.
  if (variant === 'D3') {
    return (
      <div className={BG}>
        <Dots mask="radial-gradient(ellipse at center, #000 0%, transparent 70%)" />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center px-10 py-3.5 text-center">
          <div className="flex items-center gap-2.5">
            <SiteLogo size={30} />
            <span className="text-xl font-extrabold tracking-tight text-white">HydroCore</span>
            <Badge />
          </div>
          <p className="mt-1 hidden text-sm text-slate-400 sm:block">The flowsheet simulator for hydrometallurgy, from HydroMetInsight: mass balance, SX staging, PFD &amp; P&amp;ID.</p>
          <div className="mt-2.5 flex items-center gap-2">
            <BtnGhost className="hidden sm:inline-block" />
            <BtnMain />
          </div>
        </div>
        <Close onClick={onDismiss} />
      </div>
    )
  }

  // D4: the site logo as a large glowing mark behind centred text.
  return (
    <div className={BG}>
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.08]">
        <SiteLogo size={180} />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#93D419]/10 blur-3xl" />
      <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-10 py-3">
        <div className="flex items-center gap-2">
          <SiteLogo size={24} />
          <span className="text-base font-extrabold text-white">HydroCore</span>
          <Badge />
        </div>
        <span className="hidden text-sm text-slate-300 lg:inline">Build a leach, SX and EW flowsheet and get the mass balance in seconds.</span>
        <BtnMain />
      </div>
      <Close onClick={onDismiss} />
    </div>
  )
}
