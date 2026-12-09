import { PassengerType } from '@prisma/client';

type PriceLike = number | string | { toString(): string } | null | undefined;

export interface PricedTrip {
  price: PriceLike;
  priceChild?: PriceLike;
}

export interface PricedPassenger {
  type: PassengerType;
}

function asMoney(value: PriceLike, fallback: number): number {
  if (value == null || value === '') return fallback;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return fallback;
  return amount;
}

/**
 * Total de la reserva a partir de los precios del viaje.
 * El cliente no envía el total: adulto e infante pagan `price`, el niño paga `priceChild`
 * (o `price` si el viaje no tiene tarifa de niño).
 */
export function calculateBookingTotal(
  trip: PricedTrip,
  passengers: PricedPassenger[],
): number {
  const adultPrice = asMoney(trip.price, 0);
  const childPrice = asMoney(trip.priceChild, adultPrice);
  const total = passengers.reduce((sum, passenger) => {
    if (passenger.type === PassengerType.CHILD) return sum + childPrice;
    return sum + adultPrice;
  }, 0);
  return Math.round(total * 100) / 100;
}
