// Sulfuric acid consumption from ore mineralogy. Pure functions.
export const M_H2SO4 = 98.079

export type AcidMineral = { key: string; name: string; formula: string; M: number; mol: number; ore: boolean; react: number }

/**
 * mol = mol H2SO4 per mol mineral when it dissolves fully as sulfates.
 * react = starting value for % reacted. It is an example only: the real value comes from a leach test.
 */
export const ACID_MINERALS: AcidMineral[] = [
  { key: 'calcite', name: 'Calcite', formula: 'CaCO3', M: 100.087, mol: 1, ore: false, react: 100 },
  { key: 'dolomite', name: 'Dolomite', formula: 'CaMg(CO3)2', M: 184.401, mol: 2, ore: false, react: 100 },
  { key: 'magnesite', name: 'Magnesite', formula: 'MgCO3', M: 84.313, mol: 1, ore: false, react: 90 },
  { key: 'siderite', name: 'Siderite', formula: 'FeCO3', M: 115.854, mol: 1, ore: false, react: 80 },
  { key: 'chlorite', name: 'Chlorite', formula: 'Mg5Al2Si3O10(OH)8', M: 555.79, mol: 8, ore: false, react: 15 },
  { key: 'biotite', name: 'Biotite (Mg end member)', formula: 'KMg3AlSi3O10(OH)2', M: 417.26, mol: 5, ore: false, react: 10 },
  { key: 'serpentine', name: 'Serpentine', formula: 'Mg3Si2O5(OH)4', M: 277.11, mol: 3, ore: false, react: 40 },
  { key: 'kaolinite', name: 'Kaolinite', formula: 'Al2Si2O5(OH)4', M: 258.16, mol: 3, ore: false, react: 2 },
  { key: 'goethite', name: 'Goethite', formula: 'FeOOH', M: 88.852, mol: 1.5, ore: false, react: 5 },
  { key: 'hematite', name: 'Hematite', formula: 'Fe2O3', M: 159.687, mol: 3, ore: false, react: 2 },
  { key: 'apatite', name: 'Fluorapatite', formula: 'Ca5(PO4)3F', M: 504.302, mol: 5, ore: false, react: 90 },
  { key: 'malachite', name: 'Malachite', formula: 'Cu2CO3(OH)2', M: 221.114, mol: 2, ore: true, react: 98 },
  { key: 'azurite', name: 'Azurite', formula: 'Cu3(CO3)2(OH)2', M: 344.669, mol: 3, ore: true, react: 98 },
  { key: 'chrysocolla', name: 'Chrysocolla', formula: 'CuSiO3·2H2O', M: 175.66, mol: 1, ore: true, react: 90 },
  { key: 'tenorite', name: 'Tenorite', formula: 'CuO', M: 79.545, mol: 1, ore: true, react: 90 },
]
export const mineral = (key: string) => ACID_MINERALS.find((m) => m.key === key)!

export type AcidRow = { key: string; wt: number; react: number }
export type AcidInput = {
  rows: AcidRow[]
  liquorPerT: number   // m3 of leach liquor per t of ore
  freeAcid: number     // free acid left in that liquor, g/L
  credit: number       // acid returned with raffinate or spent electrolyte, kg/t ore
  strength: number     // % H2SO4 in the acid bought
  oreTh: number; availability: number; price: number
}

export function acidDemand(p: AcidInput) {
  const items = p.rows.map((r) => {
    const m = mineral(r.key)
    return { ...r, name: m.name, ore: m.ore, kgT: (r.wt * 10 * (r.react / 100) * m.mol * M_H2SO4) / m.M }
  })
  const sum = (f: (i: (typeof items)[number]) => boolean) => items.filter(f).reduce((a, i) => a + i.kgT, 0)
  const ore = sum((i) => i.ore)
  const gangue = sum((i) => !i.ore)
  const free = p.liquorPerT * p.freeAcid
  const gross = ore + gangue + free
  const net = Math.max(0, gross - p.credit)
  const delivered = p.strength > 0 ? net / (p.strength / 100) : NaN
  const tpy = (delivered * p.oreTh * 8760 * (p.availability / 100)) / 1000
  return {
    items, ore, gangue, free, gross, net, delivered,
    tPerDay: (delivered * p.oreTh * 24) / 1000, // while running
    tPerYear: tpy, costPerT: (delivered / 1000) * p.price, costPerYear: tpy * p.price,
    totalWt: p.rows.reduce((a, r) => a + r.wt, 0),
  }
}
