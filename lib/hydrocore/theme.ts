// The theme of HydroCore before a page is there: opening screen, window bar and the space between pages.
export type HcTheme = 'dark' | 'light'
export const THEME_COOKIE = 'hc-theme'
export const THEME_BG: Record<HcTheme, string> = { dark: '#0b1220', light: '#e8ebf0' }
const VARS: Record<HcTheme, Record<string, string>> = {
  dark: { '--hc-bg': THEME_BG.dark, '--hc-word': '#ffffff', '--hc-sub': '#94a3b8', '--hc-ring': '#e2ffac', '--hc-panel': '#111c33' },
  light: { '--hc-bg': THEME_BG.light, '--hc-word': '#0f172a', '--hc-sub': '#475569', '--hc-ring': '#13265f', '--hc-panel': '#f8f9fb' },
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
