export const PUBLIC_RATING_MIN = 4;

export type ReviewVisibilityName = 'PUBLIC' | 'INTERNAL';

/**
 * Regla de negocio: 4 y 5 estrellas se publican; 1, 2 y 3 quedan internas.
 * El estado lo decide solo esta función. Nunca se copia un estado enviado por el cliente.
 */
export function visibilityForRating(rating: number): ReviewVisibilityName {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('La calificación debe ser un entero del 1 al 5');
  }

  return rating >= PUBLIC_RATING_MIN ? 'PUBLIC' : 'INTERNAL';
}

export function isPublishedForRating(rating: number): boolean {
  return visibilityForRating(rating) === 'PUBLIC';
}
