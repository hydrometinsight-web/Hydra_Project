import { sanitizeInfo, type ProjectInfo } from './projectInfo'
import { acidOf, saltOf } from './unitPars'
import { cleanNote, type StreamNote } from './streamNote'
import type { AimAs, Aims } from './leachDesign'
import { settle, solvePhases, type Phases, type PhaseTotals, type UnitInfo, type Check } from './balance'
// HydroCore flowsheet model and steady-state mass balance.
//
// Projects are solved with the phase balance in balance.ts (calc 2). Flowsheets made before it (no calc) keep
// the first method until the user switches: a split-fraction model, where every unit mixes what enters and sends
// a set fraction of the volume and of each component to each outlet, without phases or reactions.

export type UnitType =
  | 'feed' | 'product' | 'storage' | 'size_red' | 'conc' | 'magsep' | 'thermal' | 'leach' | 'thickener' | 'filter' | 'cyclone' | 'screen' | 'sx_extract' | 'sx_scrub' | 'sx_strip'
  | 'ix' | 'precip' | 'crystal' | 'ew' | 'mixer' | 'splitter'
  | 'pass' | 'evap' | 'membrane' | 'ed' | 'gasclean' | 'dust' | 'condense' | 'flash' | 'smelt' | 'orgsep' | 'crud' | 'adsorb' | 'cil' | 'elute' | 'er'
  | 'acidrec' | 'boiler' | 'whb' | 'turbine' | 'acidplant' | 'asu'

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
  acidrec: { label: 'Acid recovery', color: '#a78bfa', outlets: ['Recovered acid', 'Metal solution'], hint: 'Takes free acid out of a metal solution with water; the water enters as a feed.' },
  boiler: { label: 'Boiler', color: '#ef4444', outlets: ['Steam', 'Blowdown'], hint: 'Turns feed water into steam. It works out the fuel; the flue gas is not in the balance.' },
  whb: { label: 'Waste-heat boiler', color: '#ef4444', outlets: ['Steam', 'Blowdown', 'Cooled gas'], hint: 'Makes steam with the heat of a hot gas. Connect the gas and the feed water.' },
  turbine: { label: 'Steam turbine', color: '#93D419', outlets: ['Exhaust steam'], hint: 'Expands steam and makes electricity. Work and exhaust follow from steam tables (IAPWS-IF97).' },
  acidplant: { label: 'Sulfuric acid plant', color: '#eab308', outlets: ['Acid', 'Steam', 'Tail gas'], hint: 'Burns sulfur, or takes SO2 gas, and makes sulfuric acid and steam.' },
  asu: { label: 'Oxygen plant', color: '#94a3b8', outlets: ['Oxygen', 'Waste gas'], hint: 'Takes oxygen out of air. Connect the air as a gas feed.' },
  splitter: { label: 'Splitter', color: '#64748b', outlets: ['A', 'B'], hint: 'Divides one stream in two.' },
}

/** Equipment library shown in the palette and the Library page. Each item behaves like its unit type in the balance. */
export type Equipment = { id: string; label: string; type: UnitType; category: string; desc: string }

export const CATEGORIES = [
  'Inputs', 'Outputs', 'Storage & handling', 'Comminution', 'Classification', 'Flotation', 'Gravity & magnetic',
  'Thermal treatment', 'Leaching', 'Solid-liquid separation', 'Filtration', 'Solvent extraction', 'Ion exchange',
  'Precipitation & crystallisation', 'Electrometallurgy', 'Water & membranes', 'Heat & gas', 'Steam, power & acid', 'Mixing & splitting',
] as const

const E = (category: string, type: UnitType, list: [string, string, string][]): Equipment[] =>
  list.map(([id, label, desc]) => ({ id, label, type, category, desc }))

export const EQUIPMENT: Equipment[] = [
  ...E('Inputs', 'feed', [
    ['feed', 'Feed (input)', 'Any stream entering the plant by pipe: solution, slurry or organic.'],
    ['ore_feed', 'Run-of-mine ore', 'Ore as delivered from the mine, before crushing.'],
    ['feed_bigbag', 'Big bags', 'Powder or granules in bags of about a tonne: black mass, solar cells, lime.'],
    ['feed_drum', 'Drums', 'Small lots in steel or plastic drums: metal powder, catalyst, rich residues.'],
    ['feed_pallet', 'Pallets', 'Whole pieces on pallets: solar panels, battery modules, anodes.'],
    ['feed_skip', 'Container of scrap', 'Loose waste in a container: shredded panels, circuit boards, magnets, cable.'],
    ['feed_silo', 'Silo', 'Dry bulk powder from a silo: black mass, lime, soda ash, dust.'],
    ['feed_belt', 'Belt from another plant', 'Solids that arrive on a conveyor from a crusher, mill or shredding line.'],
    ['feed_tanker', 'Road tanker', 'Liquid by road: acid, caustic, spent liquor or electrolyte.'],
    ['reagent', 'Reagent addition', 'Acid, base, oxidant, collector or flocculant dosing.'],
    ['water', 'Water / wash feed', 'Process water, wash water or make-up water.'],
    ['gas_feed', 'Gas / steam feed', 'Oxygen, air, SO2, H2S, ammonia or live steam.'],
  ]),
  ...E('Outputs', 'product', [
    ['product', 'Product (output)', 'A saleable product or a stream sent to the next plant.'],
    ['product_bigbag', 'Product in big bags', 'Dry or moist solids sold in bags of about a tonne: salts, MHP, black mass.'],
    ['product_cathode', 'Metal / cathode', 'Cathode sheets, ingots or other metal in one piece.'],
    ['product_ingot', 'Ingots / doré bars', 'Silver, gold, tin, lead or another metal cast in bars.'],
    ['product_crystal', 'Crystals / salt', 'Battery-grade sulfate, carbonate or another crystalline salt.'],
    ['product_powder', 'Powder / oxide', 'Metal powder, or an oxide such as a rare earth oxide.'],
    ['product_cake', 'Precipitate / cake', 'MHP, MSP, cement or another wet intermediate.'],
    ['product_scrap', 'Sorted scrap / glass', 'Glass, aluminium frames, steel, copper or plastic sorted out of waste.'],
    ['product_tanker', 'Liquid by tanker', 'Sulfate solution, recovered acid or another liquid that is sold.'],
    ['product_truck', 'Loose bulk by truck', 'Gypsum, graphite, silicon or leach residue that leaves by truck.'],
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
    ['feeder', 'Feeder (apron / vibrating)', 'Draws ore from a hopper or stockpile at an even rate.'],
    ['bagging', 'Bagging station', 'Fills big bags with dry product and weighs them.'],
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
    ['hammer_mill', 'Hammer / knife mill', 'Frees black mass, foil and glass from shredded waste.'],
  ]),
  ...E('Classification', 'cyclone', [
    ['hydrocyclone', 'Hydrocyclone', 'Splits slurry by size; fines to overflow.'],
    ['spiral_classifier', 'Spiral classifier', 'Rakes sand up a trough while the fines overflow.'],
  ]),
  ...E('Classification', 'screen', [
    ['grizzly', 'Grizzly', 'Heavy bars that take fines out before the primary crusher.'],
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
  ...E('Flotation', 'mixer', [
    ['conditioning', 'Conditioning tank', 'Gives collector and pH modifier time to act before flotation.'],
  ]),
  ...E('Gravity & magnetic', 'conc', [
    ['spiral', 'Spiral concentrator', 'Gravity separation of heavy minerals in slurry.'],
    ['jig', 'Jig', 'Gravity separation of coarse particles by pulsing water.'],
    ['shaking_table', 'Shaking table', 'Fine gravity separation, often for cleaning.'],
    ['dms', 'Dense media separation', 'Sink-float separation in a heavy medium.'],
    ['centrifugal', 'Centrifugal concentrator', 'Enhanced-gravity recovery of fine heavy particles.'],
    ['sorter', 'Ore sorter', 'Sensor-based rejection of waste rock before grinding.'],
    ['air_classifier', 'Air classifier (zigzag)', 'Lifts foil and plastic out of heavier pieces with air; battery and cable recycling.'],
    ['eddy_current', 'Eddy-current separator', 'Throws aluminium and copper out of glass and plastic.'],
    ['electrostatic', 'Electrostatic separator', 'Parts conductors from non-conductors: metal from plastic or silicon, or rutile from zircon.'],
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
    ['pyrolysis', 'Pyrolysis furnace', 'Burns off or cracks binder, plastic and EVA: batteries, solar panels, circuit boards.'],
    ['carbon_kiln', 'Carbon regeneration kiln', 'Brings back the activity of stripped carbon at about 700 °C.'],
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
    ['isr', 'In-situ recovery wellfield', 'Solution is pumped through the ore body and back up; uranium, copper, ionic-clay rare earths.'],
  ]),
  ...E('Leaching', 'mixer', [
    ['agglomerator', 'Agglomeration drum', 'Binds fines with acid and water before heap leaching.'],
    ['reagent_tank', 'Reagent make-up tank', 'Dissolves or dilutes a solid or strong reagent before dosing.'],
    ['lime_slaker', 'Lime slaker', 'Turns quicklime and water into milk of lime.'],
    ['floc_plant', 'Flocculant plant', 'Wets, ages and dilutes flocculant for thickeners and filters.'],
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
    ['paste_thickener', 'Paste / high-density thickener', 'Deep tank with a steep cone for a thick underflow.'],
    ['tsf', 'Tailings storage (TSF)', 'Tailings settle behind a dam; the water on top goes back to the plant.'],
  ]),
  ...E('Filtration', 'filter', [
    ['filter_press', 'Filter press', 'Batch pressure filtration to a dry cake.'],
    ['belt_filter', 'Belt filter', 'Continuous vacuum filtration with cake washing.'],
    ['drum_filter', 'Vacuum drum filter', 'Continuous filtration on a rotating drum.'],
    ['belt_press', 'Belt press', 'Squeezes flocculated sludge between two belts.'],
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
  ...E('Ion exchange', 'acidrec', [
    ['acid_retardation', 'Acid retardation', 'Resin holds back free acid and lets the metal salts pass; water takes the acid off.'],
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
    ['merrill_crowe', 'Merrill-Crowe (zinc precipitation)', 'Gold and silver from clear, deaerated cyanide solution onto zinc dust.'],
    ['scorodite', 'Arsenic fixation (scorodite)', 'Arsenic and iron(III) as a stable crystalline solid.'],
    ['oxidation_tank', 'Oxidation reactor', 'Iron or manganese oxidised with air, SO2/O2, H2O2 or ozone, so that it precipitates.'],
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
    ['ew_tube', 'Tubular / high-flow EW cell', 'For dilute or impure liquor: silver, copper, tin or cobalt at a high flow past the cathode.'],
  ]),
  ...E('Electrometallurgy', 'storage', [
    ['cathode_stripping', 'Cathode stripping machine', 'Washes cathodes and strips the metal off the blanks.'],
  ]),
  ...E('Electrometallurgy', 'er', [
    ['er_cell', 'Electrorefining cell', 'Dissolves impure anodes and plates pure cathode.'],
  ]),
  ...E('Water & membranes', 'membrane', [
    ['ro', 'Reverse osmosis', 'Clean water for reuse; salts stay in the concentrate.'],
    ['nf', 'Nanofiltration', 'Lets acid and single-charge ions pass and holds back metals.'],
    ['demin', 'Demineraliser (mixed bed / EDI)', 'Very pure water for boilers, reagents and battery-grade washing.'],
  ]),
  ...E('Water & membranes', 'acidrec', [
    ['diffusion_dialysis', 'Diffusion dialysis', 'Free acid passes a membrane into water; the metals stay behind.'],
  ]),
  ...E('Water & membranes', 'orgsep', [
    ['daf', 'Dissolved air flotation / oil skimmer', 'Small bubbles lift oil, organic and light flocs out of effluent.'],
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
    ['wet_esp', 'Wet electrostatic precipitator', 'Takes the finest acid mist and fume out of wet gas.'],
  ]),
  ...E('Heat & gas', 'dust', [
    ['baghouse', 'Baghouse / dust collector', 'Dry dust from crushing, drying and furnaces.'],
    ['gas_cyclone', 'Gas cyclone', 'Coarse dust out of gas from a dryer, kiln or fluid bed.'],
    ['esp', 'Electrostatic precipitator', 'Fine dust out of hot roaster or furnace gas.'],
  ]),
  ...E('Steam, power & acid', 'boiler', [
    ['steam_boiler', 'Steam boiler (fuel)', 'Burns gas, oil, coal or biomass to raise steam for leaching, evaporation and stripping.'],
    ['electric_boiler', 'Electric boiler', 'Raises steam with electricity, without a stack.'],
  ]),
  ...E('Steam, power & acid', 'whb', [
    ['waste_heat_boiler', 'Waste-heat boiler', 'Steam from hot roaster, furnace or sulfur-burner gas.'],
  ]),
  ...E('Steam, power & acid', 'turbine', [
    ['steam_turbine', 'Steam turbine and generator', 'Electricity from steam; the exhaust heats the process or goes to a condenser.'],
  ]),
  ...E('Steam, power & acid', 'pass', [
    ['deaerator', 'Deaerator', 'Heats boiler feed water with a little steam and drives out oxygen.'],
  ]),
  ...E('Steam, power & acid', 'acidplant', [
    ['acid_plant', 'Sulfuric acid plant', 'Acid and steam from sulfur or from roaster SO2.'],
  ]),
  ...E('Steam, power & acid', 'asu', [
    ['oxygen_plant', 'Oxygen plant (VPSA / cryogenic)', 'Oxygen for autoclaves, oxidation, bioleaching and furnaces.'],
  ]),
  ...E('Mixing & splitting', 'mixer', [
    ['mix_tank', 'Mix tank / pump box', 'Combines streams.'],
  ]),
  ...E('Mixing & splitting', 'splitter', [
    ['splitter', 'Splitter / bleed', 'Divides one stream in two at a set ratio.'],
  ]),
]

/** Name a new unit starts with, where the label of the equipment would not tell it apart. */
const FIRST_NAME: Record<string, string> = { feed_belt: 'Belt feed', feed_skip: 'Scrap', product_bigbag: 'Big bags out', product_tanker: 'Tanker out', product_truck: 'Truck out', ms_extract: 'Extraction', column_extract: 'Extraction', centrifugal_contactor: 'Extraction', ms_scrub: 'Scrub', ms_strip: 'Strip', isr: 'Wellfield', tsf: 'TSF', steam_boiler: 'Boiler', steam_turbine: 'Turbine', acid_plant: 'Acid plant', oxygen_plant: 'Oxygen plant', daf: 'DAF', scorodite: 'Scorodite reactor', floc_plant: 'Flocculant' }
export function newUnitName(eq: Equipment, units: { name: string }[]): string {
  const base = FIRST_NAME[eq.id] ?? eq.label.split(/[,(/]/)[0].trim(), used = new Set(units.map((u) => u.name))
  let n = 1
  while (used.has(`${base} ${n}`)) n++
  return `${base} ${n}`
}
/** Other words people search for. */
const ALSO: Partial<Record<UnitType, string>> = {
  sx_extract: 'sx loading organic extractant o/a stages', sx_scrub: 'sx washing wash organic', sx_strip: 'sx back extraction organic re-extraction', orgsep: 'organic entrainment recovery', storage: 'tank buffer organic inventory loop', splitter: 'split bleed divide',
  ew: 'ew cathode electrolysis', precip: 'precipitation hydroxide neutralization ph', leach: 'leaching reactor cstr', thickener: 'settler clarifier ccd', filter: 'press dewatering cake', evap: 'evaporation concentrate', crystal: 'crystallizer crystallization', mixer: 'mix tank pump box',
}
const ALSO_ID: Record<string, string> = {
  steam_boiler: 'steam plant energy fuel natural gas coal biomass utilities', electric_boiler: 'steam electrode energy power utilities', heater: 'steam', waste_heat_boiler: 'whb hrsg heat recovery steam energy', steam_turbine: 'power plant energy electricity cogeneration chp generator', deaerator: 'boiler feed water oxygen removal steam', acid_plant: 'h2so4 sulphuric sulfur burner so2 contact process energy',
  oxygen_plant: 'asu psa vpsa o2 air separation pressure oxidation', condenser: 'surface condenser turbine steam', carbon_kiln: 'reactivation gold', merrill_crowe: 'gold silver zinc dust cyanide', scorodite: 'feaso4 as removal', oxidation_tank: 'manganese removal ozone aeration', isr: 'isl in situ leach uranium wells borehole', tsf: 'tailings dam impoundment dry stack reclaim water',
  pyrolysis: 'battery black mass solar panel eva pvdf thermal pretreatment delamination', air_classifier: 'zig zag sifter foil battery', eddy_current: 'aluminium aluminum copper recycling', electrostatic: 'corona solar cell recycling zircon rutile', hammer_mill: 'battery recycling black mass delamination', bagging: 'packing big bag filling fibc', ew_tube: 'silver powder cyclone cell', demin: 'dm water deionised ultrapure edi',
  daf: 'daf oil removal wastewater', acid_retardation: 'free acid recovery apu', diffusion_dialysis: 'free acid recovery', reagent_tank: 'mixing dissolving soda ash', lime_slaker: 'milk of lime quicklime cao', floc_plant: 'polymer', paste_thickener: 'deep cone hds', wet_esp: 'wesp mist', esp: 'dust', grizzly: 'scalping', feeder: 'hopper', conditioning: 'collector',
  feed_bigbag: 'bigbag fibc sack bag black mass solar cell waste powder feed', feed_drum: 'barrel powder feed', feed_pallet: 'solar panel module battery pack waste feed', feed_skip: 'skip solar panel waste e-waste circuit board pcb magnet scrap truck feed',
  feed_silo: 'bin powder lime black mass dust feed', feed_belt: 'conveyor shredder feed', feed_tanker: 'truck acid caustic liquor feed', ore_feed: 'truck solids concentrate feed', product_bigbag: 'bigbag fibc sack bag', product_ingot: 'bar silver gold bullion dore', product_truck: 'residue gypsum graphite silicon waste', product_scrap: 'waste recycling container', product_tanker: 'truck solution acid',
}
/** Search words of an equipment; hyphens and case do not matter. */
export const plainText = (t: string) => t.toLowerCase().replace(/[-–/,()]+/g, ' ').replace(/\s+/g, ' ').trim()
export const findsEquipment = (e: Equipment, term: string) => { const hay = plainText(`${e.label} ${e.category} ${ALSO[e.type] ?? ''} ${ALSO_ID[e.id] ?? ''}`); const words = plainText(term).split(' '); return words.every((w) => (w.length < 2 && words.length > 1 ? ` ${hay} `.includes(` ${w} `) : hay.includes(w))) }

export const equipmentLabel = (u: { type: UnitType; equip?: string }) =>
  EQUIPMENT.find((e) => e.id === u.equip)?.label ?? UNIT_TYPES[u.type].label

/** Fraction of the unit's total inflow sent to one outlet. The last outlet always takes the remainder. */
export type Split = { flow: number; comps: Record<string, number> }

export type Unit = { id: string; type: UnitType; equip?: string; name: string; x: number; y: number; splits: Split[]; feed?: Feed; par?: Record<string, number>; aims?: Aims; inlets?: InletSpot[]; sheet?: string; on?: [number, number] } // sheet: the part of the plant it is drawn on, at `on`; x, y: its place in the whole plant; inlets: connection points added by the user

/** Place of an added connection point on the picture (160 × 124 units); with the side the stream comes from; null: at the left side, wherever there is room. */
export type InletSpot = [number, number, ('left' | 'top' | 'right')?] | null

/** Most connection points a user can add to a unit; they are numbered from EXTRA_INLET. */
export const MAX_EXTRA_INLETS = 4
export const EXTRA_INLET = 10

/** External feed: volume flow with concentrations, plus mass added without volume (e.g. metal leached from ore). */
export type Feed = { flow: number; conc: Record<string, number>; addMass?: Record<string, number> // m³/h, g/L, kg/h
  liquid?: 'aq' | 'org'; solids?: number; grade?: Record<string, number>; T?: number // t/h dry, % of the solids, °C
  goal?: { s: string; gl: number } // the flow is set so that stream s has gl g/L of free acid
  sg?: number // density of the dry solids, t/m³; the project value when empty
  gas?: number; steam?: number // kg/h; with gas set the feed is a gas and addMass is what it carries
}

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
  note?: StreamNote // figures shown next to the line
}

/** A part of the plant with a drawing of its own. */
export type PlantSheet = { id: string; name: string }
export const MAX_PLANT_SHEETS = 12

export type Flowsheet = { v: 1; sheets?: PlantSheet[]; components: string[]; units: Unit[]; streams: Stream[]; info?: ProjectInfo; calc?: 2; dens?: { aq: number; org: number; sol: number } } // dens: t/m³ of each phase

/** Liquid volume in m³/h, and kg/h of each component in all phases. ph: the phases, with calc 2. */
export type StreamResult = { flow: number; mass: Record<string, number>; ph?: Phases }

export type BalanceResult = {
  ok: boolean
  iterations: number
  converged: boolean
  streams: Record<string, StreamResult>
  warnings: string[]
  checks?: Check[] // the same, sorted into what is still to do and what to look at
  totals: { inFlow: number; outFlow: number; inMass: Record<string, number>; outMass: Record<string, number> }
  units?: Record<string, UnitInfo> // with calc 2
  assumed?: string[] // units with a setting nobody has given yet
  phases?: PhaseTotals
}

/** Components that no feed brings, no tank holds and no unit makes: left over from a feed that was changed or deleted. */
export function unusedComponents(f: Flowsheet): string[] {
  const has = (q: Feed | undefined, c: string) => !!q && ((q.conc[c] ?? 0) > 0 || (q.grade?.[c] ?? 0) > 0 || (q.addMass?.[c] ?? 0) > 0)
  const acid = f.units.some((u) => u.type === 'acidplant')
  // The ion of the acid: the acid leaves it with the metals
  const a = acidOf(f.components), ion = a && f.units.some((u) => has(u.feed, a)) ? saltOf(f.components, a)?.i : undefined
  return f.components.filter((c, i) => i !== ion && !(acid && /^(S|SO2|H2SO4)$/.test(c)) && !f.units.some((u) => has(u.feed, c) || u.par?.[`hold:${c}`] !== undefined) && !f.streams.some((s) => has(s.feed, c)))
}

export const emptyFlowsheet = (): Flowsheet => ({ v: 1, calc: 2, components: [], units: [], streams: [] })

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
    ...(fd.liquid === 'org' || fd.liquid === 'aq' ? { liquid: fd.liquid } : {}),
    ...(nonNeg(fd.solids) ? { solids: nonNeg(fd.solids) } : {}),
    ...(num(fd.sg) && (fd.sg as number) >= 0.1 && (fd.sg as number) <= 25 ? { sg: fd.sg as number } : {}),
    ...(fd.grade && typeof fd.grade === 'object' ? { grade: Object.fromEntries(components.map((c) => [c, Math.min(100, nonNeg((fd.grade as Record<string, unknown>)[c]))])) } : {}),
    ...(num(fd.T) ? { T: Math.min(2000, Math.max(-20, fd.T as number)) } : {}),
    ...(fd.goal && typeof (fd.goal as { s?: unknown }).s === 'string' ? { goal: { s: str((fd.goal as { s: string }).s, 40), gl: Math.min(2000, nonNeg((fd.goal as { gl?: unknown }).gl)) } } : {}),
    ...(num(fd.gas) ? { gas: nonNeg(fd.gas), steam: nonNeg(fd.steam) } : {}),
  }
}
const num = (v: unknown) => typeof v === 'number' && isFinite(v)
// As in leachDesign.ts, which needs this file first
const WAYS = { solids: ['pct', 'ls', 'gl'], ion: ['gls', 'mol', 'gl'], acid: ['kgt', 'gl', 'need'], ox: ['kgt', 'need'] } as const
/** Conditions a leach tank is kept at. */
function cleanAims(raw: unknown): Aims | undefined {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = (['solids', 'ion', 'acid', 'ox'] as const).flatMap((k) => {
    const a = o[k] as { v?: unknown; by?: unknown; as?: unknown } | undefined
    return a && num(a.v) && (a.v as number) >= 0 ? [[k, { v: Math.min(5000, a.v as number), by: str(a.by, 40), ...((WAYS[k] as readonly unknown[]).includes(a.as) ? { as: a.as as AimAs } : {}) }] as const] : []
  })
  return list.length ? Object.fromEntries(list) as Aims : undefined
}
/** Settings by key, such as "s1" or "tr:Cu"; those of a component that is gone are dropped. */
function cleanPar(raw: unknown, components: string[]): Record<string, number> | undefined {
  const out = Object.entries((raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>).filter(([k, v]) => /^[a-z][a-z0-9]{0,7}(:|$)/.test(k) && (!k.includes(':') || components.includes(k.slice(k.indexOf(':') + 1))) && num(v) && Math.abs(v as number) <= 1e7).slice(0, 120)
  return out.length ? (Object.fromEntries(out) as Record<string, number>) : undefined
}

/** Most units and streams a flowsheet can hold; the editor stops there, so nothing is dropped on saving. */
export const MAX_UNITS = 200
export const MAX_COMPONENTS = 16
export const MAX_STREAMS = 600

const cleanSpot = (v: unknown): InletSpot => (Array.isArray(v) && v.length >= 2 && v.slice(0, 2).every((q) => typeof q === 'number' && isFinite(q)) ? [Math.round(Math.min(160, Math.max(0, v[0]))), Math.round(Math.min(120, Math.max(4, v[1]))), v[2] === 'top' || v[2] === 'right' ? v[2] : 'left'] : null)

/** Cleans a flowsheet sent by a browser before it is stored. */
export function sanitizeFlowsheet(raw: unknown): Flowsheet {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const components = Array.isArray(r.components)
    ? Array.from(new Set(r.components.map((c) => str(c, 24).trim()).filter(Boolean))).slice(0, MAX_COMPONENTS)
    : ['Cu']
  const named = new Set<string>(), sheets: PlantSheet[] = (Array.isArray(r.sheets) ? r.sheets : []).slice(0, MAX_PLANT_SHEETS).flatMap((q0) => {
    const q = (q0 || {}) as Record<string, unknown>, id = str(q.id, 40)
    if (!id || id === 'overview' || named.has(id)) return []
    named.add(id)
    return [{ id, name: str(q.name, 40).trim() || `Sheet ${named.size}` }]
  })
  const onSheet = (u: Record<string, unknown>): Pick<Unit, 'sheet' | 'on'> => {
    if (!sheets.length) return {}
    const p = Array.isArray(u.on) ? u.on.map(Number) : [], [x, y] = p.length === 2 && p.every(Number.isFinite) ? p : [Number(u.x) || 0, Number(u.y) || 0]
    return { sheet: named.has(u.sheet as string) ? (u.sheet as string) : sheets[0].id, on: [Math.round(x), Math.round(y)] }
  }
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
      ...(cleanPar(u.par, components) ? { par: cleanPar(u.par, components) } : {}),
      ...(type === 'leach' && cleanAims(u.aims) ? { aims: cleanAims(u.aims) } : {}),
      x: Math.round(Number(u.x) || 0), y: Math.round(Number(u.y) || 0), splits, ...onSheet(u),
    }]
  })
  const ids = new Set(units.map((u) => u.id))
  const streams: Stream[] = (Array.isArray(r.streams) ? r.streams : []).slice(0, MAX_STREAMS).flatMap((s0) => {
    const s = s0 as Record<string, unknown>
    const f = s.from as { unit?: unknown; port?: unknown } | null
    const from = f && typeof f.unit === 'string' && ids.has(f.unit) ? { unit: f.unit, port: Math.max(0, Math.floor(Number(f.port) || 0)) } : null
    const to = typeof s.to === 'string' && ids.has(s.to) ? s.to : null
    if (!from && !to) return []
    const note = cleanNote(s.note, components)
    return [{
      id: str(s.id, 40) || newId('s'), name: str(s.name, 60, 'Stream'), from, to,
      ...(from ? {} : { feed: cleanFeed(s.feed, components) }),
      ...(to && Number.isInteger(s.inlet) && (s.inlet as number) >= 0 && (s.inlet as number) < EXTRA_INLET + MAX_EXTRA_INLETS ? { inlet: s.inlet as number } : {}),
      ...(PHASE_IDS.includes(s.phase as Phase) ? { phase: s.phase as Phase } : {}),
      ...(note ? { note } : {}),
    }]
  })
  const info = sanitizeInfo(r.info)
  const de = (r.dens || {}) as Record<string, unknown>, dn = (k: string, d: number) => (num(de[k]) && (de[k] as number) >= 0.3 && (de[k] as number) <= 20 ? (de[k] as number) : d)
  return { v: 1, ...(r.calc === 2 ? { calc: 2 as const } : {}), components, units, streams, ...(sheets.length ? { sheets } : {}), ...(info ? { info } : {}), ...(r.dens ? { dens: { aq: dn('aq', 1), org: dn('org', 0.85), sol: dn('sol', 2.7) } } : {}) }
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

export function solveBalance(fs: Flowsheet): BalanceResult {
  if (fs.calc !== 2) return solveSplits(fs)
  const r = solvePhases(fs), sum = (p: Phases, i: number) => p.m.aq[i] + p.m.org[i] + p.m.sol[i] + p.m.gas[i]
  return {
    ok: r.ok, iterations: r.it, converged: r.ok, warnings: r.warnings, checks: r.checks, units: r.units, assumed: r.assumed, phases: r.totals,
    streams: Object.fromEntries(Object.entries(r.ph).map(([id, p]) => [id, { flow: p.aq + p.org, mass: Object.fromEntries(fs.components.map((c, i) => [c, sum(p, i)])), ph: p }])),
    totals: { inFlow: r.totals.inFlow, outFlow: r.totals.outFlow, inMass: r.totals.inMass, outMass: r.totals.outMass },
  }
}

function solveSplits(fs: Flowsheet): BalanceResult {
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
  if (!streams.some((s) => !s.from) && !units.some((u) => u.type === 'feed')) warnings.push('There is no feed yet. Add a Feed block from Inputs.')

  const n = components.length
  const sweep = (x: number[]) => {
    streams.forEach((s, j) => { val[s.id] = { flow: x[j * (n + 1)], mass: Object.fromEntries(components.map((c, i) => [c, x[j * (n + 1) + 1 + i]])) } })
    for (const u of units) {
      if (u.type === 'feed' || u.type === 'product') continue
      const inlet = zero()
      for (const s of streams) {
        if (s.to !== u.id) continue
        inlet.flow += val[s.id].flow
        for (const c of components) inlet.mass[c] += val[s.id].mass[c]
      }
      splits[u.id].forEach((sp, port) => {
        for (const s of streams) if (s.from?.unit === u.id && s.from.port === port) val[s.id] = { flow: inlet.flow * sp.flow, mass: Object.fromEntries(components.map((c) => [c, inlet.mass[c] * (sp.comps[c] ?? 0)])) }
      })
    }
    return streams.flatMap((s) => [val[s.id].flow, ...components.map((c) => val[s.id].mass[c])])
  }
  const { it, ok: converged } = settle(streams.flatMap((s) => [val[s.id].flow, ...components.map((c) => val[s.id].mass[c])]), sweep, (i) => i % (n + 1), () => true)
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

/** Concentration in the liquid in g/L (= kg/m³) from a stream result. */
export const concOf = (r: StreamResult, c: string) => {
  if (!(r.flow > 0)) return 0
  const i = r.ph ? Object.keys(r.mass).indexOf(c) : -1
  return (r.ph ? r.ph.m.aq[i] + r.ph.m.org[i] : r.mass[c]) / r.flow
}

/**
 * The same flowsheet with the phase balance. Splits that mean the same become settings; for the others, such as
 * a thickener that had volume and component shares, the setting stays open and is marked as an assumption.
 */
export function upgradeFlowsheet(fs: Flowsheet, phases: Record<string, Phase>): Flowsheet {
  const pc = (v: number) => Math.round(v * 1e6) / 1e4
  const units = fs.units.map((u): Unit => {
    if (u.type === 'feed' && u.feed) {
      const out = fs.streams.find((s) => s.from?.unit === u.id), org = !!out && phases[out.id] === 'organic'
      return { ...u, feed: { ...u.feed, liquid: org ? 'org' : 'aq' } }
    }
    const n = u.splits.length, fresh = n > 1 && u.splits.every((s) => Math.abs(s.flow - 1 / n) < 1e-9 && fs.components.every((c) => Math.abs((s.comps[c] ?? 0) - 1 / n) < 1e-9))
    if (n < 2 || (fresh && u.type !== 'splitter')) return u
    const e = effectiveSplits(u, fs.components), par: Record<string, number> = {}
    const comps = (k: string, i: number) => fs.components.forEach((c) => { par[`${k}:${c}`] = pc(e[i].comps[c] ?? 0) })
    if (u.type === 'splitter') par.sh = pc(e[0].flow)
    if (u.type === 'sx_extract') comps('tr', 0)
    if (u.type === 'sx_scrub' || u.type === 'sx_strip') comps('tr', 1)
    if (u.type === 'conc' || u.type === 'magsep' || u.type === 'smelt') comps('rec', 0)
    if (u.type === 'ix') { par.ve = pc(e[0].flow); comps('tr', 0) }
    if (u.type === 'precip' || u.type === 'crystal') comps('pr', 1)
    if (u.type === 'ew') comps('dep', 1)
    if (u.type === 'evap' || u.type === 'flash') par.ev = pc(e[1].flow)
    if (u.type === 'ed') { par.va = pc(e[0].flow); par.vb = pc(e[1].flow); comps('ta', 0); comps('tb', 1) }
    if (u.type === 'membrane' && e[0].flow > 0) { par.rw = pc(e[0].flow); fs.components.forEach((c) => { par[`rej:${c}`] = pc(Math.max(0, 1 - (e[0].comps[c] ?? 0) / e[0].flow)) }) }
    return Object.keys(par).length ? { ...u, par } : u
  })
  return { ...fs, calc: 2, units }
}
