// Evergreen topic guides. Each guide either enriches an existing news category page
// (kind: 'category', shown on /category/<slug>) or is a standalone hub (kind: 'hub', /topics/<slug>).
// Hubs pull related articles by keyword because they have no category of their own.

export interface TopicFaq {
  q: string
  a: string
}

export interface TopicGuide {
  slug: string
  kind: 'category' | 'hub'
  name: string // short name for chips and breadcrumbs
  h1: string
  metaTitle: string
  metaDescription: string
  keywords: string[]
  intro: string[] // paragraphs of plain text (rendered as <p>)
  sections?: { heading: string; items: string[] }[]
  faq: TopicFaq[]
  newsKeywords?: string[] // hubs: phrases matched in title or excerpt
  categorySlugs?: string[] // hubs: also include these categories
  related: { label: string; href: string }[]
}

export const TOPICS: TopicGuide[] = [
  {
    slug: 'hydrometallurgy',
    kind: 'category',
    name: 'Hydrometallurgy',
    h1: 'Hydrometallurgy: Processes, Plants and News',
    metaTitle: 'What Is Hydrometallurgy? Processes, Plants & News',
    metaDescription:
      'Hydrometallurgy recovers metals with aqueous solutions: leaching, solvent extraction, precipitation and electrowinning. Process steps, plants and latest news.',
    keywords: ['hydrometallurgy', 'hydrometallurgy projects', 'hydrometallurgical process', 'leaching', 'solvent extraction', 'electrowinning'],
    intro: [
      'Hydrometallurgy is the recovery of metals from ores, concentrates and recycled materials using aqueous solutions. Instead of melting the feed as in pyrometallurgy, the metal is dissolved in a leach solution, the solution is purified and concentrated, and the metal or a metal compound is recovered at the end.',
      'Most hydrometallurgical flowsheets follow the same sequence: leaching (in heaps, agitated tanks or autoclaves), solid–liquid separation (thickeners, counter-current decantation, filters), solution purification and concentration (solvent extraction, ion exchange, precipitation), and final recovery (electrowinning, crystallisation or precipitation of a saleable product).',
      'The route is used for a large share of the world\'s copper, most zinc and gold, and for nickel laterites, uranium, rare earths, lithium chemicals and battery recycling. It suits low-grade and complex feeds, operates at modest temperatures, and can produce high-purity products such as copper cathode, nickel and cobalt sulphate or lithium hydroxide directly.',
      'This page collects our news on hydrometallurgical plants and projects worldwide: new refineries, pilot results, process technology, offtake agreements and the policy decisions that decide where processing capacity is built.',
    ],
    sections: [
      {
        heading: 'Main unit operations',
        items: [
          'Leaching: heap, dump, vat, agitated tank, pressure (HPAL/POX) and bioleaching',
          'Solid–liquid separation: thickening, CCD, filtration',
          'Purification: solvent extraction (SX), ion exchange (IX), impurity precipitation, cementation',
          'Recovery: electrowinning (EW), crystallisation, hydrogen reduction, product precipitation',
          'Residue and water management: neutralisation, tailings, reagent and acid regeneration',
        ],
      },
    ],
    faq: [
      {
        q: 'What is hydrometallurgy?',
        a: 'Hydrometallurgy is the recovery of metals from ores, concentrates and recycled materials with aqueous solutions. The metal is dissolved by leaching, the solution is purified by precipitation, solvent extraction or ion exchange, and the metal is recovered by electrowinning, crystallisation or precipitation.',
      },
      {
        q: 'What are the main steps of a hydrometallurgical process?',
        a: 'Four steps: leaching to dissolve the metal, solid-liquid separation to remove the residue, purification of the solution, and recovery of the metal or its salt. Residue treatment, water and reagent recycling run alongside.',
      },
      {
        q: 'What is the difference between hydrometallurgy and pyrometallurgy?',
        a: 'Pyrometallurgy uses high temperatures to smelt or roast the feed, separating metal from slag. Hydrometallurgy dissolves the metal in aqueous solutions at low to moderate temperatures and recovers it by solvent extraction, ion exchange, precipitation or electrowinning. Many plants combine both, for example roasting before leaching.',
      },
      {
        q: 'Which metals are produced by hydrometallurgy?',
        a: 'Copper (heap leach SX-EW), zinc (roast-leach-electrowin), gold (cyanide leaching), nickel and cobalt from laterites (HPAL), uranium, rare earth elements, lithium carbonate and hydroxide, and metals recovered from battery black mass.',
      },
      {
        q: 'Why is hydrometallurgy important for battery metals?',
        a: 'Battery-grade nickel sulphate, cobalt sulphate, manganese sulphate and lithium hydroxide must meet tight impurity limits. Leaching followed by solvent extraction and crystallisation is the usual way to reach that purity, both from mined feed and from recycled black mass.',
      },
      {
        q: 'What are the main costs in a hydrometallurgical plant?',
        a: 'Reagents (acid, alkali, extractants), energy for heating and electrowinning, water treatment and residue disposal usually dominate operating cost. Capital cost is driven by leach vessels, solid–liquid separation and corrosion-resistant materials.',
      },
    ],
    related: [
      { label: 'Hydrometallurgy glossary', href: '/glossary' },
      { label: 'Solvent extraction', href: '/category/solvent-extraction' },
      { label: 'Black mass', href: '/topics/black-mass' },
      { label: 'Rare earth processing', href: '/category/rare-earths' },
      { label: 'Lithium processing', href: '/category/lithium' },
      { label: 'Mining & mineral processing', href: '/topics/mining' },
      { label: 'Hydrometallurgy calculators', href: '/calculations' },
      { label: 'Battery Recycling Atlas', href: '/atlas' },
      { label: 'Hydrometallurgy conferences 2027', href: '/conferences/2027' },
    ],
  },
  {
    slug: 'solvent-extraction',
    kind: 'category',
    name: 'Solvent extraction',
    h1: 'Solvent Extraction (SX) News & Technology',
    metaTitle: 'Solvent Extraction (SX) in Hydrometallurgy',
    metaDescription:
      'How solvent extraction works in hydrometallurgy: extraction, scrubbing, stripping, extractants and stages, with news on copper, nickel, cobalt and rare earth SX.',
    keywords: ['solvent extraction', 'SX', 'liquid-liquid extraction', 'extractant', 'mixer-settler', 'SX-EW'],
    intro: [
      'Solvent extraction (SX), also called liquid–liquid extraction, separates and concentrates metals by transferring them between an aqueous solution and an immiscible organic phase. The organic phase contains an extractant dissolved in a diluent such as kerosene.',
      'An SX circuit has three main stages. In extraction, the metal moves from the pregnant leach solution into the organic. In scrubbing, co-extracted impurities are washed out. In stripping, the metal is returned to a small volume of clean aqueous solution, which then goes to electrowinning or crystallisation. The barren organic is recycled to extraction.',
      'Copper SX-EW is the largest application, but SX is also central to nickel–cobalt separation, rare earth separation (which can need hundreds of stages), uranium, zinc, lithium refining and battery recycling. Common equipment includes mixer-settlers, pulsed columns and centrifugal contactors.',
      'This page tracks solvent extraction news: new plants, extractant and reagent developments, circuit expansions and the separation projects behind critical mineral supply chains.',
    ],
    sections: [
      {
        heading: 'Common extractant families',
        items: [
          'Hydroxyoximes for copper (aldoxime and ketoxime blends)',
          'Organophosphorus acids (D2EHPA, PC88A/EHEHPA, Cyanex 272) for cobalt, nickel, zinc and rare earths',
          'Carboxylic acids (Versatic 10) for nickel and rare earth applications',
          'Amines (Alamine 336) for uranium, vanadium and chloride systems',
          'Neutral solvating extractants (TBP) for uranium and rare earth nitrate systems',
        ],
      },
    ],
    faq: [
      {
        q: 'How does solvent extraction work in hydrometallurgy?',
        a: 'The leach solution is mixed with an organic phase containing an extractant that binds the target metal. After the phases separate, the loaded organic is stripped with a stronger acid or another solution, giving a purified, more concentrated metal solution for electrowinning or crystallisation.',
      },
      {
        q: 'What is a McCabe-Thiele diagram used for?',
        a: 'It plots the extraction isotherm against the operating line set by the organic-to-aqueous ratio. The number of steps between them estimates the theoretical stages needed to reach a target raffinate concentration.',
      },
      {
        q: 'What causes organic losses in SX plants?',
        a: 'Entrainment of organic in the raffinate, crud formation, evaporation and degradation of the extractant. Good settler design, after-settlers, coalescers and crud treatment reduce losses.',
      },
      {
        q: 'What is the difference between solvent extraction and ion exchange?',
        a: 'Both separate metals selectively. SX uses a liquid organic phase and suits high flows and concentrations. Ion exchange uses solid resins and suits dilute solutions, polishing and removal of trace impurities.',
      },
    ],
    related: [
      { label: 'Hydrometallurgy', href: '/category/hydrometallurgy' },
      { label: 'Rare earth processing', href: '/category/rare-earths' },
      { label: 'Solvent extraction 101: a guide', href: '/techinsight/solvent-extraction-101-guide-process-engineers' },
      { label: 'Hydrometallurgy glossary', href: '/glossary' },
      { label: 'SX and electrowinning calculators', href: '/calculations' },
      { label: 'Mining & mineral processing', href: '/topics/mining' },
    ],
  },
  {
    slug: 'rare-earths',
    kind: 'category',
    name: 'Rare earths',
    h1: 'Rare Earth Processing & Supply Chain News',
    metaTitle: 'Rare Earth Processing & Supply Chain News',
    metaDescription:
      'Rare earth news: mining projects, concentrate cracking, solvent extraction separation, oxide and metal production, magnet supply chains and export controls.',
    keywords: ['rare earths', 'rare earth processing', 'rare earth separation', 'NdPr', 'rare earth magnets'],
    intro: [
      'Rare earth elements (REE) are the fifteen lanthanides plus yttrium and scandium. Neodymium, praseodymium, dysprosium and terbium are the most valuable because they go into the permanent magnets used in electric motors, wind turbines, robotics and defence systems.',
      'Producing separated rare earths takes several steps. Ore is mined and concentrated, typically by flotation or gravity and magnetic separation. The concentrate is "cracked" with acid or caustic to bring the rare earths into solution, impurities such as thorium and uranium are removed, and a mixed rare earth product is made. Separation into individual oxides is done by solvent extraction in long counter-current circuits. Oxides are then reduced to metals and alloys for magnet making.',
      'China dominates separation and magnet production, so many governments and companies are building processing capacity elsewhere. This page follows those projects, from ionic clay and monazite developments to new separation plants, metal and magnet facilities, recycling, prices and trade policy.',
    ],
    faq: [
      {
        q: 'Why is rare earth separation so difficult?',
        a: 'Neighbouring lanthanides have very similar chemistry, so each solvent extraction stage only slightly enriches one element over another. Separating a full suite of elements can require hundreds of mixer-settler stages.',
      },
      {
        q: 'What is the difference between light and heavy rare earths?',
        a: 'Light rare earths (lanthanum to europium, including neodymium and praseodymium) are more abundant. Heavy rare earths (gadolinium to lutetium plus yttrium, including dysprosium and terbium) are scarcer and are mostly sourced from ionic clay deposits.',
      },
      {
        q: 'What are ionic clay rare earth deposits?',
        a: 'Weathered granites where rare earths are loosely adsorbed on clay minerals. They can be recovered by leaching with salt solutions such as ammonium or magnesium sulphate, without crushing and flotation, and are an important source of heavy rare earths.',
      },
    ],
    related: [
      { label: 'Critical minerals', href: '/topics/critical-minerals' },
      { label: 'Solvent extraction', href: '/category/solvent-extraction' },
      { label: 'Hydrometallurgy', href: '/category/hydrometallurgy' },
      { label: 'Argus Rare Earths & Critical Minerals 2027', href: '/event/argus-rare-earths-critical-minerals-2027' },
    ],
  },
  {
    slug: 'lithium',
    kind: 'category',
    name: 'Lithium',
    h1: 'Lithium Processing & Refining News',
    metaTitle: 'Lithium Processing & Refining News',
    metaDescription:
      'Lithium news: spodumene and brine projects, direct lithium extraction (DLE), lithium carbonate and hydroxide refineries, prices and battery supply chains.',
    keywords: ['lithium', 'lithium hydroxide', 'lithium carbonate', 'direct lithium extraction', 'DLE', 'spodumene refining'],
    intro: [
      'Lithium for batteries comes mainly from two sources: hard-rock spodumene and salar brines, with clays and geothermal brines under development. Each needs a different processing route before it becomes battery-grade lithium carbonate or lithium hydroxide.',
      'Spodumene concentrate is usually converted by heating to beta-spodumene, roasted with sulphuric acid and water leached. The lithium sulphate solution is purified to remove calcium, magnesium and other impurities, then converted to carbonate or to hydroxide, often by causticisation or electrochemical methods, and crystallised.',
      'Brines have traditionally been concentrated by solar evaporation in ponds. Direct lithium extraction (DLE) uses adsorbents, ion exchange or solvent extraction to take lithium directly from the brine, cutting time and water loss. The lithium eluate is then concentrated and refined.',
      'This page follows lithium mining and refining projects, DLE pilots and plants, offtake agreements, prices and policy across the battery supply chain.',
    ],
    faq: [
      {
        q: 'What is the difference between lithium carbonate and lithium hydroxide?',
        a: 'Both are battery chemicals. Lithium carbonate is widely used for LFP cathodes, while lithium hydroxide is preferred for high-nickel NMC and NCA cathodes because they are made at lower temperatures.',
      },
      {
        q: 'What is direct lithium extraction (DLE)?',
        a: 'A group of technologies that recover lithium selectively from brine using sorbents, ion exchange resins, membranes or solvent extraction, instead of evaporating brine in ponds for months.',
      },
      {
        q: 'How is lithium recovered from recycled batteries?',
        a: 'Black mass is leached, nickel, cobalt and manganese are separated, and lithium is recovered from the remaining solution as carbonate, phosphate or hydroxide. Some processes recover lithium first, for example by water leaching after a reduction roast.',
      },
    ],
    related: [
      { label: 'Black mass', href: '/topics/black-mass' },
      { label: 'Battery recycling', href: '/category/battery-recycling' },
      { label: 'Critical minerals', href: '/topics/critical-minerals' },
      { label: 'Fastmarkets Lithium 2027', href: '/event/fastmarkets-global-lithium-battery-critical-materials-2027' },
    ],
  },
  {
    slug: 'battery-recycling',
    kind: 'category',
    name: 'Battery recycling',
    h1: 'Battery Recycling News',
    metaTitle: 'Battery Recycling News: Black Mass, Refining & Policy',
    metaDescription:
      'Lithium-ion battery recycling news: collection, shredding and black mass, hydrometallurgical and pyrometallurgical refining, new plants and EU Battery Regulation rules.',
    keywords: ['battery recycling', 'lithium-ion battery recycling', 'black mass', 'battery recycling plant'],
    intro: [
      'Lithium-ion battery recycling recovers lithium, nickel, cobalt, manganese, copper, aluminium and graphite from production scrap and end-of-life batteries. As electric vehicle fleets age and gigafactories scale up, recycling is becoming a significant secondary source of battery metals.',
      'The chain usually starts with collection, discharging and dismantling. Packs and cells are then shredded and separated mechanically, producing copper and aluminium foils, plastics and black mass, a powder containing the cathode and anode materials. Black mass is refined either by hydrometallurgy (leaching, solvent extraction and crystallisation to battery-grade salts) or by pyrometallurgy (smelting to an alloy, followed by leaching), and some processes aim to regenerate cathode material directly.',
      'Rules such as the EU Battery Regulation set recycled content targets and recovery efficiencies, and black mass trade is increasingly regulated. This page follows recycling plants, technology, financing and policy worldwide. Our Battery Recycling Atlas maps the facilities.',
    ],
    faq: [
      {
        q: 'What is black mass?',
        a: 'The fine powder left after shredding and separating lithium-ion batteries. It contains lithium, nickel, cobalt, manganese and graphite and is the main feed for battery recycling refineries.',
      },
      {
        q: 'Hydrometallurgical or pyrometallurgical battery recycling: which is better?',
        a: 'Hydrometallurgy recovers lithium and produces battery-grade salts with lower energy use, but needs reagents and careful impurity control. Pyrometallurgy handles mixed feeds robustly but loses lithium and aluminium to slag unless the slag is treated further. Many groups combine the two.',
      },
      {
        q: 'What does the EU Battery Regulation require from recyclers?',
        a: 'It sets minimum recycling efficiencies for lithium-ion batteries, material recovery targets for lithium, cobalt, nickel and copper, and minimum recycled content in new batteries, phased in over the coming years.',
      },
    ],
    related: [
      { label: 'Black mass', href: '/topics/black-mass' },
      { label: 'Battery Recycling Atlas', href: '/atlas/battery-recycling' },
      { label: 'Lithium', href: '/category/lithium' },
      { label: 'Battery Recycling Expo 2027', href: '/event/battery-recycling-expo-2027' },
    ],
  },
  {
    slug: 'mining',
    kind: 'hub',
    name: 'Mining',
    h1: 'Mining & Mineral Processing News',
    metaTitle: 'Mining & Mineral Processing News: Projects and Processing Plants',
    metaDescription:
      'Mining news focused on processing: new mines and studies, flowsheets from crushing and flotation to leaching and refining, critical mineral projects and conferences.',
    keywords: ['mining news', 'mining projects', 'mineral processing', 'mining and processing', 'critical minerals mining'],
    intro: [
      'Mining is only the first step in turning a deposit into metal. Between the pit and the product sits mineral processing: crushing and grinding, classification, concentration by flotation, gravity or magnetic separation, and then either smelting or hydrometallurgical refining.',
      'The choice of processing route often decides whether a mining project is viable. Grade, mineralogy, deleterious elements, water and power availability, and the distance to markets determine whether a mine ships concentrate, builds its own leach plant, or produces a refined product on site.',
      'HydroMetInsight covers mining from that processing angle. We follow feasibility studies and resource updates where they define a flowsheet, new mines that feed hydrometallurgical plants, and the critical mineral projects in lithium, nickel, cobalt, copper, rare earths, graphite and uranium that governments now support.',
    ],
    sections: [
      {
        heading: 'From ore to metal',
        items: [
          'Comminution: crushing, grinding (SAG and ball mills, HPGR)',
          'Classification: screens and hydrocyclones',
          'Concentration: flotation, gravity, magnetic and electrostatic separation',
          'Extraction: smelting, roasting, or leaching followed by SX, IX and electrowinning',
          'Tailings and water management',
        ],
      },
    ],
    faq: [
      {
        q: 'What is the difference between mining and mineral processing?',
        a: 'Mining extracts ore from the ground. Mineral processing (also called beneficiation or ore dressing) upgrades that ore into a concentrate by separating valuable minerals from waste rock, before metallurgical extraction.',
      },
      {
        q: 'Why do mining studies matter for processing?',
        a: 'Scoping, pre-feasibility and feasibility studies fix the flowsheet, recoveries, reagent use and capital cost. They show whether a project will sell concentrate or build a refinery, which affects the whole supply chain.',
      },
      {
        q: 'Which mining conferences cover processing?',
        a: 'Large mining events such as PDAC, Mining Indaba and SME MINEXCHANGE have processing sessions, while ALTA, Hydrometallurgy \'27, COM and Hydroprocess focus on metallurgy and hydrometallurgy.',
      },
    ],
    newsKeywords: ['mining', ' mine ', ' mines', 'miners', 'deposit', 'concentrate', 'exploration', 'feasibility study', 'flotation', 'ore grade'],
    categorySlugs: ['base-metals'],
    related: [
      { label: 'Hydrometallurgy', href: '/category/hydrometallurgy' },
      { label: 'Critical minerals', href: '/topics/critical-minerals' },
      { label: 'Base metals', href: '/category/base-metals' },
      { label: 'Mining conferences 2027', href: '/conferences/2027' },
      { label: 'PDAC 2027', href: '/event/pdac-2027' },
      { label: 'Mining Indaba 2027', href: '/event/mining-indaba-2027' },
    ],
  },
  {
    slug: 'black-mass',
    kind: 'hub',
    name: 'Black mass',
    h1: 'Black Mass: Recycling, Refining & Trade News',
    metaTitle: 'Black Mass News: Recycling, Refining, Prices & Export Rules',
    metaDescription:
      'Black mass news: what black mass is, how it is produced and refined, new black mass plants, payables and prices, and export rules in the EU and elsewhere.',
    keywords: ['black mass', 'black mass recycling', 'black mass refining', 'black mass export', 'black mass price'],
    intro: [
      'Black mass is the dark powder produced when lithium-ion batteries are shredded and separated. It contains the active materials of the cathode and anode: lithium, nickel, cobalt and manganese compounds, together with graphite, and smaller amounts of copper, aluminium, fluorine and electrolyte residues.',
      'Black mass is an intermediate, not an end product. Refiners leach it, usually with sulphuric acid and a reductant, remove impurities, separate nickel, cobalt and manganese by solvent extraction or precipitation, and recover lithium. The outputs are battery-grade sulphates, mixed hydroxide precipitate (MHP) or lithium chemicals that go back into cathode production.',
      'Its value depends on chemistry. NMC black mass, with nickel and cobalt, is traded with payables linked to metal prices, while LFP black mass is worth much less and depends on lithium value. Trade rules are tightening, with the EU moving to treat black mass as hazardous waste and limit exports. This page collects our news on black mass plants, refining technology, markets and regulation.',
    ],
    faq: [
      {
        q: 'What is black mass made of?',
        a: 'Mainly cathode active material (lithium nickel manganese cobalt oxides or lithium iron phosphate) and graphite from the anode, with impurities such as copper, aluminium, iron and fluorine.',
      },
      {
        q: 'How is black mass refined?',
        a: 'Most refineries use hydrometallurgy: acid leaching, impurity removal, solvent extraction to separate nickel, cobalt and manganese, and crystallisation of sulphates, followed by lithium recovery. Some plants first smelt the material.',
      },
      {
        q: 'How is black mass priced?',
        a: 'Usually as a payable percentage of the contained nickel, cobalt and sometimes lithium value, based on published metal prices. Payables vary with chemistry, impurity levels and market conditions.',
      },
      {
        q: 'Can black mass be exported from the EU?',
        a: 'The EU is reclassifying black mass as hazardous waste, which brings it under strict waste shipment rules and restricts exports outside the OECD. Follow our coverage for the latest status.',
      },
    ],
    newsKeywords: ['black mass', 'black-mass'],
    categorySlugs: [],
    related: [
      { label: 'Battery recycling', href: '/category/battery-recycling' },
      { label: 'Battery Recycling Atlas', href: '/atlas/battery-recycling' },
      { label: 'Hydrometallurgy', href: '/category/hydrometallurgy' },
      { label: 'Lithium', href: '/category/lithium' },
    ],
  },
  {
    slug: 'critical-minerals',
    kind: 'hub',
    name: 'Critical minerals',
    h1: 'Critical Minerals: Projects, Processing & Policy',
    metaTitle: 'Critical Minerals News: Projects, Processing & Policy',
    metaDescription:
      'Critical minerals news: lithium, nickel, cobalt, rare earths, graphite, gallium and germanium projects, processing plants, the EU CRMA, US policy and export controls.',
    keywords: ['critical minerals', 'critical raw materials', 'critical minerals processing', 'CRMA', 'strategic projects'],
    intro: [
      'Critical minerals are raw materials that are economically important and exposed to supply risk. Lists differ by country, but they usually include lithium, nickel, cobalt, manganese, graphite, copper, rare earths, gallium, germanium, antimony, tungsten and platinum group metals.',
      'The bottleneck is often not mining but processing. A large share of refining, separation and chemical conversion capacity sits in a few countries, so policies such as the EU Critical Raw Materials Act and US critical minerals programmes set targets for domestic processing and fund strategic projects. Many of those plants are hydrometallurgical: leaching, solvent extraction, ion exchange and crystallisation.',
      'This page follows critical mineral projects from the processing angle, along with export controls, financing, offtake agreements and the industrial policy that decides where new refineries are built.',
    ],
    faq: [
      {
        q: 'What are critical minerals?',
        a: 'Minerals and metals that matter for the economy or defence and face supply risk, for example because production is concentrated in few countries. Governments publish official lists that are updated every few years.',
      },
      {
        q: 'What is the EU Critical Raw Materials Act?',
        a: 'An EU regulation that sets 2030 benchmarks for extraction, processing and recycling within the EU, limits dependence on a single third country, and lets projects gain "strategic project" status for faster permitting and support.',
      },
      {
        q: 'Why is processing the critical minerals bottleneck?',
        a: 'Refineries and separation plants are capital-intensive, need specialised know-how and face competition from established producers. Without them, mined concentrate still has to be shipped abroad for refining.',
      },
    ],
    newsKeywords: ['critical mineral', 'critical raw material', 'CRMA', 'strategic project', 'export control', 'gallium', 'germanium', 'antimony', 'graphite', 'tungsten'],
    categorySlugs: ['rare-earths', 'markets-policy'],
    related: [
      { label: 'Rare earths', href: '/category/rare-earths' },
      { label: 'Lithium', href: '/category/lithium' },
      { label: 'Mining & mineral processing', href: '/topics/mining' },
      { label: 'Markets & policy', href: '/category/markets-policy' },
      { label: 'Argus Rare Earths & Critical Minerals 2027', href: '/event/argus-rare-earths-critical-minerals-2027' },
    ],
  },
]

export const topicBySlug = (slug: string) => TOPICS.find((t) => t.slug === slug)
export const categoryGuide = (slug: string) => TOPICS.find((t) => t.kind === 'category' && t.slug === slug)
export const hubTopics = () => TOPICS.filter((t) => t.kind === 'hub')
