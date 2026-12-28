'use client'

import { B, Dl, Eq, Guide, Ol, Sec, Ul } from './GuideParts'

const TOC = [['start', 'Quick start'], ['inputs', 'Inputs'], ['react', 'Will it react?'], ['rate', 'How fast?'], ['powder', 'Powder use'], ['lab', 'Use lab data'], ['limits', 'Limits and safety']]

export default function CementationGuide() {
  return (
    <Guide toc={TOC}>
      <Sec id="start" title="Quick start">
        <p>In cementation a less noble metal powder dissolves and pushes a more noble metal out of the solution. The tool answers three questions: does it react, how long does it take, and how much powder does it use.</p>
        <Ol items={[<>Choose an <B>example</B> close to your case, or pick the solution, the metal and its concentration.</>, <>Add the <B>other metals</B> in the solution. Those above the powder in the series cement too and use powder.</>, <>Choose the <B>cementing metal</B>, its dose and its particle size.</>, <>Set the tanks and the time, and compare with <B>Time for</B> your wanted recovery.</>, <>Read the warnings under the results before you use a number.</>]} />
      </Sec>
      <Sec id="inputs" title="Inputs">
        <Dl rows={[
          ['Solution', 'Sulfate or nitrate uses simple ions. Chloride uses the chloro complexes of Ag, Au, Pd and Pt. Cyanide covers gold and silver on zinc.'],
          ['Powder dose', 'Powder fed over the exact need of the metal you recover. 1.5 means 50% more. Other metals and side reactions take their part of it.'],
          ['Particle size', 'Finer powder has more surface per kilogram: half the size gives twice the surface, and a faster transfer to it.'],
          ['Total time', 'Volume of all tanks over the flow. The tanks have equal size.'],
          ['Free acid that dissolves powder', 'How much of the acid makes hydrogen with the powder. It depends on the metal, its purity and the pH, so it is an assumption until you measure it.'],
          ['Rate factor', '1 is a smooth sphere that settles in still water. Stirred tanks are usually faster; 1.5 is the starting value.'],
        ]} />
      </Sec>
      <Sec id="react" title="Will it react?">
        <p>Each couple has a potential in your solution. A metal cements when its potential is above that of the powder.</p>
        <Eq>E = E° + (RT / nF) · ln [ion]</Eq>
        <p>In chloride and cyanide the free ligand counts too: more of it holds the metal in solution and lowers its potential. <B>Left at equilibrium</B> is the concentration where both potentials meet. For most pairs it is far below what can be measured, so time sets the recovery. For close pairs, such as cadmium on iron, equilibrium sets it.</p>
      </Sec>
      <Sec id="rate" title="How fast?">
        <p>The reaction at the surface is usually quick, so the rate is set by how fast the ions reach the powder.</p>
        <Eq>batch: C / C₀ = exp(−k · a · t)</Eq>
        <Eq>N equal tanks: C / C₀ = (1 + k · a · t / N)^−N</Eq>
        <p><B>a</B> is the surface of the powder per m³ of solution. <B>k</B> comes from the diffusion of the ion and the settling of the powder. More tanks need less time for the same recovery, because the first tanks work at a high concentration.</p>
      </Sec>
      <Sec id="powder" title="Powder use">
        <Ul items={['Every metal that cements, by its charge and molar mass.', 'Fe³⁺, which is reduced to Fe²⁺.', 'Dissolved oxygen, 4 electrons per molecule.', 'The share of the free acid that you set.']} />
        <p>What is left goes out with the cement and lowers its grade. When there is not enough powder, the most noble metals are taken first.</p>
      </Sec>
      <Sec id="lab" title="Use lab data">
        <p>Run a batch test with a known powder dose and size, and plot ln(C₀/C) against time. The slope is k·a. Divide it by the powder surface shown in the tool for that dose and size, and enter it as <B>Measured k</B>. The rate factor and the correlation are then not used. The value holds for the temperature of the test.</p>
      </Sec>
      <Sec id="limits" title="Limits and safety">
        <Ul items={['Concentrations are used for activities, and standard potentials at 25 °C at every temperature.', 'The powder surface stays constant. Rough deposits can raise it; dense deposits, oxide or hydroxide can block it.', 'Nickel and cobalt are limited by the surface reaction and are far slower than shown.', 'Copper(I) chloride complexes, alloys and re-dissolution are not included.', <>Hydrogen can form. With arsenic or antimony in solution, very toxic <B>arsine or stibine</B> can form as well: ventilate and monitor the gas.</>]} />
      </Sec>
    </Guide>
  )
}
