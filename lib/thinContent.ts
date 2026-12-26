// Pages that are too short to stand on their own in search are kept out of the index
// (noindex, follow) and out of the sitemap until they have more content.
// AdSense reviews the indexed site as a whole, so thin templated pages count against it.

export const MIN_CATEGORY_ARTICLES = 3
export const MIN_EVENT_DESCRIPTION_CHARS = 1500

const textLength = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length

export const isThinEvent = (description: string) => textLength(description || '') < MIN_EVENT_DESCRIPTION_CHARS
export const isThinCategory = (publishedCount: number) => publishedCount < MIN_CATEGORY_ARTICLES

// Facility pages are short data sheets. They were out of the index from 13 to 26 December 2026;
// people do find them in Google by plant and company name, so they are indexed again.
export const FACILITY_PAGES_INDEXED = true

export const NOINDEX = { index: false, follow: true } as const

// Tag pages are automatic lists of articles that also appear in categories and topic hubs.
// They stay out of the index unless a tag gathers a real body of coverage.
export const MIN_TAG_ITEMS = 8
export const isThinTag = (itemCount: number) => itemCount < MIN_TAG_ITEMS

// Site announcements (welcome post, product launches) are not reporting; keep them out of the index.
export const NON_EDITORIAL_CATEGORY_SLUGS = ['platform-updates']
export const isNonEditorialCategory = (slug?: string | null) => !!slug && NON_EDITORIAL_CATEGORY_SLUGS.includes(slug)
