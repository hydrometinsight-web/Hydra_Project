// What a plant is fed with and how it arrives or leaves. The compositions are round starting values for a first balance, to be replaced by the user's own analysis.
import type { Feed } from './flowsheet'

export type Material = { id: string; group: string; label: string; name: string; grade: Record<string, number>; moist?: number; sg?: number }
const m = (group: string, list: [id: string, label: string, name: string, grade: Record<string, number>, moist?: number][]): Material[] => list.map(([id, label, name, grade, moist]) => ({ id, group, label, name, grade, ...(moist ? { moist } : {}) }))

/** Grades in % of the dry solids; what is not listed, such as graphite, glass or silicon, counts as the rest of the solids. */
/** t/m³ of the dry solids, estimated from the usual minerals; the rest uses the value of the project. */
const SG: Record<string, number> = { bm622: 3.1, bm811: 3.2, bmlfp: 3, cells: 2.4, panel: 2.2, ndfeb: 7.5, cuox: 2.7, cucon: 4.2, spod: 3.1, znp: 7.1, fep: 7.9, alp: 2.7 }
export const MATERIALS: Material[] = [
  ...m('Batteries', [
    ['bm622', 'Black mass, NMC 622', 'Black mass NMC 622', { Ni: 18, Co: 6, Mn: 6, Li: 3.7, Cu: 2, Al: 1.5 }],
    ['bm811', 'Black mass, NMC 811', 'Black mass NMC 811', { Ni: 28, Co: 4, Mn: 3.5, Li: 4, Cu: 1, Al: 0.5 }],
    ['bmlfp', 'Black mass, LFP', 'Black mass LFP', { Fe: 21, P: 12, Li: 2.6, Cu: 1, Al: 1 }],
  ]),
  ...m('Solar panels', [
    ['cells', 'Solar cells, crushed', 'Solar cell waste', { Ag: 0.5, Al: 8 }],
    ['panel', 'Solar panels, shredded without frame', 'Shredded solar panels', { Ag: 0.05, Al: 0.5, Cu: 1 }],
  ]),
  ...m('Electronics, magnets, catalysts', [
    ['pcb', 'Circuit boards, shredded', 'Circuit board scrap', { Cu: 20, Sn: 4, Al: 2, Pb: 2, Ni: 2, Zn: 1, Ag: 0.2, Au: 0.1 }],
    ['ndfeb', 'NdFeB magnet scrap', 'Magnet scrap', { Nd: 23, Pr: 7, Dy: 1, Fe: 66 }],
  ]),
  ...m('Ores, concentrates, dusts', [
    ['cuox', 'Copper oxide ore', 'Copper ore', { Cu: 0.8, Fe: 3 }, 4],
    ['cucon', 'Copper concentrate', 'Copper concentrate', { Cu: 27, Fe: 28, S: 32 }, 8],
    ['lat', 'Nickel laterite ore', 'Laterite ore', { Ni: 1.3, Co: 0.1, Fe: 40 }, 30],
    ['spod', 'Spodumene concentrate', 'Spodumene concentrate', { Li: 2.7, Al: 13, Fe: 1 }, 6],
    ['mhp', 'Mixed hydroxide (MHP)', 'MHP', { Ni: 38, Co: 3.5, Mn: 6 }, 45],
    ['eaf', 'Steel dust (EAF dust)', 'Steel dust', { Zn: 22, Fe: 30, Pb: 2 }],
  ]),
  ...m('Metal powders for cementation', [
    ['znp', 'Zinc powder', 'Zinc powder', { Zn: 98 }],
    ['fep', 'Iron powder', 'Iron powder', { Fe: 98 }],
    ['alp', 'Aluminium powder', 'Aluminium powder', { Al: 99 }],
  ]),
].map((x) => (SG[x.id] ? { ...x, sg: SG[x.id] } : x))

/** Kinds of feed that bring solids. */
export const SOLID_FEEDS = ['ore_feed', 'feed_bigbag', 'feed_drum', 'feed_pallet', 'feed_skip', 'feed_silo', 'feed_belt']

/** Kinds that arrive or leave in pieces: what one is called, its usual size, and whether that is kg or m³. The size is kept in the settings of the block as "pack". */
export const PACKS: Record<string, { many: string; one: string; size: number; unit: 'kg' | 'm³' }> = {
  ore_feed: { many: 'Trucks', one: 'truck', size: 25000, unit: 'kg' }, feed_bigbag: { many: 'Big bags', one: 'big bag', size: 1000, unit: 'kg' }, feed_drum: { many: 'Drums', one: 'drum', size: 200, unit: 'kg' },
  feed_pallet: { many: 'Pallets', one: 'pallet', size: 800, unit: 'kg' }, feed_skip: { many: 'Containers', one: 'container', size: 8000, unit: 'kg' }, feed_tanker: { many: 'Tankers', one: 'tanker', size: 24, unit: 'm³' },
  product_bigbag: { many: 'Big bags', one: 'big bag', size: 1000, unit: 'kg' }, product_powder: { many: 'Drums', one: 'drum', size: 200, unit: 'kg' }, product_ingot: { many: 'Ingots', one: 'ingot', size: 25, unit: 'kg' },
  product_truck: { many: 'Trucks', one: 'truck', size: 25000, unit: 'kg' }, product_scrap: { many: 'Containers', one: 'container', size: 8000, unit: 'kg' }, product_tanker: { many: 'Tankers', one: 'tanker', size: 24, unit: 'm³' },
}

/** Moisture of a solid feed, % of the wet mass. */
export const moistureOf = (f: Feed, rho = 1) => { const w = f.flow * rho, s = f.solids ?? 0; return s > 0 ? (100 * w) / (w + s) : 0 }
/** The same feed with another moisture; the dry solids stay. */
export const withMoisture = (f: Feed, pct: number, rho = 1): Feed => { const p = Math.min(95, Math.max(0, pct)) / 100; return { ...f, flow: ((f.solids ?? 0) * p) / (1 - p) / rho } }
/** Pieces in 24 hours of running, for kg/h or m³/h and the size of one. */
export const perDay = (rate: number, size: number) => (size > 0 ? (rate * 24) / size : 0)
/** Sets the tonnage from the pieces that are used in 24 hours; the moisture stays. */
export function withPacks(f: Feed, n: number, size: number, unit: 'kg' | 'm³', rho = 1): Feed {
  if (unit === 'm³') return { ...f, flow: (n * size) / 24 }
  const w = moistureOf(f, rho), wet = (n * size) / 24000
  return withMoisture({ ...f, solids: wet * (1 - w / 100) }, w, rho)
}
