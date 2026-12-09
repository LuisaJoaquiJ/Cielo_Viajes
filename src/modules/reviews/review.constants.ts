import 'dotenv/config';

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

/** Cantidad máxima de fotos por opinión. Se lee al arrancar el proceso. */
export const REVIEW_MAX_PHOTOS = readPositiveInt(
  process.env.REVIEW_MAX_PHOTOS,
  4,
);

/** Peso máximo de cada foto, en bytes. Por defecto 5 MB. */
export const REVIEW_MAX_PHOTO_BYTES = readPositiveInt(
  process.env.REVIEW_MAX_PHOTO_BYTES,
  5 * 1024 * 1024,
);

export const REVIEW_THANK_YOU_MESSAGE =
  '¡Gracias por contarnos tu experiencia! Tu opinión es muy importante para nosotros.';
