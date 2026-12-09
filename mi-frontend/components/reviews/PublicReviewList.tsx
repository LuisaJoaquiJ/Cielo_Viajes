'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { reviewsApi } from '@/lib/api'
import type { Review } from '@/types'
import { StarRating } from './StarRating'

export function PublicReviewList({ reloadKey = 0 }: { reloadKey?: number }) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [index, setIndex] = useState(0)
  const trackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    reviewsApi.publicList()
      .then((items) => {
        if (!active) return
        const next = items ?? []
        setReviews(next)
        setStatus('ready')
        setIndex(0)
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
    if (!track || reviews.length < 3) return

    const onScroll = () => setIndex(nearestSlide(track))
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => track.removeEventListener('scroll', onScroll)
  }, [reviews.length])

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
      <div className="cv-review-track is-single">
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
      <div className="cv-review-track is-single">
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
  const paged = reviews.length > 2

  function scrollTo(next: number) {
    const track = trackRef.current
    const slide = track?.children.item(next) as HTMLElement | null
    if (!track || !slide) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    const left = slide.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft
    track.scrollTo({ left, behavior })
    setIndex(next)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!paged) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      scrollTo(Math.min(reviews.length - 1, index + 1))
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      scrollTo(Math.max(0, index - 1))
    }
  }

  return (
    <div className={paged ? 'cv-review-carousel is-paged' : 'cv-review-carousel'}>
      {paged && (
        <button
          type="button"
          className="cv-review-arrow is-prev"
          aria-label="Opinión anterior"
          disabled={index === 0}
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
        {reviews.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      {paged && (
        <button
          type="button"
          className="cv-review-arrow is-next"
          aria-label="Opinión siguiente"
          disabled={index >= reviews.length - 1}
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

function ReviewCard({ review }: { review: Review }) {
  const name = review.customerName?.trim() || 'Cliente'
  return (
    <article className="cv-review-slide">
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

function nearestSlide(track: HTMLDivElement) {
  const slides = Array.from(track.children) as HTMLElement[]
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

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}
