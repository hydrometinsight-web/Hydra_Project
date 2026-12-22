import type { Metadata, Viewport } from 'next'
import { InstallListener } from './install'

// HydroCore installs as its own app, separate from the news site (see public/hydrocore.webmanifest).
export const metadata: Metadata = {
  title: { absolute: 'HydroCore', template: '%s' },
  applicationName: 'HydroCore',
  manifest: '/hydrocore.webmanifest',
  appleWebApp: { capable: true, title: 'HydroCore', statusBarStyle: 'black' },
}
export const viewport: Viewport = { themeColor: '#0b1220' }

export default function HydroCoreLayout({ children }: { children: React.ReactNode }) {
  return <><InstallListener />{children}</>
}
