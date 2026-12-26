/** Compounds offered in the list and shown in the reference table; masses are calculated, not typed. */
export const COMPOUND_GROUPS: { title: string; items: [name: string, formula: string][] }[] = [
  { title: 'Acids, bases and reagents', items: [
    ['Sulfuric acid', 'H2SO4'], ['Hydrochloric acid', 'HCl'], ['Nitric acid', 'HNO3'], ['Phosphoric acid', 'H3PO4'], ['Oxalic acid', 'H2C2O4'], ['Hydrogen peroxide', 'H2O2'],
    ['Sodium hydroxide', 'NaOH'], ['Calcium hydroxide', 'Ca(OH)2'], ['Magnesium oxide', 'MgO'], ['Ammonia', 'NH3'], ['Sodium carbonate', 'Na2CO3'], ['Calcium carbonate', 'CaCO3'],
    ['Sodium metabisulfite', 'Na2S2O5'], ['Sodium cyanide', 'NaCN'], ['Ammonium sulfate', '(NH4)2SO4'], ['Sodium sulfate', 'Na2SO4'],
  ] },
  { title: 'Battery materials', items: [
    ['Lithium carbonate', 'Li2CO3'], ['Lithium hydroxide monohydrate', 'LiOH.H2O'], ['Lithium sulfate', 'Li2SO4'], ['Lithium chloride', 'LiCl'], ['Lithium iron phosphate', 'LiFePO4'], ['Lithium cobalt oxide', 'LiCoO2'],
    ['Nickel sulfate hexahydrate', 'NiSO4.6H2O'], ['Cobalt sulfate heptahydrate', 'CoSO4.7H2O'], ['Manganese sulfate monohydrate', 'MnSO4.H2O'], ['Nickel hydroxide', 'Ni(OH)2'], ['Cobalt hydroxide', 'Co(OH)2'],
  ] },
  { title: 'Metal salts and oxides', items: [
    ['Copper sulfate', 'CuSO4'], ['Copper sulfate pentahydrate', 'CuSO4.5H2O'], ['Zinc sulfate', 'ZnSO4'], ['Zinc oxide', 'ZnO'], ['Iron(II) sulfate', 'FeSO4'], ['Iron(III) sulfate', 'Fe2(SO4)3'], ['Iron(III) oxide', 'Fe2O3'],
    ['Aluminum oxide', 'Al2O3'], ['Manganese dioxide', 'MnO2'], ['Neodymium oxide', 'Nd2O3'], ['Praseodymium oxide', 'Pr6O11'], ['Dysprosium oxide', 'Dy2O3'], ['Cerium oxide', 'CeO2'], ['Gypsum', 'CaSO4.2H2O'],
  ] },
  { title: 'General chemistry', items: [
    ['Water', 'H2O'], ['Carbon dioxide', 'CO2'], ['Oxygen', 'O2'], ['Hydrogen', 'H2'], ['Methane', 'CH4'], ['Ethanol', 'C2H5OH'], ['Acetic acid', 'CH3COOH'], ['Benzene', 'C6H6'], ['Glucose', 'C6H12O6'], ['Sodium chloride', 'NaCl'],
  ] },
]
