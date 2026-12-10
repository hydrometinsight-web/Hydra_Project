// Eh–pH (Pourbaix) diagrams computed from standard Gibbs energies of formation at 25 °C.
//
// Every species is written per metal atom as M·O_b·H_c^z. Its formation from the metal is
//   M + b H2O → MO_bH_c^z + (2b − c) H⁺ + n e⁻,   n = z + 2b − c
// and its free energy relative to the metal at a given (pH, Eh) is
//   g = ΔG_r + RT ln a − (2b − c)·RT ln10·pH − n·F·Eh
// The species with the lowest g predominates. Dissolved species use the chosen activity,
// solids have unit activity. No complexing ligands (SO₄²⁻, Cl⁻, CN⁻, CO₃²⁻) are included.
//
// Data: ΔGf° (kJ/mol) from the NBS tables and Pourbaix's Atlas. Values for some alkaline
// anions and higher oxides are less certain; boundaries are for orientation, not design.

export type EhPhKind = 'metal' | 'cation' | 'anion' | 'solid'

export type EhPhSpecies = {
  id: string
  label: string
  k: number // metal atoms in the formula
  O: number
  H: number
  z: number
  G: number // ΔGf°, kJ/mol of the formula as written
  aq: boolean
  kind: EhPhKind
  color: string
  note?: string
}

export type EhPhDiagram = {
  id: string
  metal: string
  name: string
  system: string
  ehMin: number
  ehMax: number
  hydromet: string
  note: string
  species: EhPhSpecies[]
}

export const PH_MIN = 0
export const PH_MAX = 14
const F = 96.485 // kJ/(V·mol)
const RT = 8.314462e-3 * 298.15 // kJ/mol
const LN10 = Math.log(10)
const G_H2O = -237.13

export const waterOxygen = (pH: number) => 1.229 - 0.05916 * pH
export const waterHydrogen = (pH: number) => -0.05916 * pH

export const KIND_LABEL: Record<EhPhKind, string> = {
  metal: 'Metal (immunity)',
  cation: 'Dissolved cation',
  anion: 'Dissolved anion',
  solid: 'Solid oxide / hydroxide',
}

const metal = (id: string, label: string): EhPhSpecies =>
  ({ id, label, k: 1, O: 0, H: 0, z: 0, G: 0, aq: false, kind: 'metal', color: '#475569', note: 'Metal is the stable phase: no corrosion or leaching.' })

export const EHPH_DIAGRAMS: EhPhDiagram[] = [
  {
    id: 'cu', metal: 'Cu', name: 'Copper', system: 'Cu–H₂O', ehMin: -1.2, ehMax: 1.6,
    hydromet: 'Heap and agitated leaching need Cu²⁺: acid (pH < 4–5) and oxidising conditions above ≈0.16 V. Electrowinning plates copper below that line.',
    note: 'Above about pH 6.7 copper precipitates as CuO at 10⁻⁶ M; in sulfate or chloride liquors complexes widen the Cu²⁺ and Cu⁺ fields.',
    species: [
      metal('cu', 'Cu'),
      { id: 'cu2', label: 'Cu²⁺', k: 1, O: 0, H: 0, z: 2, G: 65.49, aq: true, kind: 'cation', color: '#2563eb', note: 'Leach target and SX feed ion.' },
      { id: 'cu1', label: 'Cu⁺', k: 1, O: 0, H: 0, z: 1, G: 49.98, aq: true, kind: 'cation', color: '#0ea5e9', note: 'Unstable in sulfate; stabilised by chloride.' },
      { id: 'cu2o', label: 'Cu₂O', k: 2, O: 1, H: 0, z: 0, G: -146.0, aq: false, kind: 'solid', color: '#c2410c', note: 'Cuprite.' },
      { id: 'cuo', label: 'CuO', k: 1, O: 1, H: 0, z: 0, G: -129.7, aq: false, kind: 'solid', color: '#a16207', note: 'Tenorite.' },
      { id: 'hcuo2', label: 'HCuO₂⁻', k: 1, O: 2, H: 1, z: -1, G: -258.5, aq: true, kind: 'anion', color: '#7c3aed' },
      { id: 'cuo2', label: 'CuO₂²⁻', k: 1, O: 2, H: 0, z: -2, G: -183.6, aq: true, kind: 'anion', color: '#9333ea' },
    ],
  },
  {
    id: 'fe', metal: 'Fe', name: 'Iron', system: 'Fe–H₂O', ehMin: -1.2, ehMax: 1.6,
    hydromet: 'Fe³⁺ only survives in strong acid; above pH ≈1.4 (10⁻⁶ M) it precipitates as hematite, which is why iron is removed by raising pH under oxidising conditions (jarosite, goethite, hematite routes). Fe²⁺ stays in solution to pH 6–8.',
    note: 'The Fe³⁺/Fe²⁺ couple sits at 0.77 V; leach liquor ORP tells you the Fe³⁺:Fe²⁺ ratio.',
    species: [
      metal('fe', 'Fe'),
      { id: 'fe2', label: 'Fe²⁺', k: 1, O: 0, H: 0, z: 2, G: -78.9, aq: true, kind: 'cation', color: '#0284c7', note: 'Ferrous iron.' },
      { id: 'fe3', label: 'Fe³⁺', k: 1, O: 0, H: 0, z: 3, G: -4.7, aq: true, kind: 'cation', color: '#2563eb', note: 'Ferric iron, the oxidant in many leach systems.' },
      { id: 'feoh2', label: 'FeOH²⁺', k: 1, O: 1, H: 1, z: 2, G: -229.4, aq: true, kind: 'cation', color: '#1d4ed8' },
      { id: 'fe2o3', label: 'Fe₂O₃', k: 2, O: 3, H: 0, z: 0, G: -742.2, aq: false, kind: 'solid', color: '#b45309', note: 'Hematite.' },
      { id: 'fe3o4', label: 'Fe₃O₄', k: 3, O: 4, H: 0, z: 0, G: -1015.4, aq: false, kind: 'solid', color: '#78350f', note: 'Magnetite.' },
      { id: 'hfeo2', label: 'HFeO₂⁻', k: 1, O: 2, H: 1, z: -1, G: -379.2, aq: true, kind: 'anion', color: '#7c3aed' },
    ],
  },
  {
    id: 'ni', metal: 'Ni', name: 'Nickel', system: 'Ni–H₂O', ehMin: -1.2, ehMax: 1.6,
    hydromet: 'Ni²⁺ is stable across the acid range used in HPAL, POX and atmospheric leaching. Mixed hydroxide precipitate (MHP) forms as pH rises towards 7–8.',
    note: 'Higher oxides (Ni₃O₄, Ni₂O₃, NiO₂) only appear under strongly oxidising conditions.',
    species: [
      metal('ni', 'Ni'),
      { id: 'ni2', label: 'Ni²⁺', k: 1, O: 0, H: 0, z: 2, G: -45.6, aq: true, kind: 'cation', color: '#2563eb' },
      { id: 'nioh2', label: 'Ni(OH)₂', k: 1, O: 2, H: 2, z: 0, G: -447.2, aq: false, kind: 'solid', color: '#0f766e' },
      { id: 'ni3o4', label: 'Ni₃O₄', k: 3, O: 4, H: 0, z: 0, G: -711.9, aq: false, kind: 'solid', color: '#a16207' },
      { id: 'ni2o3', label: 'Ni₂O₃', k: 2, O: 3, H: 0, z: 0, G: -469.4, aq: false, kind: 'solid', color: '#b45309' },
      { id: 'nio2', label: 'NiO₂', k: 1, O: 2, H: 0, z: 0, G: -215.1, aq: false, kind: 'solid', color: '#c2410c' },
      { id: 'hnio2', label: 'HNiO₂⁻', k: 1, O: 2, H: 1, z: -1, G: -349.2, aq: true, kind: 'anion', color: '#7c3aed' },
    ],
  },
  {
    id: 'co', metal: 'Co', name: 'Cobalt', system: 'Co–H₂O', ehMin: -1.2, ehMax: 1.6,
    hydromet: 'Co²⁺ behaves like Ni²⁺ in acid. Strong oxidants (Caro’s acid, SO₂/O₂) push cobalt to Co(III) solids at lower pH than nickel, one route for Co/Mn and Co/Ni separation.',
    note: 'Co³⁺ is only stable above the oxygen line, so it does not persist in water.',
    species: [
      metal('co', 'Co'),
      { id: 'co2', label: 'Co²⁺', k: 1, O: 0, H: 0, z: 2, G: -54.4, aq: true, kind: 'cation', color: '#2563eb' },
      { id: 'co3', label: 'Co³⁺', k: 1, O: 0, H: 0, z: 3, G: 134.0, aq: true, kind: 'cation', color: '#4f46e5' },
      { id: 'cooh2', label: 'Co(OH)₂', k: 1, O: 2, H: 2, z: 0, G: -454.3, aq: false, kind: 'solid', color: '#0f766e' },
      { id: 'co3o4', label: 'Co₃O₄', k: 3, O: 4, H: 0, z: 0, G: -774.0, aq: false, kind: 'solid', color: '#a16207' },
      { id: 'cooh3', label: 'Co(OH)₃', k: 1, O: 3, H: 3, z: 0, G: -596.6, aq: false, kind: 'solid', color: '#b45309' },
      { id: 'hcoo2', label: 'HCoO₂⁻', k: 1, O: 2, H: 1, z: -1, G: -347.1, aq: true, kind: 'anion', color: '#7c3aed' },
    ],
  },
  {
    id: 'zn', metal: 'Zn', name: 'Zinc', system: 'Zn–H₂O', ehMin: -1.6, ehMax: 1.6,
    hydromet: 'Zinc metal lies well below the hydrogen line, so zinc electrowinning relies on hydrogen overpotential on aluminium cathodes and very pure electrolyte.',
    note: 'Amphoteric: Zn²⁺ in acid, ZnO around neutral, zincate in strong alkali.',
    species: [
      metal('zn', 'Zn'),
      { id: 'zn2', label: 'Zn²⁺', k: 1, O: 0, H: 0, z: 2, G: -147.06, aq: true, kind: 'cation', color: '#2563eb' },
      { id: 'zno', label: 'ZnO', k: 1, O: 1, H: 0, z: 0, G: -320.5, aq: false, kind: 'solid', color: '#0f766e' },
      { id: 'hzno2', label: 'HZnO₂⁻', k: 1, O: 2, H: 1, z: -1, G: -464.0, aq: true, kind: 'anion', color: '#7c3aed' },
      { id: 'zno2', label: 'ZnO₂²⁻', k: 1, O: 2, H: 0, z: -2, G: -384.2, aq: true, kind: 'anion', color: '#9333ea', note: 'Zincate, used in alkaline leach routes.' },
    ],
  },
  {
    id: 'mn', metal: 'Mn', name: 'Manganese', system: 'Mn–H₂O', ehMin: -1.8, ehMax: 1.8,
    hydromet: 'Mn²⁺ is stable over a wide range, so manganese follows nickel and cobalt into solution. Oxidative precipitation (SO₂/O₂, ozone, permanganate) moves it to MnO₂ for removal.',
    note: 'Manganese metal is far below the hydrogen line; electrolytic manganese needs ammonium sulfate electrolyte and careful control.',
    species: [
      metal('mn', 'Mn'),
      { id: 'mn2', label: 'Mn²⁺', k: 1, O: 0, H: 0, z: 2, G: -228.1, aq: true, kind: 'cation', color: '#2563eb' },
      { id: 'mnoh2', label: 'Mn(OH)₂', k: 1, O: 2, H: 2, z: 0, G: -615.0, aq: false, kind: 'solid', color: '#0f766e' },
      { id: 'mn3o4', label: 'Mn₃O₄', k: 3, O: 4, H: 0, z: 0, G: -1283.2, aq: false, kind: 'solid', color: '#78350f' },
      { id: 'mn2o3', label: 'Mn₂O₃', k: 2, O: 3, H: 0, z: 0, G: -881.1, aq: false, kind: 'solid', color: '#b45309' },
      { id: 'mno2', label: 'MnO₂', k: 1, O: 2, H: 0, z: 0, G: -465.1, aq: false, kind: 'solid', color: '#a16207', note: 'Pyrolusite; target of oxidative Mn removal.' },
      { id: 'mno4', label: 'MnO₄⁻', k: 1, O: 4, H: 0, z: -1, G: -447.2, aq: true, kind: 'anion', color: '#9333ea', note: 'Permanganate.' },
      { id: 'mno42', label: 'MnO₄²⁻', k: 1, O: 4, H: 0, z: -2, G: -500.7, aq: true, kind: 'anion', color: '#7c3aed' },
      { id: 'hmno2', label: 'HMnO₂⁻', k: 1, O: 2, H: 1, z: -1, G: -505.8, aq: true, kind: 'anion', color: '#6d28d9' },
    ],
  },
  {
    id: 'al', metal: 'Al', name: 'Aluminium', system: 'Al–H₂O', ehMin: -2.6, ehMax: 1.6,
    hydromet: 'Al³⁺ is a common impurity in laterite and battery leach liquors and is removed as Al(OH)₃ by raising pH to about 4.5–5. The Bayer process works in the aluminate field.',
    note: 'Redox has no effect on aluminium in water: boundaries between dissolved and solid aluminium are vertical.',
    species: [
      metal('al', 'Al'),
      { id: 'al3', label: 'Al³⁺', k: 1, O: 0, H: 0, z: 3, G: -485.0, aq: true, kind: 'cation', color: '#2563eb' },
      { id: 'aloh3', label: 'Al(OH)₃', k: 1, O: 3, H: 3, z: 0, G: -1154.9, aq: false, kind: 'solid', color: '#0f766e', note: 'Gibbsite.' },
      { id: 'alo2', label: 'AlO₂⁻', k: 1, O: 2, H: 0, z: -1, G: -830.9, aq: true, kind: 'anion', color: '#7c3aed', note: 'Aluminate, Al(OH)₄⁻.' },
    ],
  },
  {
    id: 'cr', metal: 'Cr', name: 'Chromium', system: 'Cr–H₂O', ehMin: -1.6, ehMax: 1.6,
    hydromet: 'Keep chromium as Cr(III) and precipitate it as Cr₂O₃/Cr(OH)₃ near pH 5–9. Oxidising alkaline conditions form toxic Cr(VI) chromate, a key effluent risk.',
    note: 'Dichromate only takes over from HCrO₄⁻ at high chromium concentration; switch the activity to 1 M to see it.',
    species: [
      metal('cr', 'Cr'),
      { id: 'cr2', label: 'Cr²⁺', k: 1, O: 0, H: 0, z: 2, G: -176.1, aq: true, kind: 'cation', color: '#0284c7' },
      { id: 'cr3', label: 'Cr³⁺', k: 1, O: 0, H: 0, z: 3, G: -215.5, aq: true, kind: 'cation', color: '#2563eb' },
      { id: 'cr2o3', label: 'Cr₂O₃', k: 2, O: 3, H: 0, z: 0, G: -1058.1, aq: false, kind: 'solid', color: '#0f766e' },
      { id: 'cro2', label: 'CrO₂⁻', k: 1, O: 2, H: 0, z: -1, G: -535.6, aq: true, kind: 'anion', color: '#6d28d9' },
      { id: 'hcro4', label: 'HCrO₄⁻', k: 1, O: 4, H: 1, z: -1, G: -764.7, aq: true, kind: 'anion', color: '#c2410c', note: 'Cr(VI).' },
      { id: 'cro4', label: 'CrO₄²⁻', k: 1, O: 4, H: 0, z: -2, G: -727.75, aq: true, kind: 'anion', color: '#ea580c', note: 'Chromate, Cr(VI): toxic, mobile in effluent.' },
      { id: 'cr2o7', label: 'Cr₂O₇²⁻', k: 2, O: 7, H: 0, z: -2, G: -1301.1, aq: true, kind: 'anion', color: '#b45309', note: 'Dichromate, Cr(VI).' },
    ],
  },
  {
    id: 'u', metal: 'U', name: 'Uranium', system: 'U–H₂O', ehMin: -2.2, ehMax: 1.6,
    hydromet: 'Uraninite (UO₂) must be oxidised to U(VI) uranyl to dissolve; acid leaching adds Fe³⁺ or another oxidant to hold Eh above ≈0.4–0.5 V. Uranyl is then recovered by IX or SX.',
    note: 'Carbonate-free system. In alkaline carbonate leaching, uranyl carbonate complexes replace the solid U(VI) field.',
    species: [
      metal('u', 'U'),
      { id: 'u3', label: 'U³⁺', k: 1, O: 0, H: 0, z: 3, G: -476.2, aq: true, kind: 'cation', color: '#0284c7' },
      { id: 'u4', label: 'U⁴⁺', k: 1, O: 0, H: 0, z: 4, G: -531.0, aq: true, kind: 'cation', color: '#0369a1' },
      { id: 'uo2p', label: 'UO₂⁺', k: 1, O: 2, H: 0, z: 1, G: -961.0, aq: true, kind: 'cation', color: '#1d4ed8' },
      { id: 'uo22', label: 'UO₂²⁺', k: 1, O: 2, H: 0, z: 2, G: -953.5, aq: true, kind: 'cation', color: '#2563eb', note: 'Uranyl, the leach and IX/SX target.' },
      { id: 'uo2', label: 'UO₂', k: 1, O: 2, H: 0, z: 0, G: -1031.8, aq: false, kind: 'solid', color: '#334155', note: 'Uraninite, U(IV).' },
      { id: 'u4o9', label: 'U₄O₉', k: 4, O: 9, H: 0, z: 0, G: -4275.0, aq: false, kind: 'solid', color: '#57534e' },
      { id: 'u3o8', label: 'U₃O₈', k: 3, O: 8, H: 0, z: 0, G: -3369.5, aq: false, kind: 'solid', color: '#a16207' },
      { id: 'schoepite', label: 'UO₃·2H₂O', k: 1, O: 5, H: 4, z: 0, G: -1636.5, aq: false, kind: 'solid', color: '#ca8a04', note: 'Schoepite, U(VI).' },
    ],
  },
  {
    id: 'au', metal: 'Au', name: 'Gold', system: 'Au–H₂O', ehMin: -1.2, ehMax: 1.8,
    hydromet: 'Without a ligand gold is stable almost everywhere in water. Cyanide, thiosulfate or chloride complexes pull the dissolution line down into the water window — that is why every gold leach needs a lixiviant.',
    note: 'Au³⁺ predominates only below pH 0 at 10⁻⁶ M, so it does not appear on this diagram.',
    species: [
      metal('au', 'Au'),
      { id: 'au1', label: 'Au⁺', k: 1, O: 0, H: 0, z: 1, G: 163.2, aq: true, kind: 'cation', color: '#0284c7' },
      { id: 'au3', label: 'Au³⁺', k: 1, O: 0, H: 0, z: 3, G: 433.5, aq: true, kind: 'cation', color: '#2563eb' },
      { id: 'auoh3', label: 'Au(OH)₃', k: 1, O: 3, H: 3, z: 0, G: -349.8, aq: false, kind: 'solid', color: '#0f766e' },
    ],
  },
]

export function ehPhById(id: string) {
  return EHPH_DIAGRAMS.find((d) => d.id === id)
}

// Per-metal-atom constant part of g: ΔG_r/k + RT ln(a) for dissolved species
function prep(s: EhPhSpecies, logA: number) {
  const k = s.k
  const b = s.O / k
  const c = s.H / k
  const z = s.z / k
  // Dissolved species carry the chosen total metal activity; a k-mer ion has activity a/k,
  // and its free energy is shared across k metal atoms
  const g0 = (s.G - s.O * G_H2O) / k + (s.aq ? (RT * (LN10 * logA - Math.log(k))) / k : 0)
  return { s, g0, h: 2 * b - c, n: z + 2 * b - c }
}

/** Species that predominates at (pH, Eh) for dissolved-metal activity 10^logA. */
export function predominant(d: EhPhDiagram, pH: number, eh: number, logA: number) {
  let best = d.species[0]
  let bestG = Infinity
  for (const p of d.species.map((s) => prep(s, logA))) {
    const g = p.g0 - p.h * RT * LN10 * pH - p.n * F * eh
    if (g < bestG) {
      bestG = g
      best = p.s
    }
  }
  return best
}

export type EhPhGrid = {
  nx: number
  ny: number
  /** species index per cell, row 0 at the top (ehMax) */
  cells: Int16Array
  runs: { row: number; x0: number; x1: number; idx: number }[]
  labels: { idx: number; pH: number; eh: number }[]
}

/** Predominance map on an nx × ny grid, with row runs for drawing and a label point per field. */
export function computeGrid(d: EhPhDiagram, logA: number, nx = 280, ny = 220): EhPhGrid {
  const pre = d.species.map((s) => prep(s, logA))
  const cells = new Int16Array(nx * ny)
  const runs: EhPhGrid['runs'] = []
  const sum = d.species.map(() => ({ n: 0, x: 0, y: 0 }))
  for (let j = 0; j < ny; j++) {
    const eh = d.ehMax - ((j + 0.5) / ny) * (d.ehMax - d.ehMin)
    let start = 0
    let cur = -1
    for (let i = 0; i < nx; i++) {
      const pH = PH_MIN + ((i + 0.5) / nx) * (PH_MAX - PH_MIN)
      let bi = 0
      let bg = Infinity
      for (let q = 0; q < pre.length; q++) {
        const p = pre[q]
        const g = p.g0 - p.h * RT * LN10 * pH - p.n * F * eh
        if (g < bg) {
          bg = g
          bi = q
        }
      }
      cells[j * nx + i] = bi
      sum[bi].n++
      sum[bi].x += i
      sum[bi].y += j
      if (bi !== cur) {
        if (cur >= 0) runs.push({ row: j, x0: start, x1: i, idx: cur })
        cur = bi
        start = i
      }
    }
    runs.push({ row: j, x0: start, x1: nx, idx: cur })
  }
  // Label at the field cell nearest its centroid (fields can be concave)
  const labels: EhPhGrid['labels'] = []
  sum.forEach((t, idx) => {
    if (t.n < nx * ny * 0.012) return // too small to label; still listed and readable on hover
    const cx = t.x / t.n
    const cy = t.y / t.n
    let best = -1
    let bd = Infinity
    for (let j = 0; j < ny; j += 2)
      for (let i = 0; i < nx; i += 2) {
        if (cells[j * nx + i] !== idx) continue
        const dd = (i - cx) ** 2 + (j - cy) ** 2
        if (dd < bd) {
          bd = dd
          best = j * nx + i
        }
      }
    if (best < 0) return
    const i = best % nx
    const j = Math.floor(best / nx)
    labels.push({
      idx,
      pH: PH_MIN + ((i + 0.5) / nx) * (PH_MAX - PH_MIN),
      eh: d.ehMax - ((j + 0.5) / ny) * (d.ehMax - d.ehMin),
    })
  })
  return { nx, ny, cells, runs, labels }
}
