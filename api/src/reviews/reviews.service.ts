import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Booking, BookingStatus } from '../bookings/booking.entity';
import { Listing } from '../listings/listing.entity';
import { PublicUser } from '../users/user.types';
import { Review } from './review.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewQueryDto } from './dto/review-query.dto';

function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewsRepository: Repository<Review>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    private readonly dataSource: DataSource,
  ) {}

  async create(bookingId: number, author: PublicUser, dto: CreateReviewDto) {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });
    if (!booking) {
      throw new NotFoundException('Бронь не найдена');
    }
    if (booking.guestId !== author.id) {
      throw new ForbiddenException('Отзыв может оставить только гость');
    }
    const completed =
      booking.status === BookingStatus.CONFIRMED &&
      booking.checkOut <= todayString();
    if (!completed) {
      throw new BadRequestException(
        'Отзыв можно оставить только после завершения проживания',
      );
    }

    const existing = await this.reviewsRepository.findOne({
      where: { bookingId },
    });
    if (existing) {
      throw new ConflictException('Отзыв уже оставлен');
    }

    const review = await this.dataSource.transaction(async (manager) => {
      const entity = manager.create(Review, {
        bookingId,
        listingId: booking.listingId,
        authorId: author.id,
        rating: dto.rating,
        text: dto.text.trim(),
        hidden: false,
      });
      const saved = await manager.save(entity);
      await this.recalculateRating(booking.listingId, manager);
      return saved;
    });

    return this.reviewsRepository.findOne({
      where: { id: review.id },
      relations: { author: true },
    });
  }

  async listByListing(listingId: number, query: ReviewQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const [items, total] = await this.reviewsRepository.findAndCount({
      where: { listingId, hidden: false },
      relations: { author: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: items.map((review) => ({
        id: review.id,
        rating: review.rating,
        text: review.text,
        createdAt: review.createdAt,
        author: review.author
          ? { id: review.author.id, name: review.author.name }
          : null,
      })),
      total,
      page,
      limit,
    };
  }

  async hide(id: number) {
    const review = await this.reviewsRepository.findOne({ where: { id } });
    if (!review) {
      throw new NotFoundException('Отзыв не найден');
    }

    await this.dataSource.transaction(async (manager) => {
      review.hidden = true;
      await manager.save(review);
      await this.recalculateRating(review.listingId, manager);
    });

    return { success: true };
  }

  async recalculateRating(
    listingId: number,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager
      ? manager.getRepository(Review)
      : this.reviewsRepository;

    const raw = await repository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'avg')
      .addSelect('COUNT(review.id)', 'count')
      .where('review.listingId = :listingId', { listingId })
      .andWhere('review.hidden = false')
      .getRawOne<{ avg: string | null; count: string }>();

    const average = raw?.avg ? Number(raw.avg) : 0;
    const count = raw?.count ? Number(raw.count) : 0;
    const ratingAvg = Math.round(average * 100) / 100;

    const target = manager
      ? manager.getRepository(Listing)
      : this.dataSource.getRepository(Listing);
    await target.update(listingId, { ratingAvg, ratingCount: count });
  }
}
