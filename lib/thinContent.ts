// Pages that are too short to stand on their own in search are kept out of the index
// (noindex, follow) and out of the sitemap until they have more content.
// AdSense reviews the indexed site as a whole, so thin templated pages count against it.

export const MIN_CATEGORY_ARTICLES = 3
export const MIN_EVENT_DESCRIPTION_CHARS = 1500

const textLength = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length

export const isThinEvent = (description: string) => textLength(description || '') < MIN_EVENT_DESCRIPTION_CHARS
export const isThinCategory = (publishedCount: number) => publishedCount < MIN_CATEGORY_ARTICLES

// Facility pages are short data sheets; they stay useful to visitors but out of the index.
export const FACILITY_PAGES_INDEXED = false

export const NOINDEX = { index: false, follow: true } as const
