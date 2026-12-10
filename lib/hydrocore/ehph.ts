// Educational Eh–pH (Pourbaix) diagrams for the HydroCore library.
// Regions are simplified teaching sketches for aqueous systems at 25 °C and
// unit activity / ~10⁻⁶ M dissolved metal — not thermodynamic calculations.
// Water stability lines use 0.059 V/pH at 25 °C.

export type EhPhPoint = [number, number] // [pH, Eh vs SHE / V]

export type EhPhRegion = {
  id: string
  label: string
  kind: 'immunity' | 'corrosion' | 'passivation' | 'dissolved' | 'oxide' | 'hydroxide' | 'complex'
  points: EhPhPoint[]
  fill: string
  note?: string
}

export type EhPhDiagram = {
  id: string
  metal: string
  name: string
  system: string
  T: number
  activity: string
  note: string
  hydromet: string
  regions: EhPhRegion[]
}

const WATER_SLOPE = 0.0591

/** Oxygen line: 2 H₂O = O₂ + 4 H⁺ + 4 e⁻ */
export const waterOxygen = (pH: number) => 1.229 - WATER_SLOPE * pH
/** Hydrogen line: 2 H⁺ + 2 e⁻ = H₂ */
export const waterHydrogen = (pH: number) => 0 - WATER_SLOPE * pH

export const EH_MIN = -1.2
export const EH_MAX = 1.6
export const PH_MIN = 0
export const PH_MAX = 14

export const KIND_LABEL: Record<EhPhRegion['kind'], string> = {
  immunity: 'Immunity (metal)',
  corrosion: 'Active corrosion',
  passivation: 'Passivation',
  dissolved: 'Dissolved ion',
  oxide: 'Oxide',
  hydroxide: 'Hydroxide',
  complex: 'Complex / anion',
}

export const EHPH_DIAGRAMS: EhPhDiagram[] = [
  {
    id: 'cu',
    metal: 'Cu',
    name: 'Copper',
    system: 'Cu–H₂O',
    T: 25,
    activity: '10⁻⁶ M Cu',
    note: 'Classic copper Pourbaix: Cu²⁺ in acid, oxides at higher pH, metal below the immunity line.',
    hydromet: 'Heap leach and SX target Cu²⁺ in sulfate; EW plates metal from strong acid electrolyte.',
    regions: [
      { id: 'cu-metal', label: 'Cu', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, 0.2], [4, -0.04], [8, -0.28], [14, -0.63], [14, -1.2]] },
      { id: 'cu2+', label: 'Cu²⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.6], [5.5, 1.6], [5.5, 0.25], [4, 0.16], [0, 0.4]],
        note: 'Target ion for copper SX from sulfate PLS.' },
      { id: 'cu2o', label: 'Cu₂O', kind: 'oxide', fill: '#b45309',
        points: [[4, 0.16], [5.5, 0.25], [8.5, 0.08], [8.5, -0.32], [4, -0.04]] },
      { id: 'cuo', label: 'CuO', kind: 'oxide', fill: '#a16207',
        points: [[5.5, 1.6], [12.2, 1.6], [12.2, 0.35], [8.5, 0.08], [5.5, 0.25]] },
      { id: 'hcuo2', label: 'HCuO₂⁻', kind: 'complex', fill: '#7c3aed',
        points: [[12.2, 1.6], [14, 1.6], [14, -0.2], [12.2, 0.05], [12.2, 0.35]],
        note: 'Alkaline cuprate; rare in acid leach circuits.' },
    ],
  },
  {
    id: 'fe',
    metal: 'Fe',
    name: 'Iron',
    system: 'Fe–H₂O',
    T: 25,
    activity: '10⁻⁶ M Fe',
    note: 'Fe²⁺ / Fe³⁺ and Fe₂O₃ / Fe₃O₄ dominate most hydromet liquors; iron control is often the plant bottleneck.',
    hydromet: 'Jarosite, goethite or hematite precipitation removes Fe³⁺; keep Fe²⁺ reduced ahead of SX when needed.',
    regions: [
      { id: 'fe-metal', label: 'Fe', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, -0.45], [6, -0.8], [14, -1.15], [14, -1.2]] },
      { id: 'fe2+', label: 'Fe²⁺', kind: 'dissolved', fill: '#0369a1',
        points: [[0, 0.55], [0, -0.45], [6, -0.8], [7.5, -0.35], [6.5, 0.35], [2, 0.7]],
        note: 'Ferrous iron in reduced leach liquors.' },
      { id: 'fe3+', label: 'Fe³⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.6], [2.2, 1.6], [2.2, 0.85], [0, 0.55]],
        note: 'Ferric iron; hydrolyses and precipitates as pH rises.' },
      { id: 'fe2o3', label: 'Fe₂O₃', kind: 'oxide', fill: '#b45309',
        points: [[2.2, 1.6], [14, 1.6], [14, 0.1], [9, -0.05], [6.5, 0.35], [2.2, 0.85]] },
      { id: 'fe3o4', label: 'Fe₃O₄', kind: 'oxide', fill: '#7c2d12',
        points: [[6.5, 0.35], [9, -0.05], [14, 0.1], [14, -0.55], [7.5, -0.35]] },
      { id: 'hfeo2', label: 'HFeO₂⁻', kind: 'complex', fill: '#7c3aed',
        points: [[12.5, 0.5], [14, 0.5], [14, -0.55], [12.5, -0.35]] },
    ],
  },
  {
    id: 'ni',
    metal: 'Ni',
    name: 'Nickel',
    system: 'Ni–H₂O',
    T: 25,
    activity: '10⁻⁶ M Ni',
    note: 'Ni²⁺ is stable across a wide acid window; Ni(OH)₂ / NiO passivate at higher pH.',
    hydromet: 'HPAL and POX dissolve Ni as Ni²⁺; MHP precipitates Ni/Co hydroxides near pH 7–8.',
    regions: [
      { id: 'ni-metal', label: 'Ni', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, -0.25], [8, -0.72], [14, -1.05], [14, -1.2]] },
      { id: 'ni2+', label: 'Ni²⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.6], [8.5, 1.6], [8.5, 0.05], [6.5, -0.15], [0, -0.25]],
        note: 'Aqueous nickel in sulfate or chloride leach liquors.' },
      { id: 'nioh2', label: 'Ni(OH)₂', kind: 'hydroxide', fill: '#0f766e',
        points: [[6.5, -0.15], [8.5, 0.05], [8.5, 1.6], [14, 1.6], [14, -0.2], [10, -0.45]] },
      { id: 'hnio2', label: 'HNiO₂⁻', kind: 'complex', fill: '#7c3aed',
        points: [[12.8, 0.4], [14, 0.4], [14, -0.55], [12.8, -0.35]] },
    ],
  },
  {
    id: 'co',
    metal: 'Co',
    name: 'Cobalt',
    system: 'Co–H₂O',
    T: 25,
    activity: '10⁻⁶ M Co',
    note: 'Co²⁺ in acid; Co(OH)₂ and Co₃O₄ at higher potential or pH. Co(III) needs oxidants.',
    hydromet: 'Separated from Ni by Cyanex 272 SX or precipitated as Co(OH)₂ / CoS.',
    regions: [
      { id: 'co-metal', label: 'Co', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, -0.28], [8, -0.75], [14, -1.08], [14, -1.2]] },
      { id: 'co2+', label: 'Co²⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.35], [8.2, 1.35], [8.2, 0.0], [6.2, -0.2], [0, -0.28]] },
      { id: 'co3+', label: 'Co³⁺', kind: 'dissolved', fill: '#7c3aed',
        points: [[0, 1.6], [2.5, 1.6], [2.5, 1.4], [0, 1.35]],
        note: 'Strong oxidant regime; rare in leach PLS without forced oxidation.' },
      { id: 'cooh2', label: 'Co(OH)₂', kind: 'hydroxide', fill: '#0f766e',
        points: [[6.2, -0.2], [8.2, 0.0], [8.2, 1.0], [11.5, 0.85], [11.5, -0.35], [8.5, -0.5]] },
      { id: 'co3o4', label: 'Co₃O₄', kind: 'oxide', fill: '#a16207',
        points: [[8.2, 1.35], [14, 1.35], [14, 0.55], [11.5, 0.85], [8.2, 1.0]] },
      { id: 'hcoo2', label: 'HCoO₂⁻', kind: 'complex', fill: '#6d28d9',
        points: [[11.5, 0.85], [14, 1.35], [14, -0.2], [11.5, -0.35]] },
    ],
  },
  {
    id: 'zn',
    metal: 'Zn',
    name: 'Zinc',
    system: 'Zn–H₂O',
    T: 25,
    activity: '10⁻⁶ M Zn',
    note: 'Zn²⁺ in acid; Zn(OH)₂ / ZnO then zincate (ZnO₂²⁻) in strong alkali — amphoteric.',
    hydromet: 'RLE plants leach Zn²⁺ in sulfate; cementation and EW recover metal from purified liquor.',
    regions: [
      { id: 'zn-metal', label: 'Zn', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, -0.76], [8, -1.1], [14, -1.2]] },
      { id: 'zn2+', label: 'Zn²⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.6], [8.5, 1.6], [8.5, -0.55], [6.5, -0.7], [0, -0.76]] },
      { id: 'znoh2', label: 'Zn(OH)₂', kind: 'hydroxide', fill: '#0f766e',
        points: [[6.5, -0.7], [8.5, -0.55], [8.5, 0.4], [11.2, 0.25], [11.2, -0.85], [8.8, -0.95]] },
      { id: 'zno2', label: 'ZnO₂²⁻', kind: 'complex', fill: '#7c3aed',
        points: [[11.2, 1.6], [14, 1.6], [14, -0.95], [11.2, -0.85], [11.2, 0.25], [8.5, 0.4], [8.5, 1.6]],
        note: 'Zincate; alkaline leach routes use this window.' },
    ],
  },
  {
    id: 'mn',
    metal: 'Mn',
    name: 'Manganese',
    system: 'Mn–H₂O',
    T: 25,
    activity: '10⁻⁶ M Mn',
    note: 'Mn²⁺ in reducing acid liquors; MnO₂ / MnO₄⁻ appear under strong oxidation.',
    hydromet: 'HPMSM needs Mn²⁺ purified of Fe/Al; EMM plates Mn metal. Oxidative precipitation makes MnO₂.',
    regions: [
      { id: 'mn-metal', label: 'Mn', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, -1.05], [8, -1.18], [14, -1.2]] },
      { id: 'mn2+', label: 'Mn²⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.15], [0, -1.05], [8.5, -1.15], [9.5, -0.2], [8, 0.85], [2.5, 1.2]] },
      { id: 'mno2', label: 'MnO₂', kind: 'oxide', fill: '#a16207',
        points: [[2.5, 1.6], [12, 1.6], [12, 0.55], [8, 0.85], [2.5, 1.2]] },
      { id: 'mnooh', label: 'MnOOH', kind: 'oxide', fill: '#b45309',
        points: [[8, 0.85], [12, 0.55], [12, -0.05], [9.5, -0.2]] },
      { id: 'mno4', label: 'MnO₄⁻', kind: 'complex', fill: '#7c3aed',
        points: [[12, 1.6], [14, 1.6], [14, 0.9], [12, 0.55]],
        note: 'Permanganate — strong oxidant, not a leach product.' },
      { id: 'hmno2', label: 'HMnO₂⁻', kind: 'complex', fill: '#6d28d9',
        points: [[11, 0.2], [14, 0.55], [14, -0.7], [11, -0.55]] },
    ],
  },
  {
    id: 'al',
    metal: 'Al',
    name: 'Aluminium',
    system: 'Al–H₂O',
    T: 25,
    activity: '10⁻⁶ M Al',
    note: 'Strongly amphoteric: Al³⁺ in acid, Al(OH)₃ / Al₂O₃ in the middle, aluminate in alkali.',
    hydromet: 'Bayer process uses aluminate. In battery and laterite liquors Al³⁺ is an impurity removed by precipitation.',
    regions: [
      { id: 'al-metal', label: 'Al', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, -1.15], [5, -1.2], [14, -1.2]] },
      { id: 'al3+', label: 'Al³⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.6], [4.5, 1.6], [4.5, -0.9], [3.2, -1.05], [0, -1.15]] },
      { id: 'aloh3', label: 'Al(OH)₃', kind: 'hydroxide', fill: '#0f766e',
        points: [[3.2, -1.05], [4.5, -0.9], [4.5, 1.6], [9.5, 1.6], [9.5, -0.95], [6.5, -1.1]] },
      { id: 'alo2', label: 'AlO₂⁻', kind: 'complex', fill: '#7c3aed',
        points: [[9.5, 1.6], [14, 1.6], [14, -1.05], [9.5, -0.95]],
        note: 'Aluminate window used in the Bayer process.' },
    ],
  },
  {
    id: 'cr',
    metal: 'Cr',
    name: 'Chromium',
    system: 'Cr–H₂O',
    T: 25,
    activity: '10⁻⁶ M Cr',
    note: 'Cr³⁺ / Cr(OH)₃ vs toxic Cr(VI) chromate/dichromate under oxidizing alkaline conditions.',
    hydromet: 'Keep chromium reduced as Cr³⁺ for precipitation; avoid creating Cr(VI) in effluent.',
    regions: [
      { id: 'cr-metal', label: 'Cr', kind: 'immunity', fill: '#334155',
        points: [[0, -1.2], [0, -0.75], [7, -1.05], [14, -1.2]] },
      { id: 'cr3+', label: 'Cr³⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.05], [0, -0.75], [5.5, -0.95], [6.5, -0.2], [4, 0.85]] },
      { id: 'croh3', label: 'Cr(OH)₃', kind: 'hydroxide', fill: '#0f766e',
        points: [[4, 0.85], [6.5, -0.2], [5.5, -0.95], [9.5, -0.85], [10.5, 0.15], [8, 0.95]] },
      { id: 'cro42', label: 'CrO₄²⁻', kind: 'complex', fill: '#b45309',
        points: [[6, 1.6], [14, 1.6], [14, 0.35], [10.5, 0.15], [8, 0.95], [4, 0.85], [4, 1.6]],
        note: 'Cr(VI) — environmentally critical species.' },
      { id: 'cr2o72', label: 'Cr₂O₇²⁻', kind: 'complex', fill: '#a16207',
        points: [[0, 1.6], [4, 1.6], [4, 1.05], [0, 1.05]] },
    ],
  },
  {
    id: 'u',
    metal: 'U',
    name: 'Uranium',
    system: 'U–H₂O',
    T: 25,
    activity: '10⁻⁶ M U',
    note: 'Simplified: UO₂ (IV) solid vs UO₂²⁺ (VI) in acid oxidising leach; uranates in alkali.',
    hydromet: 'Acid or alkaline leach oxidises U(IV) minerals to U(VI); IX/SX recover uranyl; precipitate yellowcake.',
    regions: [
      { id: 'uo2', label: 'UO₂', kind: 'oxide', fill: '#334155',
        points: [[0, -1.2], [0, 0.05], [6, -0.3], [14, -0.75], [14, -1.2]],
        note: 'U(IV) oxide — needs oxidant to leach.' },
      { id: 'uo22+', label: 'UO₂²⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.6], [5.5, 1.6], [5.5, 0.25], [3.5, 0.1], [0, 0.05]],
        note: 'Uranyl ion in acid leach and SX/IX feed.' },
      { id: 'huo4', label: 'HUO₄⁻', kind: 'complex', fill: '#0f766e',
        points: [[5.5, 1.6], [10.5, 1.6], [10.5, 0.15], [5.5, 0.25]] },
      { id: 'uo42', label: 'UO₄²⁻', kind: 'complex', fill: '#7c3aed',
        points: [[10.5, 1.6], [14, 1.6], [14, -0.2], [10.5, 0.15]],
        note: 'Alkaline carbonate leach window (simplified).' },
      { id: 'u3o8', label: 'U₃O₈', kind: 'oxide', fill: '#a16207',
        points: [[3.5, 0.1], [5.5, 0.25], [10.5, 0.15], [8, -0.35], [6, -0.3]] },
    ],
  },
  {
    id: 'au',
    metal: 'Au',
    name: 'Gold',
    system: 'Au–H₂O (no CN⁻)',
    T: 25,
    activity: '10⁻⁶ M Au',
    note: 'Without complexants gold metal is stable almost everywhere; Au³⁺ only under extreme oxidation in strong acid.',
    hydromet: 'Real gold leach needs CN⁻, thiosulfate or chloride complexes — this plain H₂O diagram shows why.',
    regions: [
      { id: 'au-metal', label: 'Au', kind: 'immunity', fill: '#854d0e',
        points: [[0, -1.2], [0, 1.35], [14, 0.55], [14, -1.2]],
        note: 'Metallic gold — thermodynamically preferred in plain water.' },
      { id: 'au3+', label: 'Au³⁺', kind: 'dissolved', fill: '#1d4ed8',
        points: [[0, 1.6], [2.8, 1.6], [2.8, 1.4], [0, 1.35]],
        note: 'Only under very oxidizing acid conditions without CN⁻.' },
      { id: 'auoh3', label: 'Au(OH)₃', kind: 'hydroxide', fill: '#0f766e',
        points: [[2.8, 1.6], [11, 1.6], [11, 0.75], [2.8, 1.4]] },
      { id: 'auo2', label: 'H₂AuO₃⁻', kind: 'complex', fill: '#7c3aed',
        points: [[11, 1.6], [14, 1.6], [14, 0.55], [11, 0.75]] },
    ],
  },
]

export function ehPhById(id: string) {
  return EHPH_DIAGRAMS.find((d) => d.id === id)
}
