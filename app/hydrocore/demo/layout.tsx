import type { Metadata, Viewport } from 'next'
import { cookies, headers } from 'next/headers'
import { currentDemoInvite } from '@/lib/demoAuth'
import { sanitizeSettings } from '@/lib/hydrocore/settings'
import { THEME_BG, THEME_COOKIE, themeCss, type HcTheme } from '@/lib/hydrocore/theme'
import { InstallListener } from './install'
import { DesktopOnly, TabletGate } from './DesktopOnly'
import { BootDone } from './Boot'

// HydroCore is a desktop tool: phones and tablets get a short notice instead of the app.
const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(headers().get('user-agent') || '')

/** Theme the user chose. It is known from a cookie, so the first bytes already have the right colours; without one it is looked up once. */
async function themeNow(): Promise<HcTheme> {
  const c = cookies().get(THEME_COOKIE)?.value
  if (c === 'light' || c === 'dark') return c
  const invite = await currentDemoInvite().catch(() => null)
  return invite ? sanitizeSettings(invite.settings).theme : 'dark'
}

// It installs as its own app, separate from the news site (see public/hydrocore.webmanifest).
export async function generateMetadata(): Promise<Metadata> {
  const t = await themeNow()
  return {
    title: { absolute: 'HydroCore', template: '%s' },
    applicationName: 'HydroCore',
    manifest: isMobile() ? null : t === 'light' ? '/hydrocore-light.webmanifest' : '/hydrocore.webmanifest',
    icons: { icon: [{ url: `/hydrocore/app/${t}/icon.svg`, type: 'image/svg+xml' }, { url: `/hydrocore/app/${t}/icon-48.png`, sizes: '48x48', type: 'image/png' }] },
  }
}
export async function generateViewport(): Promise<Viewport> { return { themeColor: THEME_BG[await themeNow()] } }

export default async function HydroCoreLayout({ children }: { children: React.ReactNode }) {
  if (isMobile()) return <DesktopOnly />
  return <><style dangerouslySetInnerHTML={{ __html: themeCss(await themeNow()) }} /><InstallListener /><BootDone /><TabletGate>{children}</TabletGate></>
}
