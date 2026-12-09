'use client'

import { useEffect, useRef, useState } from 'react'
import { reviewsApi } from '@/lib/api'
import { StarRating } from './StarRating'

const MAX_PHOTOS = 4
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export function ReviewForm({ onSubmitted }: { onSubmitted?: () => void }) {
  const [rating, setRating] = useState(0)
  const [customerName, setCustomerName] = useState('')
  const [comment, setComment] = useState('')
  const [photos, setPhotos] = useState<Array<{ file: File; url: string }>>([])
  const photosRef = useRef<Array<{ file: File; url: string }>>([])
  const [company, setCompany] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [thanks, setThanks] = useState('')

  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url))
    }
  }, [])

  function remember(next: Array<{ file: File; url: string }>) {
    photosRef.current = next
    return next
  }

  function clearPhotos() {
    setPhotos((current) => {
      current.forEach((photo) => URL.revokeObjectURL(photo.url))
      return remember([])
    })
  }

  function reset() {
    setRating(0)
    setCustomerName('')
    setComment('')
    clearPhotos()
    setCompany('')
    setError('')
    setThanks('')
  }

  function onFiles(list: FileList | null) {
    const next = Array.from(list ?? [])
    if (photos.length + next.length > MAX_PHOTOS) {
      setError(`Puedes adjuntar hasta ${MAX_PHOTOS} fotos.`)
      return
    }
    for (const file of next) {
      if (file.type && !ACCEPTED.includes(file.type)) {
        setError('Solo aceptamos fotos JPG, PNG, WEBP o GIF.')
        return
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError('Cada foto puede pesar como máximo 5 MB.')
        return
      }
    }
    setError('')
    setPhotos((current) => remember([
      ...current,
      ...next.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]))
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (rating < 1) {
      setError('Elige una calificación de 1 a 5 estrellas.')
      return
    }
    if (customerName.trim().length < 2) {
      setError('Escribe tu nombre.')
      return
    }
    if (comment.trim().length < 2) {
      setError('Cuéntanos un poco más en el comentario.')
      return
    }

    setSending(true)
    setError('')
    try {
      const result = await reviewsApi.submit({
        rating,
        customerName: customerName.trim(),
        comment: comment.trim(),
        photos: photos.map((photo) => photo.file),
        company: company.trim() || undefined,
      })
      setThanks(result.message)
      setRating(0)
      setCustomerName('')
      setComment('')
      clearPhotos()
      setCompany('')
      onSubmitted?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar tu opinión. Inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  if (thanks) {
    return (
      <div className="cv-review-card">
        <p className="section-kicker" style={{ color: '#A8E063', fontSize: 11, fontWeight: 800, letterSpacing: '0.18em' }}>
          LISTO
        </p>
        <h3 style={{ color: 'white', fontSize: 28, margin: '14px 0 10px' }}>Recibimos tu opinión</h3>
        <p style={{ color: 'rgba(255,255,255,.72)', lineHeight: 1.7, marginBottom: 22 }}>{thanks}</p>
        <button type="button" className="btn-o" onClick={reset}>Escribir otra</button>
      </div>
    )
  }

  return (
    <form className="cv-review-card" onSubmit={onSubmit}>
      <h3 style={{ color: 'white', fontSize: 26, margin: '0 0 6px' }}>Cuéntanos cómo te fue</h3>
      <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 14, lineHeight: 1.6, marginTop: 0 }}>
        Tu nombre, una calificación y un comentario. Las fotos son opcionales.
      </p>

      <label style={labelStyle}>
        Calificación
        <StarRating value={rating} onChange={setRating} />
      </label>

      <label style={labelStyle}>
        Tu nombre
        <input
          className="cv-review-input"
          value={customerName}
          onChange={(event) => setCustomerName(event.target.value)}
          maxLength={80}
          required
          placeholder="Cómo quieres que aparezca"
          autoComplete="name"
        />
      </label>

      <label style={labelStyle}>
        Comentario
        <textarea
          className="cv-review-input"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={2000}
          required
          rows={5}
          placeholder="Qué te gustó o qué podemos mejorar"
        />
      </label>

      <label style={labelStyle}>
        Fotos del viaje (opcional)
        <input
          className="cv-review-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={(event) => {
            onFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <span style={{ fontSize: 12, color: 'rgba(255,255,255,.4)', fontWeight: 500 }}>
          Hasta 4 imágenes, máximo 5 MB cada una.
        </span>
      </label>

      {photos.length > 0 && (
        <div className="cv-review-previews">
          {photos.map((photo, index) => (
            <div key={photo.url} style={{ position: 'relative' }}>
              {/* Las vistas previas son archivos locales del navegador. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Vista previa ${index + 1}`} />
              <button
                type="button"
                onClick={() => setPhotos((current) => {
                  const removed = current[index]
                  if (removed) URL.revokeObjectURL(removed.url)
                  return remember(current.filter((_, photoIndex) => photoIndex !== index))
                })}
                aria-label={`Quitar foto ${index + 1}`}
                style={removeStyle}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      >
        <label>
          Empresa
          <input
            tabIndex={-1}
            autoComplete="off"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
          />
        </label>
      </div>

      {error && <p role="alert" style={{ color: '#FF8A9A', fontSize: 14, margin: '4px 0 0' }}>{error}</p>}

      <button className="btn-p" type="submit" disabled={sending} style={{ marginTop: 8, justifyContent: 'center' }}>
        {sending ? 'Enviando…' : 'Enviar opinión'}
      </button>
    </form>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  color: 'rgba(255,255,255,.78)',
  fontSize: 13,
  fontWeight: 700,
  marginTop: 16,
}

const removeStyle: React.CSSProperties = {
  position: 'absolute',
  top: 6,
  right: 6,
  width: 24,
  height: 24,
  borderRadius: 99,
  border: 0,
  background: 'rgba(0,0,0,.65)',
  color: 'white',
  cursor: 'pointer',
}
