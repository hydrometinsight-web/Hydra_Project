// Details asked for when a calculation is started, and the rules for saved calculations.
import { COMMODITIES } from './projectInfo'

export type CalcInfo = { project: string; site: string; commodity: string; preparedBy: string; note: string }
export type Details = CalcInfo & { name: string }

/** Tools whose inputs are saved as calculations. Flowsheets and drawings have their own records. */
export const CALC_TOOLS = ['slurry', 'acid', 'ccd', 'ph', 'neutralisation', 'precipitation', 'cementation', 'sx-staging', 'ree-separation', 'electrowinning', 'project-economics']
export const MAX_CALCS = 200
export const MAX_CALC_BYTES = 100_000

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
export const calcName = (v: unknown) => s(v, 80)

export function sanitizeCalcInfo(raw: unknown): CalcInfo {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    project: s(r.project, 80),
    site: s(r.site, 80),
    commodity: COMMODITIES.some((c) => c.id === r.commodity) ? (r.commodity as string) : '',
    preparedBy: s(r.preparedBy, 60),
    note: s(r.note, 500),
  }
}

/** Inputs are a flat object of named values; anything else is stored as empty. */
export const calcData = (raw: unknown): Record<string, unknown> =>
  raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}

/** Equality that ignores key order, because the database does not keep it. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>
  const kx = Object.keys(x), ky = Object.keys(y)
  return kx.length === ky.length && kx.every((k) => k in y && same(x[k], y[k]))
}
