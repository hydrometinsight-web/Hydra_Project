'use client'

import { B, Dl, Eq, Guide, Ol, Sec, Ul } from './GuideParts'

const TOC = [['start', 'Quick start'], ['classes', 'The five classes'], ['capital', 'Capital'], ['opex', 'Operating cost'], ['cash', 'Cash flow'], ['risk', 'How sure is it?'], ['ready', 'What is ready?'], ['bank', 'What a bank wants']]

export default function EconomicsGuide() {
  return (
    <Guide toc={TOC}>
      <Sec id="start" title="Quick start">
        <Ol items={[<>Pick the <B>class</B> you are working towards. Early ideas start at Class 5.</>, <>Enter the <B>production</B>, the products and their prices.</>, <>Work out the <B>capital</B>: scale a known plant, or list the equipment.</>, <>Enter the <B>operating cost</B>, tax and discount rate.</>, <>Set <B>What is ready?</B> honestly. The tool then says which class your information supports and what the next one needs.</>]} />
      </Sec>
      <Sec id="classes" title="The five classes">
        <Dl rows={[
          ['Class 5', 'Scoping study. Scaled from another plant. Accuracy from −50 to −20% on the low side, and +30 to +100% on the high side.'],
          ['Class 4', 'Pre-feasibility study. Sized equipment with factors. −30 to −15%, +20 to +50%.'],
          ['Class 3', 'Feasibility study, the level that banks look at. Quoted equipment and quantities. −20 to −10%, +10 to +30%.'],
          ['Class 2', 'Control estimate, after approval. Firm prices. −15 to −5%, +5 to +20%.'],
          ['Class 1', 'Definitive estimate, to check bids and changes. −10 to −3%, +3 to +15%.'],
        ]} />
        <p>The ranges are those of AACE International for mining and process plants. They hold after contingency, and new technology or a remote site can be worse. The share of the design that is defined sets the class. Exact arithmetic does not.</p>
      </Sec>
      <Sec id="capital" title="Capital">
        <Eq>cost = known cost · (size / known size)^exponent · index now / index then · location</Eq>
        <p>From Class 4 on, list the equipment with its price and say where each price comes from. Installation, piping, buildings and the indirect costs start as a percentage of the equipment. Replace them with <B>own figures</B> as quantities and quotes come in: that is what takes the estimate to Class 3 and beyond.</p>
        <p><B>Contingency</B> covers what is known to be missing within the scope. It is expected to be spent. It does not cover a change of scope, inflation or a delay.</p>
      </Sec>
      <Sec id="opex" title="Operating cost">
        <Ul items={['Enter reagents and power per tonne of feed. Take the use from your mass balance.', 'Maintenance is a share of the direct capital each year; 2 to 5% is common.', 'A recycler that is paid to take its feed enters a negative feed price.', 'Labour, maintenance and administration stay the same in years with low output.']} />
      </Sec>
      <Sec id="cash" title="Cash flow">
        <Ul items={['Constant money: no inflation, no loans, no interest.', 'The first year is not discounted; each later year is, by one year more.', 'Capital is spread evenly over the building years and written off in a straight line from the first output.', 'Losses are carried forward and lower later tax.', 'Working capital grows with output and comes back in the last year. Closure is paid in the last year.', 'Payback counts from the first year of output.']} />
      </Sec>
      <Sec id="risk" title="How sure is it?">
        <p><B>What moves the result</B> changes one input at a time. <B>How sure is it?</B> moves all inputs together, thousands of times. Capital and operating cost move by the accuracy of the class; price and output move by what you enter. The result shows P10, P50 and P90: one case in ten is below P10, and one in ten is above P90.</p>
        <p>The inputs move independently. In reality metal prices often move together with reagent and feed prices, so read the chance as a comparison between options.</p>
      </Sec>
      <Sec id="ready" title="What is ready?">
        <p>Each line is a piece of information that estimates rest on. The class your data supports is the best one for which nothing is missing: the documents, the share of quoted equipment, and own figures in place of factors.</p>
      </Sec>
      <Sec id="bank" title="What a bank wants">
        <Ul items={['Reserves for a mine, or signed supply for a recycler.', 'Pilot tests on representative material, with the product accepted by a buyer.', 'Quoted equipment, a contract strategy and a schedule.', 'Permits and an environmental and social impact assessment.', 'Sales contracts, and a cash flow that still pays the debt in a bad case.', 'An independent engineer who checks all of it.']} />
        <p>The tool helps to prepare and compare. It does not make a study bankable by itself, and it does not give investment advice.</p>
      </Sec>
    </Guide>
  )
}
