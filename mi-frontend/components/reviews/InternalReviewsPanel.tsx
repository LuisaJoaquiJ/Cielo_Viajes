'use client'

import { useEffect, useMemo, useState } from 'react'
import { Star } from 'lucide-react'
import { reviewsApi } from '@/lib/api'
import type { Review } from '@/types'

type Filter = 'pending' | 'done' | 'all'

export function InternalReviewsPanel() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState<Filter>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    reviewsApi.internalList()
      .then((items) => {
        if (!active) return
        setReviews(items ?? [])
        setNotes(Object.fromEntries((items ?? []).map((item) => [item.id, item.internalNote ?? ''])))
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'No pudimos cargar las opiniones internas.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const visible = useMemo(() => {
    if (filter === 'pending') return reviews.filter((review) => !review.followedUp)
    if (filter === 'done') return reviews.filter((review) => review.followedUp)
    return reviews
  }, [filter, reviews])

  async function save(id: string, body: { followedUp?: boolean; internalNote?: string }) {
    setSavingId(id)
    setNotice('')
    setError('')
    try {
      const updated = await reviewsApi.followUp(id, body)
      setReviews((current) => current.map((review) => (review.id === id ? { ...review, ...updated } : review)))
      if (updated.internalNote !== undefined) {
        setNotes((current) => ({ ...current, [id]: updated.internalNote ?? '' }))
      }
      setNotice('Seguimiento guardado.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el seguimiento.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900">Reseñas internas</h1>
          <p className="text-slate-500 font-body mt-1 max-w-2xl">
            Opiniones de 1 a 3 estrellas. No se muestran en la página pública. Úsalas para llamar al cliente y dejar una nota.
          </p>
        </div>
        <div className="flex gap-2">
          {([
            ['pending', 'Pendientes'],
            ['done', 'Contactadas'],
            ['all', 'Todas'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                filter === id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && <p className="text-sm font-semibold text-emerald-700">{notice}</p>}
      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-28 rounded-2xl bg-white animate-pulse" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-16 text-center text-slate-400">
          <Star className="mx-auto mb-3 opacity-40" />
          <p>No hay opiniones en esta bandeja.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((review) => {
            const name = review.customerName?.trim() || 'Cliente'
            const busy = savingId === review.id
            return (
              <article key={review.id} className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-slate-900">{name}</h2>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        review.followedUp ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}>
                        {review.followedUp ? 'Contactada' : 'Pendiente'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      {review.rating} de 5 · {formatDate(review.createdAt)}
                      {review.user?.email ? ` · ${review.user.email}` : ''}
                    </p>
                  </div>
                  <div className="flex text-amber-400" aria-label={`${review.rating} estrellas`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star key={index} size={16} fill={index < review.rating ? 'currentColor' : 'none'} />
                    ))}
                  </div>
                </div>

                <p className="mt-4 text-slate-700 leading-7">{review.comment}</p>

                {!!review.photos?.length && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {review.photos.map((photo) => (
                      <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo.url} alt={`Foto de ${name}`} className="h-20 w-20 rounded-xl object-cover border border-slate-200" />
                      </a>
                    ))}
                  </div>
                )}

                <label className="block mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Nota interna
                  <textarea
                    value={notes[review.id] ?? ''}
                    onChange={(event) => setNotes((current) => ({ ...current, [review.id]: event.target.value }))}
                    rows={3}
                    maxLength={2000}
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-800"
                    placeholder="Qué se habló con el cliente"
                  />
                </label>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => save(review.id, { followedUp: !review.followedUp })}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {review.followedUp ? 'Marcar como pendiente' : 'Marcar como contactada'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => save(review.id, { internalNote: notes[review.id] ?? '' })}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 disabled:opacity-50"
                  >
                    Guardar nota
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}
