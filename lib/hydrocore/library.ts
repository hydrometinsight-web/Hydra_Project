// The HydroCore library: one row per section. The sidebar, the home page and the library pages
// all read this list, so a new section only needs a row here, its data and (for a new layout) a page.
import { CATEGORIES, EQUIPMENT } from './flowsheet'
import { ELEMENTS } from './elements'
import { ORGANICS, RESINS } from './catalog'
import { EHPH_DIAGRAMS } from './ehph'

export type LibrarySection = {
  key: string
  title: string
  href: string
  desc: string
  status: 'available' | 'planned'
  count: number
  sample: string[]
  icon: string // svg path
}

export const LIBRARY: LibrarySection[] = [
  { key: 'library', title: 'Equipment', href: '/hydrocore/demo/library/equipment', status: 'available', count: EQUIPMENT.length,
    desc: `Units for the flowsheet in ${CATEGORIES.length} categories, from crushing and flotation to SX and EW.`,
    sample: ['SAG mill', 'Flotation cells', 'Autoclave', 'Thickener', 'Mixer-settler', 'EW cell'], icon: 'M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6' },
  { key: 'library-elements', title: 'Elements', href: '/hydrocore/demo/library/elements', status: 'available', count: ELEMENTS.length,
    desc: 'Atomic weights, oxidation states in solution and electrowinning yield.',
    sample: ['Li', 'Ni', 'Co', 'Cu', 'Nd', 'Dy', 'U'], icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { key: 'library-organics', title: 'Organics', href: '/hydrocore/demo/library/organics', status: 'available', count: ORGANICS.length,
    desc: 'SX extractants, modifiers and diluents, with the metals and media they suit.',
    sample: ['Hydroxyoxime', 'D2EHPA', 'Phosphinic acid', 'Tertiary amine', 'TBP'], icon: 'M9 3h6M10 3v6L4 19a2 2 0 002 3h12a2 2 0 002-3l-6-10V3' },
  { key: 'library-resins', title: 'Resins', href: '/hydrocore/demo/library/resins', status: 'available', count: RESINS.length,
    desc: 'Ion exchange resin types and adsorbents by functional group and target metal.',
    sample: ['IDA', 'Bis-picolylamine', 'Aminophosphonic', 'Strong base anion'], icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12a4 4 0 108 0 4 4 0 00-8 0' },
  { key: 'library-ehph', title: 'Eh–pH', href: '/hydrocore/demo/library/eh-ph', status: 'available', count: EHPH_DIAGRAMS.length,
    desc: 'Computed Pourbaix diagrams for 17 process metals, from Cu, Fe and Ni to U, V and As.',
    sample: ['Cu', 'Fe', 'Ni', 'Zn', 'U', 'Au'], icon: 'M4 19V5M4 19h16M8 15l3-4 3 2 4-6' },
  { key: 'library-reagents', title: 'Reagents', href: '', status: 'planned', count: 0,
    desc: 'Acids, bases, oxidants, flocculants and flotation reagents with strengths and doses.', sample: [], icon: 'M7 3h10M8 3v4l-4 6v6h16v-6l-4-6V3' },
  { key: 'library-minerals', title: 'Minerals', href: '', status: 'planned', count: 0,
    desc: 'Ore and gangue minerals with formulas, metal content and leach behaviour.', sample: [], icon: 'M12 2l8 6-3 12H7L4 8z' },
]

export const CATALOGS = {
  organics: { key: 'library-organics', title: 'Organic library', eyebrow: 'LIBRARY · ORGANICS', intro: 'Extractants, modifiers and diluents used in solvent extraction, with the metals and media each one suits. Trade names are examples only.', items: ORGANICS },
  resins: { key: 'library-resins', title: 'Resin library', eyebrow: 'LIBRARY · RESINS', intro: 'Ion exchange resin types and adsorbents by functional group, with the metals and solutions they are used for.', items: RESINS },
} as const
