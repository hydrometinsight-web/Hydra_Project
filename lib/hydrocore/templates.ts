// Ready flowsheets to start from. The figures are round examples that close, not data from a plant.
import { EQUIPMENT, defaultSplits, type Feed, type Flowsheet, type Unit } from './flowsheet'

type U = [id: string, equip: string, name: string, x: number, y: number, set?: Record<string, number> | Partial<Feed>]
function build(components: string[], units: U[], streams: [name: string, from: string, to: string][]): Flowsheet {
  return {
    v: 1, calc: 2, components,
    units: units.map(([id, equip, name, x, y, set]): Unit => {
      const type = EQUIPMENT.find((e) => e.id === equip)!.type
      const zero = Object.fromEntries(components.map((c) => [c, 0]))
      return { id, type, equip, name, x, y: y + 40, splits: defaultSplits(type, components), ...(type === 'feed' ? { feed: { flow: 0, addMass: zero, ...(set as Partial<Feed>), conc: { ...zero, ...(set as Partial<Feed>)?.conc } } } : set ? { par: set as Record<string, number> } : {}) }
    }),
    streams: streams.map(([name, from, to], i) => { const [unit, port] = from.split('.'); return { id: `s${i + 1}`, name, from: { unit, port: Number(port ?? 0) }, to } }),
  }
}

/** Copper heap leach, SX and EW with closed raffinate, organic and electrolyte loops. */
const copper = () => build(['Cu', 'Fe', 'H2SO4'], [
  ['ore', 'ore_feed', 'Crushed ore', 20, 60, { solids: 286, grade: { Cu: 0.5, Fe: 3 }, conc: {} }],
  ['heap', 'heap_leach', 'Heap leach', 280, 180, { 'ext:Cu': 70, 'ext:Fe': 1, gang: 5 }],
  ['pond', 'pond', 'Raffinate pond', 280, 480, { circ: 500, 'hold:H2SO4': 10 }],
  ['ex', 'ms_extract', 'Extraction', 620, 180, { 'tr:Cu': 90, 'tr:Fe': 0.1, 'tr:H2SO4': 0 }],
  ['split', 'splitter', 'Raffinate split', 620, 480, { sh: 97 }],
  ['bleed', 'bleed_out', 'Raffinate bleed', 880, 660],
  ['ot', 'storage_tank', 'Organic tank', 960, 0, { circo: 500 }],
  ['st', 'ms_strip', 'Stripping', 960, 180, { 'tr:Cu': 70, 'tr:Fe': 5, 'tr:H2SO4': 0 }],
  ['ew', 'ew_cell', 'Electrowinning', 1300, 180, { 'dep:Cu': 20, 'dep:Fe': 0, kwh: 2000 }],
  ['eb', 'splitter', 'Electrolyte bleed', 1300, 480, { sh: 98 }],
  ['et', 'storage_tank', 'Electrolyte tank', 960, 470, { circ: 90, 'hold:H2SO4': 180 }],
  ['cath', 'product_cathode', 'Cathode copper', 1600, 180],
], [
  ['Ore', 'ore', 'heap'], ['PLS', 'heap', 'ex'], ['Loaded organic', 'ex.0', 'st'], ['Raffinate', 'ex.1', 'split'], ['Raffinate to pond', 'split.0', 'pond'], ['Bleed', 'split.1', 'bleed'], ['Lixiviant', 'pond', 'heap'],
  ['Stripped organic', 'st.0', 'ot'], ['Barren organic', 'ot', 'ex'], ['Rich electrolyte', 'st.1', 'ew'], ['Spent electrolyte', 'ew.0', 'eb'], ['Spent electrolyte', 'eb.0', 'et'], ['Electrolyte bleed', 'eb.1', 'pond'], ['Lean electrolyte', 'et', 'st'], ['Cathode', 'ew.1', 'cath'],
])

/** Lithium-ion black mass: sulfuric leach, impurity removal, Co-Mn extraction, mixed hydroxide and lithium carbonate. */
const blackMass = () => build(['Ni', 'Co', 'Mn', 'Li', 'Cu', 'Al', 'H2SO4'], [
  ['bm', 'feed_bigbag', 'Black mass', 20, 40, { solids: 1, grade: { Ni: 18, Co: 6, Mn: 6, Li: 3.7, Cu: 2, Al: 1.5 }, conc: {} }],
  ['acid', 'reagent', 'Sulfuric acid 98%', 20, 160, { flow: 0.7, conc: { H2SO4: 1800 } }],
  ['wat', 'water', 'Leach water', 20, 280, { flow: 7, conc: {} }],
  ['leach', 'agitated_leach', 'Reductive leach', 300, 140, { 'ext:Ni': 98, 'ext:Co': 98, 'ext:Mn': 97, 'ext:Li': 99, 'ext:Cu': 95, 'ext:Al': 90, gang: 0, tout: 70 }],
  ['w1', 'water', 'Wash water 1', 300, 330, { flow: 1.5, conc: {} }],
  ['f1', 'filter_press', 'Graphite filter', 560, 140, { moist: 40, wash: 80 }],
  ['gr', 'residue', 'Graphite residue', 820, 300],
  ['imp', 'iron_removal', 'Al and Cu removal', 820, 100, { 'pr:Ni': 1, 'pr:Co': 1, 'pr:Mn': 0.5, 'pr:Li': 0, 'pr:Cu': 96, 'pr:Al': 98, 'pr:H2SO4': 95, kf: 1.76, s1: 20, tout: 40 }],
  ['f3', 'filter_press', 'Impurity filter', 820, 440, { moist: 45, wash: 80 }],
  ['w3', 'water', 'Wash water 2', 540, 450, { flow: 1.5, conc: {} }],
  ['ic', 'product_cake', 'Impurity cake', 1090, 560],
  ['ex', 'ms_extract', 'Co-Mn extraction', 1100, 80, { 'tr:Ni': 1, 'tr:Co': 96, 'tr:Mn': 98, 'tr:Li': 0.5, 'tr:Cu': 90, 'tr:Al': 50, 'tr:H2SO4': 0, hx: 0 }],
  ['ot', 'storage_tank', 'Organic tank', 1360, 0, { circo: 12 }],
  ['st', 'ms_strip', 'Co-Mn stripping', 1360, 160, { 'tr:Ni': 95, 'tr:Co': 98, 'tr:Mn': 98, 'tr:Li': 99, 'tr:Cu': 95, 'tr:Al': 95, 'tr:H2SO4': 0 }],
  ['sa', 'reagent', 'Strip acid', 1100, 270, { flow: 1.6, conc: { H2SO4: 150 } }],
  ['com', 'product', 'Co-Mn sulfate', 1640, 200],
  ['mhp', 'precip_reactor', 'Nickel hydroxide', 1360, 380, { 'pr:Ni': 99, 'pr:Co': 99, 'pr:Mn': 95, 'pr:Li': 1, 'pr:Cu': 99, 'pr:Al': 99, 'pr:H2SO4': 100, kf: 1.58, s1: 30 }],
  ['f4', 'filter_press', 'Hydroxide filter', 1640, 520, { moist: 45, wash: 0 }],
  ['nip', 'product_cake', 'Mixed hydroxide', 1920, 560],
  ['li', 'crystalliser', 'Lithium carbonate', 1640, 330, { 'pr:Ni': 0, 'pr:Co': 0, 'pr:Mn': 0, 'pr:Li': 85, 'pr:Cu': 0, 'pr:Al': 0, kf: 5.32, moist: 8, tout: 90 }],
  ['lip', 'product_crystal', 'Li2CO3', 1920, 380],
  ['ml', 'bleed_out', 'Sodium sulfate liquor', 1920, 290],
], [
  ['Black mass', 'bm', 'leach'], ['Acid', 'acid', 'leach'], ['Water', 'wat', 'leach'], ['Leach slurry', 'leach', 'f1'], ['Wash', 'w1', 'f1'], ['Leach liquor', 'f1.0', 'imp'], ['Graphite cake', 'f1.1', 'gr'],
  ['Purified liquor', 'imp.0', 'ex'], ['Impurity slurry', 'imp.1', 'f3'], ['Wash', 'w3', 'f3'], ['Impurity filtrate', 'f3.0', 'ex'], ['Impurity cake', 'f3.1', 'ic'], ['Loaded organic', 'ex.0', 'st'], ['Ni-Li raffinate', 'ex.1', 'mhp'], ['Stripped organic', 'st.0', 'ot'], ['Barren organic', 'ot', 'ex'], ['Strip acid', 'sa', 'st'], ['Co-Mn strip liquor', 'st.1', 'com'],
  ['Li liquor', 'mhp.0', 'li'], ['Hydroxide slurry', 'mhp.1', 'f4'], ['Filtrate', 'f4.0', 'li'], ['Hydroxide cake', 'f4.1', 'nip'], ['Mother liquor', 'li.0', 'ml'], ['Crystals', 'li.1', 'lip'],
])

/** Silver from solar cells: chloride leach, filtration and cementation. */
const solarSilver = () => build(['Ag', 'Al', 'HCl', 'H2O2'], [
  ['cells', 'feed_bigbag', 'Crushed cells', 20, 40, { solids: 0.1, grade: { Ag: 0.5, Al: 8 }, conc: {} }],
  ['hcl', 'reagent', 'HCl 37%', 20, 150, { flow: 0.12, conc: { HCl: 437 } }],
  ['ox', 'reagent', 'H2O2 30%', 20, 260, { flow: 0.03, conc: { H2O2: 333 } }],
  ['wat', 'water', 'Process water', 20, 370, { flow: 0.75, conc: {} }],
  ['leach', 'agitated_leach', 'Leaching', 320, 180, { 'ext:Ag': 95, 'ext:Al': 98, 'rx:H2O2': 100, tout: 60 }],
  ['w', 'water', 'Wash water', 320, 390, { flow: 0.1, conc: {} }],
  ['f1', 'filter_press', 'Residue filter', 600, 180, { moist: 35, wash: 85 }],
  ['si', 'residue', 'Silicon residue', 880, 380],
  ['cem', 'cementation', 'Cementation', 880, 160, { 'pr:Ag': 98, 'pr:Al': 0, kf: 1, s1: 5 }],
  ['f2', 'filter_press', 'Silver filter', 1160, 240, { moist: 30, wash: 0 }],
  ['ag', 'product_powder', 'Silver powder', 1440, 320],
  ['fl', 'mix_tank', 'Filtrate tank', 1440, 120],
  ['bl', 'bleed_out', 'Spent liquor', 1700, 130],
], [
  ['Cells', 'cells', 'leach'], ['HCl', 'hcl', 'leach'], ['Oxidant', 'ox', 'leach'], ['Water', 'wat', 'leach'], ['Leach slurry', 'leach', 'f1'], ['Wash', 'w', 'f1'], ['Silver liquor', 'f1.0', 'cem'], ['Residue', 'f1.1', 'si'],
  ['Spent solution', 'cem.0', 'fl'], ['Silver slurry', 'cem.1', 'f2'], ['Filtrate', 'f2.0', 'fl'], ['Silver', 'f2.1', 'ag'], ['Spent liquor', 'fl', 'bl'],
])

/** Nickel ore leached with acid from sulfur; the steam of the acid plant makes power first and heats the leach after. */
const acidPower = () => build(['Ni', 'S', 'H2SO4'], [
  ['s', 'feed_silo', 'Sulfur', 20, 130, { solids: 4.7, flow: 0, sg: 2.07, grade: { S: 99.5 } }],
  ['ap', 'acid_plant', 'Acid plant', 320, 130, { conv: 99.7, str: 98, st: 1.2, ts: 400, kwt: 50 }],
  ['tg', 'offgas_out', 'Tail gas', 620, 10],
  ['tb', 'steam_turbine', 'Turbine', 620, 130, { p1: 40, p2: 4, eis: 78, gen: 95 }],
  ['ore', 'ore_feed', 'Nickel ore', 20, 340, { solids: 100, flow: 15, grade: { Ni: 1.2 } }],
  ['w', 'water', 'Mill water', 20, 470, { flow: 135 }],
  ['ml', 'ball_mill', 'Ball mill', 320, 370, { kwt: 12 }],
  ['l', 'agitated_leach', 'Leaching', 900, 310, { 'ext:Ni': 88, 'ext:S': 0, gang: 110 }],
  ['ww', 'water', 'Wash water', 900, 490, { flow: 60 }],
  ['f', 'belt_filter', 'Residue filter', 1180, 330, { moist: 25, wash: 85 }],
  ['pl', 'product', 'Nickel liquor', 1470, 260],
  ['rs', 'residue', 'Leach residue', 1470, 440],
], [
  ['Sulfur', 's', 'ap'], ['Acid', 'ap.0', 'l'], ['Live steam', 'ap.1', 'tb'], ['Tail gas', 'ap.2', 'tg'], ['Exhaust steam', 'tb', 'l'], ['Ore', 'ore', 'ml'], ['Mill water', 'w', 'ml'], ['Ore slurry', 'ml', 'l'],
  ['Leach slurry', 'l', 'f'], ['Wash', 'ww', 'f'], ['Nickel liquor', 'f.0', 'pl'], ['Residue', 'f.1', 'rs'],
])

export const TEMPLATES: { id: string; title: string; name: string; text: string; make: () => Flowsheet }[] = [
  { id: 'example', title: 'Copper heap leach, SX and EW', name: 'Example · Cu heap leach + SX/EW', text: 'Ore to cathode, with closed raffinate, organic and electrolyte loops.', make: copper },
  { id: 'black-mass', title: 'Li-ion black mass', name: 'Example · Li-ion black mass', text: 'Leach, impurity removal, Co-Mn extraction, nickel hydroxide and lithium carbonate.', make: blackMass },
  { id: 'solar-silver', title: 'Silver from solar cells', name: 'Example · Ag from solar cells', text: 'Chloride leach, filtration and cementation of silver.', make: solarSilver },
  { id: 'acid-power', title: 'Nickel leach with acid plant and power', name: 'Example · Ni leach + acid plant + power', text: 'Sulfur to acid, steam to electricity, and the exhaust steam heats the leach.', make: acidPower },
]
