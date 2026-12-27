'use client'

import { MAX_SHEETS } from '@/lib/hydrocore/drawingModel'
import { B, Dl, Guide, H, Ol, Sec, Tx, Ul } from './GuideParts'

const TOC = [['start', 'Quick start'], ['screen', 'The screen'], ['symbols', 'Symbols'], ['lines', 'Lines'], ['sheets', 'Sheets'], ['data', 'Data and lists'], ['balance', 'Mass balance'], ['check', 'Check drawing'], ['save', 'Save and export'], ['keys', 'Shortcuts'], ['limits', 'Limits']]

export default function DrawingGuide() {
  return (
    <Guide toc={TOC}>
      <Sec id="start" title="Quick start">
        <p>Use a <B>PFD</B> to show the process: main equipment, streams and flows. Use a <B>P&amp;ID</B> to show how it is built and controlled: every valve, instrument and line number. Start with the PFD and make the P&amp;ID from it.</p>
        <Ol items={[
          <>In the drawing list, choose <B>+ New drawing</B> and pick PFD or P&amp;ID.</>,
          <>Click a symbol in the panel on the left to place it, or drag it to where you want it. Type its tag, for example R-101, in the panel on the right.</>,
          <>Press <B>L</B> and click a blue port of one symbol, then a port of the next. The line is connected and follows both symbols.</>,
          <>Fill in the title block on the right, with nothing selected.</>,
          <>Open <B>Review</B> and choose <B>Check drawing</B>. Then use <B>Export</B> for a PDF or DXF.</>,
        ]} />
        <p>On an empty sheet the <B>Home</B> tab can also do the first step for you: a PFD can be built from a mass balance project, and a P&amp;ID can start from the equipment and lines of a PFD.</p>
      </Sec>

      <Sec id="screen" title="The screen">
        <Screen />
        <Dl rows={[
          ['Home', 'The tools you need most: select, line, text, edit and the common symbols.'],
          ['Insert', 'Symbols by group, off-page connectors, and symbols you draw yourself.'],
          ['Lines', 'Line type, valves for the selected pipe, and the line number.'],
          ['Draw', 'Arrows, boxes, freehand and revision marks. They are notes on the drawing, not part of the process.'],
          ['Lists', 'Equipment, valves, instruments and more, and tables of them on the sheet.'],
          ['Review', 'Check, comparison of PFD and P&ID, holds, interlocks and earlier versions.'],
          ['View', 'Zoom, fit, and which panels are open.'],
        ]} />
        <p>Double-click a tab to fold the ribbon when you need more room.</p>
      </Sec>

      <Sec id="symbols" title="Symbols">
        <Ul items={[
          <><B>Move:</B> drag it, or use the arrow keys. Lines and the nozzles on the wall of a vessel move with it.</>,
          <><B>Resize:</B> drag a corner. Vessels can also be stretched from a side. &ldquo;Same for all&rdquo; gives every symbol of that type the same size.</>,
          <><B>Put a valve in a pipe:</B> select the pipe and click the valve in the ribbon, or drop the valve on the pipe. Delete the valve and the pipe closes again.</>,
          <><B>Select several:</B> drag a box around them, or Shift+click. Then align, spread or group them.</>,
          <><B>Move a tag:</B> drag the tag itself. &ldquo;Place the tag automatically&rdquo; puts it back.</>,
          <><B>Right-click</B> anything for its properties and actions.</>,
          <><B>Blocks:</B> ready arrangements, such as a control valve with bypass, are under Blocks in the left panel. Select your own arrangement and use &ldquo;Save as block&rdquo; to reuse it in any drawing.</>,
        ]} />
        <H>Tags</H>
        <p>Give each item its own tag. Instruments follow ISA-5.1: letters and a loop number. FIT-101, FIC-101 and FV-101 share the number 101, so the program knows that they belong to one control loop.</p>
      </Sec>

      <Sec id="lines" title="Lines">
        <Ul items={[
          'Click a port to start, click for each bend, and click another port to finish. Enter or a double-click ends a line in free space.',
          'Hold Shift for a straight segment. Esc cancels.',
          'Draw in the direction of flow. The checks and the mass balance read the direction from the line.',
          'Drag a blue corner to move a line. “Re-route” draws it again, square to the symbols.',
        ]} />
        <H>Line numbers in a P&amp;ID</H>
        <p>Select a pipe and choose size, fluid and material in the <B>Lines</B> tab. The next free number is filled in, and the number is written on the pipe. One number per pipe is enough, however many valves sit in it.</p>
        <H>A pump line that passes the check</H>
        <PumpLine />
        <p>The valves let you isolate the pump. The check valve stops flow back through the pump when it is not running. Metering, gear and progressive cavity pumps also need a relief valve in the discharge.</p>
      </Sec>

      <Sec id="sheets" title="Sheets">
        <Ul items={[
          <><B>+ Sheet</B> at the bottom adds a sheet, up to {MAX_SHEETS} in one drawing. Double-click a tab to rename it, drag it to reorder, right-click it to delete.</>,
          <><B>Connector:</B> use it where a pipe leaves the sheet. Choose the sheet on which it continues, then &ldquo;Create matching connector&rdquo;. Double-click a connector to jump to its pair.</>,
          <><B>Battery limit:</B> choose this for a connector when the pipe leaves the plant area. The check then expects no pair.</>,
          <><B>New legend sheet</B> in the Lists tab makes a legend from the symbols, letters and codes that you used. It stays up to date by itself.</>,
        ]} />
      </Sec>

      <Sec id="data" title="Data and lists">
        <p>Select an item and open <B>Data for the lists</B> on the right: size, material, conditions and remarks. The lists are always read from the drawing, so there is nothing to keep in step by hand. You can also type directly in a list.</p>
        <Dl rows={[
          ['See a list', 'Lists tab, “Open a list”. It opens below the drawing. “Show” jumps to the item, “Excel” downloads the list.'],
          ['Put it on the sheet', '“This” places the list of the open sheet, “All” that of the whole drawing. Drag the table to its place.'],
          ['Equipment on every sheet', 'Gives each sheet the list of its own equipment. The same button takes the lists off again.'],
          ['Total list', 'Makes a sheet with all equipment of the drawing.'],
          ['Holds', 'Write the word HOLD in a note, tag field or line label. Everything still open is collected in one list.'],
          ['Interlocks', 'Tag the bubble with U, for example US-161, and fill in cause, set point and action.'],
        ]} />
      </Sec>

      <Sec id="balance" title="Mass balance in a PFD">
        <Ol items={[
          <>Put a <B>stream number</B> on each line, from Insert, &ldquo;Notes and links&rdquo;. It has to sit on the line.</>,
          <>Select it and type the flow in kg/h. You can also write 1.2 t/h or 500 g/h.</>,
          <>Type the components as names and kg/h: <B>Ag 1.2, Cu 3.4</B>.</>,
          <>Open <B>Review</B>, <B>Mass balance</B>. Each unit shows what goes in and out.</>,
        ]} />
        <p>A difference above 1% in total flow, or above 2% for an element, is marked. A comma before exactly three digits separates thousands, so 1,150 is read as 1150. Write 1.15 for a decimal.</p>
      </Sec>

      <Sec id="check" title="Check drawing">
        <p>The number on the button is what is open. Click a line of the result to go to the place on the sheet.</p>
        <Dl rows={[
          ['Tags and numbers', 'Tags or line numbers used twice, missing tags, instrument tags that do not follow ISA-5.1.'],
          ['Connections', 'Open line ends, equipment without a line, connectors without a pair, a pump that is open on one side.'],
          ['Pumps', 'No check valve in the discharge, no valve in the suction, no relief valve on a positive displacement pump.'],
          ['Control', 'A control valve without a controller, a controller without a measurement, two control valves in one pipe.'],
          ['Safety', 'A vessel without a relief device, a valve that can shut off a safety valve, an interlock without an action.'],
          ['Materials', 'An acid line in carbon or stainless steel.'],
          ['Balance', 'PFD only: flows or elements that do not match.'],
        ]} />
        <p>Red is an error, amber a warning, blue a note. A note can be right for your case. Read it and decide.</p>
      </Sec>

      <Sec id="save" title="Save and export">
        <Ul items={[
          <><B>Saving</B> is automatic. The top right corner shows &ldquo;✓ Saved&rdquo;. You can switch it off in the File menu.</>,
          <><B>Undo</B> covers the whole drawing, including added and deleted sheets. It lasts until you close the tab.</>,
          <><B>Version history</B> in the Review tab brings back an earlier state. Give a version a name before a large change, or when you issue the drawing.</>,
          <><B>Two computers:</B> if the drawing was changed elsewhere, you choose which one to keep. &ldquo;Keep mine&rdquo; leaves the other in the version history.</>,
          <><B>Export:</B> PDF of one or all sheets, DXF for AutoCAD and other CAD programs, SVG and PNG.</>,
          <><B>Download a copy</B> in the File menu keeps the whole drawing as a file on your computer. You can open it again from the same menu.</>,
        ]} />
      </Sec>

      <Sec id="keys" title="Shortcuts">
        <Dl rows={[
          ['V, H, L, T, D', 'Select, hand, line, text, draw'],
          ['Space + drag', 'Move the sheet. The mouse wheel zooms.'],
          ['R, M', 'Rotate, mirror'],
          ['+ and −', 'Larger, smaller'],
          ['Arrow keys', 'Move the selection. With Shift: five steps at a time.'],
          ['Ctrl+Z, Ctrl+Y', 'Undo, redo'],
          ['Ctrl+C, X, V, D', 'Copy, cut, paste, duplicate. Paste also works on another sheet.'],
          ['Ctrl+G', 'Group. Ctrl+Shift+G ungroups.'],
          ['Ctrl+A, Delete', 'Select all, delete the selection'],
          ['Ctrl+S', 'Save now. Ctrl+Shift+S saves as a new drawing.'],
        ]} />
      </Sec>

      <Sec id="limits" title="Limits">
        <Ul items={[
          'The check looks at drawing rules. It does not replace a HAZOP, a relief study or a review by a qualified engineer.',
          'Symbols are not to scale, and the program does not size pipes, pumps or valves.',
          'The editor needs a laptop or desktop screen.',
        ]} />
      </Sec>
    </Guide>
  )
}

/** Where things are in the editor. */
function Screen() {
  const box = (x: number, y: number, w: number, h: number, on?: boolean) => <rect x={x} y={y} width={w} height={h} rx="4" fill="#111c33" stroke={on ? '#93D419' : '#475569'} strokeWidth="1.5" />
  return (
    <svg viewBox="0 0 520 250" role="img" aria-label="The editor: name and save state on top, the ribbon below it, symbols on the left, the sheet in the middle, properties on the right, sheet tabs at the bottom" className="w-full rounded-lg border border-[#1f2b45] bg-[#0b1220]">
      {box(12, 12, 496, 26)}<Tx x={24} y={29} a="start">File, drawing name</Tx><Tx x={496} y={29} a="end">Save state</Tx>
      {box(12, 44, 100, 194)}<Tx x={62} y={130} c="#e2e8f0" b>Symbols</Tx><Tx x={62} y={148}>and blocks</Tx>
      {box(118, 44, 276, 44, true)}<Tx x={256} y={63} c="#e2e8f0" b>Ribbon</Tx><Tx x={256} y={79}>seven tabs with the commands</Tx>
      {box(118, 94, 276, 82)}<Tx x={256} y={132} c="#e2e8f0" b>Sheet</Tx><Tx x={256} y={150}>your drawing</Tx>
      {box(118, 182, 276, 28)}<Tx x={256} y={200}>Lists and check results, when open</Tx>
      {box(118, 216, 276, 22)}<Tx x={256} y={231}>Sheet tabs</Tx>
      {box(400, 44, 108, 194)}<Tx x={454} y={130} c="#e2e8f0" b>Properties</Tx><Tx x={454} y={148}>of the selection</Tx>
    </svg>
  )
}

/** Suction valve, pump, check valve and discharge valve. */
function PumpLine() {
  const valve = (x: number, full?: boolean) => <path d={`M${x - 13} 61V83L${x + 13} 61V83Z`} fill={full ? '#38bdf8' : '#111c33'} stroke="#38bdf8" strokeWidth="1.5" strokeLinejoin="round" />
  return (
    <svg viewBox="0 0 520 130" role="img" aria-label="From the tank through a valve to the pump, then a check valve and a second valve" className="w-full rounded-lg border border-[#1f2b45] bg-[#0b1220]">
      <path d="M88 72H498" stroke="#38bdf8" strokeWidth="2" fill="none" /><path d="M488 66L498 72L488 78" stroke="#38bdf8" strokeWidth="2" fill="none" />
      <rect x="28" y="30" width="60" height="66" rx="4" fill="#111c33" stroke="#38bdf8" strokeWidth="1.5" /><Tx x={58} y={68} c="#e2e8f0" b>TK-101</Tx>
      {valve(140)}<Tx x={140} y={112}>Suction valve</Tx>
      <circle cx="235" cy="72" r="19" fill="#111c33" stroke="#93D419" strokeWidth="2" /><path d="M228 60L254 72L228 84" fill="none" stroke="#93D419" strokeWidth="1.5" /><Tx x={235} y={112} c="#e2e8f0" b>P-101</Tx>
      {valve(330, true)}<Tx x={330} y={112}>Check valve</Tx>
      {valve(425)}<Tx x={425} y={112}>Discharge valve</Tx>
    </svg>
  )
}
