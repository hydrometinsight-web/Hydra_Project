// Project details entered when a project is created, kept inside the flowsheet data.

export type ProjectInfo = {
  client: string
  site: string
  country: string
  commodity: string
  stage: string
  capacity: number | null // design capacity, in capacityUnit
  capacityUnit: string
  hoursPerYear: number
  preparedBy: string
  revision: string
  description: string
}

export const COMMODITIES: { id: string; label: string; components: string[] }[] = [
  { id: 'cu', label: 'Copper (heap/agitated leach, SX-EW)', components: ['Cu', 'Fe', 'H2SO4'] },
  { id: 'nico', label: 'Nickel–cobalt (HPAL, MHP, sulphates)', components: ['Ni', 'Co', 'Mn', 'Mg', 'Fe'] },
  { id: 'li', label: 'Lithium (spodumene, brine, DLE)', components: ['Li', 'Na', 'Ca', 'Mg'] },
  { id: 'bm', label: 'Battery recycling (black mass)', components: ['Li', 'Ni', 'Co', 'Mn', 'Cu', 'Al'] },
  { id: 'ree', label: 'Rare earths', components: ['Nd', 'Pr', 'La', 'Ce', 'Th'] },
  { id: 'zn', label: 'Zinc', components: ['Zn', 'Fe', 'Cd', 'H2SO4'] },
  { id: 'au', label: 'Gold / silver', components: ['Au', 'Ag', 'Cu', 'CN'] },
  { id: 'u', label: 'Uranium', components: ['U', 'Fe', 'H2SO4'] },
  { id: 'v', label: 'Vanadium', components: ['V', 'Fe', 'Na'] },
  { id: 'other', label: 'Other', components: ['Cu'] },
]

export const STAGES = ['Concept / scoping', 'Lab test work', 'Pilot plant', 'PFS', 'Feasibility (FS)', 'Detailed engineering', 'Operating plant', 'Study / teaching']

export const CAPACITY_UNITS = ['t/y product', 't/d ore', 't/h ore', 'm³/h solution', 't/y feed']

export const emptyInfo = (): ProjectInfo => ({
  client: '', site: '', country: '', commodity: '', stage: '', capacity: null,
  capacityUnit: CAPACITY_UNITS[0], hoursPerYear: 8000, preparedBy: '', revision: 'A', description: '',
})

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function sanitizeInfo(raw: unknown): ProjectInfo | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const cap = Number(r.capacity)
  const hrs = Number(r.hoursPerYear)
  return {
    client: s(r.client, 80),
    site: s(r.site, 80),
    country: s(r.country, 60),
    commodity: COMMODITIES.some((c) => c.id === r.commodity) ? (r.commodity as string) : '',
    stage: STAGES.includes(r.stage as string) ? (r.stage as string) : '',
    capacity: r.capacity === null || r.capacity === '' || !Number.isFinite(cap) || cap < 0 ? null : Math.min(cap, 1e9),
    capacityUnit: CAPACITY_UNITS.includes(r.capacityUnit as string) ? (r.capacityUnit as string) : CAPACITY_UNITS[0],
    hoursPerYear: Number.isFinite(hrs) && hrs > 0 ? Math.min(Math.round(hrs), 8784) : 8000,
    preparedBy: s(r.preparedBy, 60),
    revision: s(r.revision, 12),
    description: s(r.description, 1000),
  }
}

export const commodityLabel = (id: string) => COMMODITIES.find((c) => c.id === id)?.label.split(' (')[0] || ''
