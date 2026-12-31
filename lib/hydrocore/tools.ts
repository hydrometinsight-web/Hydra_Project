// HydroCore tool registry, shared by the sidebar, the home page cards and the tool pages.
export type ToolStatus = 'available' | 'planned'
export type Tool = { slug: string; title: string; short: string; text: string; status: ToolStatus; href: string; color: string; version?: string; updated?: string }

// version: 0.x while HydroCore is in preview. Raise it (and the date) when a release adds a feature or changes results;
// layout changes alone do not count. It is printed on reports, so a result can be traced to the tool that made it.
export const TOOLS: Tool[] = [
  { slug: 'mass-balance', title: 'Mass balance', short: 'Flowsheet', text: 'Draw a flowsheet and close its balance with liquids, solids, gas, reactions, heat and recycles.', status: 'available', href: '/hydrocore/demo/tools/mass-balance', color: '#93D419', version: '2.5', updated: '2026-12-31' },
  { slug: 'sx-staging', title: 'SX staging', short: 'McCabe-Thiele', text: 'Enter isotherm points, O/A and targets; get the McCabe-Thiele steps and stage count.', status: 'available', href: '/hydrocore/demo/tools/sx-staging', color: '#38bdf8', version: '0.7', updated: '2026-12-27' },
  { slug: 'ree-separation', title: 'REE separation', short: 'Separation factor', text: 'Stages, reflux and reagents for one rare earth cut, from a published or measured separation factor and the purity you need.', status: 'available', href: '/hydrocore/demo/tools/ree-separation', color: '#c084fc', version: '0.3', updated: '2026-12-27' },
  { slug: 'electrowinning', title: 'Electrowinning', short: 'Faraday', text: 'Production, current efficiency and specific energy from current, cells and voltage.', status: 'available', href: '/hydrocore/demo/tools/electrowinning', color: '#93D419', version: '0.3', updated: '2026-12-27' },
  { slug: 'ph', title: 'pH & speciation', short: 'Free acid', text: 'Turn free acid into pH and back for a real liquor, and see in which form each metal is dissolved.', status: 'available', href: '/hydrocore/demo/tools/ph', color: '#38bdf8', version: '0.1', updated: '2026-12-29' },
  { slug: 'neutralisation', title: 'Neutralisation', short: 'Reagent dose', text: 'Limestone, lime, caustic or other alkali to bring a liquor to a pH, with its gypsum, CO2 and solids.', status: 'available', href: '/hydrocore/demo/tools/neutralisation', color: '#f472b6', version: '0.4', updated: '2026-12-29' },
  { slug: 'precipitation', title: 'Precipitation', short: 'Metals by pH', text: 'Find the pH or sulfide dose that takes out iron, aluminium or copper and keeps nickel, cobalt and zinc in solution.', status: 'available', href: '/hydrocore/demo/tools/precipitation', color: '#fb923c', version: '0.1', updated: '2026-12-29' },
  { slug: 'cementation', title: 'Cementation', short: 'Metal on powder', text: 'Recover Cu, Ag, Au, Cd and others on Fe, Zn, Al or Cu powder: potentials, residence time and powder use.', status: 'available', href: '/hydrocore/demo/tools/cementation', color: '#e08a5b', version: '0.1', updated: '2026-12-29' },
  { slug: 'slurry', title: 'Slurry & pulp density', short: 'Pulp density', text: 'Slurry SG, volume % solids and flows from % solids and the SG of each phase.', status: 'available', href: '/hydrocore/demo/tools/slurry', color: '#94a3b8', version: '0.3', updated: '2026-12-27' },
  { slug: 'acid', title: 'Acid consumption', short: 'Mineralogy', text: 'Acid per tonne of ore from its mineralogy, split by mineral, with yearly tonnage and cost.', status: 'available', href: '/hydrocore/demo/tools/acid', color: '#fbbf24', version: '0.3', updated: '2026-12-27' },
  { slug: 'ccd', title: 'CCD washing', short: 'Counter-current', text: 'See the thickener circuit, reach a wash recovery, and find how many thickeners pay for themselves.', status: 'available', href: '/hydrocore/demo/tools/ccd', color: '#2dd4bf', version: '0.4', updated: '2026-12-29' },
  { slug: 'pfd-pid', title: 'PFD & P&ID', short: 'Drawings', text: 'Draw PFDs and P&IDs with ready or your own symbols, generate them from a flowsheet, and export lists, PDF and DXF.', status: 'available', href: '/hydrocore/demo/tools/pfd-pid', color: '#e2e8f0', version: '1.0', updated: '2026-12-27' },
  { slug: 'project-economics', title: 'Project economics', short: 'Class 5 to 1', text: 'Capital, NPV and IRR by estimate class, from a Class 5 scoping study to a bankable feasibility study.', status: 'available', href: '/hydrocore/demo/tools/project-economics', color: '#93D419', version: '0.1', updated: '2026-12-29' },
  { slug: 'leach-kinetics', title: 'Leach kinetics', short: 'Model fit', text: 'Fit shrinking-core or empirical models to lab leach data and compare them.', status: 'planned', href: '', color: '#f59e0b' },
  { slug: 'ix-breakthrough', title: 'IX breakthrough', short: 'Column', text: 'Estimate breakthrough and resin capacity from column test data.', status: 'planned', href: '', color: '#a78bfa' },
]

export const toolVersion = (slug: string) => TOOLS.find((t) => t.slug === slug)?.version ?? ''
