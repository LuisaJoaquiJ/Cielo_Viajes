'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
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
  const [maxIndex, setMaxIndex] = useState(0)
  const [overflow, setOverflow] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pointing, setPointing] = useState(false)
  const reduceMotion = usePrefersReducedMotion()
  const tabHidden = useDocumentHidden()
  const trackRef = useRef<HTMLDivElement>(null)
  const carouselRef = useRef<HTMLDivElement>(null)
  const scrollTargetRef = useRef<number | null>(null)

  useEffect(() => {
    let active = true
    reviewsApi.publicList()
      .then((items) => {
        if (!active) return
        const next = items ?? []
        setReviews(next)
        setStatus('ready')
        setIndex(0)
        setMaxIndex(Math.max(0, next.length - 1))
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

    const measure = () => {
      setOverflow(track.scrollWidth > track.clientWidth + 2)
      setMaxIndex(Math.max(0, track.children.length - 1))
    }
    const onScroll = () => {
      const next = nearestSlide(track)
      if (scrollTargetRef.current != null) {
        if (next === scrollTargetRef.current) scrollTargetRef.current = null
        return
      }
      setIndex((current) => (current === next ? current : next))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      track.removeEventListener('scroll', onScroll)
    }
  }, [reviews.length, status])

  const canSlide = overflow && reviews.length > 1
  const autoplay = canSlide && !reduceMotion && !paused && !hovering && !focused && !pointing && !tabHidden

  useEffect(() => {
    if (!autoplay) return
    const id = window.setTimeout(() => {
      const track = trackRef.current
      if (!track) return
      const limit = Math.max(0, track.children.length - 1)
      const next = index >= limit ? 0 : index + 1
      scrollTargetRef.current = next
      scrollTrack(track, next)
      setIndex(next)
    }, AUTOPLAY_MS)
    return () => window.clearTimeout(id)
  }, [autoplay, index])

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
    const limit = Math.max(0, track.children.length - 1)
    const target = Math.max(0, Math.min(limit, next))
    scrollTargetRef.current = target
    scrollTrack(track, target)
    setIndex(target)
    window.requestAnimationFrame(() => {
      const root = carouselRef.current
      if (root && !root.contains(document.activeElement)) setFocused(false)
    })
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!paged) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      scrollTo(index + 1)
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      scrollTo(index - 1)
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
          disabled={index <= 0}
          onClick={() => scrollTo(index - 1)}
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
          disabled={index >= maxIndex}
          onClick={() => scrollTo(index + 1)}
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

function scrollTrack(track: HTMLDivElement, next: number) {
  const slide = track.children.item(next) as HTMLElement | null
  if (!slide) return
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
  const left = slide.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft
  track.scrollTo({ left: Math.min(maxScroll, Math.max(0, left)), behavior })
}

function nearestSlide(track: HTMLDivElement) {
  const slides = Array.from(track.children) as HTMLElement[]
  if (slides.length === 0) return 0
  const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
  if (maxScroll > 0 && track.scrollLeft >= maxScroll - 2) return slides.length - 1

  const origin = track.getBoundingClientRect().left
  let closest = 0
  let best = Number.POSITIVE_INFINITY
  slides.forEach((slide, slideIndex) => {
    const delta = Math.abs(slide.getBoundingClientRect().left - origin)
    if (delta < best) {
      best = delta
      closest = slideIndex
    }
  })
  return closest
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
