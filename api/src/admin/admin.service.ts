import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { AuditLog } from '../audit/audit-log.entity';
import { AuditService } from '../audit/audit.service';
import { Booking, BookingStatus } from '../bookings/booking.entity';
import { Listing, ListingStatus } from '../listings/listing.entity';
import { ReviewsService } from '../reviews/reviews.service';
import { RefreshToken } from '../users/refresh-token.entity';
import { Role, User, UserStatus } from '../users/user.entity';
import { PublicUser, toPublicUser } from '../users/user.types';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto';
import { AdminBookingsQueryDto } from './dto/admin-bookings-query.dto';
import { AdminListingsQueryDto } from './dto/admin-listings-query.dto';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';
import { RejectListingDto } from './dto/reject-listing.dto';
import { SetRolesDto } from './dto/set-roles.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Listing)
    private readonly listingsRepository: Repository<Listing>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    private readonly reviewsService: ReviewsService,
    private readonly auditService: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  private static todayString(): string {
    return new Date().toISOString().slice(0, 10);
  }

  async getStats() {
    const usersCount = await this.usersRepository.count();

    const listingRows = await this.dataSource.query<
      { status: string; count: number }[]
    >(
      `SELECT "status", COUNT(*)::int AS count FROM "listings" GROUP BY "status"`,
    );
    const bookingRows = await this.dataSource.query<
      { status: string; count: number }[]
    >(
      `SELECT "status", COUNT(*)::int AS count FROM "bookings" GROUP BY "status"`,
    );

    const listingsByStatus: Record<string, number> = {};
    for (const status of Object.values(ListingStatus)) {
      listingsByStatus[status] = 0;
    }
    for (const row of listingRows) {
      listingsByStatus[row.status] = row.count;
    }

    const bookingsByStatus: Record<string, number> = {};
    for (const status of Object.values(BookingStatus)) {
      bookingsByStatus[status] = 0;
    }
    for (const row of bookingRows) {
      bookingsByStatus[row.status] = row.count;
    }

    const bookingsByDay = await this.dataSource.query<
      { day: string; count: number }[]
    >(
      `SELECT to_char("createdAt", 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
       FROM "bookings"
       WHERE "createdAt" >= NOW() - INTERVAL '30 days'
       GROUP BY day
       ORDER BY day`,
    );

    const topCities = await this.dataSource.query<
      { city: string; count: number }[]
    >(
      `SELECT l."city" AS city, COUNT(*)::int AS count
       FROM "bookings" b
       JOIN "listings" l ON l."id" = b."listingId"
       GROUP BY l."city"
       ORDER BY count DESC
       LIMIT 5`,
    );

    return {
      users: usersCount,
      listingsByStatus,
      bookingsByStatus,
      bookingsByDay,
      topCities,
    };
  }

  async listListings(query: AdminListingsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const status = query.status ?? ListingStatus.PENDING;

    const [items, total] = await this.listingsRepository.findAndCount({
      where: { status },
      relations: { photos: true, amenities: true, host: true },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: items.map((listing) => this.mapListing(listing)),
      total,
      page,
      limit,
    };
  }

  async approve(id: number, actor: PublicUser, ip?: string) {
    const listing = await this.loadListing(id);
    if (listing.status !== ListingStatus.PENDING) {
      throw new ConflictException(
        'Одобрить можно только объект в статусе PENDING',
      );
    }

    listing.status = ListingStatus.PUBLISHED;
    listing.rejectReason = null;
    await this.listingsRepository.save(listing);
    await this.auditService.log({
      actorId: actor.id,
      action: 'listing.approve',
      entity: 'listing',
      entityId: listing.id,
      ip,
    });
    return this.mapListing(listing);
  }

  async reject(
    id: number,
    dto: RejectListingDto,
    actor: PublicUser,
    ip?: string,
  ) {
    const listing = await this.loadListing(id);
    if (listing.status !== ListingStatus.PENDING) {
      throw new ConflictException(
        'Отклонить можно только объект в статусе PENDING',
      );
    }

    listing.status = ListingStatus.REJECTED;
    listing.rejectReason = dto.reason.trim();
    await this.listingsRepository.save(listing);
    await this.auditService.log({
      actorId: actor.id,
      action: 'listing.reject',
      entity: 'listing',
      entityId: listing.id,
      meta: { reason: listing.rejectReason },
      ip,
    });
    return this.mapListing(listing);
  }

  async listUsers(query: AdminUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.usersRepository.createQueryBuilder('user');
    if (query.search && query.search.trim()) {
      qb.andWhere(
        '(LOWER(user.email) LIKE :search OR LOWER(user.name) LIKE :search)',
        { search: `%${query.search.trim().toLowerCase()}%` },
      );
    }
    qb.orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items: items.map(toPublicUser),
      total,
      page,
      limit,
    };
  }

  async ban(id: number, actor: PublicUser, ip?: string) {
    if (id === actor.id) {
      throw new BadRequestException('Нельзя забанить самого себя');
    }

    const result = await this.dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);
      const user = await userRepository.findOne({ where: { id } });
      if (!user) {
        throw new NotFoundException('Пользователь не найден');
      }

      user.status = UserStatus.BANNED;
      await userRepository.save(user);

      const listingRepository = manager.getRepository(Listing);
      const publishedListings = await listingRepository.find({
        where: { hostId: id, status: ListingStatus.PUBLISHED },
      });
      for (const listing of publishedListings) {
        listing.status = ListingStatus.ARCHIVED;
      }
      if (publishedListings.length > 0) {
        await listingRepository.save(publishedListings);
      }

      const bookingRepository = manager.getRepository(Booking);
      const bookings = await bookingRepository
        .createQueryBuilder('booking')
        .where(
          `(booking."guestId" = :id OR booking."listingId" IN
            (SELECT "id" FROM "listings" WHERE "hostId" = :id))`,
          { id },
        )
        .andWhere('booking."status" IN (:...statuses)', {
          statuses: [BookingStatus.PENDING, BookingStatus.CONFIRMED],
        })
        .andWhere('booking."checkOut" > :today', {
          today: AdminService.todayString(),
        })
        .getMany();
      for (const booking of bookings) {
        booking.status = BookingStatus.CANCELLED;
        booking.cancelledById = actor.id;
      }
      if (bookings.length > 0) {
        await bookingRepository.save(bookings);
      }

      await manager
        .getRepository(RefreshToken)
        .update({ userId: id, revokedAt: IsNull() }, { revokedAt: new Date() });

      return {
        user,
        archived: publishedListings.length,
        cancelled: bookings.length,
      };
    });

    await this.auditService.log({
      actorId: actor.id,
      action: 'user.ban',
      entity: 'user',
      entityId: id,
      meta: {
        archivedListings: result.archived,
        cancelledBookings: result.cancelled,
      },
      ip,
    });

    return toPublicUser(result.user);
  }

  async unban(id: number, actor: PublicUser, ip?: string) {
    const user = await this.getUser(id);
    user.status = UserStatus.ACTIVE;
    await this.usersRepository.save(user);
    await this.auditService.log({
      actorId: actor.id,
      action: 'user.unban',
      entity: 'user',
      entityId: user.id,
      ip,
    });
    return toPublicUser(user);
  }

  async setRoles(id: number, dto: SetRolesDto, actor: PublicUser, ip?: string) {
    const user = await this.getUser(id);
    const roles = Array.from(new Set(dto.roles));

    if (id === actor.id && !roles.includes(Role.ADMIN)) {
      throw new BadRequestException('Нельзя снять роль ADMIN с самого себя');
    }

    user.roles = roles;
    await this.usersRepository.save(user);
    await this.auditService.log({
      actorId: actor.id,
      action: 'user.setRoles',
      entity: 'user',
      entityId: user.id,
      meta: { roles },
      ip,
    });
    return toPublicUser(user);
  }

  async listBookings(query: AdminBookingsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.bookingsRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.listing', 'listing')
      .leftJoinAndSelect('listing.photos', 'photo')
      .leftJoinAndSelect('booking.guest', 'guest');

    if (query.status) {
      qb.andWhere('booking.status = :status', { status: query.status });
    }
    if (query.listingId) {
      qb.andWhere('booking.listingId = :listingId', {
        listingId: query.listingId,
      });
    }
    if (query.guestId) {
      qb.andWhere('booking.guestId = :guestId', { guestId: query.guestId });
    }

    qb.orderBy('booking.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items: items.map((booking) => this.mapBooking(booking)),
      total,
      page,
      limit,
    };
  }

  async cancelBooking(id: number, actor: PublicUser, ip?: string) {
    const booking = await this.bookingsRepository.findOne({
      where: { id },
      relations: { listing: { photos: true }, guest: true },
    });
    if (!booking) {
      throw new NotFoundException('Бронь не найдена');
    }
    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new ConflictException('Эту бронь нельзя отменить');
    }

    booking.status = BookingStatus.CANCELLED;
    booking.cancelledById = actor.id;
    await this.bookingsRepository.save(booking);
    await this.auditService.log({
      actorId: actor.id,
      action: 'booking.cancel',
      entity: 'booking',
      entityId: booking.id,
      ip,
    });
    return this.mapBooking(booking);
  }

  async hideReview(id: number, actor: PublicUser, ip?: string) {
    await this.reviewsService.hide(id);
    await this.auditService.log({
      actorId: actor.id,
      action: 'review.hide',
      entity: 'review',
      entityId: id,
      ip,
    });
    return { success: true };
  }

  async listAuditLogs(query: AdminAuditQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.dataSource
      .getRepository(AuditLog)
      .createQueryBuilder('log');

    if (query.actorId) {
      qb.andWhere('log.actorId = :actorId', { actorId: query.actorId });
    }
    if (query.entity) {
      qb.andWhere('log.entity = :entity', { entity: query.entity });
    }
    qb.orderBy('log.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }

  private async loadListing(id: number): Promise<Listing> {
    const listing = await this.listingsRepository.findOne({
      where: { id },
      relations: { photos: true, amenities: true, host: true },
    });
    if (!listing) {
      throw new NotFoundException('Объект не найден');
    }
    return listing;
  }

  private async getUser(id: number): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }
    return user;
  }

  private mapListing(listing: Listing) {
    const photos = (listing.photos ?? [])
      .slice()
      .sort((a, b) => a.position - b.position);
    return {
      id: listing.id,
      title: listing.title,
      description: listing.description,
      type: listing.type,
      city: listing.city,
      address: listing.address,
      pricePerNight: listing.pricePerNight,
      maxGuests: listing.maxGuests,
      rooms: listing.rooms,
      checkInTime: listing.checkInTime,
      checkOutTime: listing.checkOutTime,
      rules: listing.rules,
      status: listing.status,
      rejectReason: listing.rejectReason,
      ratingAvg: listing.ratingAvg,
      ratingCount: listing.ratingCount,
      createdAt: listing.createdAt,
      updatedAt: listing.updatedAt,
      photos,
      amenities: listing.amenities ?? [],
      host: listing.host
        ? {
            id: listing.host.id,
            name: listing.host.name,
            email: listing.host.email,
          }
        : null,
    };
  }

  private mapBooking(booking: Booking) {
    const photos = booking.listing?.photos
      ? booking.listing.photos.slice().sort((a, b) => a.position - b.position)
      : [];
    return {
      id: booking.id,
      listingId: booking.listingId,
      guestId: booking.guestId,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      guestsCount: booking.guestsCount,
      totalPrice: booking.totalPrice,
      status: booking.status,
      createdAt: booking.createdAt,
      listing: booking.listing
        ? {
            id: booking.listing.id,
            title: booking.listing.title,
            city: booking.listing.city,
            cover: photos[0]?.url ?? null,
          }
        : null,
      guest: booking.guest
        ? {
            id: booking.guest.id,
            name: booking.guest.name,
            email: booking.guest.email,
          }
        : null,
    };
  }
}
