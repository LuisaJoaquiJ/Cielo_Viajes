'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { reviewsApi } from '@/lib/api'
import type { Review } from '@/types'
import { StarRating } from './StarRating'

const AUTOPLAY_MS = 5000

export function PublicReviewList({
  reloadKey = 0,
  paused = false,
}: {
  reloadKey?: number
  paused?: boolean
}) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [index, setIndex] = useState(0)
  const [overflow, setOverflow] = useState(false)
  const [forwardIndex, setForwardIndex] = useState<number | null>(null)
  const [backIndex, setBackIndex] = useState(0)
  const [layoutEpoch, setLayoutEpoch] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pointing, setPointing] = useState(false)
  const reduceMotion = usePrefersReducedMotion()
  const tabHidden = useDocumentHidden()
  const trackRef = useRef<HTMLDivElement>(null)
  const carouselRef = useRef<HTMLDivElement>(null)
  const scrollTargetRef = useRef<number | null>(null)
  const indexRef = useRef(0)

  useEffect(() => {
    let active = true
    reviewsApi.publicList()
      .then((items) => {
        if (!active) return
        const next = items ?? []
        indexRef.current = 0
        const track = trackRef.current
        parkAtStart(track, scrollTargetRef)
        setReviews(next)
        setStatus('ready')
        setIndex(0)
        setBackIndex(0)
        setForwardIndex(track ? stepForward(track, 0) : (next.length > 1 ? 1 : null))
        setLayoutEpoch((value) => value + 1)
      })
      .catch(() => {
        if (!active) return
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    const track = trackRef.current
    if (!track || status !== 'ready' || reviews.length === 0) return

    const syncStops = (current: number) => {
      setForwardIndex(stepForward(track, current))
      setBackIndex(stepBack(track, current))
    }
    const measure = () => {
      setOverflow(track.scrollWidth > track.clientWidth + 2)
      syncStops(indexRef.current)
    }
    const onScroll = () => {
      const pending = scrollTargetRef.current
      if (pending != null) {
        if (Math.abs(track.scrollLeft - scrollLeftFor(track, pending)) <= 2) {
          scrollTargetRef.current = null
        }
        return
      }
      const next = indexForScroll(track)
      if (indexRef.current === next) return
      indexRef.current = next
      setIndex(next)
      syncStops(next)
    }
    parkAtStart(track, scrollTargetRef)
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      track.removeEventListener('scroll', onScroll)
    }
  }, [reviews.length, status, layoutEpoch])

  const canSlide = overflow && reviews.length > 1
  const autoplay = canSlide && !reduceMotion && !paused && !hovering && !focused && !pointing && !tabHidden

  const moveTo = useCallback((track: HTMLDivElement, next: number) => {
    const limit = Math.max(0, track.children.length - 1)
    const target = Math.max(0, Math.min(limit, next))
    const left = scrollLeftFor(track, target)
    if (Math.abs(track.scrollLeft - left) <= 2) {
      scrollTargetRef.current = null
    } else {
      scrollTargetRef.current = target
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      track.scrollTo({ left, behavior })
    }
    indexRef.current = target
    setIndex(target)
    setForwardIndex(stepForward(track, target))
    setBackIndex(stepBack(track, target))
    window.requestAnimationFrame(() => {
      const root = carouselRef.current
      if (root && !root.contains(document.activeElement)) setFocused(false)
    })
  }, [])

  useEffect(() => {
    if (!autoplay) return
    const id = window.setTimeout(() => {
      const track = trackRef.current
      if (!track) return
      const next = stepForward(track, index)
      const dest = next == null ? 0 : next
      moveTo(track, dest)
    }, AUTOPLAY_MS)
    return () => window.clearTimeout(id)
  }, [autoplay, index, moveTo])

  useEffect(() => {
    const root = carouselRef.current
    if (!root || root.contains(document.activeElement)) return
    setFocused(false)
  }, [index])

  useEffect(() => {
    if (!pointing) return
    const stop = () => setPointing(false)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [pointing])

  if (status === 'loading') {
    return (
      <div className="cv-review-track is-pair" aria-busy="true">
        {[0, 1].map((item) => (
          <div key={item} className="cv-review-slide">
            <div className="cv-review-card cv-review-skeleton" />
          </div>
        ))}
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="cv-review-track is-single reveal" style={{ '--reveal-delay': '120ms' } as React.CSSProperties}>
        <article className="cv-review-slide">
          <div className="cv-review-card">
            <p className="cv-review-empty">
              No pudimos cargar las opiniones en este momento. Puedes dejar la tuya igual.
            </p>
          </div>
        </article>
      </div>
    )
  }

  if (reviews.length === 0) {
    return (
      <div className="cv-review-track is-single reveal" style={{ '--reveal-delay': '120ms' } as React.CSSProperties}>
        <article className="cv-review-slide">
          <div className="cv-review-card">
            <h3 className="cv-d cv-review-empty-title">Todavía no hay opiniones publicadas</h3>
            <p className="cv-review-empty">
              Cuando alguien comparta cómo le fue en su viaje, la verás aquí. ¡Anímate a ser la primera!
            </p>
          </div>
        </article>
      </div>
    )
  }

  const mode = reviews.length === 1 ? 'is-single' : reviews.length === 2 ? 'is-pair' : 'is-carousel'
  const paged = canSlide || (!overflow && reviews.length > 2)

  function scrollTo(next: number) {
    const track = trackRef.current
    if (!track) return
    moveTo(track, next)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const track = trackRef.current
    if (!paged || !track) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      const next = stepForward(track, index)
      if (next != null) scrollTo(next)
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      scrollTo(stepBack(track, index))
    }
  }

  return (
    <div
      ref={carouselRef}
      className={`${paged ? 'cv-review-carousel is-paged' : 'cv-review-carousel'} reveal`}
      style={{ '--reveal-delay': '120ms' } as React.CSSProperties}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false)
      }}
      onPointerDown={() => {
        scrollTargetRef.current = null
        setPointing(true)
      }}
    >
      {paged && (
        <button
          type="button"
          className="cv-review-arrow is-prev"
          aria-label="Opinión anterior"
          disabled={backIndex === index}
          onClick={() => scrollTo(backIndex)}
        >
          <ChevronLeft size={22} />
        </button>
      )}

      <div
        ref={trackRef}
        className={`cv-review-track ${mode}`}
        tabIndex={paged ? 0 : undefined}
        onKeyDown={onKeyDown}
        aria-label="Opiniones de clientes"
        aria-roledescription={paged ? 'carrusel' : undefined}
      >
        {reviews.map((review, cardIndex) => (
          <ReviewCard key={review.id} review={review} index={cardIndex} />
        ))}
      </div>

      {paged && (
        <button
          type="button"
          className="cv-review-arrow is-next"
          aria-label="Opinión siguiente"
          disabled={forwardIndex == null}
          onClick={() => { if (forwardIndex != null) scrollTo(forwardIndex) }}
        >
          <ChevronRight size={22} />
        </button>
      )}

      {paged && (
        <div className="cv-review-dots" role="tablist" aria-label="Elegir opinión">
          {reviews.map((review, dot) => (
            <button
              key={review.id}
              type="button"
              role="tab"
              aria-selected={dot === index}
              aria-label={`Opinión ${dot + 1} de ${reviews.length}`}
              onClick={() => scrollTo(dot)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia('(prefers-reduced-motion: reduce)')
      media.addEventListener('change', notify)
      return () => media.removeEventListener('change', notify)
    },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  )
}

function useDocumentHidden() {
  return useSyncExternalStore(
    (notify) => {
      document.addEventListener('visibilitychange', notify)
      return () => document.removeEventListener('visibilitychange', notify)
    },
    () => document.hidden,
    () => false,
  )
}

function parkAtStart(track: HTMLDivElement | null, scrollTargetRef: { current: number | null }) {
  if (!track || track.scrollLeft <= 2) {
    scrollTargetRef.current = null
    return
  }
  scrollTargetRef.current = 0
  const previous = track.style.scrollBehavior
  track.style.scrollBehavior = 'auto'
  track.scrollLeft = 0
  if (previous) track.style.scrollBehavior = previous
  else track.style.removeProperty('scroll-behavior')
  if (track.scrollLeft <= 2) scrollTargetRef.current = null
}

function scrollLeftFor(track: HTMLDivElement, index: number) {
  const slide = track.children.item(index) as HTMLElement | null
  if (!slide) return 0
  const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
  const raw = slide.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft
  return Math.min(maxScroll, Math.max(0, raw))
}

function samePlace(a: number, b: number) {
  return Math.abs(a - b) <= 2
}

function stepForward(track: HTMLDivElement, index: number) {
  const here = scrollLeftFor(track, index)
  const last = track.children.length - 1
  for (let next = index + 1; next <= last; next += 1) {
    if (!samePlace(scrollLeftFor(track, next), here)) return next
  }
  return null
}

function stepBack(track: HTMLDivElement, index: number) {
  const here = scrollLeftFor(track, index)
  for (let previous = index - 1; previous >= 0; previous -= 1) {
    if (!samePlace(scrollLeftFor(track, previous), here)) return previous
  }
  return index
}

function indexForScroll(track: HTMLDivElement) {
  const last = track.children.length - 1
  let best = 0
  let bestDelta = Number.POSITIVE_INFINITY
  const position = track.scrollLeft
  for (let current = 0; current <= last; current += 1) {
    const delta = Math.abs(scrollLeftFor(track, current) - position)
    if (delta < bestDelta - 0.5) {
      best = current
      bestDelta = delta
    } else if (Math.abs(delta - bestDelta) <= 0.5) {
      best = current
    }
  }
  return best
}

function ReviewCard({ review, index }: { review: Review; index: number }) {
  const name = review.customerName?.trim() || 'Cliente'
  return (
    <article
      className="cv-review-slide reveal-pop"
      style={{ '--reveal-delay': `${index * 110}ms` } as React.CSSProperties}
    >
      <div className="cv-review-card">
        <div className="cv-review-card-top">
          <div className="cv-review-person">
            <div className="cv-review-avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</div>
            <div>
              <strong>{name}</strong>
              <span>{formatDate(review.createdAt)}</span>
            </div>
          </div>
          <StarRating value={review.rating} />
        </div>
        {review.title && <h3 className="cv-d cv-review-title">{review.title}</h3>}
        <p className="cv-review-comment">{review.comment}</p>
        {!!review.photos?.length && (
          <div className="cv-review-photos">
            {review.photos.map((photo) => (
              <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={`Foto compartida por ${name}`} />
              </a>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}
