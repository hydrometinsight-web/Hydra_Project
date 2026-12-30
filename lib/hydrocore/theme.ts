// The theme of HydroCore before a page is there: opening screen, window bar and the space between pages.
export type HcTheme = 'dark' | 'light'
export const THEME_COOKIE = 'hc-theme'
export const THEME_BG: Record<HcTheme, string> = { dark: '#0b1220', light: '#e8ebf0' }
const VARS: Record<HcTheme, Record<string, string>> = {
  dark: { '--hc-bg': THEME_BG.dark, '--hc-word': '#ffffff', '--hc-sub': '#94a3b8', '--hc-panel': '#111c33', '--hc-line': '#1f2b45', '--hc-go': '#93d419',
    '--hc-t1': '#1b3a78', '--hc-t2': '#0d1c3f', '--hc-t3': '#070f24', '--hc-edge': '#2b4a86', '--hc-in': '#0a1734', '--hc-r1': '#f4ffd9', '--hc-r2': '#c8f560', '--hc-r3': '#7fc400', '--hc-org': '1', '--hc-shine': '.22', '--hc-drop': 'rgba(0,0,0,.55)' },
  light: { '--hc-bg': THEME_BG.light, '--hc-word': '#0f172a', '--hc-sub': '#475569', '--hc-panel': '#f8f9fb', '--hc-line': '#ccd4df', '--hc-go': '#65a30d',
    '--hc-t1': '#ffffff', '--hc-t2': '#eef3fa', '--hc-t3': '#d9e3f1', '--hc-edge': '#b8c6da', '--hc-in': '#ffffff', '--hc-r1': '#2a4d9c', '--hc-r2': '#1a3372', '--hc-r3': '#0c1c46', '--hc-org': '.35', '--hc-shine': '.75', '--hc-drop': 'rgba(30,58,120,.28)' },
}
export const themeCss = (t: HcTheme) => `:root{${Object.entries(VARS[t]).map(([k, v]) => `${k}:${v}`).join(';')};color-scheme:${t}}html,body{background:var(--hc-bg)}`

/** Keeps the theme for the next page and the next start of the app. */
export function keepTheme(t: HcTheme) {
  const e = document.documentElement
  for (const [k, v] of Object.entries(VARS[t])) e.style.setProperty(k, v)
  e.style.colorScheme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BG[t])
  if (!document.cookie.split('; ').includes(`${THEME_COOKIE}=${t}`)) document.cookie = `${THEME_COOKIE}=${t}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
}
