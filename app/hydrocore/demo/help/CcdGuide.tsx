'use client'

import { B, Dl, Eq, Guide, Ol, Sec, Ul } from './GuideParts'

const TOC = [['start', 'Quick start'], ['circuit', 'The circuit'], ['inputs', 'Inputs'], ['choose', 'Thickeners or wash?'], ['size', 'Size and cost'], ['limits', 'Limits']]

export default function CcdGuide() {
  return (
    <Guide toc={TOC}>
      <Sec id="start" title="Quick start">
        <Ol items={[<>Choose an <B>example</B>, or enter the leach slurry: solids, % solids and the metal in its liquor.</>, <>Set the <B>number of thickeners</B>, their underflow solids and the <B>wash ratio</B>.</>, <>Set the <B>target recovery</B>. The tool shows how many thickeners or how much wash reach it. Select <B>Use</B> to take the value over.</>, <>Compare the yearly totals to see how many thickeners pay for themselves.</>]} />
      </Sec>
      <Sec id="circuit" title="The circuit">
        <p>Leach slurry enters CCD 1. The solids move to the right as underflow, and the wash enters the last thickener and moves to the left as overflow. So the cleanest wash meets the cleanest solids. The overflow of CCD 1 is the PLS.</p>
        <p>The colour of the liquor fades as the metal is washed out. With more than seven thickeners the drawing shows the first three and the last two; the table shows all.</p>
      </Sec>
      <Sec id="inputs" title="Inputs">
        <Dl rows={[
          ['Underflow solids', 'The denser the underflow, the less liquor and metal go on to the next thickener. This is often the strongest lever.'],
          ['Last one', 'The last underflow can be thicker, for example before a filter or the tailings pump. 0 uses the same value as the others.'],
          ['Wash ratio', 'm³ of wash per m³ of liquor in the last underflow. Below 1, extra thickeners help little.'],
          ['Mixing efficiency', 'Share of the underflow liquor that really mixes with the overflow. The rest passes on unwashed. Take it from plant or pilot data.'],
          ['Metal in the wash', 'Raffinate used as wash brings metal and acid with it. The residue liquor cannot fall below it.'],
          ['Other species', 'Acid, iron or other metals in the same liquor. They are washed like the metal, and the last table shows what goes to the tailings.'],
        ]} />
      </Sec>
      <Sec id="choose" title="Thickeners or wash?">
        <p>Both lower the soluble loss, but they cost different things. A thickener costs capital, power and flocculant. Wash dilutes the PLS and makes every later step larger. With perfect mixing, equal flows and clean wash the loss is</p>
        <Eq>loss = (R − 1) / (R^(N+1) − 1)</Eq>
        <p>with R the wash ratio and N the number of thickeners.</p>
      </Sec>
      <Sec id="size" title="Size and cost">
        <p>The area is the larger of two: solids over the <B>solids loading</B>, and overflow over the <B>maximum rise rate</B>. Both come from settling tests. The totals add the value of the lost metal and the yearly cost you enter for one thickener; ★ marks the lowest.</p>
      </Sec>
      <Sec id="limits" title="Limits">
        <Ul items={['Steady state, one liquor SG and clear overflow.', 'No leaching, precipitation or adsorption in the thickeners. A wash with a high pH can precipitate iron, aluminium or the metal itself.', 'Diameters are for a first estimate and do not include the effect of flocculant or feed dilution.']} />
      </Sec>
    </Guide>
  )
}
