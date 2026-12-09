import { isPublishedForRating, visibilityForRating } from './review-visibility';

describe('visibilityForRating', () => {
  it.each([
    [1, 'INTERNAL', false],
    [2, 'INTERNAL', false],
    [3, 'INTERNAL', false],
    [4, 'PUBLIC', true],
    [5, 'PUBLIC', true],
  ])('rating %s queda %s y publicada=%s', (rating, visibility, published) => {
    expect(visibilityForRating(rating)).toBe(visibility);
    expect(isPublishedForRating(rating)).toBe(published);
  });

  it.each([0, 6, -1, 3.5, 4.2, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza el rating inválido %s',
    (rating) => {
      expect(() => visibilityForRating(rating)).toThrow(/entero del 1 al 5/);
    },
  );
});
