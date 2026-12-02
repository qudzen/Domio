import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../users/user.entity';
import type { PublicUser } from '../users/user.types';
import { BookingsService } from './bookings.service';
import { BookingQueryDto } from './dto/booking-query.dto';
import { CreateBookingDto } from './dto/create-booking.dto';

@ApiTags('bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Создать бронь' })
  create(@CurrentUser() user: PublicUser, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(user, dto);
  }

  @Get('my')
  @ApiOperation({ summary: 'Мои поездки' })
  myTrips(@CurrentUser() user: PublicUser, @Query() query: BookingQueryDto) {
    return this.bookingsService.myBookings(user.id, query);
  }

  @Roles(Role.HOST)
  @Get('incoming')
  @ApiOperation({ summary: 'Входящие брони на мои объекты' })
  incoming(@CurrentUser() user: PublicUser, @Query() query: BookingQueryDto) {
    return this.bookingsService.incoming(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Детали брони' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.bookingsService.findOne(id, user);
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Подтвердить бронь (хозяин)' })
  confirm(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.bookingsService.confirm(id, user);
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Отклонить бронь (хозяин)' })
  reject(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.bookingsService.reject(id, user);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Отменить бронь' })
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.bookingsService.cancel(id, user);
  }
}
