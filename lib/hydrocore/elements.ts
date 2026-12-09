// Element library: standard atomic weights (IUPAC, abridged) and common oxidation states in
// aqueous processing. The first state listed is the one used for the Faraday yield.
export type ElementInfo = { sym: string; name: string; z: number; m: number; ox: number[]; group: string; note: string }

export const ELEMENT_GROUPS = [
  'Battery metals', 'Base metals', 'Rare earths', 'Precious & PGM', 'Critical & minor metals', 'Light metals', 'Nuclear', 'Process elements',
] as const

export const GROUP_COLOR: Record<string, string> = {
  'Battery metals': '#93D419', 'Base metals': '#f59e0b', 'Rare earths': '#a78bfa', 'Precious & PGM': '#fbbf24',
  'Critical & minor metals': '#38bdf8', 'Light metals': '#94a3b8', Nuclear: '#ef4444', 'Process elements': '#64748b',
}

const e = (group: string, list: [string, string, number, number, number[], string][]): ElementInfo[] =>
  list.map(([sym, name, z, m, ox, note]) => ({ sym, name, z, m, ox, group, note }))

export const ELEMENTS: ElementInfo[] = [
  ...e('Battery metals', [
    ['Li', 'Lithium', 3, 6.94, [1], 'Recovered from brine or spodumene as carbonate or hydroxide.'],
    ['Ni', 'Nickel', 28, 58.693, [2], 'HPAL, POX or matte leaching; sulfate, MHP or cathode.'],
    ['Co', 'Cobalt', 27, 58.933, [2, 3], 'Mostly a by-product of Cu and Ni; hydroxide or sulfate.'],
    ['Mn', 'Manganese', 25, 54.938, [2, 4, 7], 'High-purity manganese sulfate for cathodes; EMM by electrowinning.'],
    ['C', 'Carbon (graphite)', 6, 12.011, [4], 'Anode material; purified by acid or thermal treatment.'],
  ]),
  ...e('Base metals', [
    ['Cu', 'Copper', 29, 63.546, [2, 1], 'Heap leach, SX and EW, or concentrate smelting.'],
    ['Zn', 'Zinc', 30, 65.38, [2], 'Roast-leach-electrowin; iron removed as jarosite or goethite.'],
    ['Pb', 'Lead', 82, 207.2, [2], 'Mostly pyrometallurgical; hydromet routes use chloride media.'],
    ['Fe', 'Iron', 26, 55.845, [3, 2], 'The main impurity in most leach liquors.'],
    ['Sn', 'Tin', 50, 118.71, [2, 4], 'Gravity concentration, then smelting.'],
  ]),
  ...e('Rare earths', [
    ['La', 'Lanthanum', 57, 138.905, [3], 'Light rare earth; catalysts and NiMH batteries.'],
    ['Ce', 'Cerium', 58, 140.116, [3, 4], 'Can be oxidised to Ce(IV) and separated early.'],
    ['Pr', 'Praseodymium', 59, 140.908, [3], 'Sold with Nd as NdPr oxide for magnets.'],
    ['Nd', 'Neodymium', 60, 144.242, [3], 'NdFeB permanent magnets.'],
    ['Sm', 'Samarium', 62, 150.36, [3, 2], 'SmCo magnets.'],
    ['Eu', 'Europium', 63, 151.964, [3, 2], 'Can be reduced to Eu(II) for separation.'],
    ['Gd', 'Gadolinium', 64, 157.25, [3], 'Medical imaging, alloys.'],
    ['Tb', 'Terbium', 65, 158.925, [3], 'Heavy rare earth added to magnets for heat resistance.'],
    ['Dy', 'Dysprosium', 66, 162.5, [3], 'Heavy rare earth added to magnets for heat resistance.'],
    ['Er', 'Erbium', 68, 167.259, [3], 'Fibre-optic amplifiers.'],
    ['Y', 'Yttrium', 39, 88.906, [3], 'Behaves like a heavy rare earth in SX.'],
    ['Sc', 'Scandium', 21, 44.956, [3], 'Often recovered from HPAL or TiO2 residues.'],
  ]),
  ...e('Precious & PGM', [
    ['Au', 'Gold', 79, 196.967, [1, 3], 'Cyanide or thiosulfate leaching; CIL/CIP; electrowinning.'],
    ['Ag', 'Silver', 47, 107.868, [1], 'Recovered with gold or from base metal residues.'],
    ['Pt', 'Platinum', 78, 195.084, [2, 4], 'Chloride leaching and SX or IX refining.'],
    ['Pd', 'Palladium', 46, 106.42, [2], 'Chloride leaching and SX or IX refining.'],
    ['Rh', 'Rhodium', 45, 102.906, [3], 'Refined last in most PGM flowsheets.'],
  ]),
  ...e('Critical & minor metals', [
    ['Ga', 'Gallium', 31, 69.723, [3], 'By-product of Bayer liquor and zinc residues.'],
    ['Ge', 'Germanium', 32, 72.63, [4], 'By-product of zinc refining and coal fly ash.'],
    ['In', 'Indium', 49, 114.818, [3], 'By-product of zinc refining.'],
    ['Sb', 'Antimony', 51, 121.76, [3, 5], 'Alkaline sulfide leaching of stibnite.'],
    ['Bi', 'Bismuth', 83, 208.98, [3], 'By-product of lead and copper refining.'],
    ['W', 'Tungsten', 74, 183.84, [6], 'Alkaline digestion to APT.'],
    ['Mo', 'Molybdenum', 42, 95.95, [6], 'Roasting of molybdenite; ammonium molybdate.'],
    ['V', 'Vanadium', 23, 50.942, [5, 4, 3], 'Salt roast-leach of titanomagnetite; flow batteries.'],
    ['Nb', 'Niobium', 41, 92.906, [5], 'HF or alkaline digestion; SX separation from Ta.'],
    ['Ta', 'Tantalum', 73, 180.948, [5], 'Separated from Nb by SX in fluoride media.'],
    ['Zr', 'Zirconium', 40, 91.224, [4], 'Zircon processing; separated from Hf by SX.'],
    ['Cd', 'Cadmium', 48, 112.414, [2], 'Removed from zinc liquor by cementation.'],
  ]),
  ...e('Light metals', [
    ['Al', 'Aluminium', 13, 26.982, [3], 'Bayer process; an impurity in laterite and battery leach liquors.'],
    ['Mg', 'Magnesium', 12, 24.305, [2], 'Consumes acid in laterite leaching.'],
    ['Ti', 'Titanium', 22, 47.867, [4], 'Ilmenite upgrading by sulfate or chloride routes.'],
  ]),
  ...e('Nuclear', [
    ['U', 'Uranium', 92, 238.029, [6, 4], 'ISR or agitated leach; IX or SX; yellowcake precipitation.'],
    ['Th', 'Thorium', 90, 232.038, [4], 'Present in monazite; must be removed from rare earth streams.'],
  ]),
  ...e('Process elements', [
    ['S', 'Sulfur', 16, 32.06, [6, -2, 4], 'Sulfate is the main anion in most hydromet liquors.'],
    ['Cl', 'Chlorine', 17, 35.45, [-1], 'Chloride leaching; a contaminant in SX and EW.'],
    ['Na', 'Sodium', 11, 22.99, [1], 'From NaOH or Na2CO3 neutralisation; builds up in recycle loops.'],
    ['K', 'Potassium', 19, 39.098, [1], 'Forms jarosite with iron.'],
    ['Ca', 'Calcium', 20, 40.078, [2], 'From lime or limestone; forms gypsum scale.'],
    ['Si', 'Silicon', 14, 28.085, [4], 'Silica gel can disrupt phase separation in SX.'],
    ['P', 'Phosphorus', 15, 30.974, [5], 'Phosphate ores such as monazite.'],
    ['As', 'Arsenic', 33, 74.922, [5, 3], 'Fixed as scorodite or ferric arsenate for disposal.'],
    ['Se', 'Selenium', 34, 78.971, [4, 6], 'Recovered from copper anode slimes.'],
    ['Hg', 'Mercury', 80, 200.592, [2], 'Removed from off-gas and leach solutions.'],
  ]),
]

/** Metal plated per ampere-hour at 100% current efficiency, for the first oxidation state listed. */
export const gPerAh = (el: ElementInfo) => (el.ox[0] > 0 ? (el.m * 3600) / (el.ox[0] * 96485.33212) : NaN)
