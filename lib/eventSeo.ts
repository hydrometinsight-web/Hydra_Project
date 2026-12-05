// Search-friendly labels for event pages: dates and city up front, since people
// search for "ALTA 2027", "COM 2027 conference" or "hydrometallurgy conference 2027".

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// Event dates are stored as calendar days at UTC midnight, so read them in UTC
export function eventDateRange(start: Date, end?: Date | null, long = false): string {
  const m = long ? MONTHS_LONG : MONTHS
  const s = { d: start.getUTCDate(), m: start.getUTCMonth(), y: start.getUTCFullYear() }
  if (!end || end.getTime() === start.getTime()) return `${s.d} ${m[s.m]} ${s.y}`
  const e = { d: end.getUTCDate(), m: end.getUTCMonth(), y: end.getUTCFullYear() }
  if (s.y !== e.y) return `${s.d} ${m[s.m]} ${s.y} – ${e.d} ${m[e.m]} ${e.y}`
  if (s.m !== e.m) return `${s.d} ${m[s.m]} – ${e.d} ${m[e.m]} ${e.y}`
  return `${s.d}–${e.d} ${m[s.m]} ${s.y}`
}

// "Pan Pacific Perth, Australia" -> { city: "Perth", country: "Australia" } is not
// reliable from text alone, so use the last two comma parts: venue/city, country.
export function eventPlace(location: string): { place: string; country: string } {
  const parts = location.split(',').map((p) => p.trim()).filter(Boolean)
  if (parts.length === 0) return { place: '', country: '' }
  if (parts.length === 1) return { place: parts[0], country: '' }
  return { place: parts[parts.length - 2], country: parts[parts.length - 1] }
}

// "ALTA 2027 Mining & Metallurgical Processing Conference" -> "ALTA 2027",
// "COM 2027 – Conference of Metallurgy and Materials" -> "COM 2027"
export function eventShortName(title: string): string {
  const base = title.split(/\s[–—-]\s/)[0].trim()
  const m = base.match(/^(.*?\b(?:19|20)\d{2})\b/)
  return (m ? m[1] : base).trim()
}

export function eventSeoTitle(e: { title: string; location: string; startDate: Date; endDate?: Date | null }): string {
  const { place, country } = eventPlace(e.location)
  const where = [place, country].filter(Boolean).join(', ')
  return `${eventShortName(e.title)}: ${eventDateRange(e.startDate, e.endDate)}${where ? `, ${where}` : ''}`
}

export function eventSeoDescription(e: { title: string; location: string; startDate: Date; endDate?: Date | null }): string {
  const text = `${e.title}: ${eventDateRange(e.startDate, e.endDate, true)}, ${e.location}. Dates, venue, topics and the official registration link.`
  return text.length <= 160 ? text : text.slice(0, 157).replace(/\s+\S*$/, '') + '…'
}
