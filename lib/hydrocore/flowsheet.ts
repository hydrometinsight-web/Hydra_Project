import { sanitizeInfo, type ProjectInfo } from './projectInfo'
// HydroCore flowsheet model and steady-state mass balance.
//
// The balance is a split-fraction (black-box) model, the usual first step in flowsheeting:
// every unit mixes all streams that enter it, then sends a set fraction of the volume flow and
// of each component's mass flow to each of its outlets. Nothing reacts or dissolves inside a
// unit, so reagents, ore leaching or plating are entered as feed streams or as outlets.
// Recycle loops are solved by sequential substitution until the streams stop changing.

export type UnitType =
  | 'feed' | 'product' | 'storage' | 'size_red' | 'conc' | 'magsep' | 'thermal' | 'leach' | 'thickener' | 'filter' | 'cyclone' | 'screen' | 'sx_extract' | 'sx_scrub' | 'sx_strip'
  | 'ix' | 'precip' | 'crystal' | 'ew' | 'mixer' | 'splitter'
  | 'pass' | 'evap' | 'membrane' | 'ed' | 'gasclean' | 'dust' | 'condense' | 'flash' | 'smelt' | 'orgsep' | 'crud' | 'adsorb' | 'cil' | 'elute' | 'er'

export type UnitSpec = { label: string; color: string; outlets: string[]; hint: string }

export const UNIT_TYPES: Record<UnitType, UnitSpec> = {
  feed: { label: 'Feed', color: '#38bdf8', outlets: ['Out'], hint: 'A stream entering the plant: set its flow and composition.' },
  product: { label: 'Product', color: '#93D419', outlets: [], hint: 'Collects streams leaving the plant and totals them.' },
  storage: { label: 'Storage', color: '#64748b', outlets: ['Out'], hint: 'Holds material; at steady state everything that enters leaves.' },
  size_red: { label: 'Size reduction', color: '#eab308', outlets: ['Product'], hint: 'Crushing or grinding: changes size, not the mass balance.' },
  conc: { label: 'Concentrator', color: '#22d3ee', outlets: ['Concentrate', 'Tailings'], hint: 'Splits valuable mineral into a concentrate.' },
  magsep: { label: 'Magnetic separator', color: '#22d3ee', outlets: ['Magnetics', 'Non-magnetics'], hint: 'Splits by magnetic susceptibility.' },
  thermal: { label: 'Thermal unit', color: '#ef4444', outlets: ['Product', 'Off-gas / vapour'], hint: 'Roasting, calcining or drying; volatiles leave as off-gas.' },
  leach: { label: 'Leach tank', color: '#f59e0b', outlets: ['Slurry'], hint: 'Mixes ore, acid and recycle into one slurry.' },
  thickener: { label: 'Thickener / CCD', color: '#94a3b8', outlets: ['Overflow', 'Underflow'], hint: 'Solid-liquid separation.' },
  filter: { label: 'Filter', color: '#cbd5e1', outlets: ['Filtrate', 'Cake'], hint: 'Separates solids as a cake; wash water enters as a feed.' },
  cyclone: { label: 'Hydrocyclone', color: '#94a3b8', outlets: ['Overflow', 'Underflow'], hint: 'Splits by particle size and density.' },
  screen: { label: 'Screen', color: '#94a3b8', outlets: ['Undersize', 'Oversize'], hint: 'Splits by particle size.' },
  sx_extract: { label: 'SX extraction', color: '#38bdf8', outlets: ['Loaded organic', 'Raffinate'], hint: 'Metal moves from aqueous to organic.' },
  sx_scrub: { label: 'SX scrubbing', color: '#38bdf8', outlets: ['Scrubbed organic', 'Scrub liquor'], hint: 'Removes co-extracted impurities from the loaded organic.' },
  sx_strip: { label: 'SX stripping', color: '#38bdf8', outlets: ['Barren organic', 'Rich electrolyte'], hint: 'Metal moves back to a strong acid.' },
  ix: { label: 'Ion exchange', color: '#a78bfa', outlets: ['Eluate', 'Barren solution'], hint: 'Loading and elution in one block.' },
  precip: { label: 'Precipitation', color: '#f472b6', outlets: ['Solution', 'Precipitate'], hint: 'Hydroxide, sulfide or carbonate product.' },
  crystal: { label: 'Crystalliser', color: '#f472b6', outlets: ['Mother liquor', 'Crystals'], hint: 'Salt product such as NiSO4 or CoSO4.' },
  ew: { label: 'Electrowinning', color: '#93D419', outlets: ['Spent electrolyte', 'Cathode'], hint: 'Metal leaves as cathode.' },
  mixer: { label: 'Mixer', color: '#64748b', outlets: ['Out'], hint: 'Combines streams.' },
  pass: { label: 'Transfer', color: '#64748b', outlets: ['Out'], hint: 'Moves, heats or cools a stream; the mass balance does not change.' },
  evap: { label: 'Evaporation', color: '#f472b6', outlets: ['Concentrate', 'Vapour'], hint: 'Water leaves as vapour and the salts stay in the concentrate.' },
  membrane: { label: 'Membrane', color: '#22d3ee', outlets: ['Permeate', 'Concentrate'], hint: 'Set the recovery as the flow to permeate, and the passage of each component.' },
  ed: { label: 'Electrodialysis', color: '#a78bfa', outlets: ['Acid', 'Base', 'Depleted salt'], hint: 'Splits a salt into its acid and base. Water for the acid and base loops enters as a feed.' },
  gasclean: { label: 'Gas cleaning', color: '#94a3b8', outlets: ['Clean gas', 'Scrub liquor'], hint: 'Fumes and mist go into a liquor; the scrubbing solution enters as a feed.' },
  dust: { label: 'Dust collection', color: '#94a3b8', outlets: ['Clean gas', 'Dust'], hint: 'Takes dust out of a dry gas.' },
  condense: { label: 'Condenser', color: '#38bdf8', outlets: ['Condensate', 'Vent gas'], hint: 'Vapour turns to liquid; what does not condense leaves as vent gas.' },
  flash: { label: 'Pressure let-down', color: '#f59e0b', outlets: ['Slurry', 'Flash steam'], hint: 'Hot slurry drops in pressure and part of its water leaves as steam.' },
  smelt: { label: 'Melting furnace', color: '#ef4444', outlets: ['Metal', 'Slag / dross'], hint: 'Melts metal and separates the slag.' },
  orgsep: { label: 'Organic removal', color: '#38bdf8', outlets: ['Clean aqueous', 'Recovered organic'], hint: 'Takes entrained organic out of an aqueous stream.' },
  crud: { label: 'Crud treatment', color: '#38bdf8', outlets: ['Clean organic', 'Aqueous', 'Solids'], hint: 'Separates crud into organic, aqueous and solids.' },
  adsorb: { label: 'Adsorption', color: '#a78bfa', outlets: ['Barren solution', 'Loaded carbon'], hint: 'Metal loads onto activated carbon; fresh carbon enters as a feed.' },
  cil: { label: 'Leach with adsorption', color: '#f59e0b', outlets: ['Barren slurry', 'Loaded carbon'], hint: 'Leaching and loading onto carbon in the same tanks.' },
  elute: { label: 'Elution', color: '#a78bfa', outlets: ['Eluate', 'Stripped resin / carbon'], hint: 'Washes the metal off loaded resin or carbon; the eluant enters as a feed.' },
  er: { label: 'Electrorefining', color: '#93D419', outlets: ['Electrolyte', 'Cathode', 'Anode slimes'], hint: 'Anodes dissolve, pure metal plates and the noble metals drop as slimes.' },
  splitter: { label: 'Splitter', color: '#64748b', outlets: ['A', 'B'], hint: 'Divides one stream in two.' },
}

/** Equipment library shown in the palette and the Library page. Each item behaves like its unit type in the balance. */
export type Equipment = { id: string; label: string; type: UnitType; category: string; desc: string }

export const CATEGORIES = [
  'Inputs & outputs', 'Storage & handling', 'Comminution', 'Classification', 'Flotation', 'Gravity & magnetic',
  'Thermal treatment', 'Leaching', 'Solid-liquid separation', 'Filtration', 'Solvent extraction', 'Ion exchange',
  'Precipitation & crystallisation', 'Electrometallurgy', 'Water & membranes', 'Heat & gas', 'Mixing & splitting',
] as const

const E = (category: string, type: UnitType, list: [string, string, string][]): Equipment[] =>
  list.map(([id, label, desc]) => ({ id, label, type, category, desc }))

export const EQUIPMENT: Equipment[] = [
  ...E('Inputs & outputs', 'feed', [
    ['feed', 'Feed (input)', 'Any stream entering the plant: ore, solution or organic.'],
    ['ore_feed', 'Run-of-mine ore', 'Ore as delivered from the mine, before crushing.'],
    ['reagent', 'Reagent addition', 'Acid, base, oxidant, collector or flocculant dosing.'],
    ['water', 'Water / wash feed', 'Process water, wash water or make-up water.'],
    ['gas_feed', 'Gas / steam feed', 'Oxygen, air, SO2, H2S, ammonia or live steam.'],
  ]),
  ...E('Inputs & outputs', 'product', [
    ['product', 'Product (output)', 'A saleable product or a stream sent to the next plant.'],
    ['product_cathode', 'Metal / cathode', 'Cathode sheets, ingots or other metal in one piece.'],
    ['product_crystal', 'Crystals / salt', 'Battery-grade sulfate, carbonate or another crystalline salt.'],
    ['product_powder', 'Powder / oxide', 'Metal powder, or an oxide such as a rare earth oxide.'],
    ['product_cake', 'Precipitate / cake', 'MHP, MSP, cement or another wet intermediate.'],
    ['residue', 'Residue / tailings', 'Solids sent to the tailings storage facility.'],
    ['bleed_out', 'Bleed / effluent', 'Solution bled to control impurities, or treated effluent.'],
    ['offgas_out', 'Off-gas / vapour', 'Cleaned gas to the stack, or vapour lost to air.'],
  ]),
  ...E('Storage & handling', 'storage', [
    ['stockpile', 'Stockpile', 'Coarse ore or concentrate stockpile.'],
    ['bin', 'Bin / silo', 'Surge bin or silo between process steps.'],
    ['conveyor', 'Conveyor', 'Belt conveyor; no change to the balance.'],
    ['storage_tank', 'Storage tank', 'Solution or slurry holding tank.'],
    ['pond', 'Pond', 'PLS, raffinate or event pond.'],
  ]),
  ...E('Storage & handling', 'pass', [
    ['pump', 'Pump', 'Moves solution or slurry; no change to the balance.'],
  ]),
  ...E('Comminution', 'size_red', [
    ['jaw_crusher', 'Jaw crusher', 'Primary crushing of run-of-mine ore.'],
    ['gyratory_crusher', 'Gyratory crusher', 'High-capacity primary crushing.'],
    ['cone_crusher', 'Cone crusher', 'Secondary and tertiary crushing.'],
    ['impact_crusher', 'Impact crusher', 'Fines and shaped product from softer or less abrasive rock.'],
    ['hpgr', 'HPGR', 'High-pressure grinding rolls; micro-cracks aid later leaching.'],
    ['sag_mill', 'SAG mill', 'Semi-autogenous grinding of crushed ore.'],
    ['ball_mill', 'Ball mill', 'Fine grinding, usually in closed circuit with cyclones.'],
    ['rod_mill', 'Rod mill', 'Coarse grinding with a narrow size distribution.'],
    ['regrind_mill', 'Regrind / stirred mill', 'Fine regrinding of concentrate before cleaning or leaching.'],
    ['scrubber_drum', 'Washing / attrition scrubber', 'Breaks up clay before screening, as in laterite and rare-earth ores.'],
    ['shredder', 'Shredder', 'Cuts batteries, solar panels and electronic scrap before leaching.'],
  ]),
  ...E('Classification', 'cyclone', [
    ['hydrocyclone', 'Hydrocyclone', 'Splits slurry by size; fines to overflow.'],
    ['spiral_classifier', 'Spiral classifier', 'Rakes sand up a trough while the fines overflow.'],
  ]),
  ...E('Classification', 'screen', [
    ['screen', 'Vibrating screen', 'Splits by particle size at the aperture.'],
    ['trommel', 'Trommel', 'Rotating screen at the mill discharge.'],
    ['sieve_bend', 'Sieve bend', 'Fixed curved screen for fine wet separation; also resin and carbon screens.'],
  ]),
  ...E('Flotation', 'conc', [
    ['rougher', 'Rougher flotation cells', 'First flotation stage; recovers most of the mineral.'],
    ['scavenger', 'Scavenger flotation cells', 'Recovers what the rougher left in its tailings.'],
    ['cleaner', 'Cleaner flotation cells', 'Upgrades rougher concentrate to final grade.'],
    ['column_flot', 'Column flotation', 'Tall cell with wash water for a cleaner concentrate.'],
    ['jameson', 'Jameson / high-intensity cell', 'High-shear contact cell for fast flotation.'],
  ]),
  ...E('Gravity & magnetic', 'conc', [
    ['spiral', 'Spiral concentrator', 'Gravity separation of heavy minerals in slurry.'],
    ['jig', 'Jig', 'Gravity separation of coarse particles by pulsing water.'],
    ['shaking_table', 'Shaking table', 'Fine gravity separation, often for cleaning.'],
    ['dms', 'Dense media separation', 'Sink-float separation in a heavy medium.'],
    ['centrifugal', 'Centrifugal concentrator', 'Enhanced-gravity recovery of fine heavy particles.'],
    ['sorter', 'Ore sorter', 'Sensor-based rejection of waste rock before grinding.'],
  ]),
  ...E('Gravity & magnetic', 'magsep', [
    ['lims', 'LIMS magnetic separator', 'Low-intensity, for magnetite and ferrosilicon.'],
    ['whims', 'WHIMS magnetic separator', 'Wet high-intensity, for weakly magnetic minerals.'],
  ]),
  ...E('Thermal treatment', 'thermal', [
    ['roaster', 'Roaster', 'Oxidising or sulfating roast of concentrate.'],
    ['calciner', 'Calciner / kiln', 'Thermal decomposition, e.g. spodumene conversion.'],
    ['dryer', 'Dryer', 'Removes moisture from concentrate or product.'],
    ['acid_bake', 'Acid bake kiln', 'Mixes and bakes concentrate with strong sulphuric acid, for rare earths or lithium.'],
    ['spray_dryer', 'Spray dryer', 'Dries a solution or slurry straight to powder.'],
    ['h2_furnace', 'Hydrogen reduction furnace', 'Reduces oxides or salts to metal powder with hydrogen.'],
  ]),
  ...E('Thermal treatment', 'smelt', [
    ['smelt_furnace', 'Melting / smelting furnace', 'Melts precipitate, cement or cathode to metal, with a slag.'],
  ]),
  ...E('Leaching', 'leach', [
    ['agitated_leach', 'Agitated leach tank', 'Stirred tank leaching of ground ore or concentrate.'],
    ['autoclave', 'Autoclave (POX / HPAL)', 'Leaching at high temperature and pressure.'],
    ['heap_leach', 'Heap / dump leach', 'Solution percolates through stacked ore.'],
    ['vat_leach', 'Vat leach', 'Flooded leaching of coarse ore in vats.'],
    ['bioleach', 'Bioleach tank', 'Aerated tank in which bacteria oxidise sulphides.'],
  ]),
  ...E('Leaching', 'mixer', [
    ['agglomerator', 'Agglomeration drum', 'Binds fines with acid and water before heap leaching.'],
  ]),
  ...E('Leaching', 'flash', [
    ['flash_vessel', 'Flash vessel', 'Lets the pressure of autoclave slurry down to atmosphere.'],
  ]),
  ...E('Leaching', 'cil', [
    ['cil', 'CIL / CIP tank', 'Gold leaching with activated carbon in the slurry.'],
  ]),
  ...E('Solid-liquid separation', 'thickener', [
    ['thickener', 'Thickener', 'Settles solids to an underflow; clear overflow.'],
    ['ccd', 'CCD stage', 'Counter-current decantation stage for washing.'],
    ['clarifier', 'Clarifier', 'Removes fine suspended solids from solution.'],
  ]),
  ...E('Filtration', 'filter', [
    ['filter_press', 'Filter press', 'Batch pressure filtration to a dry cake.'],
    ['belt_filter', 'Belt filter', 'Continuous vacuum filtration with cake washing.'],
    ['drum_filter', 'Vacuum drum filter', 'Continuous filtration on a rotating drum.'],
    ['centrifuge', 'Centrifuge', 'Dewaters crystals or fine solids by spinning.'],
    ['candle_filter', 'Candle / pressure filter', 'Fine solids removal under pressure.'],
    ['polish_filter', 'Polishing filter', 'Removes traces of solids before SX, IX or EW.'],
  ]),
  ...E('Solvent extraction', 'sx_extract', [
    ['ms_extract', 'Mixer-settler, extraction', 'Metal transfers from aqueous to organic.'],
    ['column_extract', 'Pulsed column, extraction', 'Extraction in a column with pulsed mixing.'],
    ['centrifugal_contactor', 'Centrifugal contactor', 'Very short contact time and small organic inventory.'],
  ]),
  ...E('Solvent extraction', 'sx_scrub', [
    ['ms_scrub', 'Mixer-settler, scrubbing', 'Washes co-extracted impurities off the loaded organic.'],
  ]),
  ...E('Solvent extraction', 'sx_strip', [
    ['ms_strip', 'Mixer-settler, stripping', 'Metal transfers from organic back to a strong acid.'],
  ]),
  ...E('Solvent extraction', 'orgsep', [
    ['coalescer', 'Coalescer / after-settler', 'Recovers entrained organic from aqueous streams.'],
    ['carbon_filter', 'Activated carbon filter', 'Takes the last organic out of electrolyte or raffinate.'],
  ]),
  ...E('Solvent extraction', 'crud', [
    ['tricanter', 'Crud centrifuge (tricanter)', 'Recovers organic from crud and rejects the solids.'],
  ]),
  ...E('Ion exchange', 'ix', [
    ['ix_column', 'IX columns, load and elute', 'Fixed resin beds; loading and elution balanced as one block.'],
    ['ix_carousel', 'IX carousel (CIX)', 'Continuous ion exchange with rotating columns.'],
    ['rip', 'Resin-in-pulp', 'Resin contacts slurry directly, without filtration.'],
  ]),
  ...E('Ion exchange', 'adsorb', [
    ['cic', 'Carbon columns (CIC)', 'Gold or molybdenum from clear solution onto activated carbon.'],
  ]),
  ...E('Ion exchange', 'elute', [
    ['elution_column', 'Elution column', 'Separate elution of loaded resin or carbon.'],
  ]),
  ...E('Precipitation & crystallisation', 'precip', [
    ['precip_reactor', 'Precipitation reactor', 'Hydroxide, sulfide or carbonate precipitation.'],
    ['iron_removal', 'Iron / aluminium removal', 'Raises pH to drop Fe and Al before metal recovery.'],
    ['sulfide_precip', 'Sulphide precipitation', 'Mixed sulphide or copper removal with H2S or NaHS.'],
    ['neutralisation', 'Neutralisation', 'Lime or limestone treatment of acid and effluent, with gypsum.'],
    ['cementation', 'Cementation', 'Metal displacement, e.g. Cu onto scrap iron.'],
  ]),
  ...E('Precipitation & crystallisation', 'crystal', [
    ['crystalliser', 'Evaporative crystalliser', 'Salt product such as NiSO4, CoSO4 or Li2CO3.'],
    ['cooling_crystalliser', 'Cooling crystalliser', 'Salts that drop on cooling, such as CuSO4 or Glauber salt.'],
  ]),
  ...E('Precipitation & crystallisation', 'evap', [
    ['evaporator', 'Evaporator (MVR / multi-effect)', 'Concentrates a solution before crystallisation, or recovers water.'],
  ]),
  ...E('Electrometallurgy', 'ew', [
    ['ew_cell', 'Electrowinning cell', 'Plates metal from electrolyte onto cathodes.'],
  ]),
  ...E('Electrometallurgy', 'er', [
    ['er_cell', 'Electrorefining cell', 'Dissolves impure anodes and plates pure cathode.'],
  ]),
  ...E('Water & membranes', 'membrane', [
    ['ro', 'Reverse osmosis', 'Clean water for reuse; salts stay in the concentrate.'],
    ['nf', 'Nanofiltration', 'Lets acid and single-charge ions pass and holds back metals.'],
  ]),
  ...E('Water & membranes', 'ed', [
    ['electrodialysis', 'Electrodialysis (salt splitting)', 'Turns sodium or lithium sulphate back into acid and base.'],
  ]),
  ...E('Water & membranes', 'evap', [
    ['evap_pond', 'Evaporation pond', 'Solar evaporation of brine or effluent.'],
  ]),
  ...E('Heat & gas', 'pass', [
    ['heat_exchanger', 'Heat exchanger', 'One side of the exchanger; add a second unit for the other stream.'],
    ['heater', 'Heater / boiler', 'Heats a solution or raises steam.'],
    ['blower', 'Blower / compressor', 'Air or oxygen to leaching, flotation or a furnace.'],
  ]),
  ...E('Heat & gas', 'evap', [
    ['cooling_tower', 'Cooling tower', 'Cools a solution; part of the water evaporates.'],
  ]),
  ...E('Heat & gas', 'condense', [
    ['condenser', 'Condenser', 'Recovers water or acid from vapour.'],
  ]),
  ...E('Heat & gas', 'gasclean', [
    ['gas_scrubber', 'Gas scrubber', 'Washes HCl, SO2, Cl2, NOx or acid mist out of off-gas.'],
  ]),
  ...E('Heat & gas', 'dust', [
    ['baghouse', 'Baghouse / dust collector', 'Dry dust from crushing, drying and furnaces.'],
  ]),
  ...E('Mixing & splitting', 'mixer', [
    ['mix_tank', 'Mix tank / pump box', 'Combines streams.'],
  ]),
  ...E('Mixing & splitting', 'splitter', [
    ['splitter', 'Splitter / bleed', 'Divides one stream in two at a set ratio.'],
  ]),
]

export const equipmentLabel = (u: { type: UnitType; equip?: string }) =>
  EQUIPMENT.find((e) => e.id === u.equip)?.label ?? UNIT_TYPES[u.type].label

/** Fraction of the unit's total inflow sent to one outlet. The last outlet always takes the remainder. */
export type Split = { flow: number; comps: Record<string, number> }

export type Unit = { id: string; type: UnitType; equip?: string; name: string; x: number; y: number; splits: Split[]; feed?: Feed; inlets?: InletSpot[] } // inlets: connection points added by the user

/** Place of an added connection point on the picture (160 × 124 units); with the side the stream comes from; null: at the left side, wherever there is room. */
export type InletSpot = [number, number, ('left' | 'top' | 'right')?] | null

/** Most connection points a user can add to a unit; they are numbered from EXTRA_INLET. */
export const MAX_EXTRA_INLETS = 4
export const EXTRA_INLET = 10

/** External feed: volume flow with concentrations, plus mass added without volume (e.g. metal leached from ore). */
export type Feed = { flow: number; conc: Record<string, number>; addMass?: Record<string, number> } // m³/h, g/L, kg/h

/** What a stream mainly is; decides the colour of its line. */
export type Phase = 'aqueous' | 'organic' | 'solid' | 'gas'
const PHASE_IDS: Phase[] = ['aqueous', 'organic', 'solid', 'gas']

export type Stream = {
  id: string
  name: string
  from: { unit: string; port: number } | null // null: external feed
  to: string | null // unit id, null: leaves the flowsheet as a product
  feed?: Feed
  inlet?: number // connection point it enters at; left out, it is chosen by phase
  phase?: Phase // set by the user; left out, it is worked out from the unit the stream leaves
}

export type Flowsheet = { v: 1; components: string[]; units: Unit[]; streams: Stream[]; info?: ProjectInfo }

export type StreamResult = { flow: number; mass: Record<string, number> } // m³/h, kg/h

export type BalanceResult = {
  ok: boolean
  iterations: number
  converged: boolean
  streams: Record<string, StreamResult>
  warnings: string[]
  totals: { inFlow: number; outFlow: number; inMass: Record<string, number>; outMass: Record<string, number> }
}

export const emptyFlowsheet = (): Flowsheet => ({ v: 1, components: ['Cu', 'H2SO4'], units: [], streams: [] })

export const newId = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`

export const emptyFeed = (components: string[]): Feed => ({
  flow: 0, conc: Object.fromEntries(components.map((c) => [c, 0])), addMass: Object.fromEntries(components.map((c) => [c, 0])),
})

export function defaultSplits(type: UnitType, components: string[]): Split[] {
  if (type === 'feed') return [{ flow: 1, comps: Object.fromEntries(components.map((c) => [c, 1])) }]
  const n = UNIT_TYPES[type].outlets.length
  return Array.from({ length: n }, () => ({
    flow: 1 / n,
    comps: Object.fromEntries(components.map((c) => [c, 1 / n])),
  }))
}

const clamp01 = (v: unknown) => {
  const n = typeof v === 'number' && isFinite(v) ? v : 0
  return Math.min(1, Math.max(0, n))
}
const nonNeg = (v: unknown) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0)
const str = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback)

function cleanFeed(raw: unknown, components: string[]): Feed {
  const fd = (raw || {}) as Record<string, unknown>
  const conc = (fd.conc || {}) as Record<string, unknown>
  const add = (fd.addMass || {}) as Record<string, unknown>
  return {
    flow: nonNeg(fd.flow),
    conc: Object.fromEntries(components.map((c) => [c, nonNeg(conc[c])])),
    addMass: Object.fromEntries(components.map((c) => [c, nonNeg(add[c])])),
  }
}

/** Most units and streams a flowsheet can hold; the editor stops there, so nothing is dropped on saving. */
export const MAX_UNITS = 200
export const MAX_STREAMS = 600

const cleanSpot = (v: unknown): InletSpot => (Array.isArray(v) && v.length >= 2 && v.slice(0, 2).every((q) => typeof q === 'number' && isFinite(q)) ? [Math.round(Math.min(160, Math.max(0, v[0]))), Math.round(Math.min(120, Math.max(4, v[1]))), v[2] === 'top' || v[2] === 'right' ? v[2] : 'left'] : null)

/** Cleans a flowsheet sent by a browser before it is stored. */
export function sanitizeFlowsheet(raw: unknown): Flowsheet {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const components = Array.isArray(r.components)
    ? Array.from(new Set(r.components.map((c) => str(c, 24).trim()).filter(Boolean))).slice(0, 12)
    : ['Cu']
  const units: Unit[] = (Array.isArray(r.units) ? r.units : []).slice(0, MAX_UNITS).flatMap((u0) => {
    const u = u0 as Record<string, unknown>
    const type = u.type as UnitType
    if (!UNIT_TYPES[type]) return []
    const n = UNIT_TYPES[type].outlets.length
    const sp = Array.isArray(u.splits) ? u.splits : []
    const splits: Split[] = Array.from({ length: n }, (_, i) => {
      const s = (sp[i] || {}) as Record<string, unknown>
      const comps = (s.comps || {}) as Record<string, unknown>
      return { flow: clamp01(s.flow), comps: Object.fromEntries(components.map((c) => [c, clamp01(comps[c])])) }
    })
    return [{
      id: str(u.id, 40) || newId('u'), type, name: str(u.name, 60, UNIT_TYPES[type].label),
      ...(EQUIPMENT.some((e) => e.id === u.equip && e.type === type) ? { equip: u.equip as string } : {}),
      ...(type === 'feed' ? { feed: cleanFeed(u.feed, components) } : {}),
      ...(type !== 'feed' && type !== 'product' && Array.isArray(u.inlets) && u.inlets.length ? { inlets: u.inlets.slice(0, MAX_EXTRA_INLETS).map(cleanSpot) } : {}),
      x: Math.round(Number(u.x) || 0), y: Math.round(Number(u.y) || 0), splits,
    }]
  })
  const ids = new Set(units.map((u) => u.id))
  const streams: Stream[] = (Array.isArray(r.streams) ? r.streams : []).slice(0, MAX_STREAMS).flatMap((s0) => {
    const s = s0 as Record<string, unknown>
    const f = s.from as { unit?: unknown; port?: unknown } | null
    const from = f && typeof f.unit === 'string' && ids.has(f.unit) ? { unit: f.unit, port: Math.max(0, Math.floor(Number(f.port) || 0)) } : null
    const to = typeof s.to === 'string' && ids.has(s.to) ? s.to : null
    if (!from && !to) return []
    return [{
      id: str(s.id, 40) || newId('s'), name: str(s.name, 60, 'Stream'), from, to,
      ...(from ? {} : { feed: cleanFeed(s.feed, components) }),
      ...(to && Number.isInteger(s.inlet) && (s.inlet as number) >= 0 && (s.inlet as number) < EXTRA_INLET + MAX_EXTRA_INLETS ? { inlet: s.inlet as number } : {}),
      ...(PHASE_IDS.includes(s.phase as Phase) ? { phase: s.phase as Phase } : {}),
    }]
  })
  const info = sanitizeInfo(r.info)
  return { v: 1, components, units, streams, ...(info ? { info } : {}) }
}

/** Fractions actually used: the last outlet takes whatever the others leave. */
export function effectiveSplits(unit: Unit, components: string[]): Split[] {
  const n = unit.splits.length
  if (n === 0) return []
  const out: Split[] = unit.splits.map((s) => ({ flow: s.flow, comps: { ...s.comps } }))
  const rest = (get: (s: Split) => number) => Math.max(0, 1 - out.slice(0, n - 1).reduce((a, s) => a + get(s), 0))
  out[n - 1] = {
    flow: rest((s) => s.flow),
    comps: Object.fromEntries(components.map((c) => [c, rest((s) => s.comps[c] ?? 0)])),
  }
  return out
}

export function solveBalance(fs: Flowsheet, maxIter = 2000, tol = 1e-10): BalanceResult {
  const { components, units, streams } = fs
  const warnings: string[] = []
  const zero = (): StreamResult => ({ flow: 0, mass: Object.fromEntries(components.map((c) => [c, 0])) })
  const val: Record<string, StreamResult> = Object.fromEntries(streams.map((s) => [s.id, zero()]))

  const feedOf = (f: Feed): StreamResult => ({ flow: f.flow, mass: Object.fromEntries(components.map((c) => [c, f.flow * (f.conc[c] ?? 0) + (f.addMass?.[c] ?? 0)])) })
  const byId = Object.fromEntries(units.map((u) => [u.id, u]))
  for (const s of streams) {
    const src = s.from ? byId[s.from.unit] : undefined
    if (src?.type === 'feed' && src.feed) val[s.id] = feedOf(src.feed)
    if (!s.from && s.feed) {
      const f = s.feed
      val[s.id] = { flow: f.flow, mass: Object.fromEntries(components.map((c) => [c, f.flow * (f.conc[c] ?? 0) + (f.addMass?.[c] ?? 0)])) }
    }
  }
  const splits = Object.fromEntries(units.map((u) => [u.id, effectiveSplits(u, components)]))
  for (const u of units) {
    UNIT_TYPES[u.type].outlets.forEach((label, i) => {
      const n = streams.filter((s) => s.from?.unit === u.id && s.from.port === i).length
      if (n === 0) warnings.push(`${u.name}: outlet "${label}" is not connected, so its flow is not counted.`)
      if (n > 1) warnings.push(`${u.name}: outlet "${label}" has ${n} streams; each takes the full outlet. Use a splitter.`)
    })
    if (u.type !== 'feed' && !streams.some((s) => s.to === u.id)) warnings.push(`${u.name} has no inlet stream.`)
    if (u.type === 'feed' && !(u.feed && u.feed.flow + Object.values(u.feed.addMass || {}).reduce((a, b) => a + b, 0) > 0)) warnings.push(`${u.name}: flow and composition are not set yet.`)
    // Nobody chose these figures: they are what a new unit starts with
    const n0 = UNIT_TYPES[u.type].outlets.length
    if (n0 > 1 && u.type !== 'splitter' && u.splits.every((sp) => Math.abs(sp.flow - 1 / n0) < 1e-9 && components.every((c) => Math.abs((sp.comps[c] ?? 0) - 1 / n0) < 1e-9))) warnings.push(`${u.name}: still at the starting split, the same share to every outlet. Set what goes where.`)
    splits[u.id].forEach((sp, i) => {
      if (i < splits[u.id].length - 1) return
      const raw = u.splits.slice(0, -1)
      if (raw.reduce((a, s) => a + s.flow, 0) > 1 + 1e-9) warnings.push(`${u.name}: flow fractions add up to more than 100%.`)
      for (const c of components) if (raw.reduce((a, s) => a + (s.comps[c] ?? 0), 0) > 1 + 1e-9) warnings.push(`${u.name}: ${c} fractions add up to more than 100%.`)
      void sp
    })
  }
  if (!streams.some((s) => !s.from) && !units.some((u) => u.type === 'feed')) warnings.push('There is no feed yet. Add a Feed block from Inputs & outputs.')

  let it = 0
  let converged = false
  for (; it < maxIter; it++) {
    let delta = 0
    let scale = 1e-12
    for (const u of units) {
      if (u.type === 'feed' || u.type === 'product') continue
      const inlet = zero()
      for (const s of streams) {
        if (s.to !== u.id) continue
        inlet.flow += val[s.id].flow
        for (const c of components) inlet.mass[c] += val[s.id].mass[c]
      }
      splits[u.id].forEach((sp, port) => {
        for (const s of streams) {
          if (s.from?.unit !== u.id || s.from.port !== port) continue
          const next: StreamResult = {
            flow: inlet.flow * sp.flow,
            mass: Object.fromEntries(components.map((c) => [c, inlet.mass[c] * (sp.comps[c] ?? 0)])),
          }
          delta = Math.max(delta, Math.abs(next.flow - val[s.id].flow), ...components.map((c) => Math.abs(next.mass[c] - val[s.id].mass[c])))
          scale = Math.max(scale, Math.abs(next.flow), ...components.map((c) => Math.abs(next.mass[c])))
          val[s.id] = next
        }
      })
    }
    if (delta <= tol * scale) { converged = true; it++; break }
  }
  if (!converged) warnings.push('The recycle loops did not settle. Check for a loop that sends 100% of a stream back to itself.')

  const sumMass = (ids: string[]) => Object.fromEntries(components.map((c) => [c, ids.reduce((a, id) => a + val[id].mass[c], 0)]))
  const feeds = streams.filter((s) => !s.from || byId[s.from.unit]?.type === 'feed').map((s) => s.id)
  const products = streams.filter((s) => s.from && (!s.to || byId[s.to]?.type === 'product')).map((s) => s.id)
  const totals = {
    inFlow: feeds.reduce((a, id) => a + val[id].flow, 0),
    outFlow: products.reduce((a, id) => a + val[id].flow, 0),
    inMass: sumMass(feeds),
    outMass: sumMass(products),
  }
  return { ok: converged, iterations: it, converged, streams: val, warnings, totals }
}

/** Concentration in g/L (= kg/m³) from a stream result. */
export const concOf = (r: StreamResult, c: string) => (r.flow > 0 ? r.mass[c] / r.flow : 0)

/**
 * Starting template: copper heap leach, SX and EW. Every number here is an example input chosen
 * so the balance closes in round figures (PLS 500 m³/h, O/A 1), not plant data. Users replace them.
 * Inputs and outputs are Feed and Product blocks. The organic enters as a feed and leaves as a
 * product, so its loop does not need closing.
 */
export function exampleFlowsheet(): Flowsheet {
  const components = ['Cu', 'H2SO4']
  const comp = (cu: number, acid: number) => ({ Cu: cu, H2SO4: acid })
  const u = (id: string, type: UnitType, equip: string, name: string, x: number, y: number, splits: [number, Record<string, number>][] = [], feed?: Feed): Unit =>
    ({ id, type, equip, name, x, y, splits: type === 'feed' ? defaultSplits('feed', components) : splits.map(([flow, comps]) => ({ flow, comps })), ...(feed ? { feed } : {}) })
  const units: Unit[] = [
    u('f_ore', 'feed', 'feed', 'Cu leached from ore', 20, 110, [], { flow: 0, conc: comp(0, 0), addMass: comp(1000, 0) }),
    u('f_acid', 'feed', 'reagent', 'Make-up acid solution', 20, 270, [], { flow: 50, conc: comp(0, 20), addMass: comp(0, 0) }),
    u('leach', 'leach', 'heap_leach', 'Heap leach', 260, 190, [[1, comp(1, 1)]]),
    u('f_org', 'feed', 'feed', 'Barren organic in', 390, 40, [], { flow: 500, conc: comp(2, 0), addMass: comp(0, 0) }),
    u('ext', 'sx_extract', 'ms_extract', 'Extraction', 600, 190, [[0.5, comp(0.9, 0)], [0.5, comp(0.1, 1)]]),
    u('split', 'splitter', 'splitter', 'Raffinate split', 600, 420, [[0.9, comp(0.9, 0.9)], [0.1, comp(0.1, 0.1)]]),
    u('p_bleed', 'product', 'bleed_out', 'Raffinate bleed', 940, 420),
    u('strip', 'sx_strip', 'ms_strip', 'Stripping', 940, 190, [[0.5, comp(0.235, 0)], [0.5, comp(0.765, 1)]]),
    u('p_org', 'product', 'product', 'Barren organic out', 1280, 20),
    u('ew', 'ew', 'ew_cell', 'Electrowinning', 1280, 190, [[1, comp(0.7, 1)], [0, comp(0.3, 0)]]),
    u('p_cath', 'product', 'product', 'Cathode copper', 1560, 190),
  ]
  const st = (id: string, name: string, unit: string, port: number, to: string): Stream => ({ id, name, from: { unit, port }, to })
  const streams: Stream[] = [
    st('ore', 'Leached Cu', 'f_ore', 0, 'leach'),
    st('mu', 'Make-up acid', 'f_acid', 0, 'leach'),
    st('pls', 'PLS', 'leach', 0, 'ext'),
    st('bo_in', 'Barren organic', 'f_org', 0, 'ext'),
    st('lo', 'Loaded organic', 'ext', 0, 'strip'),
    st('raf', 'Raffinate', 'ext', 1, 'split'),
    st('rec', 'Raffinate to heap', 'split', 0, 'leach'),
    st('bleed', 'Bleed', 'split', 1, 'p_bleed'),
    st('bo_out', 'Barren organic', 'strip', 0, 'p_org'),
    st('re', 'Rich electrolyte', 'strip', 1, 'ew'),
    st('se', 'Spent electrolyte', 'ew', 0, 'strip'),
    st('cath', 'Cathode', 'ew', 1, 'p_cath'),
  ]
  return { v: 1, components, units, streams }
}
