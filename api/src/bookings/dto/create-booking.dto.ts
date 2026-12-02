import { IsInt, Matches, Min } from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreateBookingDto {
  @IsInt()
  listingId: number;

  @Matches(DATE_PATTERN, { message: 'checkIn в формате YYYY-MM-DD' })
  checkIn: string;

  @Matches(DATE_PATTERN, { message: 'checkOut в формате YYYY-MM-DD' })
  checkOut: string;

  @IsInt()
  @Min(1, { message: 'Минимум один гость' })
  guestsCount: number;
}
