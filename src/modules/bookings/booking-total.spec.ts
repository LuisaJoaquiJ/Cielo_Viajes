import { PassengerType } from '@prisma/client';
import { calculateBookingTotal } from './booking-total';

describe('calculateBookingTotal', () => {
  const trip = { price: '1500000.00', priceChild: '900000.50' };

  it('suma adultos, niños e infantes con la tarifa del viaje', () => {
    const total = calculateBookingTotal(trip, [
      { type: PassengerType.ADULT },
      { type: PassengerType.ADULT },
      { type: PassengerType.CHILD },
      { type: PassengerType.INFANT },
    ]);

    expect(total).toBe(1500000 * 3 + 900000.5);
  });

  it('usa la tarifa de adulto cuando el viaje no tiene tarifa de niño', () => {
    const total = calculateBookingTotal({ price: 200000, priceChild: null }, [
      { type: PassengerType.CHILD },
    ]);

    expect(total).toBe(200000);
  });

  it('no recibe un total enviado por el cliente', () => {
    const total = calculateBookingTotal(trip, [{ type: PassengerType.ADULT }]);
    expect(total).toBe(1500000);
  });
});
