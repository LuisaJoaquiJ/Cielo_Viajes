/**
 * PLANTILLA — REVISAR CON UN ABOGADO ANTES DE USARLA CON CLIENTES.
 *
 * Esto no es asesoría legal. Son cláusulas base, en español y pensadas para
 * una agencia de turismo en Colombia, para que el dueño las edite en ESTE
 * archivo. El generador del PDF solo las imprime; no las interpreta.
 *
 * Referencias que un abogado debería contrastar con la operación real:
 * Ley 300 de 1996 (Ley General de Turismo) y normas que la modifican,
 * Decreto 1074 de 2015, Ley 1480 de 2011 (Estatuto del Consumidor)
 * y Ley 1581 de 2012 (protección de datos personales).
 */
export interface ContractClause {
  title: string;
  body: string;
}

export const CONTRACT_CLAUSES: ContractClause[] = [
  {
    title: '1. Partes y objeto',
    body: "Blue's Travels (en adelante, la Agencia) intermedia o presta los servicios turísticos descritos en esta reserva. El titular y los demás pasajeros (en adelante, el Viajero) contratan ese paquete en las fechas, destino y valor que figuran arriba. Los hoteles, transportadores y guías son prestadores independientes, salvo que la Agencia indique por escrito que opera el servicio de forma directa.",
  },
  {
    title: '2. Precio y pago',
    body: 'El valor total es el calculado por la Agencia a partir de las tarifas vigentes del paquete. La reserva queda PENDIENTE hasta que el pago figure como aprobado. No se entregan documentos de viaje ni se descuentan cupos antes de ese momento. El pago simulado, si aparece, solo existe en entornos de prueba y no constituye un recaudo real.',
  },
  {
    title: '3. Documentos y datos del viajero',
    body: 'El Viajero garantiza que el nombre, el documento de identidad, el correo y el teléfono son reales y coinciden con los documentos de viaje. La Agencia puede negar el embarque o el servicio si el prestador exige datos que el Viajero no entregó a tiempo. [Completar: plazos de corrección de nombres y costo de cambios.]',
  },
  {
    title: '4. Itinerario',
    body: 'El itinerario describe el plan previsto. El orden de actividades, el hotel de la misma categoría o los horarios pueden cambiar por clima, cupos del prestador o causa operativa. Un cambio de ese tipo no es, por sí solo, incumplimiento, siempre que se conserve el destino y la categoría esencial del paquete. [Completar: qué cambios dan derecho a reembolso o a no viajar.]',
  },
  {
    title: '5. Cancelación y reembolso',
    body: 'El Viajero puede solicitar la cancelación desde su cuenta. Las retenciones, los plazos y el reembolso dependen de las condiciones del prestador y de la política de la Agencia, que debe anexarse o escribirse aquí antes de publicar esta plantilla. Esta cláusula NO fija porcentajes a propósito: un abogado debe dejarlos por escrito. Si el pago aún no está aprobado, la reserva se puede cancelar sin cobro de la Agencia.',
  },
  {
    title: '6. Obligaciones del viajero',
    body: 'El Viajero llega a la hora indicada, porta los documentos exigidos por las autoridades y por el prestador, informa alergias o condiciones de salud relevantes y cumple las normas del destino. La Agencia no responde por negación de ingreso, visas, vacunas o multas que dependan del Viajero.',
  },
  {
    title: '7. Responsabilidad',
    body: 'La Agencia responde por la gestión de la reserva y por la información que ella misma entregó. Los hechos del transportador, del hotel o de un guía independiente se reclaman también ante ese prestador, sin perjuicio de los derechos que la Ley 1480 de 2011 reconozca al consumidor frente a quien ofreció el paquete. [Completar: tope de responsabilidad y seguro de viaje, si existe.]',
  },
  {
    title: '8. Datos personales',
    body: 'Los datos del titular y de los pasajeros se usan para emitir la reserva, emitir estos documentos y coordinar el viaje con los prestadores. El tratamiento debe cumplir la Ley 1581 de 2012 y la política de privacidad de la Agencia. [Completar: responsable, correo de habeas data y plazo de conservación.]',
  },
  {
    title: '9. Ley aplicable',
    body: 'Este contrato se rige por las leyes de la República de Colombia. Las dudas se intentan resolver primero de forma directa con la Agencia. [Completar: ciudad y mecanismo de solución de controversias.]',
  },
  {
    title: '10. Aceptación',
    body: 'Al confirmar el pago, el titular acepta esta plantilla en nombre propio y declara contar con autorización de los demás pasajeros para entregar sus datos. La aceptación electrónica queda registrada con el código de reserva y la fecha de pago. Si una cláusula de esta plantilla no fue revisada por un abogado, no debe ofrecerse al público.',
  },
];
