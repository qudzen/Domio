import { calculateNights, calculateTotalPrice } from './booking-price';

describe('booking-price', () => {
  it('считает количество ночей и стоимость', () => {
    expect(calculateNights('2026-01-01', '2026-01-04')).toBe(3);
    expect(calculateNights('2026-01-01', '2026-01-02')).toBe(1);
    expect(calculateTotalPrice('2026-01-01', '2026-01-04', 2500)).toBe(7500);
  });

  it('бросает ошибку на некорректной дате', () => {
    expect(() => calculateNights('не-дата', '2026-01-04')).toThrow();
  });
});
