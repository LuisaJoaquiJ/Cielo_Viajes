import { BRAND_NAME } from '../brand';
import {
  ensureSpace,
  formatPdfDate,
  formatPdfMoney,
  pdfToBuffer,
} from '../pdf.util';
import { DocumentBooking } from '../document-booking';

/**
 * Recomendaciones que salen en el PDF del itinerario.
 * Se pueden editar aquí sin tocar el generador.
 */
export const ITINERARY_RECOMMENDATIONS = [
  'Lleva el documento que registraste en la reserva. El nombre debe coincidir.',
  'Llega al punto de salida con el tiempo que indique el operador.',
  'Revisa clima y ropa del destino. Las actividades al aire libre pueden moverse.',
  'Informa alergias, medicamentos o movilidad reducida antes de viajar.',
  'Guarda este itinerario y el contrato. El código de reserva es tu referencia.',
];

export function renderItineraryPdf(booking: DocumentBooking): Promise<Buffer> {
  return pdfToBuffer((doc) => {
    const trip = booking.trip;
    const destination = trip.destination
      ? `${trip.destination.city}, ${trip.destination.name} (${trip.destination.country})`
      : trip.title;

    doc.fillColor('#0f172a').fontSize(20).text(BRAND_NAME, { align: 'left' });
    doc.moveDown(0.2);
    doc.fontSize(12).fillColor('#0369a1').text('Itinerario de viaje');
    doc.moveDown(0.6);
    doc.fillColor('#0f172a').fontSize(16).text(trip.title);
    doc.moveDown(0.4);

    labeled(doc, 'Código de reserva', booking.bookingCode);
    labeled(doc, 'Estado', 'PAGADA');
    labeled(doc, 'Destino', destination);
    labeled(doc, 'Salida', formatPdfDate(trip.departureDate));
    labeled(doc, 'Regreso', formatPdfDate(trip.returnDate));
    labeled(doc, 'Duración', `${trip.durationDays} días`);
    labeled(doc, 'Ciudad de salida', trip.departureCity);
    labeled(doc, 'Pasajeros', String(booking.passengers.length));
    labeled(doc, 'Total pagado', formatPdfMoney(booking.totalAmount));

    section(doc, 'Pasajeros');
    booking.passengers.forEach((passenger, index) => {
      ensureSpace(doc, 36);
      doc
        .fontSize(10)
        .fillColor('#0f172a')
        .text(
          `${index + 1}. ${passenger.firstName} ${passenger.lastName} · ${passenger.documentType} ${passenger.documentNumber} · ${passengerLabel(passenger.type)}`,
        );
    });

    section(doc, 'Servicios incluidos');
    bulletList(
      doc,
      trip.includes,
      'El paquete no detalla servicios incluidos.',
    );

    if (trip.excludes.length > 0) {
      section(doc, 'No incluye');
      bulletList(doc, trip.excludes, '');
    }

    section(doc, 'Itinerario y actividades');
    if (trip.itinerary.length === 0) {
      doc.fontSize(10).fillColor('#334155').text(trip.description);
    } else {
      trip.itinerary.forEach((day) => {
        ensureSpace(doc, 72);
        doc.moveDown(0.4);
        doc
          .fontSize(12)
          .fillColor('#0f172a')
          .text(`Día ${day.day}. ${day.title}`);
        doc
          .fontSize(10)
          .fillColor('#334155')
          .text(day.description, { width: 500 });
        if (day.activities.length > 0) {
          doc.text(`Actividades: ${day.activities.join(', ')}`);
        }
        if (day.meals.length > 0) {
          doc.text(`Comidas: ${day.meals.join(', ')}`);
        }
        if (day.accommodation) {
          doc.text(`Alojamiento: ${day.accommodation}`);
        }
      });
    }

    section(doc, 'Recomendaciones');
    bulletList(doc, ITINERARY_RECOMMENDATIONS, '');
    if (booking.specialRequests) {
      ensureSpace(doc, 48);
      doc.moveDown(0.4);
      doc.fontSize(10).fillColor('#0f172a').text('Solicitudes de la reserva');
      doc.fillColor('#334155').text(booking.specialRequests);
    }

    doc.moveDown(1);
    doc
      .fontSize(8)
      .fillColor('#64748b')
      .text(`${BRAND_NAME} · itinerario generado al confirmar el pago.`);
  });
}

function section(doc: PDFKit.PDFDocument, title: string) {
  ensureSpace(doc, 48);
  doc.moveDown(0.8);
  doc.fontSize(13).fillColor('#0369a1').text(title);
  doc.moveDown(0.3);
}

function labeled(doc: PDFKit.PDFDocument, label: string, value: string) {
  doc.fontSize(10).fillColor('#0f172a').text(`${label}: ${value}`, { width: 500 });
}

function bulletList(doc: PDFKit.PDFDocument, items: string[], empty: string) {
  if (items.length === 0) {
    if (empty) doc.fontSize(10).fillColor('#334155').text(empty);
    return;
  }
  items.forEach((item) => {
    ensureSpace(doc, 28);
    doc.fontSize(10).fillColor('#0f172a').text(`•  ${item}`, { width: 500 });
  });
}

function passengerLabel(type: string) {
  if (type === 'CHILD') return 'Niño';
  if (type === 'INFANT') return 'Infante';
  return 'Adulto';
}
