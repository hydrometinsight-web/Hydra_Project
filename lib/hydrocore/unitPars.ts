// What a user sets on each unit for the phase balance (balance.ts): the figures an engineer would give,
// such as extraction, % solids of an underflow or cake moisture, instead of raw split fractions.
import { ELEMENTS } from './elements'
import type { Unit, UnitType } from './flowsheet'

export type Par = {
  k: string
  label: string
  unit: string
  /** Value used until the user sets one. Left out: the setting is optional and does nothing when empty. */
  d?: number | ((c: string, i: number) => number)
  max?: number
  min?: number
  /** One value for each component. */
  per?: boolean
  /** The result depends on it, so an unset one is marked as an assumption. */
  ask?: boolean
  /** Only for some components, e.g. everything but the acid. */
  only?: (c: string) => boolean
  hint?: string
}

const ACIDS: Record<string, { M: number; h: number }> = { H2SO4: { M: 98.079, h: 2 }, HCl: { M: 36.461, h: 1 }, HNO3: { M: 63.013, h: 1 }, CH4SO3: { M: 96.1, h: 1 } }
export const isAcid = (c: string) => c in ACIDS
/** The acid of a project: the first component that is one. */
export const acidOf = (components: string[]) => components.find(isAcid)
const notAcid = (c: string) => !isAcid(c) && !isReagent(c)

/** Ions that balance the charge of the metals. As a component, SO4 is the sulfate held by metals and salts; the free acid is counted by itself. */
const ANIONS: Record<string, { M: number; z: number }> = { SO4: { M: 96.06, z: 2 }, Cl: { M: 35.45, z: 1 }, NO3: { M: 62.004, z: 1 }, F: { M: 18.998, z: 1 }, CO3: { M: 60.009, z: 2 }, PO4: { M: 94.971, z: 3 }, CH3SO3: { M: 95.1, z: 1 } }
/** The ion a component stands for, also when it is written with its charge: SO4, SO4 2-, SO₄²⁻, Cl-. */
export function anionName(c: string): string | undefined {
  const t = c.trim().replace(/₄/g, '4').replace(/₃/g, '3').replace(/[\s⁻−-]|²|³/g, '')
  return t in ANIONS ? t : /[\s⁻−-]/.test(c) && t.slice(0, -1) in ANIONS ? t.slice(0, -1) : undefined
}
export const isAnion = (c: string) => anionName(c) !== undefined
/** Reagents with their usual strength, as they are bought: name, component, g/L. */
export const REAGENTS: { label: string; c: string; gl: number }[] = [
  { label: 'H2SO4 98%', c: 'H2SO4', gl: 1800 }, { label: 'HCl 37%', c: 'HCl', gl: 437 }, { label: 'HNO3 68%', c: 'HNO3', gl: 955 },
  { label: 'NaOH 50%', c: 'NaOH', gl: 763 }, { label: 'H2O2 30%', c: 'H2O2', gl: 333 }, { label: 'NH3 25%', c: 'NH3', gl: 227 },
]
const OTHER = ['NaOH', 'H2O2', 'NH3', 'Na2CO3', 'NaHS', 'Na2S', 'Na2S2O5', 'Ca(OH)2', 'CaO', 'CaCO3', 'MgO', 'SO2', 'O2', 'KOH', 'NaCN', 'NaClO', '(NH4)2SO4']
/** A reagent that is not an acid. Alkali neutralises acid; the others are followed but do not react by themselves. */
export const isReagent = (c: string) => OTHER.includes(c.trim())
/** A metal or other target: not an acid, an anion or a reagent. */
export const isMetal = (c: string) => !isAcid(c) && !isAnion(c) && !isReagent(c)
/** Salts that usually pass through, so nothing is assumed to react or load. */
const passes = (c: string) => /^(Na|K)\+?$/.test(c.trim())
const SALT: Record<string, string> = { H2SO4: 'SO4', HCl: 'Cl', HNO3: 'NO3', CH4SO3: 'CH3SO3' }
/** The anion an acid leaves behind when it reacts, if it is followed, and kg of it per kg of acid. */
export function saltOf(components: string[], acid: string | undefined): { i: number; per: number } | null {
  const a = acid ? SALT[acid] : undefined, i = a ? components.findIndex((c) => anionName(c) === a) : -1
  return a && acid && i >= 0 ? { i, per: ANIONS[a].M / ACIDS[acid].M } : null
}
/** kg of an anion that carries the charge of 1 kg of metal. */
export function anionPerKg(m: string, anion: string): number {
  const a = ANIONS[anionName(anion) ?? ''], eq = eqPerKg(m)
  return a && eq > 0 ? (eq * a.M) / a.z / 1000 : 0
}
/** Charge of 1 kg in eq: above zero for a metal, below zero for an anion, zero when it is not known. */
export function eqPerKg(c: string): number {
  const a = ANIONS[anionName(c) ?? '']
  if (a) return (-1000 * a.z) / a.M
  const e = isAcid(c) ? undefined : elementOf(c)
  if (!e) return 0
  const written = /(\d)\+/.exec(c), z = written ? Number(written[1]) : e.ox[0]
  return z > 0 ? (1000 * z) / e.m : 0
}

/** Charge of 1 kg of an acid in eq. */
export const eqPerKgAcid = (acid: string | undefined) => { const a = acid ? ACIDS[acid] : undefined; return a ? (1000 * a.h) / a.M : 0 }

const elementOf = (c: string) => { const m = /^([A-Z][a-z]?)(\d*\+*|\(\w+\)|[+²³]*)?$/.exec(c.trim()); return m ? ELEMENTS.find((e) => e.sym === m[1]) : undefined }
/** kg of acid that carries the charge of 1 kg of metal, for example 1.54 kg H2SO4 per kg Cu. Zero for a component that is not a plain element. */
export function acidPerKg(metal: string, acid: string | undefined): number {
  const a = acid ? ACIDS[acid] : undefined, e = elementOf(metal)
  if (!a || !e || isAcid(metal)) return 0
  const written = /(\d)\+/.exec(metal), z = written ? Number(written[1]) : e.ox[0]
  return z > 0 ? (z / a.h) * (a.M / e.m) : 0
}

const pct = (k: string, label: string, d: number | undefined, more: Partial<Par> = {}): Par => ({ k, label, unit: '%', max: 100, ...(d === undefined ? {} : { d }), ...more })
const each = (k: string, label: string, d: (c: string, i: number) => number, more: Partial<Par> = {}): Par => ({ k, label, unit: '%', max: 100, d, per: true, ask: true, ...more })
const metal = (v: number) => (c: string) => (isMetal(c) && !passes(c) ? v : 0)
const TOUT = (d?: number): Par => ({ k: 'tout', label: 'Outlet temperature', unit: '°C', max: 2000, ...(d === undefined ? {} : { d }), hint: d === undefined ? 'Leave empty to let it follow from the inlets.' : 'Heat needed to reach it is worked out.' })
const HX: Par = pct('hx', 'Acid exchange', 100, { max: 300, hint: '100% is one charge of acid for each charge of metal.' })
const MOIST = (d: number, label = 'Cake moisture'): Par => pct('moist', label, d, { ask: true, max: 95, hint: 'Weight of liquor in the wet cake.' })
const CAKE_LOSS = pct('fs', 'Solids lost to the filtrate', 0)

const STAGES: Par = { k: 'n', label: 'Stages in this block', unit: '', d: 1, min: 1, max: 30, hint: 'Counter-current. With more than one, the % below is for one stage, and the overall % is at the top of this panel.' }
const SX_MORE: Par[] = [
  { k: 'lim', label: 'Organic holds at most', unit: 'g/L', d: 30, min: 0.1, max: 200, hint: 'All metals together. Only for a warning; it depends on the extractant and its strength.' },
  { k: 'eo', label: 'Organic lost in the aqueous', unit: 'ppm', d: 0, max: 1e5, hint: 'Entrainment, by volume. 20 to 100 is common.' },
  { k: 'ea', label: 'Aqueous carried in the organic', unit: 'ppm', d: 0, max: 1e5, hint: 'It takes impurities such as Fe or Cl along to the next step.' },
]
/** Alkali that neutralises acid: charge per mol, molar mass, and the metal it leaves in the liquor. */
export const BASES: Record<string, { z: number; M: number; ion: string; m: number }> = {
  NaOH: { z: 1, M: 39.997, ion: 'Na', m: 22.99 }, KOH: { z: 1, M: 56.106, ion: 'K', m: 39.098 }, NH3: { z: 1, M: 17.031, ion: 'NH4', m: 18.039 }, Na2CO3: { z: 2, M: 105.99, ion: 'Na', m: 45.98 },
  'Ca(OH)2': { z: 2, M: 74.093, ion: 'Ca', m: 40.078 }, CaO: { z: 2, M: 56.077, ion: 'Ca', m: 40.078 }, CaCO3: { z: 2, M: 100.087, ion: 'Ca', m: 40.078 }, MgO: { z: 2, M: 40.304, ion: 'Mg', m: 24.305 },
}

/** Units in which a metal powder does the work. */
export const CEMENT = /^(cementation|merrill_crowe)$/
const BAR = (k: string, label: string, d: number, max = 150): Par => ({ k, label, unit: 'bar abs', d, min: 0.03, max, ask: true })
const BLOW = pct('bd', 'Blowdown', 3, { max: 50, hint: 'Of the feed water. It takes the salts out.' })
const TSTEAM = (d?: number): Par => ({ k: 'ts', label: 'Steam temperature', unit: '°C', max: 600, ...(d === undefined ? {} : { d }), hint: 'Leave empty for saturated steam.' })

/** Settings of a unit, in the order they are shown. */
export function parsOf(u: Pick<Unit, 'type' | 'equip'>): Par[] {
  const e = u.equip ?? '', cement = CEMENT.test(e)
  const SG = (label: string, hint: string): Par => ({ k: 'sg', label, unit: 't/m³', min: 0.1, max: 25, hint })
  const SGOUT = SG('SG of the solids that leave', 'Dry density of the residue, precipitate or calcine. Leave empty to keep that of the feed, with the project value for solids that form.')
  const SGC = SG('SG of the solids in the first outlet', 'Dry density. The other outlet gets the rest of the volume. Leave empty for the density of the feed in both.')
  const by: Partial<Record<UnitType, Par[]>> = {
    storage: [
      { k: 'circ', label: 'Aqueous leaving, held at', unit: 'flow', hint: 'For a closed loop, such as an electrolyte circuit: the tank adds or bleeds liquor to keep this flow. Leave empty for an ordinary tank.' },
      { k: 'circo', label: 'Organic leaving, held at', unit: 'flow', hint: 'For a closed organic loop.' },
      { k: 'hold', label: 'Held concentration', unit: 'g/L', per: true, hint: 'The tank adds or bleeds this component to keep the figure. Leave empty for the metals you want to follow.' },
    ],
    splitter: [pct('sh', 'Share to outlet A', 50, { ask: true })],
    size_red: [{ k: 'kwt', label: 'Power', unit: 'kWh/t', max: 200, hint: 'Per tonne of dry solids. Often 0.3 to 1 for a crusher and 8 to 20 for a ball mill. Leave empty to leave it out.' }],
    conc: [pct('pull', 'Mass pull to concentrate', 10, { ask: true }), each('rec', 'Recovery to concentrate', metal(85), { only: isMetal }), pct('s0', 'Solids in the concentrate', /^(air_classifier|eddy_current|electrostatic)$/.test(e) ? 100 : 30, { min: 1, hint: 'By weight.' })],
    magsep: [pct('pull', 'Mass pull to magnetics', 20, { ask: true }), each('rec', 'Recovery to magnetics', metal(85), { only: isMetal }), pct('s0', 'Solids in the magnetics', 60, { min: 1, hint: 'By weight.' })],
    thermal: [pct('dry', 'Water removed', 100), pct('loi', 'Loss on ignition, of the solids', 0, { ask: !/dryer|carbon_kiln/.test(e) }), each('gas', 'Lost to the off-gas', () => 0, { ask: false }), TOUT(/dryer/.test(e) ? 110 : e === 'acid_bake' ? 250 : e === 'h2_furnace' ? 800 : e === 'pyrolysis' ? 550 : 700)],
    leach: [each('ext', 'Extraction from the solids', metal(90), { only: notAcid }), HX,
      each('h2', 'Dissolves with hydrogen', () => 0, { ask: false, only: isMetal, hint: 'Of what dissolves, the share that is metal and makes H2 with the acid, such as Al, Zn or Fe. Used to work out the hydrogen; the acid is counted anyway.' }),
      each('rx', 'Reagent used up', () => 0, { ask: false, only: isReagent, hint: 'For example H2O2 that oxidises or breaks down here. The rest goes on with the liquor.' }),
      { k: 'gang', label: 'Acid used by gangue', unit: 'kg/t', d: 0, max: 2000, hint: 'Per tonne of dry solids.' }, pct('gs', 'Of the gangue acid, anion left in the solids', 0, { hint: 'For example as gypsum or jarosite. The rest dissolves with gangue metals.' }), pct('loss', 'Other solids dissolved', 0, { hint: 'Gangue that dissolves with the metals, as a share of the solids.' }), TOUT()],
    thickener: [pct('s1', 'Solids in the underflow', e === 'clarifier' ? 25 : e === 'paste_thickener' ? 65 : e === 'tsf' ? 75 : 50, { ask: true, min: 1, max: 85, hint: 'By weight.' }), pct('fs', 'Solids lost to the overflow', 0), { k: 'n', label: 'Thickeners in series', unit: '', d: e === 'ccd' ? 4 : 1, min: 1, max: 12, ask: e === 'ccd', hint: 'With more than one, streams without solids are the wash and enter at the last one.' }, pct('mix', 'Mixing efficiency', 100, { min: 1, hint: 'Share of the underflow liquor that mixes with the wash in each thickener.' })],
    filter: [MOIST(e === 'candle_filter' || e === 'polish_filter' ? 50 : 20), pct('wash', 'Wash displacement', 80, { hint: 'Share of the mother liquor in the cake that the wash replaces. Streams without solids count as the wash; with more than one, the strongest is used first and the cleanest last.' }), CAKE_LOSS],
    cyclone: [pct('s2', 'Solids to the underflow', 70, { ask: true }), pct('s1', 'Solids in the underflow', 65, { min: 1, max: 95, hint: 'By weight.' })],
    screen: [pct('s2', 'Solids to the oversize', 30, { ask: true }), pct('s1', 'Solids in the oversize', 90, { min: 1, max: 100, hint: 'By weight.' })],
    sx_extract: [STAGES, each('tr', 'Extraction to the organic', metal(90)), HX, ...SX_MORE],
    sx_scrub: [STAGES, each('tr', 'Scrubbed out of the organic', metal(10)), HX, ...SX_MORE],
    sx_strip: [STAGES, each('tr', 'Stripped to the aqueous', metal(95)), HX, ...SX_MORE],
    ix: [pct('ve', 'Volume to the eluate', 10, { ask: true, hint: 'Of all liquor that enters, eluant included.' }), each('tr', 'Recovered in the eluate', metal(95))],
    acidrec: [pct('ve', 'Volume to the acid', 50, { ask: true, hint: 'Of all liquor that enters, water included.' }), each('tr', 'To the recovered acid', (c) => (isAcid(c) ? 90 : isMetal(c) || isAnion(c) ? 5 : 0))],
    boiler: [BAR('p', 'Steam pressure', 10), TSTEAM(), BLOW, pct('eff', 'Boiler efficiency', e === 'electric_boiler' ? 99 : 88, { min: 1 }), ...(e === 'electric_boiler' ? [] : [{ k: 'lhv', label: 'Heating value of the fuel', unit: 'MJ/kg', d: 48, min: 1, max: 125, hint: 'Lower heating value: natural gas about 48, fuel oil 40, coal 25, wood chips 10.' }])],
    whb: [{ k: 'tg', label: 'Gas leaves at', unit: '°C', d: 250, min: 60, max: 1000, ask: true, hint: 'Stay above the acid dew point, about 200 °C for gas with SO3.' }, BAR('p', 'Steam pressure', 40), TSTEAM(), BLOW],
    turbine: [BAR('p1', 'Steam pressure at the inlet', 40), BAR('p2', 'Exhaust pressure', 4, 60), pct('eis', 'Isentropic efficiency', 78, { min: 1, hint: 'Small turbines 60 to 75%, large ones 80 to 88%.' }), pct('gen', 'Generator and gearbox', 95, { min: 1 })],
    acidplant: [pct('conv', 'Conversion of SO2', 99.7, { ask: true, hint: 'About 98% for single and 99.7% or more for double absorption.' }), pct('str', 'Acid strength', 98, { min: 50, max: 99 }), { k: 'st', label: 'Steam made', unit: 't/t acid', d: 1.2, max: 3, ask: true, hint: 'About 1.1 to 1.3 from sulfur; much less from cold, washed roaster gas.' }, TSTEAM(400), { k: 'kwt', label: 'Power', unit: 'kWh/t acid', d: 50, max: 500 }],
    asu: [pct('rec', 'Oxygen recovered', 50, { ask: true, hint: 'About 50% for VPSA and 95% or more for a cryogenic plant.' }), pct('pur', 'Oxygen purity', 93, { min: 30, ask: true, hint: 'By weight. VPSA gives about 93%, cryogenic 95 to 99.5%.' }), { k: 'kwt', label: 'Power', unit: 'kWh/t O2', d: 400, max: 5000 }],
    adsorb: [each('tr', 'Loaded onto the carbon', metal(95)), MOIST(30, 'Moisture of the loaded carbon')],
    cil: [each('ext', 'Extraction from the solids', metal(90), { only: notAcid }), each('tr', 'Loaded onto the carbon', metal(98)), { k: 'carb', label: 'Carbon taken out', unit: 'kg/h', d: 100, ask: true, hint: 'Dry; it has to enter with a feed.' }],
    elute: [each('tr', 'Eluted', metal(95)), MOIST(30, 'Moisture of the stripped solids')],
    precip: [
      ...(cement ? [
        each('cm', 'Work done by the powder', () => 0, { ask: false, only: isMetal, hint: 'Share of the deposition that each metal powder does, for example Al 100. The powder enters as solids and dissolves by its charge. Leave at 0 to leave the powder out.' }),
        pct('hs', 'Free acid used up by the powder', 0, { hint: 'It dissolves more powder and makes hydrogen.' }),
      ] : []),
      each('pr', e === 'neutralisation' ? 'Neutralised or precipitated' : 'Precipitated', e === 'neutralisation' ? (c) => (isAcid(c) || anionName(c) === 'SO4' ? 95 : 0) : metal(95)),
      { k: 'kf', label: 'Solids formed', unit: 'kg/kg', d: e === 'neutralisation' ? 1.76 : cement ? 1 : 1.6, max: 50, ask: true, hint: e === 'neutralisation' ? 'Per kg of what reacts; gypsum from H2SO4 gives 1.76.' : 'Dry precipitate per kg of metal, for example 1.58 for Ni(OH)2.' },
      { k: 'ac', label: 'Acid used, or formed when negative', unit: 'kg/kg', d: 0, min: -50, max: 50, hint: 'Per kg of metal precipitated.' },
      pct('s1', 'Solids in the precipitate stream', 30, { min: 1, max: 95, hint: 'By weight. Not used when only the precipitate outlet is connected: then all leaves as one slurry, as from a tank.' }),
      TOUT(),
    ],
    crystal: [each('pr', 'Crystallised', metal(60)), { k: 'kf', label: 'Crystals formed', unit: 'kg/kg', d: 4.5, max: 50, ask: true, hint: 'Per kg of metal: NiSO4·6H2O gives 4.48, CuSO4·5H2O 3.93, Li2CO3 5.32.' }, pct('an', 'Anions that crystallise with the metals', 100, { hint: 'Of the charge of the metals. Set 0 for a carbonate made with soda ash.' }), MOIST(5, 'Moisture of the crystals'), TOUT(e === 'cooling_crystalliser' ? 20 : 60)],
    ew: [each('dep', 'Plated in one pass', (c, i) => (i === 0 && isMetal(c) ? 30 : 0), { only: isMetal }), { ...HX, label: 'Acid formed at the anode' }, { k: 'kwh', label: 'Power', unit: 'kWh/t', d: 2000, max: 50000, hint: 'Per tonne of metal plated.' }],
    er: [each('cath', 'To the cathode', (c, i) => (i === 0 ? 98 : 0), { only: isMetal }), each('sl', 'To the anode slimes', (c, i) => (i === 0 || !isMetal(c) ? 0 : 50), { only: isMetal }), { k: 'kwh', label: 'Power', unit: 'kWh/t', d: 300, max: 50000 }],
    evap: [pct('ev', 'Water evaporated', e === 'cooling_tower' ? 2 : e === 'evap_pond' ? 60 : 70, { ask: true }), TOUT(e === 'cooling_tower' ? undefined : e === 'evap_pond' ? 25 : 100)],
    membrane: [pct('rw', 'Water to the permeate', 75, { ask: true }), each('rej', 'Rejection', () => (e === 'nf' ? 90 : 98), { hint: 'Compared at the feed concentration.' })],
    ed: [pct('va', 'Volume to the acid', 25, { ask: true }), pct('vb', 'Volume to the base', 25, { ask: true }), each('ta', 'To the acid', (c) => (isAcid(c) || isAnion(c) ? 80 : 0)), each('tb', 'To the base', metal(80))],
    gasclean: [each('cap', 'Captured in the liquor', () => 95), pct('fs', 'Dust captured', 95)],
    dust: [pct('cap', 'Dust captured', 99, { ask: true })],
    condense: [pct('cw', 'Steam condensed', 95, { ask: true }), each('cap', 'Taken up by the condensate', () => 95, { ask: false }), TOUT(40)],
    flash: [pct('ev', 'Water flashed to steam', 10, { ask: true })],
    smelt: [each('rec', 'To the metal', metal(95), { only: isMetal }), TOUT(1200)],
    orgsep: [pct('eff', 'Organic taken out', 95, { ask: true })],
    crud: [MOIST(40, 'Moisture of the solids')],
  }
  if (/^(conc|magsep)$/.test(u.type)) return [...by[u.type]!, SGC]
  if (u.type === 'leach' && !/^(heap_leach|vat_leach|isr)$/.test(e)) return [...by.leach!, SGOUT,
    { k: 'rl', label: 'SG of the leach liquor', unit: 't/m³', min: 0.8, max: 2, hint: 'Used for % solids at the start. Leave empty for the project value.' },
    { k: 'tau', label: 'Residence time', unit: 'h', min: 0, max: 1000, hint: 'Gives the size of the tank. Leave empty to leave it out.' },
    { k: 'nt', label: 'Tanks in a row', unit: '', d: 1, min: 1, max: 20, hint: 'They share the residence time.' }, pct('fill', 'Filled to', 80, { min: 10, hint: 'Pulp as a share of the tank volume.' })]
  if (/^(leach|cil|precip|crystal|thermal)$/.test(u.type)) return [...by[u.type]!, SGOUT]
  if (by[u.type]) return by[u.type]!
  if (e === 'pump' || e === 'blower') return [{ k: 'kw', label: 'Power drawn', unit: 'kW', max: 1e5, hint: 'Leave empty to leave it out of the power total.' }]
  return /^(heater|heat_exchanger|autoclave)$/.test(e) || (u.type === 'pass' && e !== 'pump' && e !== 'blower') ? [TOUT()] : []
}

export const parKey = (p: Par, c?: string) => (p.per ? `${p.k}:${c}` : p.k)
/** The figure used in the balance: what the user set, or the starting value. */
export function parValue(u: Pick<Unit, 'par'>, p: Par, c = '', i = 0): number | undefined {
  const v = u.par?.[parKey(p, c)]
  return v !== undefined ? v : typeof p.d === 'function' ? p.d(c, i) : p.d
}
/** Settings the result depends on that nobody has set yet. */
export function assumedOf(u: Unit, components: string[]): { p: Par; c?: string }[] {
  return parsOf(u).filter((p) => p.ask).flatMap((p) => (p.per
    ? components.filter((c) => (p.only ? p.only(c) : true) && !((!isMetal(c) || passes(c)) && typeof p.d === 'function' && p.d(c, 0) === 0)).map((c) => ({ p, c }))
    : [{ p }]
  )).filter(({ p, c }: { p: Par; c?: string }) => u.par?.[parKey(p, c)] === undefined)
}
