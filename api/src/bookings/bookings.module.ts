import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Listing } from '../listings/listing.entity';
import { BlockedDatesController } from './blocked-dates.controller';
import { BlockedDate } from './blocked-date.entity';
import { Booking } from './booking.entity';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [TypeOrmModule.forFeature([Booking, BlockedDate, Listing])],
  controllers: [BookingsController, BlockedDatesController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
