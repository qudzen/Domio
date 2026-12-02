const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function calculateNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    throw new Error('Некорректная дата');
  }
  return Math.round((end - start) / MS_PER_DAY);
}

export function calculateTotalPrice(
  checkIn: string,
  checkOut: string,
  pricePerNight: number,
): number {
  return calculateNights(checkIn, checkOut) * pricePerNight;
}
