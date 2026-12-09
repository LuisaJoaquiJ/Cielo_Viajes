'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Calendar, MapPin, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { bookingsApi } from '@/lib/api'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'
import type { Trip } from '@/types'
import PassengerFields, { type DraftPassenger } from './PassengerFields'

function blankPassenger(type: DraftPassenger['type']): DraftPassenger {
  return {
    firstName: '',
    lastName: '',
    documentType: type === 'CHILD' ? 'TI' : 'CC',
    documentNumber: '',
    birthDate: '',
    type,
    phone: '',
    email: '',
  }
}

function resizePassengers(adults: number, children: number, current: DraftPassenger[]) {
  const existingAdults = current.filter((passenger) => passenger.type !== 'CHILD')
  const existingChildren = current.filter((passenger) => passenger.type === 'CHILD')
  const next: DraftPassenger[] = []
  for (let index = 0; index < adults; index += 1) {
    next.push(existingAdults[index] ?? blankPassenger('ADULT'))
  }
  for (let index = 0; index < children; index += 1) {
    next.push(existingChildren[index] ?? blankPassenger('CHILD'))
  }
  return next
}

export default function BookingForm({
  trip,
  initialAdults,
  initialChildren,
}: {
  trip: Trip
  initialAdults: number
  initialChildren: number
}) {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const seats = Math.max(trip.availableSeats, 0)
  const [adults, setAdults] = useState(() => clamp(initialAdults || 1, 1, Math.max(seats, 1)))
  const [children, setChildren] = useState(() => clamp(initialChildren || 0, 0, Math.max(seats - 1, 0)))
  const [passengers, setPassengers] = useState<DraftPassenger[]>(() => resizePassengers(adults, children, []))
  const [specialRequests, setSpecialRequests] = useState('')
  const [saving, setSaving] = useState(false)
  const prefilled = useRef(false)

  useEffect(() => {
    if (!user || prefilled.current) return
    prefilled.current = true
    setPassengers((rows) => rows.map((row, index) => {
      if (index !== 0) return row
      return {
        ...row,
        firstName: row.firstName || user.firstName,
        lastName: row.lastName || user.lastName,
        email: row.email || user.email,
        phone: row.phone || user.phone || '',
      }
    }))
  }, [user])

  const estimated = adults * Number(trip.price) + children * Number(trip.priceChild ?? trip.price)

  const changeCounts = (nextAdults: number, nextChildren: number) => {
    const safeAdults = clamp(nextAdults, 1, Math.max(seats - nextChildren, 1))
    const safeChildren = clamp(nextChildren, 0, Math.max(seats - safeAdults, 0))
    setAdults(safeAdults)
    setChildren(safeChildren)
    setPassengers((current) => resizePassengers(safeAdults, safeChildren, current))
  }

  const updatePassenger = (index: number, field: keyof DraftPassenger, value: string) => {
    setPassengers((current) => current.map((passenger, passengerIndex) => (
      passengerIndex === index ? { ...passenger, [field]: value } : passenger
    )))
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const redirect = `/viajes/${trip.slug}/reservar?adultos=${adults}&ninos=${children}`
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(redirect)}`)
      return
    }
    if (seats < 1 || passengers.length > seats) {
      toast.error(seats < 1 ? 'Este viaje no tiene cupos' : `Solo quedan ${seats} cupos`)
      return
    }

    const problem = validatePassengers(passengers)
    if (problem) {
      toast.error(problem)
      return
    }

    setSaving(true)
    try {
      const booking = await bookingsApi.create({
        tripId: trip.id,
        specialRequests: specialRequests.trim() || undefined,
        passengers: passengers.map((passenger) => ({
          firstName: passenger.firstName.trim(),
          lastName: passenger.lastName.trim(),
          documentType: passenger.documentType,
          documentNumber: passenger.documentNumber.trim(),
          birthDate: passenger.birthDate,
          type: passenger.type,
          phone: passenger.phone.trim() || undefined,
          email: passenger.email.trim() || undefined,
          nationality: 'Colombia',
        })),
      })
      router.push(`/checkout/${booking.id}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No pudimos crear la reserva')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-[1.3fr_0.7fr]">
      <div className="space-y-5">
        <div className="public-glass-panel rounded-[28px] p-6">
          <p className="font-body text-xs font-bold uppercase tracking-[0.18em] text-cyan-200">Reserva</p>
          <h1 className="mt-2 font-display text-4xl font-bold text-white">Datos del viaje</h1>
          <p className="mt-3 font-body text-sm leading-6 text-slate-300">
            La reserva queda <strong>PENDIENTE</strong> hasta que el pago se apruebe. El total lo calcula el servidor con las tarifas del paquete.
          </p>
          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Info label="Destino / paquete" value={`${trip.destination?.name ?? trip.title}${trip.destination?.country ? `, ${trip.destination.country}` : ''}`} />
            <Info label="Salida" value={formatDate(trip.departureDate)} />
            <Info label="Regreso" value={formatDate(trip.returnDate)} />
            <Info label="Ciudad de salida" value={trip.departureCity} />
          </dl>
        </div>

        <div className="public-glass-panel rounded-[28px] p-6">
          <h2 className="font-display text-2xl font-bold text-white">Pasajeros</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Counter label="Adultos" value={adults} min={1} max={Math.max(seats - children, 1)} onChange={(value) => changeCounts(value, children)} />
            <Counter label="Niños" value={children} min={0} max={Math.max(seats - adults, 0)} onChange={(value) => changeCounts(adults, value)} />
          </div>
          <p className="mt-3 flex items-center gap-2 font-body text-xs text-slate-400">
            <Users size={13} /> {passengers.length} pasajero{passengers.length === 1 ? '' : 's'} · {seats} cupos disponibles
          </p>
        </div>

        <div className="space-y-4">
          {passengers.map((passenger, index) => (
            <PassengerFields
              key={`${passenger.type}-${index}`}
              passenger={passenger}
              index={index}
              onChange={(field, value) => updatePassenger(index, field, value)}
            />
          ))}
        </div>

        <label className="public-glass-panel block rounded-[28px] p-6">
          <span className="font-body text-sm font-semibold text-white">Solicitudes especiales</span>
          <textarea
            value={specialRequests}
            onChange={(event) => setSpecialRequests(event.target.value)}
            rows={3}
            className="mt-3 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2.5 font-body text-sm text-white outline-none placeholder:text-slate-500"
            placeholder="Alergias, celebración, silla de ruedas..."
          />
        </label>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="public-glass-panel rounded-[28px] p-6">
          <p className="font-body text-sm text-slate-400">{trip.title}</p>
          <p className="mt-2 flex items-center gap-2 font-body text-sm text-slate-300">
            <MapPin size={14} className="text-cyan-200" /> {trip.destination?.name}
          </p>
          <p className="mt-2 flex items-center gap-2 font-body text-sm text-slate-300">
            <Calendar size={14} className="text-cyan-200" /> {formatDate(trip.departureDate)}
          </p>
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="font-body text-xs uppercase tracking-wide text-slate-400">Total estimado</p>
            <p className="font-display text-4xl font-bold text-cyan-100">{formatCurrency(estimated)}</p>
            <p className="mt-2 font-body text-xs leading-5 text-slate-400">
              Este valor es una vista previa. La reserva guarda el total que calcule la API, no el que muestre el navegador.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving || seats === 0}
            className="public-primary-button mt-5 w-full rounded-2xl py-4 font-body text-base font-bold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Guardando reserva...' : seats === 0 ? 'Sin cupos' : 'Guardar reserva pendiente'}
          </button>
        </div>
      </aside>
    </form>
  )
}

function validatePassengers(passengers: DraftPassenger[]) {
  for (const [index, passenger] of passengers.entries()) {
    const who = index === 0 ? 'el titular' : `el pasajero ${index + 1}`
    if (!passenger.firstName.trim() || !passenger.lastName.trim()) return `Escribe el nombre completo de ${who}`
    if (!/^(?!PENDIENTE-).{4,}$/i.test(passenger.documentNumber.trim())) {
      return `Escribe el documento real de ${who}`
    }
    if (!passenger.birthDate) return `Indica la fecha de nacimiento de ${who}`
    if (index === 0) {
      if (!passenger.email.trim() || !passenger.email.includes('@')) return 'El titular necesita un correo'
      if (passenger.phone.trim().length < 7) return 'El titular necesita un teléfono'
    }
  }
  return null
}

function clamp(value: number, min: number, max: number) {
  if (Number.isNaN(value)) return min
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3">
      <dt className="font-body text-xs text-slate-400">{label}</dt>
      <dd className="mt-1 font-body text-sm font-semibold text-white">{value}</dd>
    </div>
  )
}

function Counter({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3">
      <p className="font-body text-sm text-white">{label}</p>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" className="h-8 w-8 rounded-lg border border-white/15 text-white" onClick={() => onChange(value - 1)} disabled={value <= min}>−</button>
        <span className="w-6 text-center font-body font-bold text-white">{value}</span>
        <button type="button" className="h-8 w-8 rounded-lg bg-cyan-300 text-slate-950" onClick={() => onChange(value + 1)} disabled={value >= max}>+</button>
      </div>
    </div>
  )
}
