'use client'

import { Star } from 'lucide-react'

export function StarRating({
  value,
  onChange,
  size,
  large = false,
}: {
  value: number
  onChange?: (next: number) => void
  size?: number
  large?: boolean
}) {
  const icon = size ?? (large ? 32 : 18)
  if (!onChange) {
    return (
      <span className="cv-review-stars" style={{ display: 'inline-flex', gap: 2 }} aria-label={`${value} de 5 estrellas`}>
        {Array.from({ length: 5 }, (_, index) => {
          const filled = index < value
          return (
            <Star
              key={index}
              size={icon}
              color="#FFD47E"
              fill={filled ? '#FFD47E' : 'transparent'}
              style={{ opacity: filled ? 1 : 0.35 }}
            />
          )
        })}
      </span>
    )
  }

  return (
    <span className={large ? 'cv-review-stars cv-review-stars-lg' : 'cv-review-stars'} role="radiogroup" aria-label="Calificación">
      {Array.from({ length: 5 }, (_, index) => {
        const star = index + 1
        const filled = star <= value
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
            onClick={() => onChange(star)}
          >
            <Star size={icon} color="#FFD47E" fill={filled ? '#FFD47E' : 'transparent'} />
          </button>
        )
      })}
    </span>
  )
}
