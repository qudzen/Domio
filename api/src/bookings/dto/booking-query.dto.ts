import { IsEnum, IsOptional } from 'class-validator';
import { BookingStatus } from '../booking.entity';

export class BookingQueryDto {
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;
}
