import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { InstallListener } from './install'
import { DesktopOnly, TabletGate } from './DesktopOnly'
import { BootDone } from './Boot'

// HydroCore is a desktop tool: phones and tablets get a short notice instead of the app.
const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(headers().get('user-agent') || '')

// It installs as its own app, separate from the news site (see public/hydrocore.webmanifest).
export function generateMetadata(): Metadata {
  return {
    title: { absolute: 'HydroCore', template: '%s' },
    applicationName: 'HydroCore',
    manifest: isMobile() ? null : '/hydrocore.webmanifest',
  }
}
export const viewport: Viewport = { themeColor: '#0b1220' }

export default function HydroCoreLayout({ children }: { children: React.ReactNode }) {
  if (isMobile()) return <DesktopOnly />
  return <><InstallListener /><BootDone /><TabletGate>{children}</TabletGate></>
}
