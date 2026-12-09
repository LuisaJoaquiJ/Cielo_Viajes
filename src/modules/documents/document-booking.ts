export interface DocumentPassenger {
  firstName: string;
  lastName: string;
  documentType: string;
  documentNumber: string;
  type: string;
  email?: string | null;
  phone?: string | null;
}

export interface DocumentDay {
  day: number;
  title: string;
  description: string;
  activities: string[];
  meals: string[];
  accommodation?: string | null;
}

export interface DocumentBooking {
  bookingCode: string;
  totalAmount: number | string;
  specialRequests?: string | null;
  confirmedAt?: Date | null;
  createdAt: Date;
  user: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string | null;
  };
  passengers: DocumentPassenger[];
  trip: {
    title: string;
    description: string;
    departureDate: Date;
    returnDate: Date;
    durationDays: number;
    departureCity: string;
    includes: string[];
    excludes: string[];
    highlights: string[];
    destination: { name: string; country: string; city: string } | null;
    itinerary: DocumentDay[];
  };
}

export type DocumentKind = 'itinerary' | 'contract';
