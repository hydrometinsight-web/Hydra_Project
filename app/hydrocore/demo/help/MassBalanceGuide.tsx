'use client'

import { B, Dl, Eq, Guide, H, Ol, Sec, Ul } from './GuideParts'
import EquipmentGuide from './EquipmentGuide'
import { acidPerKg } from '@/lib/hydrocore/unitPars'
import { DENS } from '@/lib/hydrocore/balance'

// Factors come from the tool itself, so the text agrees with the figures it gives.
const f = (m: string) => acidPerKg(m, 'H2SO4').toFixed(2)
const TOC = [['start', 'Quick start'], ['equipment', 'Equipment and examples'], ['feeds', 'Feeds'], ['settings', 'Unit settings'], ['reactions', 'Reactions and acid'], ['sx', 'Solvent extraction circuits'], ['dosing', 'Acid and alkali dosing'], ['sheets', 'Sheets for a large plant'], ['ions', 'Ions: sulfate, chloride'], ['loops', 'Recycles and closed loops'], ['heat', 'Temperature and heat'], ['energy', 'Steam, power and acid'], ['results', 'Results'], ['reports', 'Reports'], ['old', 'Older flowsheets'], ['messages', 'Messages'], ['keys', 'Shortcuts'], ['limits', 'Limits']]

export default function MassBalanceGuide() {
  return (
    <Guide toc={TOC}>
      <Sec id="start" title="Quick start">
        <p>The tool follows liquids, solids, gas and every component through a flowsheet, at steady state. It recalculates as you type.</p>
        <Ol items={[
          <>Start from a ready flowsheet or a blank one.</>,
          <>Click equipment in the list on the left to place it. Drag from an outlet dot to the next unit to connect them.</>,
          <>Right-click a <B>feed</B>, enter its flow, and add the metals, reagents and ions it brings. The balance follows each one from there.</>,
          <>Right-click each <B>unit</B> and enter what you know: extraction, % solids, cake moisture. Orange values are starting values that nobody has confirmed yet.</>,
          <>The panel with inputs is a column on the right. Drag its title to let it float; drop it at the right edge to dock it again.</>,
          <>Read the stream table at the bottom. The top bar says whether the balance closes.</>,
        ]} />
      </Sec>

      <Sec id="equipment" title="Equipment and examples">
        <p>Search any piece of equipment to see what it does, how to connect it, and a small flowsheet that is ready to run. In the flowsheet, the <B>?</B> beside each item in the list opens the same page in its own tab.</p>
        <EquipmentGuide compact />
      </Sec>

      <Sec id="feeds" title="Feeds">
        <p>Metals, reagents and ions are added in the feed that brings them, with <B>Add metal, reagent or ion</B>. What one feed has added is offered in the others. The × takes it out of the feed; when no other feed or tank has it, it leaves the flowsheet too.</p>
        <Dl rows={[
          ['Reagent', 'The block "Reagent addition" has buttons for usual strengths, such as H2SO4 98% or HCl 37%. You then only enter the flow.'],
          ['Liquid', 'Volume flow, and g/L of each component. Choose Organic for the organic phase of solvent extraction: the balance keeps it apart from the aqueous.'],
          ['Dry solids', 'Tonnes per hour of dry solids, and the grade of each component in % of the solids. A slurry has both a liquid flow and solids.'],
          ['Gas or steam', 'Use the block "Gas / steam feed": kg/h of dry gas and of steam, and the components it carries.'],
          ['Dissolved mass', 'A component added as kg/h without volume. Useful when only the dissolved amount is known.'],
          ['Temperature', '25 °C until you set it.'],
        ]} />
      </Sec>

      <Sec id="settings" title="Unit settings">
        <p>Each unit asks for the figures its duty depends on. An empty box uses the grey starting value.</p>
        <Dl rows={[
          ['Leach', 'Extraction of each metal from the solids, acid used by gangue, and other solids that dissolve. In a heap or vat the leached ore stays, and is counted there.'],
          ['Thickener, clarifier', '% solids of the underflow. The rest of the liquor overflows.'],
          ['CCD', 'Number of thickeners and mixing efficiency. A stream without solids is the wash, and runs against the solids.'],
          ['Filter, centrifuge', 'Moisture of the cake, and the share of mother liquor the wash displaces. A stream without solids is the wash. With two washes, the strongest liquor is used first and the cleanest last.'],
          ['Cementation', 'What is deposited, and which metal powder does the work. The powder enters as solids and dissolves by its charge; free acid can use up more of it and make hydrogen. Connect only the precipitate outlet to pass everything on as one slurry, for tanks in series.'],
          ['Solvent extraction', 'Stages in the block, and the share of each metal that moves in one stage. The top of the panel shows O/A, the metal on the organic, the acid left, and the overall share.'],
          ['Precipitation', 'Share of each metal precipitated, and kg of dry solids formed per kg of metal, for example 1.58 for Ni(OH)2.'],
          ['Crystalliser', 'Share crystallised, and kg of crystals per kg of metal: NiSO4·6H2O 4.48, CuSO4·5H2O 3.93, Li2CO3 5.32.'],
          ['Electrowinning', 'Share of each metal plated in one pass, and the power in kWh per tonne.'],
          ['Concentrators', 'Mass pull and the recovery of each metal.'],
          ['Evaporator', 'Share of the water evaporated.'],
          ['Membranes', 'Water to the permeate and the rejection of each component.'],
        ]} />
        <p><B>Accept them</B> confirms the starting values of a unit as your own. In extraction, stripping, CCD, leach and electrowinning units, <B>Take over a saved calculation</B> fills the settings from the other HydroCore tools.</p>
      </Sec>

      <Sec id="reactions" title="Reactions and acid">
        <p>When an acid is one of the components, the tool works out how much is used and formed, from the charge of each metal.</p>
        <p>In a leach you can also give the share of a metal that <B>dissolves with hydrogen</B>, such as Al or Zn, and the share of a reagent that is <B>used up</B>, such as H2O2. The hydrogen is shown with the results of the unit, in Nm³/h. It is not one of the streams, so plan its ventilation yourself.</p>
        <Eq>Cu {f('Cu')} · Ni {f('Ni')} · Co {f('Co')} · Zn {f('Zn')} · Fe(III) {f('Fe')} · Al {f('Al')} kg H2SO4 per kg metal</Eq>
        <Ul items={[
          <><B>Leaching</B> uses it, plus what the gangue takes.</>,
          <><B>Extraction</B> with a cation exchanger gives it back to the raffinate, and <B>stripping</B> uses it. Set <B>Acid exchange</B> to 0% for a solvating extractant.</>,
          <><B>Electrowinning</B> forms it at the anode.</>,
          <>For another valence write it in the name of the component, such as Fe2+. A component that is not an element, such as an oxide, uses no acid.</>,
          <>For a sulfide, or a leach with an oxidant, change <B>Acid exchange</B> to match your chemistry.</>,
        ]} />
      </Sec>

      <Sec id="sx" title="Solvent extraction circuits">
        <Ul items={[
          <><B>Add a whole SX circuit</B>, under Solvent extraction in the equipment list, places extraction, scrub, strip and the organic tank already connected. It can start from a new feed or from a stream you have.</>,
          'One block can hold several counter-current stages. 3 stages that each take 60% take 1 − 0.4³ = 93.6% together. Use separate blocks when a stream enters between stages.',
          'An acidic extractant gives off acid for every metal it loads. When the raffinate gets too acid the tool says so: feed an alkali into the extraction, as saponification does.',
          'Organic holds at most: the loading above which you get a warning. Take it from the extractant supplier or an isotherm; the SX staging tool works with isotherms.',
          'Entrainment is off until you enter it. Organic that leaves with the raffinate is replaced by the organic tank, and a coalescer brings part of it back.',
        ]} />
        <p>The % of each stage is what you enter; it does not follow pH or loading by itself.</p>
      </Sec>

      <Sec id="dosing" title="Acid and alkali dosing">
        <Ul items={[
          <>Right-click an acid or alkali feed and go to <B>Find the flow for me</B>. Enter the free acid you want and the stream to look at, then <B>Set the flow</B>.</>,
          'The target stays with the feed. When you change an extraction or a flow later, Checks tells you that it is off.',
          <><B>Adjust all</B>, in Checks, sets all feeds with a target together, because one often changes the liquor of the next.</>,
          'The target is free acid in g/L, not pH. In sulfuric acid 0.05 g/L is roughly pH 3.',
        ]} />
      </Sec>

      <Sec id="sheets" title="Sheets for a large plant">
        <Ul items={[
          <><B>+ Sheet</B>, under the drawing, adds a sheet, as in a spreadsheet. Double-click a tab to rename it, drag it to reorder, right-click it for more.</>,
          'To move equipment: hold Shift and drag a frame around it, then right-click one of the units and pick a sheet. Its streams stay connected.',
          'A stream that goes to another sheet ends in a dashed tag with the name of that sheet. Click the tag to go there.',
          <><B>Whole plant</B> still shows everything on one canvas. Each sheet has its own layout, so moving a unit on a sheet does not change the whole plant.</>,
          <><B>Overview</B> shows the sheets as blocks, with what enters and leaves the plant at each.</>,
          'The balance always covers the whole plant. The stream table and the checks can be limited to the open sheet.',
          'Make PFD gives a drawing with a sheet for each, joined by off-page connectors. The PDF report shows them all.',
        ]} />
        <p>Removing a sheet never deletes equipment; it goes to the sheet before it.</p>
      </Sec>

      <Sec id="ions" title="Ions: sulfate, chloride">
        <p>Add SO4, Cl or another ion in a feed when you want to follow it. Without them the balance works as before.</p>
        <Ul items={[
          <><B>SO4</B> and <B>Cl</B> are the ions held by the metals. The free acid stays in H2SO4 or HCl, so total sulfate is SO4 plus 0.979 × H2SO4.</>,
          'Acid that reacts leaves its ion with the metals. Extraction and electrowinning turn it back into acid.',
          'In a feed, "Set SO4 to balance the metals" fills in the amount that belongs to the metals you entered.',
          'In a precipitation unit, set how much of the ion goes with the solids: gypsum takes sulfate out, a hydroxide made with caustic does not. Crystals take the ion that belongs to their metals.',
          'Each stream shows its ion balance in eq/L. A gap means an ion that is not in the list, such as Na from caustic, or a figure that is off.',
        ]} />
      </Sec>

      <Sec id="loops" title="Recycles and closed loops">
        <p>Connect an outlet to any unit upstream and the tool solves the loop. The <B>Recycles</B> tab lists every return stream, with its share of what enters the unit. <B>Tank</B> and <B>Bleed</B> put one into the line with one click.</p>
        <p>An organic circuit, an electrolyte circuit or a raffinate pond circulates a flow that no feed sets. Put a <B>storage tank</B> or <B>pond</B> in the loop and enter the flow it should keep.</p>
        <Ul items={[
          'The tank adds make-up when less comes in, and bleeds when more comes in. Both are shown in its results.',
          'With a held concentration it also adds or bleeds a component, for example acid at 180 g/L in an electrolyte.',
          'An impurity that enters a loop and has no way out builds up forever. Give the loop a bleed with a splitter, as in a real plant.',
        ]} />
      </Sec>

      <Sec id="heat" title="Temperature and heat">
        <p>Streams mix to a common temperature. With an <B>outlet temperature</B> the unit shows the heat to add or remove in kW, evaporation included. Left empty, the temperature follows from what enters.</p>
        <p>Specific heats: water 4.18, organic 2.0, solids 0.9, gas 1.0, steam 1.9 kJ/kg K; heat of evaporation 2,442 kJ/kg at 25 °C.</p>
      </Sec>

      <Sec id="energy" title="Steam, power and acid">
        <p>Connect live steam to a tank and it condenses there until the liquor boils. A <B>steam boiler</B> works out its fuel, a <B>waste-heat boiler</B> uses hot gas, and a <B>steam turbine</B> works out the electricity it makes and the state of its exhaust.</p>
        <p>A <B>sulfuric acid plant</B> turns sulfur or SO2 into acid and steam. The line above the stream table adds up heat, fuel, power used and power made for the whole plant.</p>
        <p>Turbine work follows IAPWS-IF97 steam tables. Streams carry steam with one specific heat, so their heat can differ from the tables by up to about 3%.</p>
      </Sec>

      <Sec id="results" title="Results">
        <Dl rows={[
          ['Stream table', 'A column for each phase that is present, then g/L in the liquid and kg/h in all phases for every component. ≈ marks a stream from a unit with unconfirmed values.'],
          ['In / out of the plant', 'Includes what is used or formed, what stays in a heap, and make-up of tanks, so both sides agree for every component. Solids are shown without that correction.'],
          ['Unit results', 'Right-click a unit: heat, power, fuel, acid used or formed, make-up.'],
          ['Figures on a line', <>Right-click a line and pick what to show under <B>Show on the line</B>: flow, % solids, SG, pH, g/L or kg/h of a metal, or your own text. A box appears next to the line; drag it where you want it. <B>Show the same on every line</B> repeats it for the whole plant.</>],
          ['Line colours', 'Aqueous blue, organic orange, solids and slurry brown, gas grey and dashed. You can change one in the settings of a stream; the balance does not depend on it.'],
        ]} />
      </Sec>

      <Sec id="reports" title="Reports">
        <Ul items={[
          <><B>File, Export to Excel</B>: balance, streams, unit results and settings as numbers in metric units, with the assumptions.</>,
          <><B>File, Print or save as PDF</B>: the drawing and the same tables. Choose &ldquo;Save as PDF&rdquo; as the printer.</>,
          <><B>Make PFD</B>: a drawing linked to this balance, with its stream table.</>,
        ]} />
      </Sec>

      <Sec id="old" title="Older flowsheets">
        <p>Flowsheets made before version 1.0 keep their first calculation method, which mixed all phases and split them by percentages. <B>Compare the figures</B> shows both results side by side. Nothing changes until you switch, and Ctrl+Z brings the old method back.</p>
      </Sec>

      <Sec id="messages" title="Messages">
        <Dl rows={[
          ['Builds up without end', 'The message names what builds up and in which units. It enters the loop and has no way out. Add a bleed, or for a circulating liquor a tank with a held flow. No figures are shown until then.'],
          ['Holds too little SO4', 'Acid forms from sulfate, but the feeds carry less than the metals need. Set the SO4 of the feeds.'],
          ['Needs more acid', 'The reaction asks for more acid than arrives. The metals still react as set, so raise the acid feed.'],
          ['Too little liquor', 'There is not enough liquid for the % solids you set. The stream leaves drier.'],
          ['Receives no organic', 'Set the liquid of the organic feed to Organic.'],
          ['Would freeze', 'More water evaporates than the heat in the stream allows. Set an outlet temperature.'],
        ]} />
      </Sec>

      <Sec id="keys" title="Shortcuts">
        <Dl rows={[
          ['Ctrl+Z, Ctrl+Y', 'Undo, redo'], ['Mouse wheel, + −, 0', 'Zoom, and show everything'], ['Drag background', 'Move the view. Over equipment, hold the space bar.'],
          ['Shift+click', 'Select several units. Shift+drag draws a frame, Ctrl+A selects all.'], ['Ctrl+C, V, D', 'Copy, paste, duplicate, with the streams between the units'], ['Arrow keys, Delete', 'Move or delete the selection'],
        ]} />
      </Sec>

      <Sec id="limits" title="Limits">
        <Ul items={[
          'Conversions are your input. The tool does not calculate equilibrium, kinetics, pH or solubility.',
          `One density for each phase: ${DENS.aq} aqueous, ${DENS.org} organic and ${DENS.sol} solids in t/m³, which you can change in Project settings. Each solid feed can have its own SG, and so can the solids that leave a leach, a precipitation, a furnace or a concentrator. The stream table shows the volume and the density of the pulp.`,
          `The volume of a liquid does not change when something dissolves in it. The volume of solids does change when they dissolve or form, so only mass has to close there.`,
          'No particle sizes, no heat of reaction, no heat losses. Entrainment between organic and aqueous is zero until you enter it.',
          'Acid and alkali, such as NaOH, lime or MgO, neutralise each other wherever they meet in a liquor. Add Na, Ca or Mg as a component to follow the metal the alkali leaves behind. H2O2 and other reagents are followed as an amount; what they do is part of the settings of each unit, and their solids are part of “Solids formed”.',
          'The ready flowsheets hold round example figures, not plant data. Use your own tests before you size equipment.',
        ]} />
        <H>Checked against</H>
        <p>Hand-worked cases for every type of duty, and the CCD washing tool, are run before each release.</p>
      </Sec>
    </Guide>
  )
}
