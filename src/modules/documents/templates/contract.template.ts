import { BRAND_NAME } from '../brand';
import { DocumentBooking } from '../document-booking';
import {
  ensureSpace,
  formatPdfDate,
  formatPdfMoney,
  pdfToBuffer,
} from '../pdf.util';
import { CONTRACT_CLAUSES } from './contract.clauses';

export function renderContractPdf(booking: DocumentBooking): Promise<Buffer> {
  return pdfToBuffer((doc) => {
    const holder = booking.passengers[0];
    const holderName = holder
      ? `${holder.firstName} ${holder.lastName}`
      : `${booking.user.firstName} ${booking.user.lastName}`;
    const documentLabel = holder
      ? `${holder.documentType} ${holder.documentNumber}`
      : 'No registrado';
    const email = holder?.email || booking.user.email;
    const phone = holder?.phone || booking.user.phone || 'No registrado';
    const destination = booking.trip.destination
      ? `${booking.trip.destination.name}, ${booking.trip.destination.country}`
      : booking.trip.title;

    doc.fillColor('#0f172a').fontSize(20).text(BRAND_NAME);
    doc.moveDown(0.2);
    doc
      .fontSize(12)
      .fillColor('#0369a1')
      .text('Contrato de servicios turísticos');
    doc
      .fontSize(8)
      .fillColor('#b45309')
      .text(
        'PLANTILLA para revisión de un abogado. No es un concepto jurídico. Las cláusulas se editan en contract.clauses.ts.',
      );
    doc.moveDown(0.6);

    doc.fontSize(11).fillColor('#0f172a').text('Datos de la reserva');
    doc.moveDown(0.3);
    line(doc, 'Código', booking.bookingCode);
    line(
      doc,
      'Fecha del documento',
      formatPdfDate(booking.confirmedAt ?? booking.createdAt),
    );
    line(doc, 'Titular', holderName);
    line(doc, 'Documento', documentLabel);
    line(doc, 'Correo', email);
    line(doc, 'Teléfono', phone);
    line(doc, 'Paquete', booking.trip.title);
    line(doc, 'Destino', destination);
    line(doc, 'Salida', formatPdfDate(booking.trip.departureDate));
    line(doc, 'Regreso', formatPdfDate(booking.trip.returnDate));
    line(doc, 'Pasajeros', String(booking.passengers.length));
    line(doc, 'Valor total', `${formatPdfMoney(booking.totalAmount)} COP`);
    line(doc, 'Estado del pago', 'Aprobado. Reserva PAGADA.');

    doc.moveDown(0.6);
    doc.fontSize(11).fillColor('#0f172a').text('Pasajeros');
    booking.passengers.forEach((passenger, index) => {
      ensureSpace(doc, 20);
      doc
        .fontSize(10)
        .text(
          `${index + 1}. ${passenger.firstName} ${passenger.lastName} — ${passenger.documentType} ${passenger.documentNumber}`,
        );
    });

    CONTRACT_CLAUSES.forEach((clause) => {
      ensureSpace(doc, 80);
      doc.moveDown(0.7);
      doc.fontSize(12).fillColor('#0f172a').text(clause.title);
      doc.moveDown(0.2);
      doc
        .fontSize(10)
        .fillColor('#334155')
        .text(clause.body, { width: 500, align: 'justify' });
    });

    ensureSpace(doc, 80);
    doc.moveDown(1);
    doc
      .fontSize(9)
      .fillColor('#64748b')
      .text(
        `Aceptación electrónica asociada a la reserva ${booking.bookingCode}. El titular declara haber leído la plantilla vigente al momento del pago.`,
      );

    doc.moveDown(0.6);
    doc
      .fontSize(8)
      .fillColor('#64748b')
      .text(`${BRAND_NAME} · contrato generado al confirmar el pago.`);
  });
}

function line(doc: PDFKit.PDFDocument, label: string, value: string) {
  doc.fontSize(10).fillColor('#0f172a').text(`${label}: ${value}`, { width: 500 });
}
