'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { CreditCard, Banknote, Building2, Smartphone, ArrowRight, Lock, CheckCircle2, Users, Calendar, MapPin } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { bookingsApi, paymentsApi } from '@/lib/api'
import BookingDocuments from '@/components/bookings/BookingDocuments'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { BRAND_NAME } from '@/lib/brand'
import { bookingDocumentsReady, formatCurrency, formatDate } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'
import type { Booking, PaymentMethod } from '@/types'

const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: LucideIcon; desc: string }[] = [
  { value: 'CREDIT_CARD',   label: 'Tarjeta de crédito',  icon: CreditCard,  desc: 'Visa, Mastercard, AmEx' },
  { value: 'DEBIT_CARD',    label: 'Tarjeta débito',      icon: CreditCard,  desc: 'Todas las entidades' },
  { value: 'MERCADO_PAGO',  label: 'Mercado Pago',        icon: Smartphone,  desc: 'Cuando la pasarela esté conectada' },
  { value: 'BANK_TRANSFER', label: 'Transferencia',       icon: Building2,   desc: 'PSE / Bancolombia' },
  { value: 'CASH',          label: 'Efectivo',            icon: Banknote,    desc: 'Lo registra un asesor' },
]

function isPaid(booking: Booking | null) {
  return booking ? bookingDocumentsReady(booking) : false
}

export default function CheckoutPage() {
  const router = useRouter()
  const params = useParams<{ bookingId: string }>()
  const bookingId = params.bookingId
  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(true)
  const [method, setMethod] = useState<PaymentMethod>('CREDIT_CARD')
  const [paying, setPaying] = useState(false)
  const [simulationEnabled, setSimulationEnabled] = useState(false)
  const [pendingNotice, setPendingNotice] = useState(false)
  const user = useAuthStore((state) => state.user)
  const canSimulate =
    simulationEnabled &&
    !!booking &&
    (user?.role === 'ADMIN' ||
      (user?.role === 'CLIENT' && user.id === booking.userId))

  useEffect(() => {
    bookingsApi.byId(bookingId)
      .then(setBooking)
      .catch(() => router.push('/mi-cuenta/reservas'))
      .finally(() => setLoading(false))
    paymentsApi.config()
      .then((config) => setSimulationEnabled(config.simulationEnabled))
      .catch(() => setSimulationEnabled(false))
  }, [bookingId, router])

  const refresh = async () => {
    const fresh = await bookingsApi.byId(bookingId)
    setBooking(fresh)
    return fresh
  }

  const handleSimulate = async () => {
    if (!booking) return
    setPaying(true)
    try {
      await paymentsApi.simulate(booking.id)
      const fresh = await refresh()
      if (isPaid(fresh)) {
        toast.success('Pago de prueba aprobado. La reserva quedó PAGADA.')
      } else {
        toast.error('El pago de prueba no quedó aprobado')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No pudimos simular el pago')
    } finally {
      setPaying(false)
    }
  }

  const handlePay = async () => {
    if (!booking) return
    setPaying(true)
    try {
      const result = await paymentsApi.initiate(booking.id, method)
      if (result.redirectUrl) {
        window.location.href = result.redirectUrl
        return
      }
      const fresh = await refresh()
      if (isPaid(fresh)) {
        toast.success('Pago aprobado. La reserva quedó PAGADA.')
      } else {
        setPendingNotice(true)
        toast('La reserva sigue PENDIENTE. Aún no hay un cobro aprobado.')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No pudimos iniciar el pago')
    } finally {
      setPaying(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-gradient-soft flex items-center justify-center">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full border-4 border-sky-200 border-t-sky-500 animate-spin mx-auto mb-4" />
        <p className="text-slate-500 font-body">Cargando reserva...</p>
      </div>
    </div>
  )

  if (!booking) return null

  if (isPaid(booking)) return (
    <div className="min-h-screen bg-gradient-soft flex items-center justify-center px-4">
      <div className="card max-w-md w-full p-10 text-center">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-teal-400 to-sky-500 flex items-center justify-center mx-auto mb-6 shadow-glow-teal">
          <CheckCircle2 size={40} className="text-white" />
        </div>
        <h1 className="font-display text-3xl font-bold text-slate-900 mb-3">
          {booking.status === 'COMPLETED' ? 'Viaje completado' : 'Reserva PAGADA'}
        </h1>
        <p className="text-slate-500 font-body mb-2">
          La reserva <strong>#{booking.bookingCode}</strong> ya tiene el pago aprobado.
        </p>
        <p className="text-slate-400 font-body text-sm mb-6">
          Descarga el itinerario y el contrato. Quedan también en tu cuenta.
        </p>
        <div className="mb-6 flex justify-center">
          <BookingDocuments bookingId={booking.id} paid />
        </div>
        <Link href="/mi-cuenta/reservas" className="btn-primary w-full justify-center">
          Ver mis reservas <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )

  const holder = booking.passengers[0]

  return (
    <div className="min-h-screen bg-gradient-soft">
      <div className="bg-cielo-dark py-5 px-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/" aria-label={BRAND_NAME} className="inline-flex">
            <BrandLogo className="h-10 w-auto" />
          </Link>
          <div className="flex items-center gap-2 text-sky-300 text-sm font-body">
            <Lock size={13} /> Reserva PENDIENTE
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-10">
        <h1 className="font-display text-4xl font-bold text-slate-900 mb-2">Completa tu reserva</h1>
        <p className="text-slate-500 font-body mb-8">
          Código #{booking.bookingCode}. El total sale de las tarifas del paquete. La reserva no queda PAGADA hasta que el pago se apruebe.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3 space-y-6">
            <div className="card p-6">
              <h2 className="font-display text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Users size={18} className="text-sky-500" /> Titular y pasajeros
              </h2>
              {holder && (
                <div className="mb-4 rounded-xl border border-sky-100 bg-sky-50 p-4 text-sm font-body text-slate-700">
                  <p className="font-semibold text-slate-900">{holder.firstName} {holder.lastName}</p>
                  <p>{holder.documentType} {holder.documentNumber}</p>
                  <p>{holder.email}</p>
                  <p>{holder.phone}</p>
                </div>
              )}
              <div className="space-y-3">
                {booking.passengers.map((passenger, index) => (
                  <div key={passenger.id ?? index} className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-100">
                    <div>
                      <p className="font-semibold text-slate-800 font-body text-sm">
                        {passenger.firstName} {passenger.lastName}
                      </p>
                      <p className="text-xs text-slate-500 font-body">
                        {passenger.type === 'ADULT' ? 'Adulto' : passenger.type === 'CHILD' ? 'Niño' : 'Infante'}
                        {' · '}{passenger.documentType} {passenger.documentNumber}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {canSimulate ? (
              <div className="card p-6 border-amber-200 bg-amber-50">
                <p className="text-xs font-bold uppercase tracking-wide text-amber-700 font-body">Modo de prueba</p>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-1 mb-2">Simular pago aprobado</h2>
                <p className="text-sm text-slate-600 font-body mb-4">
                  No se cobra dinero. Este botón solo aparece porque el servidor tiene la simulación encendida, y solo funciona para el titular de la reserva o un administrador.
                </p>
                <button onClick={handleSimulate} disabled={paying} className="btn-primary w-full justify-center text-base py-4 disabled:opacity-70">
                  {paying ? 'Procesando...' : 'Confirmar y simular pago aprobado'}
                </button>
              </div>
            ) : (
              <div className="card p-6">
                <h2 className="font-display text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <CreditCard size={18} className="text-sky-500" /> Método de pago
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PAYMENT_METHODS.map((item) => (
                    <button key={item.value} onClick={() => setMethod(item.value)}
                      className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                        method === item.value
                          ? 'border-sky-500 bg-sky-50 shadow-glass'
                          : 'border-slate-100 hover:border-sky-200 hover:bg-sky-50/50'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${method === item.value ? 'bg-gradient-to-br from-sky-500 to-teal-500' : 'bg-slate-100'}`}>
                        <item.icon size={17} className={method === item.value ? 'text-white' : 'text-slate-500'} />
                      </div>
                      <div>
                        <p className={`text-sm font-bold font-body ${method === item.value ? 'text-sky-700' : 'text-slate-700'}`}>{item.label}</p>
                        <p className="text-xs text-slate-400 font-body">{item.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
                <button onClick={handlePay} disabled={paying} className="btn-primary mt-5 w-full justify-center text-base py-4 disabled:opacity-70">
                  {paying ? 'Procesando...' : <>Iniciar pago {formatCurrency(booking.totalAmount)}</>}
                </button>
                {pendingNotice && (
                  <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 font-body">
                    La reserva sigue PENDIENTE. Iniciar el pago no la confirma y no genera los PDF.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-2">
            <div className="card p-6 sticky top-6">
              <h2 className="font-display text-xl font-bold text-slate-900 mb-4">Resumen del viaje</h2>
              <div className="relative h-40 rounded-xl overflow-hidden mb-4">
                <Image src={booking.trip.coverImage} alt={booking.trip.title} fill className="object-cover" />
                <div className="absolute inset-0 bg-gradient-card" />
                <div className="absolute bottom-3 left-3 right-3">
                  <p className="text-white font-display font-bold text-lg leading-tight line-clamp-2">{booking.trip.title}</p>
                </div>
              </div>
              <div className="space-y-3 text-sm font-body">
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin size={13} className="text-sky-500" />
                  {booking.trip.destination?.name}, {booking.trip.destination?.country}
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Calendar size={13} className="text-teal-500" />
                  {formatDate(booking.trip.departureDate)} → {formatDate(booking.trip.returnDate)}
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Users size={13} className="text-teal-500" />
                  {booking.passengers.length} pasajero{booking.passengers.length > 1 ? 's' : ''}
                </div>
              </div>
              <hr className="my-4 border-sky-50" />
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700 font-body">Total de la reserva</span>
                <span className="font-display text-2xl font-bold text-sky-600">{formatCurrency(booking.totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
