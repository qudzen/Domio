import {
  Body,
  Controller,
  Delete,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { PublicUser } from '../users/user.types';
import { BookingsService } from './bookings.service';
import { CreateBlockedDateDto } from './dto/create-blocked-date.dto';

@ApiTags('blocked-dates')
@ApiBearerAuth()
@Controller('listings')
export class BlockedDatesController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post(':id/blocked-dates')
  @ApiOperation({ summary: 'Заблокировать диапазон дат' })
  add(
    @Param('id', ParseIntPipe) listingId: number,
    @CurrentUser() user: PublicUser,
    @Body() dto: CreateBlockedDateDto,
  ) {
    return this.bookingsService.addBlockedDate(listingId, user, dto);
  }

  @Delete(':id/blocked-dates/:blockId')
  @ApiOperation({ summary: 'Снять блокировку дат' })
  remove(
    @Param('id', ParseIntPipe) listingId: number,
    @Param('blockId', ParseIntPipe) blockId: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.bookingsService.removeBlockedDate(listingId, blockId, user);
  }
}
