// Illustrative mock-ups for the HydroCore announcement. Numbers are examples, not model output.


export function AppPreview() {
  const units = ['Agitated leach', 'Thickener / CCD', 'Filter press', 'SX mixer-settler', 'Ion exchange', 'Precipitation', 'Crystalliser', 'Electrowinning']
  return (
    <div className="mx-auto w-full max-w-6xl overflow-hidden rounded-t-2xl border border-[#23314d] bg-[#0f1a2e] shadow-[0_-10px_60px_rgba(147,212,25,0.10)]">
      <div className="flex h-10 items-center gap-2 border-b border-[#23314d] px-4 text-xs text-slate-400">
        <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
        <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
        <span className="ml-3 truncate font-mono">black_mass_leach_v3 · Case B (H₂O₂ 1.2×)</span>
        <span className="ml-auto rounded-md bg-[#93D419] px-2.5 py-1 font-bold text-[#0b1220]">Solve</span>
      </div>
      <div className="grid md:grid-cols-[180px_1fr_280px]">
        <div className="hidden border-r border-[#23314d] p-4 text-sm text-slate-300 md:block">
          <div className="font-mono text-[11px] tracking-widest text-slate-500">UNITS</div>
          <ul className="mt-3 space-y-2">
            {units.map((u) => (
              <li key={u} className={`rounded-md bg-[#132036] px-3 py-2 ${u === 'SX mixer-settler' ? 'outline outline-1 outline-[#93D419]' : ''}`}>{u}</li>
            ))}
          </ul>
        </div>
        <div className="bg-[radial-gradient(#1f2b44_1px,transparent_1px)] [background-size:18px_18px] p-2">
          <svg role="img" aria-label="Example flowsheet: black mass leach, impurity removal, cobalt solvent extraction, nickel solvent extraction and lithium recovery" viewBox="0 0 640 400" className="h-auto w-full">
            <defs>
              <marker id="hc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 0L10 5L0 10z" fill="#93D419" />
              </marker>
            </defs>
            <g fontFamily="Inter, Arial, sans-serif" fontSize="12" fill="#e5e7eb">
              {[
                { x: 24, y: 60, t: 'Leach', s: 'H₂SO₄ + H₂O₂', c: '#93D419' },
                { x: 190, y: 60, t: 'Impurity removal', s: 'pH 4.5 · Fe, Al, Cu', c: '#93D419' },
                { x: 356, y: 60, t: 'Co SX', s: 'Cyanex 272 · 4E', c: '#38bdf8' },
                { x: 356, y: 190, t: 'Ni SX', s: 'D2EHPA · 3E', c: '#93D419' },
                { x: 356, y: 310, t: 'Li recovery', s: 'Na₂CO₃ precipitation', c: '#93D419' },
              ].map((b) => (
                <g key={b.t}>
                  <rect x={b.x} y={b.y} width="118" height="58" rx="9" fill="#132036" stroke={b.c} strokeWidth="2" />
                  <text x={b.x + 59} y={b.y + 26} textAnchor="middle" fontWeight="700">{b.t}</text>
                  <text x={b.x + 59} y={b.y + 44} textAnchor="middle" fill="#9ca3af" fontSize="11">{b.s}</text>
                </g>
              ))}
              {[
                { y: 66, t: 'CoSO₄', c: '#38bdf8' },
                { y: 196, t: 'NiSO₄', c: '#93D419' },
                { y: 316, t: 'Li₂CO₃', c: '#93D419' },
              ].map((p) => (
                <g key={p.t}>
                  <rect x="520" y={p.y} width="96" height="46" rx="8" fill={p.c} />
                  <text x="568" y={p.y + 28} textAnchor="middle" fill="#0b1220" fontWeight="800">{p.t}</text>
                </g>
              ))}
              {['M142 89H186', 'M308 89H352', 'M474 89H516', 'M474 219H516', 'M474 339H516', 'M415 118V186', 'M415 248V306'].map((d) => (
                <path key={d} d={d} stroke="#93D419" strokeWidth="2" markerEnd="url(#hc-arrow)" />
              ))}
            </g>
          </svg>
        </div>
        <div className="border-t border-[#23314d] p-4 text-sm md:border-l md:border-t-0">
          <div className="font-mono text-[11px] tracking-widest text-slate-500">Co SX · RESULTS</div>
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-2.5 text-slate-300">
            <dt>Co extraction</dt><dd className="font-mono font-bold text-[#93D419]">99.2%</dd>
            <dt>Ni co-extraction</dt><dd className="font-mono font-bold">0.6%</dd>
            <dt>Equilibrium pH</dt><dd className="font-mono font-bold">5.4</dd>
            <dt>NaOH demand</dt><dd className="font-mono font-bold">1.9 t/h</dd>
            <dt>Stages</dt><dd className="font-mono font-bold">4E · 2Sc · 3S</dd>
          </dl>
          <div className="mt-5 font-mono text-[11px] tracking-widest text-slate-500">McCABE-THIELE</div>
          <svg role="img" aria-label="Example McCabe-Thiele diagram with four extraction stages" viewBox="0 0 250 140" className="mt-2 w-full rounded-lg bg-[#0b1220]">
            <path d="M20.0 125.0 L25.4 119.4 L30.8 114.2 L36.1 109.3 L41.5 104.7 L46.9 100.4 L52.2 96.4 L57.6 92.5 L63.0 88.9 L68.4 85.5 L73.8 82.2 L79.1 79.1 L84.5 76.2 L89.9 73.4 L95.2 70.7 L100.6 68.2 L106.0 65.8 L111.4 63.4 L116.8 61.2 L122.1 59.1 L127.5 57.1 L132.9 55.1 L138.2 53.2 L143.6 51.4 L149.0 49.7 L154.4 48.0 L159.8 46.4 L165.1 44.8 L170.5 43.3 L175.9 41.9 L181.2 40.5 L186.6 39.1 L192.0 37.8 L197.4 36.6 L202.8 35.3 L208.1 34.2 L213.5 33.0 L218.9 31.9 L224.2 30.8 L229.6 29.8 L235.0 28.7" stroke="#93D419" strokeWidth="2" fill="none" />
            <path d="M26.4 125 L235 51.5" stroke="#38bdf8" strokeWidth="2" fill="none" />
            <path d="M235 51.5 L143.4 51.5 L143.4 83.8 L71.1 83.8 L71.1 109.3 L36.2 109.3 L36.2 121.6 L23.3 121.6" stroke="#e5e7eb" strokeWidth="1.2" fill="none" opacity=".85" />
            <circle cx="143.4" cy="51.5" r="2.5" fill="#e5e7eb" />
            <circle cx="71.1" cy="83.8" r="2.5" fill="#e5e7eb" />
            <circle cx="36.2" cy="109.3" r="2.5" fill="#e5e7eb" />
            <circle cx="23.3" cy="121.6" r="2.5" fill="#e5e7eb" />
            <text x="139.4" y="47.5" fontSize="9" fill="#9ca3af" textAnchor="end" fontFamily="IBM Plex Mono, monospace">1</text>
            <text x="67.1" y="79.8" fontSize="9" fill="#9ca3af" textAnchor="end" fontFamily="IBM Plex Mono, monospace">2</text>
            <text x="32.2" y="105.3" fontSize="9" fill="#9ca3af" textAnchor="end" fontFamily="IBM Plex Mono, monospace">3</text>
            <text x="19.3" y="117.6" fontSize="9" fill="#9ca3af" textAnchor="end" fontFamily="IBM Plex Mono, monospace">4</text>
          </svg>
          <p className="mt-2 text-[11px] text-slate-500">Illustrative mock-up, not model output.</p>
        </div>
      </div>
    </div>
  )
}

export function MiniLoop({ className = '' }: { className?: string }) {
  return (
    <svg role="img" aria-label="Leach, solvent extraction and electrowinning with a raffinate recycle loop" viewBox="0 0 600 420" className={className}>
      <defs>
        <marker id="hc-mini" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L10 5L0 10z" fill="#93D419" />
        </marker>
      </defs>
      <g fontFamily="Inter, Arial, sans-serif" fontSize="14" fill="#e5e7eb" fontWeight="700">
        <circle cx="110" cy="200" r="54" fill="#132036" stroke="#93D419" strokeWidth="2.5" />
        <text x="110" y="205" textAnchor="middle">Leach</text>
        <rect x="230" y="160" width="130" height="80" rx="12" fill="#132036" stroke="#93D419" strokeWidth="2.5" />
        <text x="295" y="205" textAnchor="middle">SX</text>
        <rect x="420" y="160" width="130" height="80" rx="12" fill="#132036" stroke="#38bdf8" strokeWidth="2.5" />
        <text x="485" y="205" textAnchor="middle">EW</text>
        <path d="M164 200H226" stroke="#93D419" strokeWidth="2.5" markerEnd="url(#hc-mini)" />
        <path d="M360 200H416" stroke="#93D419" strokeWidth="2.5" markerEnd="url(#hc-mini)" />
        <path d="M295 240V320H110V258" stroke="#9ca3af" strokeWidth="2" strokeDasharray="6 5" fill="none" markerEnd="url(#hc-mini)" />
      </g>
      <g fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="12">
        <rect x="190" y="96" width="150" height="34" rx="6" fill="#0b1220" stroke="#23314d" />
        <text x="204" y="118" fill="#93D419">PLS  3.1 g/L Cu</text>
        <rect x="380" y="96" width="170" height="34" rx="6" fill="#0b1220" stroke="#23314d" />
        <text x="394" y="118" fill="#38bdf8">Rec. 92.4% ±0.8</text>
        <rect x="140" y="340" width="160" height="34" rx="6" fill="#0b1220" stroke="#23314d" />
        <text x="154" y="362" fill="#9ca3af">Raffinate 0.18</text>
      </g>
    </svg>
  )
}
