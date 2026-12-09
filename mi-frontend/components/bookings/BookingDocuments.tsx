'use client'

import { useState } from 'react'
import { FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import { bookingsApi } from '@/lib/api'

export default function BookingDocuments({
  bookingId,
  paid,
}: {
  bookingId: string
  paid: boolean
}) {
  const [busy, setBusy] = useState<'itinerary' | 'contract' | null>(null)
  if (!paid) return null

  const download = async (kind: 'itinerary' | 'contract') => {
    setBusy(kind)
    try {
      await bookingsApi.downloadDocument(bookingId, kind)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo descargar el PDF')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => download('itinerary')} disabled={busy !== null} className="btn-secondary text-sm">
        <FileText size={14} /> {busy === 'itinerary' ? 'Descargando...' : 'Itinerario PDF'}
      </button>
      <button type="button" onClick={() => download('contract')} disabled={busy !== null} className="btn-secondary text-sm">
        <FileText size={14} /> {busy === 'contract' ? 'Descargando...' : 'Contrato PDF'}
      </button>
    </div>
  )
}
