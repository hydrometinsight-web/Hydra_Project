import { Mark } from '../../Boot'

// The same mark as between the pages of the app
export default function Loading() {
  return <div role="status" className="hc-wait flex h-screen flex-col items-center gap-4 justify-center text-sm" style={{ background: 'var(--hc-panel, #111c33)', color: 'var(--hc-sub, #94a3b8)' }}><Mark id="hc-guide-mark" />Loading the guide…</div>
}
