// Long profiles for selected facilities. A facility with a profile has enough text to stand on
// its own in search, so its page is indexed and listed in the sitemap; short data sheets are not.

/** A paragraph with the numbers of the sources it rests on (position in the facility's source list, from 1) */
export type Para = { text: string; src?: number[] }

export type FacilityProfile = {
  seoTitle: string
  seoDescription: string
  /** What matters most, in two to four short lines */
  keyPoints: string[]
  process: {
    intro: Para
    lines: { feed: string; amount: string; steps: string[]; product: string; productAmount: string }[]
    after: Para[]
  }
  numbers: { title: string; rows: [label: string, value: string, note?: string][]; src: number[] }[]
  sections: { title: string; paras: Para[] }[]
  timeline: { date: string; text: string; src: number[]; planned?: boolean }[]
  watch: string[]
  related: { href: string; label: string }[]
}

export const PROFILES: Record<string, FacilityProfile> = {
  'caremag-lacq': {
    seoTitle: 'Caremag Rare Earth Plant, Lacq (Carester): Process, Capacity, Status',
    seoDescription: 'Carester’s Caremag plant in Lacq, France: magnet recycling and heavy rare earth separation, feed and oxide output, reagents, funding, offtake and start-up date.',
    keyPoints: [
      'Two feeds in one plant: 2,000 t/y of magnets and 5,000 t/y of mining concentrate.',
      'About 1,400 t/y of oxides planned, of which roughly 600 t/y is dysprosium and terbium.',
      'Construction was close to finished in December 2026. Commercial production is targeted for early 2027.',
    ],
    process: {
      intro: { text: 'The permit file describes two lines that share the same chemistry: dissolve, separate by solvent extraction, then precipitate and dry.', src: [4] },
      lines: [
        { feed: 'End-of-life magnets and swarf', amount: '2,000 t/y', steps: ['Demagnetise and mill', 'Dissolve', 'Remove boron by SX', 'Separate by SX', 'Precipitate, filter, dry'], product: 'Nd and Pr oxides', productAmount: '800 t/y, all feeds' },
        { feed: 'Heavy rare earth concentrate', amount: '5,000 t/y', steps: ['Dissolve', 'Separate by SX', 'Precipitate, filter, dry'], product: 'Dy and Tb oxides', productAmount: '600 t/y, all feeds' },
      ],
      after: [
        { text: 'The reagent list points to a nitrate circuit. The permit covers up to 651 t of nitric acid and 291 t of ammonia solution on site, with 980 m³ of ammonium nitrate storage. Nitric acid dissolves the feed, ammonia neutralises it, and the ammonium nitrate that forms is meant to be sold for fertiliser.', src: [4] },
        { text: 'The same file lists 19 t of Aliquat 336, a quaternary ammonium extractant that works in nitrate solutions. Carester has not published its flowsheet, so the number of extraction stages and the job of each solvent are not public.', src: [4] },
        { text: 'Boron leaves the magnet liquor in its own extraction step and is turned into a saleable product. NdFeB magnets contain about 1% boron, which would otherwise build up in the circuit.', src: [4] },
        { text: 'No liquid process effluent is planned. Wash water, about 1,500 m³/y, goes to the platform’s treatment plant, and cooling towers take most of the water, about 28,000 m³/y.', src: [5] },
      ],
    },
    numbers: [
      { title: 'Planned oxide output', src: [2], rows: [
        ['Didymium (NdPr) oxide', '650 t/y', 'above 99.5%'], ['Neodymium oxide', '150 t/y', 'above 99.5%'], ['Dysprosium oxide', '500 t/y', 'above 99.95%'], ['Terbium oxide', '90 t/y', 'above 99.95%; 100 t/y in partner statements'],
      ] },
      { title: 'Site', src: [3, 4, 5], rows: [
        ['Plot', '4.9 ha', 'Induslacq platform, commune of Mont'], ['Hazard class', 'Seveso upper tier', 'nitric acid and ammonia storage'], ['Jobs', '92 direct'], ['Nearest homes', 'about 300 m'],
      ] },
    ],
    sections: [
      { title: 'What the magnet numbers say', paras: [
        { text: 'The permit file expected 640 t/y of Nd and Pr oxide from 2,000 t/y of magnets and swarf. That is about 550 t of metal, or 27% of the feed mass. NdFeB magnets usually hold around 30% rare earths, so the plan assumes high recovery.', src: [4] },
        { text: 'Half of this feed was to come from end-of-life equipment such as wind turbine rotors, and half from swarf, the residue of magnet machining. Swarf is easier to collect but only exists where magnets are made, and Europe makes few.', src: [5] },
      ] },
      { title: 'Where the heavy rare earths come from', paras: [
        { text: 'Most dysprosium and terbium has to come from the concentrate line, because magnets hold only small amounts. In 2023 the regulator’s opinion named mining projects in Australia, the United States and Estonia as sources.', src: [5] },
        { text: 'The permit was sized for about 10,000 t/y of concentrate. The project now quotes 5,000 t/y with slightly more dysprosium and terbium, which suggests a richer feed. We found no public breakdown of supply contracts.', src: [3, 5] },
      ] },
      { title: 'Funding and customers', paras: [
        { text: 'The €216 million package of March 2025 has two halves. JOGMEC and Iwatani put in up to €110 million as equity and shareholder loans, with a long-term contract to supply Japan with heavy rare earth oxides. The French state adds €106 million in grants, repayable advances and a tax credit.', src: [3] },
        { text: 'Stellantis signed a binding contract in 2024 for more than 3,400 t of oxides over ten years, 36% of it from recycling. That averages about a quarter of the planned output.', src: [6] },
        { text: 'In July 2026 USA Rare Earth and LCM Europe agreed to buy about 13.6% of Carester, with rights to part of the oxide output. InfraVia’s Critical Metals Fund is taking a similar stake.', src: [7] },
        { text: 'LCM Europe plans a 3,750 t/y metal and alloy plant on the same platform, with start-up targeted for early 2028. Oxides from Caremag could then become magnet alloy without leaving Lacq.', src: [7, 8] },
      ] },
    ],
    timeline: [
      { date: 'Nov 2020', text: 'Project created', src: [2] },
      { date: 'Nov 2022', text: 'Environmental permit application filed', src: [4] },
      { date: 'Sep 2023', text: 'Operating permit granted', src: [2] },
      { date: 'Sep 2024', text: 'Ten-year offtake contract with Stellantis', src: [6] },
      { date: 'Mar 2025', text: '€216 million secured, first stone laid', src: [3] },
      { date: 'Jul 2026', text: 'USA Rare Earth and LCM Europe sign for stakes in Carester', src: [7] },
      { date: 'Dec 2026', text: 'Construction close to finished', src: [8] },
      { date: 'Early 2027', text: 'First commercial production', src: [8], planned: true },
    ],
    watch: [
      'First separated oxide on specification. Heavy rare earth circuits can take months to reach steady state.',
      'Named suppliers for the 5,000 t/y of concentrate.',
      'How much magnet scrap Europe can really collect.',
    ],
    related: [
      { href: '/techinsight/why-rare-earths-are-hard-to-separate', label: 'Why are rare earths so hard to separate?' },
      { href: '/techinsight/solvent-extraction-101-guide-process-engineers', label: 'Solvent extraction 101' },
      { href: '/atlas/rare-earths/iluka-eneabba', label: 'Iluka Eneabba refinery, where Carester is technical partner' },
      { href: '/atlas/rare-earths/mkango-pulawy', label: 'Mkango Puławy, a planned plant advised by Carester' },
    ],
  },
}
