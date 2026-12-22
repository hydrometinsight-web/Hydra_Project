import type { Metadata } from 'next'
import DownloadView from './DownloadView'

// Unlisted page: not in any menu or the sitemap, and closed to search engines. Share the link directly.
export const metadata: Metadata = {
  title: 'Download HydroCore',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

export default function DownloadPage() {
  return <DownloadView />
}
