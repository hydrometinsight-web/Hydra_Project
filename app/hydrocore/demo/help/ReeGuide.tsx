'use client'

import { EXAMPLE_SHAKES, FEEDS, betaStats, shake, solveCut } from '@/lib/hydrocore/ree'

// Figures in the text are calculated here, so the guide always agrees with the tool.
const f = (v: number, d = 2) => v.toFixed(d)
const T = EXAMPLE_SHAKES[1], R = shake(T, 'Pr', 'Nd', 2)
const S = betaStats(EXAMPLE_SHAKES, 'Pr', 'Nd', 2)
const cut = (o: { beta?: number; reflux?: number; eff?: number; p?: number } = {}) => solveCut({ feed: FEEDS[0].feed, cut: 'Pr|Nd', beta: o.beta ?? 1.5, heavyPurity: o.p ?? 99.5, lightPurity: o.p ?? 99.5, reflux: o.reflux ?? 1.3, eff: o.eff ?? 90 })
const BASE = cut(), MEAN = cut({ beta: S.mean }), LO = cut({ beta: S.lo }), HI = cut({ beta: S.hi })

const TOC = [['start', 'Quick start'], ['inputs', 'Inputs'], ['lab', 'Lab test'], ['data', 'Entering tests'], ['results', 'Results'], ['decide', 'Choosing a design'], ['messages', 'Messages'], ['limits', 'Limits']]

function Sec({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={`guide-${id}`} className="scroll-mt-14 md:scroll-mt-0 border-t border-[#1f2b45] py-6 first:border-0"><h3 className="mb-3 text-lg font-bold text-white">{title}</h3><div className="space-y-3">{children}</div></section>
}
const H = ({ children }: { children: React.ReactNode }) => <h4 className="pt-2 text-sm font-bold text-white">{children}</h4>
const Ol = ({ items }: { items: React.ReactNode[] }) => <ol className="list-decimal space-y-2 pl-5 marker:font-bold marker:text-[#93D419]">{items.map((x, i) => <li key={i}>{x}</li>)}</ol>
const Ul = ({ items }: { items: React.ReactNode[] }) => <ul className="list-disc space-y-1.5 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
const Dl = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="divide-y divide-[#1f2b45] rounded-lg border border-[#1f2b45]">{rows.map(([a, b]) => <div key={a} className="grid gap-1 px-3 py-2.5 sm:grid-cols-[150px_1fr] sm:gap-3"><dt className="font-semibold text-white">{a}</dt><dd>{b}</dd></div>)}</dl>
const Eq = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg border border-[#1f2b45] bg-[#0b1220] px-3 py-2 font-mono text-[13px] leading-6 text-slate-200">{children}</p>
const B = ({ children }: { children: React.ReactNode }) => <b className="font-semibold text-white">{children}</b>

export default function ReeGuide() {
  const go = (id: string) => document.getElementById(`guide-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  return (
    <div className="text-sm leading-relaxed text-slate-300 md:grid md:grid-cols-[180px_minmax(0,1fr)]">
      <nav aria-label="Guide sections" className="sticky top-0 z-10 flex flex-wrap gap-x-4 gap-y-1 border-b border-[#1f2b45] bg-[#111c33] px-5 py-2.5 text-xs font-semibold md:flex-col md:self-start md:border-b-0 md:px-3 md:py-5 md:text-[13px]">
        {TOC.map(([id, t]) => <button key={id} type="button" onClick={() => go(id)} className="text-left text-[#93D419] hover:underline md:rounded-lg md:px-3 md:py-1.5 md:text-slate-300 md:no-underline md:hover:bg-white/5 md:hover:text-white">{t}</button>)}
      </nav>
      <div className="min-w-0 px-5 pb-10 border-[#1f2b45] md:border-l md:px-7">
        <Sec id="start" title="Quick start">
          <p>The tool sizes one solvent extraction cut between two neighbouring rare earths. It answers three questions: how many stages, how much reflux, and how much reagent.</p>
          <Ol items={[
            <>Choose a <B>Feed</B>. Pick a published ore, or open &ldquo;Edit composition&rdquo; and type your own analysis.</>,
            <>Choose the <B>Cut between</B> two elements. Everything heavier goes to the organic, everything lighter stays in the aqueous.</>,
            <>Choose where the <B>separation factor</B> β comes from: a published set, your own test data, or a value you type in.</>,
            <>Set the <B>purity</B> you need for each product.</>,
            <>Read <B>Stages to install</B>, then try other rows in &ldquo;Fewer stages or less reagent&rdquo;.</>,
          ]} />
          <p>Inputs are saved as you type, so you can close this guide and open it again at any time. To read it beside the tool or on a second screen, open it in a separate window with the arrow next to &ldquo;How to use&rdquo;.</p>
          <Cascade />
        </Sec>

        <Sec id="inputs" title="Inputs">
          <Dl rows={[
            ['Feed', 'Share of each element in % of total rare earth oxide. The sum does not have to be 100; the tool scales it.'],
            ['Cut between', 'Only elements above zero in the feed are offered.'],
            ['β', <>Ratio of the distribution ratios, heavier over lighter. It has to be above 1. It is by far the most sensitive input: at the default feed, β 1.5 needs {BASE.stagesReal} stages and β 1.4 needs {cut({ beta: 1.4 }).stagesReal}.</>],
            ['Product purity', 'Weight % on an oxide basis. For a group, it is the purity of the whole group, not of one element.'],
            ['Reflux', 'Metal returned to the scrub section, as a multiple of the minimum. Start at 1.2 to 1.5.'],
            ['Stage efficiency', 'How closely a real mixer-settler reaches equilibrium. Each section is divided by it and rounded up. Use your pilot value if you have one.'],
            ['Feed to this cut', 'Tonnes of rare earth oxide per year entering this cut, not the whole plant.'],
            ['Feed liquor, loaded organic', 'Rare earth oxide in g/L. They set the flows, not the stage count.'],
            ['Residence time', 'Minutes the organic spends in one mixer and settler together. It sets the organic volume and the metal held in the train.'],
            ['Strip acid', 'Acid used above the three moles per mole of rare earth that stripping needs.'],
          ]} />
        </Sec>

        <Sec id="lab" title="Measuring β in the laboratory">
          <p>You need a separating funnel or a stirred beaker, a pH meter and an ICP analysis. Test both elements <B>together in one solution</B>. Tests on single-element solutions miss the competition between them and usually give the wrong β.</p>
          <LabSketch />
          <H>Before you start</H>
          <Ul items={[
            'Use your real feed liquor if you can. Otherwise prepare a synthetic one with the same rare earth concentration, chloride and element ratio.',
            'Prepare the organic as the plant will use it: same extractant concentration, diluent, modifier and degree of saponification.',
            'Keep the temperature constant, and write it down.',
            'Work in a fume hood with gloves and eye protection. The organic is flammable and the strip acid is corrosive.',
          ]} />
          <H>Procedure for one test</H>
          <Ol items={[
            <>Take a sample of the feed and keep it for analysis. This is the <B>Feed</B> value.</>,
            <>Measure the two volumes and put both phases in the funnel, for example 50 mL of each. Organic volume divided by aqueous volume is <B>O/A</B>.</>,
            <>Mix until equilibrium. Check the time once: run 5, 10 and 20 minutes, and use a time after which the result no longer changes.</>,
            <>Adjust with a little acid or alkali if you want a set pH. Mix again after each addition, and note the added volume if it is more than 1 to 2% of the aqueous.</>,
            <>Let the phases separate fully. Filter the aqueous through phase-separating paper or centrifuge it; fine droplets of organic raise the result.</>,
            <>Measure the pH of the aqueous <B>after</B> contact. This is the equilibrium pH.</>,
            <>Analyse both elements in the aqueous. This is the <B>Aqueous</B> value.</>,
            <>Recommended: strip a measured volume of the organic completely with strong hydrochloric acid, in two contacts, and analyse the liquor. Convert it back to g/L of organic. This is the <B>Organic</B> value.</>,
          ]} />
          <H>How many tests</H>
          <Ul items={[
            'At least three, better five or more, at different equilibrium pH values around the one you plan to run.',
            'Repeat one test in full. The difference between the two shows your real error.',
            'Include one test at the metal loading of the plant. β often falls when the organic is well loaded.',
          ]} />
          <H>Why the organic analysis matters</H>
          <p>Without it, the metal in the organic is feed minus aqueous. When little is extracted, that is a small difference between two large numbers and the error grows quickly. With a 2% assay error, the first example test extracts only about 17% of the Pr and its β is uncertain by ±{f((shakeRel(0)) * 100, 0)}%. The third test, with the organic analysed, is at ±{f(shakeRel(2) * 100, 0)}%.</p>
        </Sec>

        <Sec id="data" title="Entering your tests">
          <Ol items={[
            <>In &ldquo;Separation factor from&rdquo; choose <B>My test data</B>. A table opens at the top.</>,
            <>Fill one row per test. The pH is optional and only used for the charts.</>,
            <>For each element enter the aqueous, and then either the feed or the organic. If you have all three, the organic is used for β and the feed checks the balance.</>,
            <>Set the <B>assay error</B> of your laboratory. 2% is a common figure for ICP-OES on diluted samples.</>,
            <>Untick a test to leave it out. Do this only when you know what went wrong with it.</>,
          ]} />
          <H>Pasting from Excel</H>
          <p>Copy the cells and paste them in the dashed box. Eight columns in this order: pH, O/A, lighter element feed, aqueous, organic, heavier element feed, aqueous, organic. Leave cells empty where you have no value. With six columns, leave out both organic columns. A heading row is ignored and decimal commas are read. Pasting replaces the rows in the table.</p>
          <H>The calculation, by hand</H>
          <p>Test 2 of the example, O/A = {T.oa}:</p>
          {R.ok && <Eq>D(Pr) = ({T.lf} − {T.la}) / {T.oa} / {T.la} = {f(R.dL, 3)}<br />D(Nd) = ({T.hf} − {T.ha}) / {T.oa} / {T.ha} = {f(R.dH, 3)}<br />β = {f(R.dH, 3)} / {f(R.dL, 3)} = {f(R.beta)}</Eq>}
          <p>The tool averages the tests with a geometric mean, which is the right average for a ratio. For the five example tests it gives <B>β = {f(S.mean)}</B>, with single tests from {f(S.lo)} to {f(S.hi)}.</p>
          <H>Reading the two charts</H>
          <Ul items={[
            <><B>β of each test.</B> The points should scatter around the line without a trend. If β falls or rises steadily with pH, use the value at your operating pH instead of the mean: untick the others.</>,
            <><B>Log D against pH.</B> Both elements should give straight, nearly parallel lines. A slope near 3 fits the exchange of three H⁺ per ion. A point far off the line is usually a pH or an assay mistake.</>,
          ]} />
          <p>Press <B>Load Nd/Pr example</B> to see a filled table. The numbers are invented for practice, so do not design with them. If you have already entered Nd/Pr tests, it asks before replacing them.</p>
        </Sec>

        <Sec id="results" title="Reading the results">
          <Dl rows={[
            ['Stages to install', <>Extraction plus scrubbing, after stage efficiency. Default case: {BASE.stagesReal}, from {BASE.stages} theoretical stages. Strip, wash and saponification stages are extra.</>],
            ['Minimum, total reflux', <>The fewest stages possible, with no product drawn off. Default case: {f(BASE.nMin, 1)}. A real circuit always needs more.</>],
            ['Loaded and stripped', <>Tonnes of rare earth oxide the organic picks up for each tonne fed. At {f(BASE.loadT)} t/t, most of the metal goes round as reflux. Reagent use follows this number.</>],
            ['Recovery', 'Share of each group that ends in its own product. It follows from the two purities and cannot be set separately.'],
            ['Chart along the train', 'Purity in both phases from the loaded organic, on the left, to the raffinate. Long flat parts mean many stages for little gain, often close to the purity limits.'],
            ['Reagents', 'Three moles of alkali and of acid per mole loaded. Alkali and acid are 100% product; divide by the strength you buy.'],
            ['Held in organic', 'Metal you have to buy or produce before the first product leaves. It also shows why the train reacts slowly.'],
            ['If β turns out different', 'Look here before you trust the stage count. If 5% on β changes the design, measure β better.'],
            ['Every cut in this feed', 'Compares how hard the cuts are. Each one is sized on the whole feed, so do not add the stages up to get a plant.'],
          ]} />
        </Sec>

        <Sec id="decide" title="Choosing a design">
          <H>Worked example</H>
          <p>Default NdPr feed, 99.5% purity on both sides, reflux 1.3, efficiency 90%, and the example tests as the source of β:</p>
          <Ul items={[
            <>At the mean β of {f(S.mean)}: <B>{MEAN.stagesReal} stages</B>, {f(MEAN.loadT)} t loaded per t fed.</>,
            <>At the lowest test, {f(S.lo)}: {LO.stagesReal} stages. At the highest, {f(S.hi)}: {HI.stagesReal} stages.</>,
            <>A careful design installs for the lower end, here {LO.stagesReal}, and uses the spare stages for less reflux when β turns out better.</>,
          ]} />
          <H>Stages against reagent</H>
          <p>With β 1.5, going from reflux 1.3 to 2 cuts the train from {BASE.stagesReal} to {cut({ reflux: 2 }).stagesReal} stages, but the organic carries {f(cut({ reflux: 2 }).loadT)} instead of {f(BASE.loadT)} t/t, and acid and alkali rise by the same ratio. Stages are paid once; reagent is paid every year. That usually favours a reflux of 1.2 to 1.5.</p>
          <H>Purity</H>
          <p>Ask for what the customer pays for. From 99.5% to 99.9% on both sides, the default case grows from {BASE.stagesReal} to {cut({ p: 99.9 }).stagesReal} stages.</p>
        </Sec>

        <Sec id="messages" title="Messages and what to do">
          <Dl rows={[
            ['No published value in this set', 'We only list factors with a source we could check. Type your own β or use test data.'],
            ['The separation factor must be above 1', 'The two elements may be swapped in your data, or this extractant reverses their order.'],
            ['The feed already holds …', 'The feed is already purer than the product you ask for on that side. Raise that purity. This is common when a group is very small in the feed.'],
            ['More than 1000 theoretical stages', 'β is too close to 1 or the reflux too close to its minimum.'],
            ['Nothing was extracted', 'The aqueous result is not below the feed. Check for swapped cells, evaporation or a dilution factor.'],
            ['Feed and products differ by more than 5%', 'Metal is missing or appearing. Check dilution factors, incomplete stripping, volume change and droplets carried over.'],
          ]} />
        </Sec>

        <Sec id="limits" title="What the tool does not do">
          <Ul items={[
            'It uses one constant β for the whole train. In reality β changes with acidity and loading from stage to stage.',
            'It treats the feed as two groups. It does not show where a middle element builds up inside the train.',
            'It does not calculate pH profiles, third phase, crud, entrainment or organic losses.',
            'It assumes no credit for organic loaded in one circuit and reused in the next, which many plants do to save reagent.',
          ]} />
          <p>Use it to compare options and to plan tests. Before you build, confirm the stage count and β in a continuous counter-current pilot on your own liquor.</p>
        </Sec>
      </div>
    </div>
  )
}

const shakeRel = (i: number) => { const r = shake(EXAMPLE_SHAKES[i], 'Pr', 'Nd', 2); return r.ok ? r.rel : 0 }

const LBL = '#94a3b8'
const Tx = ({ x, y, children, c = LBL, a = 'middle', b = false }: { x: number; y: number; children: React.ReactNode; c?: string; a?: 'start' | 'middle' | 'end'; b?: boolean }) => <text x={x} y={y} fontSize="13" fill={c} textAnchor={a} fontWeight={b ? 700 : 400}>{children}</text>

/** Where the two products and the reflux leave the train. */
function Cascade() {
  return (
    <svg viewBox="0 0 520 190" role="img" aria-label="Scrub section and extraction section: organic flows left, aqueous flows right, the feed enters between them" className="w-full rounded-lg border border-[#1f2b45] bg-[#0b1220]">
      <rect x="110" y="70" width="130" height="50" rx="6" fill="#111c33" stroke="#38bdf8" strokeWidth="1.5" /><Tx x={175} y={100} c="#e2e8f0" b>Scrubbing</Tx>
      <rect x="290" y="70" width="130" height="50" rx="6" fill="#111c33" stroke="#93D419" strokeWidth="1.5" /><Tx x={355} y={100} c="#e2e8f0" b>Extraction</Tx>
      <g stroke="#fbbf24" strokeWidth="2" fill="none"><path d="M500 84H422M290 84H242M110 84H24" /><path d="M430 79L422 84L430 89M250 79L242 84L250 89M32 79L24 84L32 89" /></g>
      <g stroke="#38bdf8" strokeWidth="2" fill="none"><path d="M24 108H108M240 108H288M420 108H498M265 36V108" /><path d="M100 103L108 108L100 113M280 103L288 108L280 113M490 103L498 108L490 113" /></g>
      <Tx x={265} y={26} c="#e2e8f0" b>Feed</Tx><Tx x={20} y={62} a="start">Heavy product</Tx><Tx x={20} y={130} a="start">Reflux</Tx><Tx x={502} y={62} a="end">Barren organic</Tx><Tx x={502} y={130} a="end">Light product</Tx>
      <path d="M150 166h22" stroke="#fbbf24" strokeWidth="2" /><Tx x={178} y={170} a="start">Organic</Tx><path d="M290 166h22" stroke="#38bdf8" strokeWidth="2" /><Tx x={318} y={170} a="start">Aqueous</Tx>
    </svg>
  )
}

/** The three samples that are analysed. */
function LabSketch() {
  const Flask = ({ x, two }: { x: number; two?: boolean }) => <g><path d={`M${x - 26} 44h52v64l-22 26v14h-8v-14l-22-26z`} fill="#111c33" stroke={LBL} strokeWidth="1.5" />{two ? <><rect x={x - 25} y="60" width="50" height="24" fill="#fbbf24" fillOpacity=".75" /><path d={`M${x - 25} 84h50v24l-22 26h-6l-22-26z`} fill="#38bdf8" fillOpacity=".7" /></> : <path d={`M${x - 25} 84h50v24l-22 26h-6l-22-26z`} fill="#38bdf8" fillOpacity=".7" />}</g>
  const Arrow = ({ x }: { x: number }) => <path d={`M${x} 92h34m-8 -5l8 5l-8 5`} stroke={LBL} strokeWidth="1.5" fill="none" />
  return (
    <svg viewBox="0 0 520 200" role="img" aria-label="Lab test: sample the feed, contact it with organic, let it settle, then analyse aqueous and organic" className="w-full rounded-lg border border-[#1f2b45] bg-[#0b1220]">
      <Tx x={70} y={28} c="#e2e8f0" b>1. Feed</Tx><Flask x={70} /><Tx x={70} y={176}>Analyse: Feed</Tx>
      <Arrow x={118} />
      <Tx x={210} y={28} c="#e2e8f0" b>2. Mix and settle</Tx><Flask x={210} two /><Tx x={210} y={176}>Note O/A and pH</Tx>
      <Arrow x={262} />
      <Tx x={410} y={28} c="#e2e8f0" b>3. Analyse both phases</Tx>
      <rect x="330" y="52" width="160" height="38" rx="6" fill="#111c33" stroke="#fbbf24" strokeWidth="1.5" /><Tx x={410} y={76} c="#e2e8f0">Strip, then Organic</Tx>
      <rect x="330" y="104" width="160" height="38" rx="6" fill="#111c33" stroke="#38bdf8" strokeWidth="1.5" /><Tx x={410} y={128} c="#e2e8f0">Aqueous</Tx>
      <Tx x={410} y={176}>β = D heavier / D lighter</Tx>
    </svg>
  )
}
