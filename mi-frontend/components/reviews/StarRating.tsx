'use client'

import { Star } from 'lucide-react'

export function StarRating({
  value,
  onChange,
  size = 18,
}: {
  value: number
  onChange?: (next: number) => void
  size?: number
}) {
  if (!onChange) {
    return (
      <span style={{ display: 'inline-flex', gap: 2 }} aria-label={`${value} de 5 estrellas`}>
        {Array.from({ length: 5 }, (_, index) => {
          const filled = index < value
          return (
            <Star
              key={index}
              size={size}
              color={filled ? '#FFD47E' : 'rgba(255,255,255,0.28)'}
              fill={filled ? '#FFD47E' : 'transparent'}
            />
          )
        })}
      </span>
    )
  }

  return (
    <span style={{ display: 'inline-flex', gap: 4 }} role="radiogroup" aria-label="Calificación">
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
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              border: filled ? '1px solid rgba(255,212,126,.7)' : '1px solid rgba(255,255,255,.14)',
              background: filled ? 'rgba(255,212,126,.16)' : 'rgba(255,255,255,.04)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <Star size={size} color="#FFD47E" fill={filled ? '#FFD47E' : 'transparent'} />
          </button>
        )
      })}
    </span>
  )
}
