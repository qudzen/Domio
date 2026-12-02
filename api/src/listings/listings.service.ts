import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { readFile, unlink } from 'fs/promises';
import { basename, resolve } from 'path';
import { DataSource, In, MoreThan, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Booking, BookingStatus } from '../bookings/booking.entity';
import { BlockedDate } from '../bookings/blocked-date.entity';
import { PublicUser } from '../users/user.types';
import { Role } from '../users/user.entity';
import { Amenity } from './amenity.entity';
import { ListingPhoto } from './listing-photo.entity';
import { Listing, ListingStatus } from './listing.entity';
import { CreateListingDto } from './dto/create-listing.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { ListingQueryDto } from './dto/listing-query.dto';
import { ReorderPhotosDto } from './dto/reorder-photos.dto';
import { SetAmenitiesDto } from './dto/set-amenities.dto';

function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

@Injectable()
export class ListingsService {
  constructor(
    @InjectRepository(Listing)
    private readonly listingsRepository: Repository<Listing>,
    @InjectRepository(ListingPhoto)
    private readonly photosRepository: Repository<ListingPhoto>,
    @InjectRepository(Amenity)
    private readonly amenitiesRepository: Repository<Amenity>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    @InjectRepository(BlockedDate)
    private readonly blockedDatesRepository: Repository<BlockedDate>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  async search(query: ListingQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;

    if (Boolean(query.checkIn) !== Boolean(query.checkOut)) {
      throw new BadRequestException('Укажите обе даты или ни одной');
    }
    if (query.checkIn && query.checkOut && query.checkOut <= query.checkIn) {
      throw new BadRequestException(
        'Дата выезда должна быть позже даты заезда',
      );
    }

    const qb = this.listingsRepository
      .createQueryBuilder('listing')
      .where('listing.status = :status', { status: ListingStatus.PUBLISHED })
      .andWhere('listing.deletedAt IS NULL');

    if (query.city) {
      const escapedCity = query.city
        .trim()
        .toLowerCase()
        .replace(/[\\%_]/g, (character) => `\\${character}`);
      qb.andWhere("LOWER(listing.city) LIKE :city ESCAPE '\\'", {
        city: `%${escapedCity}%`,
      });
    }
    if (query.guests !== undefined) {
      qb.andWhere('listing.maxGuests >= :guests', { guests: query.guests });
    }
    if (query.priceMin !== undefined) {
      qb.andWhere('listing.pricePerNight >= :priceMin', {
        priceMin: query.priceMin,
      });
    }
    if (query.priceMax !== undefined) {
      qb.andWhere('listing.pricePerNight <= :priceMax', {
        priceMax: query.priceMax,
      });
    }
    if (query.type) {
      qb.andWhere('listing.type = :type', { type: query.type });
    }

    if (query.amenities && query.amenities.length > 0) {
      const uniqueIds = Array.from(new Set(query.amenities));
      const rows = await this.dataSource.query<{ listingId: number }[]>(
        `SELECT "listingId" FROM "listing_amenities"
         WHERE "amenityId" = ANY($1)
         GROUP BY "listingId"
         HAVING COUNT(DISTINCT "amenityId") = $2`,
        [uniqueIds, uniqueIds.length],
      );
      const matchingIds = rows.map((row) => row.listingId);
      if (matchingIds.length === 0) {
        return { items: [], total: 0, page, limit };
      }
      qb.andWhere('listing.id IN (:...matchingIds)', { matchingIds });
    }

    if (query.checkIn && query.checkOut) {
      qb.andWhere(
        `NOT EXISTS (
           SELECT 1 FROM "bookings" b
           WHERE b."listingId" = listing.id
             AND b."status" IN ('PENDING', 'CONFIRMED')
             AND daterange(b."checkIn", b."checkOut", '[)')
                 && daterange(CAST(:checkIn AS date), CAST(:checkOut AS date), '[)')
         )`,
      );
      qb.andWhere(
        `NOT EXISTS (
           SELECT 1 FROM "blocked_dates" bd
           WHERE bd."listingId" = listing.id
             AND daterange(bd."from", bd."to", '[)')
                 && daterange(CAST(:checkIn AS date), CAST(:checkOut AS date), '[)')
         )`,
      );
      qb.setParameters({ checkIn: query.checkIn, checkOut: query.checkOut });
    }

    switch (query.sort) {
      case 'price_asc':
        qb.orderBy('listing.pricePerNight', 'ASC');
        break;
      case 'price_desc':
        qb.orderBy('listing.pricePerNight', 'DESC');
        break;
      case 'rating':
        qb.orderBy('listing.ratingAvg', 'DESC').addOrderBy(
          'listing.ratingCount',
          'DESC',
        );
        break;
      default:
        qb.orderBy('listing.createdAt', 'DESC');
    }

    qb.skip((page - 1) * limit).take(limit);
    const [entities, total] = await qb.getManyAndCount();

    const ids = entities.map((entity) => entity.id);
    const photos = ids.length
      ? await this.photosRepository.find({
          where: { listingId: In(ids) },
          order: { position: 'ASC', id: 'ASC' },
        })
      : [];
    const covers = new Map<number, string>();
    for (const photo of photos) {
      if (!covers.has(photo.listingId)) {
        covers.set(photo.listingId, photo.url);
      }
    }

    const items = entities.map((entity) => ({
      id: entity.id,
      title: entity.title,
      city: entity.city,
      type: entity.type,
      pricePerNight: entity.pricePerNight,
      maxGuests: entity.maxGuests,
      rooms: entity.rooms,
      ratingAvg: entity.ratingAvg,
      ratingCount: entity.ratingCount,
      cover: covers.get(entity.id) ?? null,
    }));

    return { items, total, page, limit };
  }

  async findMy(hostId: number) {
    const listings = await this.listingsRepository.find({
      where: { hostId },
      relations: { photos: true, amenities: true },
      order: { createdAt: 'DESC' },
    });
    return listings.map((listing) => this.toDetail(listing));
  }

  async findOne(id: number, viewer?: PublicUser) {
    const listing = await this.listingsRepository.findOne({
      where: { id },
      relations: { photos: true, amenities: true, host: true },
      order: { photos: { position: 'ASC' } },
    });
    if (!listing) {
      throw new NotFoundException('Объект не найден');
    }

    const isOwnerOrAdmin =
      viewer !== undefined &&
      (viewer.id === listing.hostId || viewer.roles.includes(Role.ADMIN));

    if (listing.status !== ListingStatus.PUBLISHED && !isOwnerOrAdmin) {
      throw new NotFoundException('Объект не найден');
    }

    return this.toDetail(listing);
  }

  async create(hostId: number, dto: CreateListingDto) {
    const listing = this.listingsRepository.create({
      hostId,
      title: dto.title.trim(),
      description: dto.description.trim(),
      type: dto.type,
      city: dto.city.trim(),
      address: dto.address.trim(),
      pricePerNight: dto.pricePerNight,
      maxGuests: dto.maxGuests,
      rooms: dto.rooms,
      checkInTime: dto.checkInTime,
      checkOutTime: dto.checkOutTime,
      rules: dto.rules?.trim() || null,
      status: ListingStatus.DRAFT,
      rejectReason: null,
    });
    const saved = await this.listingsRepository.save(listing);
    return this.loadDetail(saved.id);
  }

  async update(id: number, user: PublicUser, dto: UpdateListingDto) {
    const listing = await this.getManageable(id, user);

    const sensitiveChanged =
      (dto.title !== undefined && dto.title.trim() !== listing.title) ||
      (dto.description !== undefined &&
        dto.description.trim() !== listing.description) ||
      (dto.type !== undefined && dto.type !== listing.type) ||
      (dto.city !== undefined && dto.city.trim() !== listing.city) ||
      (dto.address !== undefined && dto.address.trim() !== listing.address);

    if (dto.title !== undefined) listing.title = dto.title.trim();
    if (dto.description !== undefined) {
      listing.description = dto.description.trim();
    }
    if (dto.type !== undefined) listing.type = dto.type;
    if (dto.city !== undefined) listing.city = dto.city.trim();
    if (dto.address !== undefined) listing.address = dto.address.trim();
    if (dto.pricePerNight !== undefined) {
      listing.pricePerNight = dto.pricePerNight;
    }
    if (dto.maxGuests !== undefined) listing.maxGuests = dto.maxGuests;
    if (dto.rooms !== undefined) listing.rooms = dto.rooms;
    if (dto.checkInTime !== undefined) listing.checkInTime = dto.checkInTime;
    if (dto.checkOutTime !== undefined) listing.checkOutTime = dto.checkOutTime;
    if (dto.rules !== undefined) listing.rules = dto.rules?.trim() || null;

    if (listing.status === ListingStatus.PUBLISHED && sensitiveChanged) {
      listing.status = ListingStatus.PENDING;
    }

    await this.listingsRepository.save(listing);

    if (user.roles.includes(Role.ADMIN)) {
      await this.auditService.log({
        actorId: user.id,
        action: 'listing.update.admin',
        entity: 'listing',
        entityId: listing.id,
        meta: { fields: Object.keys(dto) },
      });
    }

    return this.findOne(id, user);
  }

  async submit(id: number, user: PublicUser) {
    const listing = await this.getOwned(id, user);

    if (
      listing.status !== ListingStatus.DRAFT &&
      listing.status !== ListingStatus.REJECTED
    ) {
      throw new ConflictException(
        'Отправить на модерацию можно только черновик или отклонённый объект',
      );
    }

    const photoCount = await this.photosRepository.count({
      where: { listingId: id },
    });
    if (photoCount < 1) {
      throw new BadRequestException('Нужно загрузить минимум одно фото');
    }

    listing.status = ListingStatus.PENDING;
    listing.rejectReason = null;
    await this.listingsRepository.save(listing);
    return this.findOne(id, user);
  }

  async archive(id: number, user: PublicUser) {
    const listing = await this.getOwned(id, user);
    listing.status = ListingStatus.ARCHIVED;
    await this.listingsRepository.save(listing);
    return this.findOne(id, user);
  }

  async remove(id: number, user: PublicUser): Promise<{ success: true }> {
    const listing = await this.getOwned(id, user);

    const activeBookings = await this.bookingsRepository.count({
      where: {
        listingId: listing.id,
        status: In([BookingStatus.PENDING, BookingStatus.CONFIRMED]),
        checkOut: MoreThan(todayString()),
      },
    });
    if (activeBookings > 0) {
      throw new ConflictException(
        'Нельзя удалить объект с активными будущими бронированиями',
      );
    }

    const photos = await this.photosRepository.find({
      where: { listingId: listing.id },
    });
    if (photos.length > 0) {
      await this.photosRepository.remove(photos);
      for (const photo of photos) {
        await this.removeFile(photo.url);
      }
    }

    await this.listingsRepository.softRemove(listing);
    return { success: true };
  }

  async setAmenities(id: number, user: PublicUser, dto: SetAmenitiesDto) {
    const listing = await this.getManageable(id, user);
    const uniqueIds = Array.from(new Set(dto.amenityIds));
    const amenities = uniqueIds.length
      ? await this.amenitiesRepository.findBy({ id: In(uniqueIds) })
      : [];
    if (amenities.length !== uniqueIds.length) {
      throw new BadRequestException('Некоторые удобства не найдены');
    }
    listing.amenities = amenities;
    await this.listingsRepository.save(listing);

    if (user.roles.includes(Role.ADMIN)) {
      await this.auditService.log({
        actorId: user.id,
        action: 'listing.amenities.admin',
        entity: 'listing',
        entityId: listing.id,
        meta: { amenityIds: uniqueIds },
      });
    }

    return amenities;
  }

  async addPhotos(id: number, user: PublicUser, files: Express.Multer.File[]) {
    try {
      if (!files || files.length === 0) {
        throw new BadRequestException('Файлы не загружены');
      }

      for (const file of files) {
        await this.assertImageSignature(file);
      }

      await this.getOwned(id, user);

      const existing = await this.photosRepository.find({
        where: { listingId: id },
        order: { position: 'DESC' },
      });
      if (existing.length + files.length > 10) {
        throw new BadRequestException('Максимум 10 фото на объект');
      }

      let position = existing.length > 0 ? existing[0].position + 1 : 0;
      const photos = files.map((file) => {
        const photo = this.photosRepository.create({
          listingId: id,
          url: `/uploads/${file.filename}`,
          position,
        });
        position += 1;
        return photo;
      });

      const saved = await this.photosRepository.save(photos);
      return saved.sort((a, b) => a.position - b.position);
    } catch (error) {
      await this.cleanupFiles(files);
      throw error;
    }
  }

  private async assertImageSignature(file: Express.Multer.File): Promise<void> {
    const buffer = await readFile(file.path);
    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
    const isPng =
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isWebp =
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      throw new BadRequestException('Недопустимое содержимое изображения');
    }
  }

  private async cleanupFiles(
    files: Express.Multer.File[] | undefined,
  ): Promise<void> {
    if (!files) return;
    const uploadsDir = resolve(
      this.configService.get<string>('UPLOADS_DIR') ?? './uploads',
    );
    for (const file of files) {
      const filePath = file.path ?? resolve(uploadsDir, file.filename);
      try {
        await unlink(filePath);
      } catch {
        // файл уже удалён
      }
    }
  }

  async deletePhoto(
    id: number,
    user: PublicUser,
    photoId: number,
  ): Promise<{ success: true }> {
    await this.getOwned(id, user);

    const photo = await this.photosRepository.findOne({
      where: { id: photoId, listingId: id },
    });
    if (!photo) {
      throw new NotFoundException('Фото не найдено');
    }

    await this.photosRepository.remove(photo);
    await this.removeFile(photo.url);
    return { success: true };
  }

  async reorderPhotos(id: number, user: PublicUser, dto: ReorderPhotosDto) {
    await this.getOwned(id, user);

    const photos = await this.photosRepository.find({
      where: { listingId: id },
    });
    const byId = new Map(photos.map((photo) => [photo.id, photo]));

    dto.photoIds.forEach((photoId, index) => {
      const photo = byId.get(photoId);
      if (!photo) {
        throw new BadRequestException(`Фото ${photoId} не принадлежит объекту`);
      }
      photo.position = index;
    });

    await this.photosRepository.save(Array.from(byId.values()));
    return photos
      .filter((photo) => dto.photoIds.includes(photo.id))
      .sort((a, b) => a.position - b.position);
  }

  async availability(id: number, viewer?: PublicUser) {
    const listing = await this.listingsRepository.findOne({ where: { id } });
    if (!listing) {
      throw new NotFoundException('Объект не найден');
    }

    const isOwnerOrAdmin =
      viewer !== undefined &&
      (viewer.id === listing.hostId || viewer.roles.includes(Role.ADMIN));
    if (listing.status !== ListingStatus.PUBLISHED && !isOwnerOrAdmin) {
      throw new NotFoundException('Объект не найден');
    }

    const bookings = await this.bookingsRepository.find({
      where: {
        listingId: id,
        status: In([BookingStatus.PENDING, BookingStatus.CONFIRMED]),
      },
      select: { id: true, checkIn: true, checkOut: true, status: true },
    });
    const blocked = await this.blockedDatesRepository.find({
      where: { listingId: id },
      order: { from: 'ASC' },
    });

    const ranges = [
      ...bookings.map((booking) => ({
        from: booking.checkIn,
        to: booking.checkOut,
      })),
      ...blocked.map((item) => ({ from: item.from, to: item.to })),
    ];

    return { ranges, bookings, blocked };
  }

  async listAmenities() {
    return this.amenitiesRepository.find({ order: { name: 'ASC' } });
  }

  private async getOwned(id: number, user: PublicUser): Promise<Listing> {
    const listing = await this.listingsRepository.findOne({ where: { id } });
    if (!listing) {
      throw new NotFoundException('Объект не найден');
    }
    if (listing.hostId !== user.id) {
      throw new ForbiddenException('Это не ваш объект');
    }
    return listing;
  }

  private async getManageable(id: number, user: PublicUser): Promise<Listing> {
    const listing = await this.listingsRepository.findOne({ where: { id } });
    if (!listing) {
      throw new NotFoundException('Объект не найден');
    }
    if (listing.hostId !== user.id && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('Это не ваш объект');
    }
    return listing;
  }

  private async loadDetail(id: number) {
    const listing = await this.listingsRepository.findOne({
      where: { id },
      relations: { photos: true, amenities: true, host: true },
      order: { photos: { position: 'ASC' } },
    });
    if (!listing) {
      throw new NotFoundException('Объект не найден');
    }
    return this.toDetail(listing);
  }

  private toDetail(listing: Listing) {
    const photos = (listing.photos ?? [])
      .slice()
      .sort((a, b) => a.position - b.position);
    return {
      id: listing.id,
      hostId: listing.hostId,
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
        ? { id: listing.host.id, name: listing.host.name }
        : null,
    };
  }

  private async removeFile(url: string): Promise<void> {
    const uploadsDir = resolve(
      this.configService.get<string>('UPLOADS_DIR') ?? './uploads',
    );
    const filePath = resolve(uploadsDir, basename(url));
    try {
      await unlink(filePath);
    } catch {
      // файл мог быть уже удалён
    }
  }
}
