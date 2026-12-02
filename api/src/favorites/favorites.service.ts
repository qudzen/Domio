import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Listing, ListingStatus } from '../listings/listing.entity';
import { Favorite } from './favorite.entity';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite)
    private readonly favoritesRepository: Repository<Favorite>,
    @InjectRepository(Listing)
    private readonly listingsRepository: Repository<Listing>,
  ) {}

  async list(userId: number) {
    const favorites = await this.favoritesRepository.find({
      where: { userId },
      relations: { listing: { photos: true } },
    });

    return favorites
      .filter(
        (favorite) =>
          favorite.listing &&
          favorite.listing.status === ListingStatus.PUBLISHED,
      )
      .sort(
        (a, b) => b.listing.createdAt.getTime() - a.listing.createdAt.getTime(),
      )
      .map((favorite) => {
        const photos = (favorite.listing.photos ?? [])
          .slice()
          .sort((a, b) => a.position - b.position);
        return {
          id: favorite.listing.id,
          title: favorite.listing.title,
          city: favorite.listing.city,
          type: favorite.listing.type,
          pricePerNight: favorite.listing.pricePerNight,
          maxGuests: favorite.listing.maxGuests,
          rooms: favorite.listing.rooms,
          ratingAvg: favorite.listing.ratingAvg,
          ratingCount: favorite.listing.ratingCount,
          cover: photos[0]?.url ?? null,
        };
      });
  }

  async add(userId: number, listingId: number): Promise<{ success: true }> {
    const listing = await this.listingsRepository.findOne({
      where: { id: listingId },
    });
    if (!listing || listing.status !== ListingStatus.PUBLISHED) {
      throw new NotFoundException('Объект не найден');
    }

    const existing = await this.favoritesRepository.findOne({
      where: { userId, listingId },
    });
    if (!existing) {
      await this.favoritesRepository.save(
        this.favoritesRepository.create({ userId, listingId }),
      );
    }
    return { success: true };
  }

  async remove(userId: number, listingId: number): Promise<{ success: true }> {
    await this.favoritesRepository.delete({ userId, listingId });
    return { success: true };
  }
}
