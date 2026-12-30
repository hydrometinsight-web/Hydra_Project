// Per-user HydroCore preferences, stored on the demo invite.
import { COMMODITIES } from './projectInfo'

export type UnitSystem = 'metric' | 'us'

export type HcSettings = {
  name: string
  company: string
  role: string
  email: string
  units: UnitSystem
  decimals: 2 | 3 | 4 // significant figures in results
  decimalSep: '.' | ','
  theme: 'dark' | 'light'
  gridDots: boolean
  home: 'plant' | 'cards' // which home page opens
  defaultCommodity: string
  defaultHours: number
}

export const DEFAULT_SETTINGS: HcSettings = {
  name: '', company: '', role: '', email: '',
  units: 'metric', decimals: 3, decimalSep: '.', theme: 'dark', gridDots: true, home: 'plant',
  defaultCommodity: '', defaultHours: 8000,
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function sanitizeSettings(raw: unknown): HcSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const email = str(r.email, 120)
  const hrs = Number(r.defaultHours)
  return {
    name: str(r.name, 60),
    company: str(r.company, 80),
    role: str(r.role, 60),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
    units: r.units === 'us' ? 'us' : 'metric',
    decimals: r.decimals === 2 || r.decimals === 4 ? r.decimals : 3,
    decimalSep: r.decimalSep === ',' ? ',' : '.',
    theme: r.theme === 'light' ? 'light' : 'dark',
    gridDots: r.gridDots !== false,
    home: r.home === 'cards' ? 'cards' : 'plant',
    defaultCommodity: COMMODITIES.some((c) => c.id === r.defaultCommodity) ? (r.defaultCommodity as string) : '',
    defaultHours: Number.isFinite(hrs) && hrs > 0 ? Math.min(Math.round(hrs), 8784) : 8000,
  }
}

// Unit handling. Values are stored in metric (m³/h, kg/h, g/L); only display and input change.
export const GPM_PER_M3H = 4.402868
export const LBH_PER_KGH = 2.204623

export function units(system: UnitSystem) {
  const us = system === 'us'
  return {
    flowUnit: us ? 'US gpm' : 'm³/h',
    massUnit: us ? 'lb/h' : 'kg/h',
    concUnit: 'g/L',
    flowOut: (m3h: number) => (us ? m3h * GPM_PER_M3H : m3h),
    flowIn: (v: number) => (us ? v / GPM_PER_M3H : v),
    massOut: (kgh: number) => (us ? kgh * LBH_PER_KGH : kgh),
    massIn: (v: number) => (us ? v / LBH_PER_KGH : v),
  }
}

export function makeNum(s: Pick<HcSettings, 'decimals' | 'decimalSep'>) {
  return (v: number, d = s.decimals) => {
    if (!isFinite(v)) return '—'
    if (v === 0) return '0'
    const a = Math.abs(v)
    const out =
      a >= 1000
        ? v.toLocaleString('en-GB', { maximumFractionDigits: 0 })
        : a >= 1
          ? v.toFixed(Math.max(0, d - 1))
          : v.toPrecision(d)
    if (s.decimalSep === '.') return out
    // 1,234.5 → 1.234,5
    return out.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.'))
  }
}

export const initials = (s: HcSettings, fallback: string) =>
  (s.name || fallback)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || 'U'
