import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  In,
  LessThan,
  MoreThan,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { Listing, ListingStatus } from '../listings/listing.entity';
import { Role } from '../users/user.entity';
import { PublicUser } from '../users/user.types';
import { Booking, BookingStatus } from './booking.entity';
import { BlockedDate } from './blocked-date.entity';
import { calculateNights, calculateTotalPrice } from './booking-price';
import { BookingQueryDto } from './dto/booking-query.dto';
import { CreateBlockedDateDto } from './dto/create-blocked-date.dto';
import { CreateBookingDto } from './dto/create-booking.dto';

function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

function isExclusionViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const withDriver = error as QueryFailedError & {
    driverError?: { code?: string };
  };
  return withDriver.driverError?.code === '23P01';
}

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    @InjectRepository(BlockedDate)
    private readonly blockedDatesRepository: Repository<BlockedDate>,
    @InjectRepository(Listing)
    private readonly listingsRepository: Repository<Listing>,
    private readonly dataSource: DataSource,
  ) {}

  async create(guest: PublicUser, dto: CreateBookingDto) {
    let bookingId: number;

    try {
      bookingId = await this.dataSource.transaction(async (manager) => {
        // Блокируем строку объекта: бронь и блокировка дат сериализуются.
        const listing = await manager.getRepository(Listing).findOne({
          where: { id: dto.listingId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!listing || listing.status !== ListingStatus.PUBLISHED) {
          throw new NotFoundException('Объект не найден');
        }

        if (listing.hostId === guest.id) {
          throw new ForbiddenException(
            'Нельзя бронировать свой собственный объект',
          );
        }

        if (dto.checkIn < todayString()) {
          throw new BadRequestException('Дата заезда не может быть в прошлом');
        }
        if (dto.checkOut <= dto.checkIn) {
          throw new BadRequestException(
            'Дата выезда должна быть позже даты заезда',
          );
        }
        if (dto.guestsCount < 1 || dto.guestsCount > listing.maxGuests) {
          throw new BadRequestException(
            `Количество гостей должно быть от 1 до ${listing.maxGuests}`,
          );
        }

        const blocked = await manager.getRepository(BlockedDate).count({
          where: {
            listingId: listing.id,
            from: LessThan(dto.checkOut),
            to: MoreThan(dto.checkIn),
          },
        });
        if (blocked > 0) {
          throw new ConflictException('Эти даты уже заняты');
        }

        const overlapping = await manager.getRepository(Booking).count({
          where: {
            listingId: listing.id,
            status: In([BookingStatus.PENDING, BookingStatus.CONFIRMED]),
            checkIn: LessThan(dto.checkOut),
            checkOut: MoreThan(dto.checkIn),
          },
        });
        if (overlapping > 0) {
          throw new ConflictException('Эти даты уже заняты');
        }

        const totalPrice = calculateTotalPrice(
          dto.checkIn,
          dto.checkOut,
          listing.pricePerNight,
        );

        const entity = manager.create(Booking, {
          listingId: listing.id,
          guestId: guest.id,
          checkIn: dto.checkIn,
          checkOut: dto.checkOut,
          guestsCount: dto.guestsCount,
          totalPrice,
          status: BookingStatus.PENDING,
          cancelledById: null,
        });
        const saved = await manager.save(entity);
        return saved.id;
      });
    } catch (error) {
      if (isExclusionViolation(error)) {
        throw new ConflictException('Эти даты уже заняты');
      }
      throw error;
    }

    return this.loadBooking(bookingId);
  }

  async myBookings(guestId: number, query: BookingQueryDto) {
    const bookings = await this.bookingsRepository.find({
      where: {
        guestId,
        ...(query.status ? { status: query.status } : {}),
      },
      relations: { listing: { photos: true } },
      order: { createdAt: 'DESC' },
    });
    return bookings.map((booking) => this.mapBooking(booking));
  }

  async incoming(hostId: number, query: BookingQueryDto) {
    const bookings = await this.bookingsRepository.find({
      where: {
        listing: { hostId },
        ...(query.status ? { status: query.status } : {}),
      },
      relations: { listing: { photos: true }, guest: true },
      order: { createdAt: 'DESC' },
    });
    return bookings.map((booking) => this.mapBooking(booking));
  }

  async findOne(id: number, user: PublicUser) {
    const booking = await this.loadEntity(id);
    this.assertParticipant(booking, user);
    return this.mapBooking(booking);
  }

  async confirm(id: number, user: PublicUser) {
    const booking = await this.loadEntity(id);
    this.assertHost(booking, user);

    if (booking.status !== BookingStatus.PENDING) {
      throw new ConflictException(
        'Подтвердить можно только заявку в статусе PENDING',
      );
    }
    booking.status = BookingStatus.CONFIRMED;
    await this.bookingsRepository.save(booking);
    return this.mapBooking(booking);
  }

  async reject(id: number, user: PublicUser) {
    const booking = await this.loadEntity(id);
    this.assertHost(booking, user);

    if (booking.status !== BookingStatus.PENDING) {
      throw new ConflictException(
        'Отклонить можно только заявку в статусе PENDING',
      );
    }
    booking.status = BookingStatus.REJECTED;
    await this.bookingsRepository.save(booking);
    return this.mapBooking(booking);
  }

  async cancel(id: number, user: PublicUser) {
    const booking = await this.loadEntity(id);
    const isGuest = booking.guestId === user.id;
    const isHost = booking.listing.hostId === user.id;
    if (!isGuest && !isHost && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('Нет доступа к этой брони');
    }

    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new ConflictException('Эту бронь нельзя отменить');
    }

    if (booking.checkIn <= todayString()) {
      throw new BadRequestException(
        'Нельзя отменить бронь после начала проживания',
      );
    }

    booking.status = BookingStatus.CANCELLED;
    booking.cancelledById = user.id;
    await this.bookingsRepository.save(booking);
    return this.mapBooking(booking);
  }

  async addBlockedDate(
    listingId: number,
    user: PublicUser,
    dto: CreateBlockedDateDto,
  ) {
    try {
      return await this.dataSource.transaction(async (manager) => {
        // Блокируем строку объекта: блокировка и бронь сериализуются.
        const listing = await manager.getRepository(Listing).findOne({
          where: { id: listingId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!listing) {
          throw new NotFoundException('Объект не найден');
        }
        if (listing.hostId !== user.id && !user.roles.includes(Role.ADMIN)) {
          throw new ForbiddenException('Это не ваш объект');
        }

        if (dto.to <= dto.from) {
          throw new BadRequestException(
            'Дата окончания должна быть позже даты начала',
          );
        }

        const overlapping = await manager.getRepository(Booking).count({
          where: {
            listingId: listing.id,
            status: In([BookingStatus.PENDING, BookingStatus.CONFIRMED]),
            checkIn: LessThan(dto.to),
            checkOut: MoreThan(dto.from),
          },
        });
        if (overlapping > 0) {
          throw new ConflictException(
            'Диапазон пересекается с активными бронированиями',
          );
        }

        const entity = manager.create(BlockedDate, {
          listingId: listing.id,
          from: dto.from,
          to: dto.to,
          reason: dto.reason?.trim() || null,
        });
        return manager.save(entity);
      });
    } catch (error) {
      if (isExclusionViolation(error)) {
        throw new ConflictException('Эти даты уже заблокированы');
      }
      throw error;
    }
  }

  async removeBlockedDate(
    listingId: number,
    blockId: number,
    user: PublicUser,
  ): Promise<{ success: true }> {
    await this.getOwnedListing(listingId, user);

    const blocked = await this.blockedDatesRepository.findOne({
      where: { id: blockId, listingId },
    });
    if (!blocked) {
      throw new NotFoundException('Блокировка не найдена');
    }
    await this.blockedDatesRepository.remove(blocked);
    return { success: true };
  }

  private async getOwnedListing(
    listingId: number,
    user: PublicUser,
  ): Promise<Listing> {
    const listing = await this.listingsRepository.findOne({
      where: { id: listingId },
    });
    if (!listing) {
      throw new NotFoundException('Объект не найден');
    }
    if (listing.hostId !== user.id && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('Это не ваш объект');
    }
    return listing;
  }

  private async loadEntity(id: number): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id },
      relations: { listing: { photos: true }, guest: true },
    });
    if (!booking) {
      throw new NotFoundException('Бронь не найдена');
    }
    return booking;
  }

  private async loadBooking(id: number) {
    const booking = await this.loadEntity(id);
    return this.mapBooking(booking);
  }

  private assertParticipant(booking: Booking, user: PublicUser): void {
    if (
      booking.guestId !== user.id &&
      booking.listing.hostId !== user.id &&
      !user.roles.includes(Role.ADMIN)
    ) {
      throw new ForbiddenException('Нет доступа к этой брони');
    }
  }

  private assertHost(booking: Booking, user: PublicUser): void {
    if (
      booking.listing.hostId !== user.id &&
      !user.roles.includes(Role.ADMIN)
    ) {
      throw new ForbiddenException('Только хозяин объекта может это сделать');
    }
  }

  private mapBooking(booking: Booking) {
    const listing = booking.listing;
    const photos = listing?.photos
      ? listing.photos.slice().sort((a, b) => a.position - b.position)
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
      cancelledById: booking.cancelledById,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
      nights: calculateNights(booking.checkIn, booking.checkOut),
      listing: listing
        ? {
            id: listing.id,
            title: listing.title,
            city: listing.city,
            address: listing.address,
            pricePerNight: listing.pricePerNight,
            cover: photos[0]?.url ?? null,
          }
        : null,
      guest: booking.guest
        ? { id: booking.guest.id, name: booking.guest.name }
        : null,
    };
  }
}
