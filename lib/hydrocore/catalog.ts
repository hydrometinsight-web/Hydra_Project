// Reference catalogues for the HydroCore library (organics, resins, ...). Each entry is a class of
// product with the metals it is used for; trade names are given as examples only.
export type CatalogItem = { id: string; name: string; kind: string; targets: string[]; media: string; note: string; examples?: string }

export const ORGANICS: CatalogItem[] = [
  { id: 'hydroxyoxime', name: 'Hydroxyoxime blend', kind: 'Chelating extractant', targets: ['Cu'], media: 'Sulfate', note: 'Standard copper SX reagent; loads at low pH and strips with strong acid.', examples: 'LIX 984N' },
  { id: 'mod_aldoxime', name: 'Modified aldoxime', kind: 'Chelating extractant', targets: ['Cu'], media: 'Sulfate', note: 'Strong aldoxime with an ester modifier to ease stripping.', examples: 'Acorga M5640' },
  { id: 'd2ehpa', name: 'D2EHPA (di-2-ethylhexyl phosphoric acid)', kind: 'Organophosphoric acid', targets: ['Zn', 'Mn', 'REE', 'Fe', 'Ca'], media: 'Sulfate, chloride', note: 'Cation exchanger; extraction depends strongly on pH. Used for Zn and for impurity removal ahead of Co/Ni.' },
  { id: 'ehehpa', name: 'EHEHPA (2-ethylhexyl phosphonic acid mono-2-ethylhexyl ester)', kind: 'Organophosphonic acid', targets: ['Co', 'Ni', 'REE'], media: 'Sulfate, chloride', note: 'Co/Ni separation and rare earth separation.', examples: 'PC-88A, Ionquest 801' },
  { id: 'phosphinic', name: 'Dialkyl phosphinic acid', kind: 'Organophosphinic acid', targets: ['Co', 'Ni'], media: 'Sulfate', note: 'Selective for cobalt over nickel in sulfate liquors.', examples: 'Cyanex 272' },
  { id: 'neodecanoic', name: 'Neodecanoic acid', kind: 'Carboxylic acid', targets: ['Ni', 'Co', 'Cu'], media: 'Sulfate', note: 'Extracts at higher pH than the organophosphorus acids.', examples: 'Versatic 10' },
  { id: 'tert_amine', name: 'Tertiary amine', kind: 'Amine (anion exchanger)', targets: ['U', 'V', 'Mo', 'Co', 'Zn'], media: 'Sulfate (U, V, Mo); chloride (Co, Zn)', note: 'Extracts anionic metal complexes after protonation.', examples: 'Alamine 336' },
  { id: 'quat_amine', name: 'Quaternary ammonium salt', kind: 'Amine (anion exchanger)', targets: ['V', 'Cr', 'W'], media: 'Alkaline or neutral', note: 'Extracts anions across a wide pH range.', examples: 'Aliquat 336' },
  { id: 'tbp', name: 'TBP (tri-n-butyl phosphate)', kind: 'Solvating extractant', targets: ['U', 'Zr', 'Hf', 'Fe'], media: 'Nitrate, chloride', note: 'Extracts neutral metal salts; also used as a phase modifier.' },
  { id: 'phosphine_oxide', name: 'Trialkyl phosphine oxide mixture', kind: 'Solvating extractant', targets: ['In', 'Sc', 'Nb', 'Ta'], media: 'Chloride, sulfate', note: 'Liquid solvating extractant for metals and mineral acids.', examples: 'Cyanex 923' },
  { id: 'modifier_alcohol', name: 'Long-chain alcohol (e.g. isotridecanol)', kind: 'Modifier', targets: [], media: 'Any', note: 'Prevents third-phase formation and improves phase disengagement.' },
  { id: 'diluent', name: 'High-flash aliphatic kerosene', kind: 'Diluent', targets: [], media: 'Any', note: 'Carries the extractant; aromatic content affects extraction and phase separation.' },
]

export const RESINS: CatalogItem[] = [
  { id: 'ida', name: 'Iminodiacetic acid (IDA)', kind: 'Chelating', targets: ['Ni', 'Co', 'Cu', 'Zn'], media: 'Sulfate, pH 2–5', note: 'Common for Ni/Co recovery from leach liquors and for brine purification.' },
  { id: 'bpa', name: 'Bis-picolylamine', kind: 'Chelating', targets: ['Cu', 'Ni'], media: 'Sulfate, low pH', note: 'Loads copper and nickel from strongly acidic solutions.' },
  { id: 'aminophos', name: 'Aminophosphonic', kind: 'Chelating', targets: ['Ca', 'Mg', 'Pb'], media: 'Neutral brines', note: 'Removes hardness from lithium and chlor-alkali brines.' },
  { id: 'thiourea', name: 'Thiourea / isothiouronium', kind: 'Chelating', targets: ['Au', 'Pt', 'Pd', 'Hg'], media: 'Chloride', note: 'Precious metals and mercury from acidic chloride solutions.' },
  { id: 'sba', name: 'Strong base anion (quaternary ammonium)', kind: 'Anion exchange', targets: ['U', 'Au', 'Mo', 'Re'], media: 'Sulfate; cyanide (Au)', note: 'Uranyl sulfate complexes in uranium IX and resin-in-pulp for gold.' },
  { id: 'wba', name: 'Weak base anion (tertiary amine)', kind: 'Anion exchange', targets: ['U', 'Mo'], media: 'Acidic sulfate', note: 'Higher capacity, easier elution than strong base resins.' },
  { id: 'sac', name: 'Strong acid cation (sulfonic)', kind: 'Cation exchange', targets: ['Ca', 'Mg', 'Na'], media: 'Any', note: 'General cation removal and water softening; little selectivity.' },
  { id: 'wac', name: 'Weak acid cation (carboxylic)', kind: 'Cation exchange', targets: ['Ca', 'Mg', 'Ni'], media: 'Near-neutral', note: 'Hardness removal and metal recovery at higher pH.' },
  { id: 'bifunctional', name: 'Sulfonic / phosphonic (bifunctional)', kind: 'Chelating', targets: ['Fe', 'REE', 'U'], media: 'Acidic sulfate', note: 'Removes ferric iron and recovers rare earths from acidic streams.' },
  { id: 'carbon', name: 'Activated carbon', kind: 'Adsorbent', targets: ['Au', 'Ag'], media: 'Cyanide', note: 'CIL/CIP adsorption of gold cyanide; eluted and regenerated.' },
]
