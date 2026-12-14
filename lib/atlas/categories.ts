import type { CompanyType, FacilityCategoryId, FacilityStatus, ProcessStep } from './types'

export interface CategoryDef {
  id: FacilityCategoryId
  label: string
  shortLabel: string
  description: string
  enabled: boolean // false = announced on the atlas page as coming soon
  processes: ProcessStep[] // process filters shown for this category
  title: string // page heading
  tagline: string // one line on the atlas hub card
  accent: string // card accent colour
  icon: 'battery' | 'industry' | 'magnet' | 'flask'
}

// Add a category here, set enabled: true and add facilities with that category id.
export const CATEGORIES: CategoryDef[] = [
  {
    id: 'battery-recycling',
    label: 'Battery recycling',
    shortLabel: 'Battery recycling',
    description:
      'Lithium-ion battery recycling: collection and pre-treatment, black mass production, and hydrometallurgical or pyrometallurgical metal recovery.',
    enabled: true,
    processes: ['pre-treatment', 'black-mass', 'hydrometallurgy', 'pyrometallurgy', 'cam-pcam', 'r-and-d'],
    title: 'Battery Recycling Atlas',
    tagline: 'Black mass, refining and pre-treatment plants of start-ups and industrial groups.',
    accent: '#93D419',
    icon: 'battery',
  },
  {
    id: 'hpal',
    label: 'HPAL nickel–cobalt',
    shortLabel: 'HPAL',
    description:
      'High-pressure acid leach (HPAL) plants that dissolve nickel laterite ore in autoclaves and recover nickel and cobalt as mixed hydroxide (MHP) or mixed sulphide (MSP), some with refining to sulphate, cathode or briquettes on site.',
    enabled: true,
    processes: ['hpal-leach', 'mhp', 'mixed-sulphide', 'ni-refining'],
    title: 'HPAL Nickel–Cobalt Atlas',
    tagline: 'Laterite HPAL plants in Indonesia, the Philippines, Australia and beyond, with nickel capacity and status.',
    accent: '#38bdf8',
    icon: 'industry',
  },
  {
    id: 'rare-earths',
    label: 'Rare earths',
    shortLabel: 'Rare earths',
    description:
      'Rare earth and scandium processing: mine-site concentrators, cracking and leaching, solvent extraction separation, metal and alloy making, magnet manufacturing, magnet recycling and scandium oxide recovery.',
    enabled: true,
    processes: ['ree-concentrate', 'ree-cracking', 'sx-separation', 'ree-metal', 'magnet-making', 'magnet-recycling', 'sc-recovery'],
    title: 'Rare Earth Atlas',
    tagline: 'Concentrators, separation plants, metal makers, magnet factories, recyclers and scandium producers, inside and outside China.',
    accent: '#c084fc',
    icon: 'magnet',
  },
  {
    id: 'lithium-refining',
    label: 'Lithium refining',
    shortLabel: 'Lithium',
    description: 'Lithium hydroxide and carbonate refineries.',
    enabled: false,
    processes: ['hydrometallurgy'],
    title: 'Lithium Refining Atlas',
    tagline: 'Hydroxide and carbonate refineries from spodumene, brine and recycled feed.',
    accent: '#fbbf24',
    icon: 'flask',
  },
]

export const STATUS: Record<FacilityStatus, { label: string; color: string; order: number }> = {
  operating: { label: 'Operating', color: '#16a34a', order: 0 },
  commissioning: { label: 'Commissioning', color: '#84cc16', order: 1 },
  construction: { label: 'Under construction', color: '#f59e0b', order: 2 },
  planned: { label: 'Planned', color: '#3b82f6', order: 3 },
  idle: { label: 'Idle', color: '#9ca3af', order: 4 },
  halted: { label: 'Halted', color: '#ef4444', order: 5 },
}

export const COMPANY_TYPE: Record<CompanyType, { label: string; description: string }> = {
  startup: { label: 'Start-up / scale-up', description: 'Venture-backed or young independent company' },
  corporate: { label: 'Corporate / holding', description: 'Unit of an established industrial group' },
  'joint-venture': { label: 'Joint venture', description: 'Shared ownership between groups' },
}

export const PROCESS: Record<ProcessStep, string> = {
  collection: 'Collection',
  'pre-treatment': 'Pre-treatment & dismantling',
  'black-mass': 'Black mass production',
  hydrometallurgy: 'Hydrometallurgical refining',
  pyrometallurgy: 'Pyrometallurgy',
  'cam-pcam': 'pCAM / CAM production',
  'r-and-d': 'Pilot / R&D',
  'ree-concentrate': 'Mining & concentration',
  'ree-cracking': 'Cracking & leaching',
  'sx-separation': 'Solvent extraction separation',
  'ree-metal': 'Metal & alloy making',
  'magnet-making': 'Magnet manufacturing',
  'magnet-recycling': 'Magnet recycling',
  'sc-recovery': 'Scandium recovery',
  'hpal-leach': 'HPAL leaching',
  'mhp': 'MHP production',
  'mixed-sulphide': 'Mixed sulphide (MSP) production',
  'ni-refining': 'Ni/Co refining (sulphate, cathode, briquettes)',
}

export function categoryById(id: FacilityCategoryId) {
  return CATEGORIES.find((c) => c.id === id)!
}

export function findCategory(slug: string) {
  return CATEGORIES.find((c) => c.id === slug)
}

export function facilityHref(f: { category: string; slug: string }) {
  return `/atlas/${f.category}/${f.slug}`
}
