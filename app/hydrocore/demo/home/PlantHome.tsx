import Link from 'next/link'
import Mark from '../Mark'
import NewProjectButton from '../NewProjectModal'
import ExampleButton from '../ExampleButton'
import { LibraryCard, PlannedCard, type Votes } from '../ToolCards'
import { TOOLS } from '@/lib/hydrocore/tools'
import { tabFor } from '@/lib/hydrocore/tabs'
import { initials, type HcSettings } from '@/lib/hydrocore/settings'
import '../hc-light.css'
import './home.css'

export type Recent = { id: string; name: string; kind: string; slug: string; href: string; when: string }

// The tools in the order of the plant
const STAGES: [string, string[]][] = [
  ['Draw', ['mass-balance', 'pfd-pid']],
  ['Leach and wash', ['slurry', 'acid', 'ccd']],
  ['Purify', ['ph', 'neutralisation', 'precipitation']],
  ['Separate', ['sx-staging', 'ree-separation']],
  ['Recover', ['cementation', 'electrowinning']],
  ['Decide', ['project-economics']],
]
const thumb = (slug: string) => `/hydrocore/tools/s/${slug}.webp`

/** Home as one picture of a plant: continue the last work, or open a tool from the dock. The other home is the page of cards; the user picks one in Settings. */
export default function PlantHome({ settings, label, recent, votes }: { settings: HcSettings; label: string; recent: Recent[]; votes: Votes }) {
  const [last, ...rest] = recent, light = settings.theme === 'light', pic = `/hydrocore/home/plant-${light ? 'light' : 'dark'}`
  return (
    <div data-hc-root className={`hp min-h-screen ${light ? 'hc-light' : ''}`}>
      <div className="hp-scene">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="hp-bg" src={`${pic}-1600.webp`} srcSet={`${pic}-1600.webp 1600w, ${pic}-2400.webp 2400w`} sizes="100vw" alt="" fetchPriority="high" />
        <div className="hp-shade" />
        <header className="hp-bar">
          <Link href="/hydrocore/demo" className="hp-name"><Mark size={42} />HydroCore</Link>
          <nav aria-label="HydroCore">
            <Link href="/hydrocore/demo/work">My work</Link>
            <Link href="/hydrocore/demo/library">Library</Link>
            <a href="#next">Coming next</a>
            <Link href="/hydrocore/demo/settings">Settings</Link>
            <Link href="/hydrocore/demo/settings" title={settings.name || label} aria-label="Your profile" className="hp-me">{initials(settings, label)}</Link>
          </nav>
        </header>
        <main className="hp-main">
          <div>
            <h1>{last ? last.name : 'Start with a flowsheet'}</h1>
            <p className="hp-sub">{last ? `${last.kind}, edited ${last.when}` : 'Open the worked copper example to see a closed balance, or start your own.'}</p>
            <div className="hp-go">
              {last ? <Link href={last.href} {...tabFor(last.href)} className="hp-btn">Continue</Link> : <ExampleButton className="hp-btn" />}
              <NewProjectButton className="hp-alt">New flowsheet</NewProjectButton>
            </div>
          </div>
          {rest.length > 0 && (
            <ul className="hp-recent" aria-label="Recent work">
              {rest.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <Link href={r.href} {...tabFor(r.href)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(r.slug)} alt="" />
                    <span className="min-w-0"><b>{r.name}</b><small>{r.kind}, {r.when}</small></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </main>
        <nav className="hp-dock" aria-label="Tools">
          {STAGES.map(([name, slugs]) => (
            <section key={name} style={{ flex: slugs.length }}>
              <h2>{name}</h2>
              <ul>
                {slugs.flatMap((s) => TOOLS.filter((t) => t.slug === s)).map((t) => (
                  <li key={t.slug}>
                    <Link href={t.href} title={t.text}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumb(t.slug)} alt="" />
                      <b>{t.title}</b>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
      </div>
      <section id="next" className="hp-next">
        <h2>Coming next</h2>
        <p>Vote for a planned tool, or <a href="mailto:info@hydrometinsight.com?subject=HydroCore%20feedback">tell us which circuit you want to model</a>.</p>
        <div className="grid gap-4 md:grid-cols-3">
          {TOOLS.filter((t) => t.status === 'planned').map((t) => <PlannedCard key={t.slug} t={t} vote={votes[t.slug]} />)}
          <LibraryCard />
        </div>
      </section>
    </div>
  )
}
