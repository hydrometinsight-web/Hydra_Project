'use client'

// Guides of the pH, neutralisation and precipitation tools, which share one chemistry.
import { B, Dl, Eq, Guide, Ol, Sec, Ul } from './GuideParts'

const Model = () => (
  <>
    <p>The three pH tools share one calculation. It finds the pH, the forms of every metal and the solids together, so that all metals, the sulfate or chloride, the sulfide and the acid balance.</p>
    <Ul items={[
      <><B>Constants</B>: MINTEQA2 version 4 of the US EPA, in the file that the USGS distributes with PHREEQC. Three heats of reaction that it lacks (Fe(OH)₂, Co(OH)₂, Cr(OH)₃) come from standard heats of formation or are estimates.</>,
      <><B>Strong liquors</B>: activity coefficients by Davies, held constant above an ionic strength of 0.5. Expect about ±0.3 pH.</>,
      <><B>Temperature</B>: constants move with their heat of reaction. Above about 60 °C read the result as a direction, not a figure.</>,
      <><B>Checked</B> against PHREEQC for sulfate, 60 °C and sulfide liquors: the metal left in solution agrees within 5 points of removal.</>,
    ]} />
    <p>Not included: oxidation by air, carbonates, ammonia, basic salts such as brochantite, jarosite, and iron polymers. In chloride near pH 3, iron can stay in solution somewhat longer than shown.</p>
  </>
)
const Liq = () => (
  <Dl rows={[
    ['Free acid', 'The acid beyond what the metal salts hold, as from a titration with oxalate or a similar mask for the metals. A plain titration also counts iron and aluminium.'],
    ['I know the pH', 'The tool finds the free acid that goes with it. Below about pH 1 a small error in pH is a large one in acid, so prefer a titration there.'],
    ['Metals', 'Total dissolved, g/L. Choose Fe³⁺ or Fe²⁺: they behave very differently.'],
    ['Sodium, as salt', 'Na₂SO₄ or NaCl already in the liquor, for example from recycled water. It changes the sulfate and the ionic strength.'],
  ]} />
)

export function PhGuide() {
  return (
    <Guide toc={[['start', 'Quick start'], ['liquor', 'The liquor'], ['read', 'Read the results'], ['model', 'How it is worked out']]}>
      <Sec id="start" title="Quick start">
        <Ol items={[<>Pick an <B>example</B> or enter the metals of your liquor.</>, <>Enter the <B>free acid</B> to get the pH, or switch to <B>I know the pH</B> to get the free acid.</>, <>Choose a metal in <B>What form is it in?</B> and move the slider to see how it changes with pH.</>]} />
      </Sec>
      <Sec id="liquor" title="The liquor"><Liq /></Sec>
      <Sec id="read" title="Read the results">
        <Ul items={[<><B>Sulfate held as HSO₄⁻</B> is acid in reserve. That is why the pH of a sulfate liquor hardly moves while acid is still used up.</>, <><B>Forms</B> explain extraction and precipitation. An SX reagent that exchanges cations takes the free ion; strong sulfate or chloride complexes hold a metal back.</>, 'A warning appears when the liquor should already be precipitating. Then the pH, the free acid or an assay is probably off.']} />
      </Sec>
      <Sec id="model" title="How it is worked out"><Eq>pH = −log₁₀ a(H⁺)</Eq><Model /></Sec>
    </Guide>
  )
}

export function NeutGuide() {
  return (
    <Guide toc={[['start', 'Quick start'], ['liquor', 'The liquor'], ['alkali', 'Choose an alkali'], ['read', 'Read the results'], ['model', 'How it is worked out']]}>
      <Sec id="start" title="Quick start">
        <Ol items={[<>Enter the <B>free acid</B>, the <B>metals</B> and the flow.</>, <>Choose the <B>reagent</B>, its purity and its utilisation.</>, <>Set the pH you want with <B>Take the liquor to</B>.</>, <>Read the reagent, the gypsum and the solids, and compare the other reagents below.</>]} />
        <p>For which metal leaves at which pH, use the <B>Precipitation</B> tool.</p>
      </Sec>
      <Sec id="liquor" title="The liquor"><Liq /></Sec>
      <Sec id="alkali" title="Choose an alkali">
        <Dl rows={[
          ['Limestone', 'Cheapest. Stops near pH 6, makes gypsum and CO₂, and foams.'],
          ['Lime', 'Goes to high pH. Local excess of lime takes nickel and cobalt down with the iron.'],
          ['Magnesia', 'No gypsum, a gentle end near pH 9 and a dense hydroxide. Magnesium stays in the liquor.'],
          ['Caustic, soda ash', 'No gypsum. Sodium builds up in the circuit and has to leave as a salt or a bleed.'],
          ['Utilisation', 'The share that reacts before the tank overflows. It depends on grind, time and coating by gypsum. 80 to 95% is common for limestone.'],
        ]} />
      </Sec>
      <Sec id="read" title="Read the results">
        <Ul items={[<><B>Titration curve</B>: each flat part is a metal that precipitates and takes up alkali.</>, <><B>Where the alkali goes</B> shows whether you pay for free acid or for iron and aluminium.</>, <><B>Dry solids</B> hold gypsum, hydroxides and reagent that did not react.</>, <>Gypsum is somewhat less than by stoichiometry, because some calcium stays dissolved. That liquor is saturated and can scale.</>]} />
        <Eq>H₂SO₄ + CaCO₃ + H₂O → CaSO₄·2H₂O + CO₂</Eq>
      </Sec>
      <Sec id="model" title="How it is worked out"><Model /></Sec>
    </Guide>
  )
}

export function PrecipGuide() {
  return (
    <Guide toc={[['start', 'Quick start'], ['ph', 'Choose the pH'], ['sulfide', 'Use sulfide'], ['block', 'Into the mass balance'], ['real', 'What real tanks add'], ['model', 'How it is worked out']]}>
      <Sec id="start" title="Quick start">
        <Ol items={[<>Enter the liquor, or start from an <B>example</B>.</>, <>Mark each metal as <B>Remove</B> or <B>Keep</B>.</>, <>The green band is the pH where both goals are met. Press <B>Use pH</B>, or drag the line in the chart.</>, <>Read what stays in solution, the solids and the reagent.</>]} />
      </Sec>
      <Sec id="ph" title="Choose the pH">
        <p>Each line is one metal: 0% is all in solution, 100% is all out. A steep line means that 0.3 pH decides, so control the pH there.</p>
        <Ul items={['When there is no band, no single pH does the job. Use two steps, sulfide for copper and zinc, or solvent extraction.', 'Aluminium, chromium and zinc dissolve again at high pH.', <><B>Aged solids</B> are goethite, gibbsite and oxides. They form hot and slowly, and leave less metal in solution.</>]} />
      </Sec>
      <Sec id="sulfide" title="Use sulfide">
        <p>Switch to <B>Sulfide</B> to take copper, cadmium or zinc out of an acid liquor. The horizontal axis is the dose against the exact need of the metals you marked as Remove.</p>
        <Ul items={['Copper and cadmium leave at pH 1 to 2 and nickel stays. Zinc needs a higher pH.', 'Iron(III) uses sulfide before copper does. The tool shows how much; add it or reduce the iron first.', <><B>Hydrogen sulfide is deadly.</B> Every acid liquor with sulfide gives it off. Closed tanks, gas scrubbing and gas detection are part of the design.</>]} />
      </Sec>
      <Sec id="block" title="Into the mass balance">
        <p>In a flowsheet, open the settings of a precipitation tank and press <B>Work out from pH</B>. It takes the liquor that enters the tank, so nothing has to be typed again, and sets the % precipitated, the solids formed and the acid. The figures stay as they are when the feed changes later: press it again.</p>
      </Sec>
      <Sec id="real" title="What real tanks add">
        <Ul items={['Nickel, cobalt and zinc also stick to fresh iron and aluminium hydroxide. Losses of a few percent are common even when equilibrium says none, and rise with pH and with a local excess of alkali.', 'Mn²⁺ and Fe²⁺ leave at a much lower pH when air, SO₂/O₂ or another oxidant is used.', 'Liquor held in the cake is a loss too. The mass balance follows it through the filter and its wash.']} />
        <p>Use the tool to choose the pH range for the tests, not to replace them.</p>
      </Sec>
      <Sec id="model" title="How it is worked out"><Model /></Sec>
    </Guide>
  )
}
