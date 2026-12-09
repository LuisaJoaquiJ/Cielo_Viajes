'use client'

import { useEffect, useState } from 'react'
import { reviewsApi } from '@/lib/api'
import type { Review } from '@/types'
import { StarRating } from './StarRating'

export function PublicReviewList({ reloadKey = 0 }: { reloadKey?: number }) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let active = true
    reviewsApi.publicList()
      .then((items) => {
        if (!active) return
        setReviews(items ?? [])
        setStatus('ready')
      })
      .catch(() => {
        if (!active) return
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  if (status === 'loading') {
    return (
      <div className="cv-review-list" aria-busy="true">
        {[0, 1].map((item) => (
          <div key={item} className="cv-review-card" style={{ minHeight: 140, opacity: 0.45 }} />
        ))}
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="cv-review-card">
        <p style={{ color: 'rgba(255,255,255,.7)', lineHeight: 1.7, margin: 0 }}>
          No pudimos cargar las opiniones en este momento. Puedes dejar la tuya igual.
        </p>
      </div>
    )
  }

  if (reviews.length === 0) {
    return (
      <div className="cv-review-card">
        <h3 style={{ color: 'white', marginTop: 0 }}>Todavía no hay opiniones publicadas</h3>
        <p style={{ color: 'rgba(255,255,255,.62)', lineHeight: 1.7 }}>
          Cuando alguien comparta cómo le fue en su viaje, la verás aquí. ¡Anímate a ser la primera!
        </p>
      </div>
    )
  }

  return (
    <div className="cv-review-list">
      {reviews.map((review) => {
        const name = review.customerName?.trim() || 'Cliente'
        return (
          <article key={review.id} className="cv-review-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div style={avatarStyle}>{name.charAt(0).toUpperCase()}</div>
                <div>
                  <strong style={{ color: 'white', display: 'block' }}>{name}</strong>
                  <span style={{ color: 'rgba(255,255,255,.4)', fontSize: 12 }}>
                    {formatDate(review.createdAt)}
                  </span>
                </div>
              </div>
              <StarRating value={review.rating} />
            </div>
            {review.title && (
              <h3 style={{ color: 'white', fontSize: 18, margin: '16px 0 0' }}>{review.title}</h3>
            )}
            <p style={{ color: 'rgba(255,255,255,.74)', lineHeight: 1.7, marginBottom: 0 }}>{review.comment}</p>
            {!!review.photos?.length && (
              <div className="cv-review-photos">
                {review.photos.map((photo) => (
                  <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer">
                    {/* El dominio de la foto depende del almacenamiento (disco local o bucket). */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.url} alt={`Foto compartida por ${name}`} />
                  </a>
                ))}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

const avatarStyle: React.CSSProperties = {
  width: 42,
  height: 42,
  borderRadius: 14,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'linear-gradient(135deg,#00E5FF,#008CFF)',
  color: '#03111A',
  fontWeight: 800,
}
