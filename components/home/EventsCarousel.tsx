'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useCallback, useEffect, useRef, useState } from 'react'
import ImagePlaceholder from '@/components/ImagePlaceholder'

interface CarouselEvent {
  id: string
  slug: string
  title: string
  description?: string | null
  location: string
  startDate: string | Date
  endDate?: string | Date | null
  imageUrl?: string | null
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Event dates are calendar days, so read them in UTC
function dateRange(startRaw: string | Date, endRaw?: string | Date | null) {
  const s = new Date(startRaw)
  const e = endRaw ? new Date(endRaw) : null
  const sd = s.getUTCDate()
  const sm = s.getUTCMonth()
  const y = s.getUTCFullYear()
  if (!e || e.getTime() === s.getTime()) return `${sd} ${MONTHS_SHORT[sm]} ${y}`
  const ed = e.getUTCDate()
  const em = e.getUTCMonth()
  if (em === sm) return `${sd}–${ed} ${MONTHS_SHORT[sm]} ${y}`
  return `${sd} ${MONTHS_SHORT[sm]} – ${ed} ${MONTHS_SHORT[em]} ${e.getUTCFullYear()}`
}

// "Pan Pacific Perth, Australia" -> keep the last two parts (city, country)
function shortPlace(location: string) {
  const parts = location.split(',').map((p) => p.trim()).filter(Boolean)
  return parts.length > 2 ? parts.slice(-2).join(', ') : parts.join(', ')
}

export default function EventsCarousel({
  events,
  htmlToText,
}: {
  events: CarouselEvent[]
  htmlToText: (html: string) => string
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(0)

  const update = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setAtStart(el.scrollLeft <= 4)
    setAtEnd(el.scrollLeft >= max - 4)
    const n = Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.05))
    setPages(n)
    setPage(max <= 0 ? 0 : Math.round((el.scrollLeft / max) * (n - 1)))
  }, [])

  useEffect(() => {
    update()
    const el = trackRef.current
    if (!el) return
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [update, events.length])

  const scrollByCards = (dir: 1 | -1) => {
    const el = trackRef.current
    if (!el) return
    const card = el.querySelector<HTMLElement>('[data-card]')
    const step = card ? card.offsetWidth + 24 : el.clientWidth * 0.8
    const visible = Math.max(1, Math.floor(el.clientWidth / step))
    el.scrollBy({ left: dir * step * visible, behavior: 'smooth' })
  }

  return (
    <section className="mb-6" aria-labelledby="home-events">
      <div className="flex items-center gap-3 sm:gap-4 mb-4">
        <h2 id="home-events" className="text-2xl lg:text-3xl font-bold text-gray-900">
          Events
        </h2>
        <div className="flex-1 border-b border-gray-300" />
        {events.length > 0 && (
          <span className="hidden sm:inline text-sm text-gray-600">{events.length} upcoming</span>
        )}
        {events.length > 1 && (
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              disabled={atStart}
              aria-label="Previous events"
              className="w-11 h-11 rounded-full border border-gray-300 bg-white text-gray-700 flex items-center justify-center transition-colors hover:border-gray-900 disabled:text-gray-300 disabled:border-gray-200 disabled:cursor-default"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              disabled={atEnd}
              aria-label="Next events"
              className="w-11 h-11 rounded-full bg-gray-900 text-white flex items-center justify-center transition-colors hover:bg-lime-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-default"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </div>
        )}
        <Link href="/events" className="text-gray-600 hover:text-lime-700 font-medium text-sm transition-colors">
          View All →
        </Link>
      </div>

      {events.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-600">
          No upcoming events at the moment.{' '}
          <Link href="/events" className="font-medium text-gray-900 hover:text-lime-700 transition-colors">
            Browse all events →
          </Link>
        </div>
      ) : (
        <div className="relative">
          <div
            ref={trackRef}
            className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            tabIndex={0}
            aria-label="Upcoming events, scroll sideways for more"
          >
            {events.map((event) => {
              const d = new Date(event.startDate)
              return (
                <Link
                  key={event.id}
                  href={`/event/${event.slug}`}
                  data-card
                  className="group snap-start shrink-0 basis-[85%] sm:basis-[calc((100%-24px)/2.15)] lg:basis-[calc((100%-48px)/3.15)] bg-white rounded-xl shadow-md hover:shadow-xl transition-shadow overflow-hidden flex flex-col border border-gray-200"
                >
                  <div className="relative w-full aspect-[1200/630] bg-[#0b1220] overflow-hidden">
                    {event.imageUrl ? (
                      <Image
                        src={event.imageUrl}
                        alt=""
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                        sizes="(max-width: 640px) 85vw, (max-width: 1024px) 45vw, 400px"
                      />
                    ) : (
                      <ImagePlaceholder />
                    )}
                    <span className="absolute right-3 top-3 rounded-lg bg-white px-2.5 py-1.5 text-center leading-none shadow-sm">
                      <span className="block font-mono text-[11px] font-semibold text-lime-800">{MONTHS[d.getUTCMonth()]}</span>
                      <span className="block text-xl font-extrabold text-gray-900 mt-0.5">{d.getUTCDate()}</span>
                    </span>
                  </div>
                  <div className="p-4 flex flex-col flex-grow">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2 line-clamp-2 group-hover:text-lime-800 transition-colors">
                      {event.title}
                    </h3>
                    {event.description && (
                      <p className="text-gray-600 text-sm mb-3 line-clamp-2">{htmlToText(event.description)}</p>
                    )}
                    <div className="text-xs text-gray-600 mt-auto">
                      {dateRange(event.startDate, event.endDate)} · {shortPlace(event.location)}
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
          {/* Soft fade on whichever edge has more cards behind it */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-0 top-0 bottom-2 w-16 sm:w-24 bg-gradient-to-l from-transparent to-gray-50 transition-opacity duration-300 ${atStart ? 'opacity-0' : 'opacity-100'}`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute right-0 top-0 bottom-2 w-16 sm:w-24 bg-gradient-to-r from-transparent to-gray-50 transition-opacity duration-300 ${atEnd ? 'opacity-0' : 'opacity-100'}`}
          />
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center gap-2 mt-3" aria-hidden="true">
          {Array.from({ length: pages }).map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === page ? 'w-7 bg-gray-900' : 'w-1.5 bg-gray-300'}`}
            />
          ))}
          <span className="ml-2 text-xs text-gray-500 sm:hidden">Swipe for more</span>
        </div>
      )}
    </section>
  )
}
