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
import { Public } from '../common/decorators/public.decorator';
import type { PublicUser } from '../users/user.types';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewQueryDto } from './dto/review-query.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post('bookings/:id/review')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Оставить отзыв о завершённой брони' })
  create(
    @Param('id', ParseIntPipe) bookingId: number,
    @CurrentUser() user: PublicUser,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.create(bookingId, user, dto);
  }

  @Public()
  @Get('listings/:id/reviews')
  @ApiOperation({ summary: 'Отзывы объекта' })
  list(
    @Param('id', ParseIntPipe) listingId: number,
    @Query() query: ReviewQueryDto,
  ) {
    return this.reviewsService.listByListing(listingId, query);
  }
}
