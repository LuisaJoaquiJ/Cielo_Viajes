import { notFound } from 'next/navigation'
import { tripsApi } from '@/lib/api'
import BookingForm from '@/components/bookings/BookingForm'
import type { Trip } from '@/types'

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ adultos?: string; ninos?: string }>
}

export default async function ReservarPage({ params, searchParams }: Props) {
  const { slug } = await params
  const query = await searchParams
  let trip: Trip
  try {
    trip = await tripsApi.bySlug(slug)
  } catch {
    notFound()
  }

  return (
    <section className="px-4 pb-16 pt-28">
      <div className="mx-auto max-w-6xl">
        <BookingForm
          trip={trip}
          initialAdults={Number(query.adultos ?? 1)}
          initialChildren={Number(query.ninos ?? 0)}
        />
      </div>
    </section>
  )
}
