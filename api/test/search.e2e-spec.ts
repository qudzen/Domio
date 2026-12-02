/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call */
import './test-env';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Amenity } from '../src/listings/amenity.entity';
import {
  authHeader,
  createPublishedListing,
  createTestApp,
  dateOffset,
  makeHost,
  registerUser,
  truncateAll,
} from './e2e-helpers';

describe('Search (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const server = () => app.getHttpServer();

  beforeAll(async () => {
    const context = await createTestApp();
    app = context.app;
    dataSource = context.dataSource;
  });

  beforeEach(async () => {
    await truncateAll(dataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  const search = (query: Record<string, unknown>) =>
    request(server()).get('/api/listings').query(query);

  it('фильтрует по городу, цене, гостям, типу и всем удобствам', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const amenityRepository = dataSource.getRepository(Amenity);
    const wifi = await amenityRepository.save(
      amenityRepository.create({ name: 'Wi-Fi' }),
    );
    const kitchen = await amenityRepository.save(
      amenityRepository.create({ name: 'Кухня' }),
    );

    const matchId = await createPublishedListing(app, dataSource, host.token, {
      title: 'Подходящий объект',
      city: 'Москва',
      type: 'apartment',
      pricePerNight: 5000,
      maxGuests: 4,
    });
    await request(server())
      .put(`/api/listings/${matchId}/amenities`)
      .set(authHeader(host.token))
      .send({ amenityIds: [wifi.id, kitchen.id] })
      .expect(200);

    const otherId = await createPublishedListing(app, dataSource, host.token, {
      title: 'Другой объект',
      city: 'Казань',
      type: 'house',
      pricePerNight: 9000,
      maxGuests: 8,
    });
    await request(server())
      .put(`/api/listings/${otherId}/amenities`)
      .set(authHeader(host.token))
      .send({ amenityIds: [wifi.id] })
      .expect(200);

    const response = await search({
      city: 'москва',
      priceMin: 4000,
      priceMax: 6000,
      guests: 3,
      type: 'apartment',
      amenities: `${wifi.id},${kitchen.id}`,
    }).expect(200);

    expect(response.body.total).toBe(1);
    expect(response.body.items[0].id).toBe(matchId);
  });

  it('сортирует по цене и пагинирует', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    await createPublishedListing(app, dataSource, host.token, {
      pricePerNight: 3000,
    });
    await createPublishedListing(app, dataSource, host.token, {
      pricePerNight: 1000,
    });
    await createPublishedListing(app, dataSource, host.token, {
      pricePerNight: 2000,
    });

    const ascending = await search({ sort: 'price_asc' }).expect(200);
    const prices = ascending.body.items.map(
      (item: { pricePerNight: number }) => item.pricePerNight,
    );
    expect(prices).toEqual([1000, 2000, 3000]);

    const pageOne = await search({ limit: 2, page: 1 }).expect(200);
    expect(pageOne.body.items).toHaveLength(2);
    expect(pageOne.body.total).toBe(3);

    const pageTwo = await search({ limit: 2, page: 2 }).expect(200);
    expect(pageTwo.body.items).toHaveLength(1);
  });

  it('экранирует спецсимволы LIKE в поиске по городу', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    await createPublishedListing(app, dataSource, host.token, {
      city: 'Москва',
    });

    const byPercent = await search({ city: '%' }).expect(200);
    expect(byPercent.body.total).toBe(0);

    const byUnderscore = await search({ city: '_' }).expect(200);
    expect(byUnderscore.body.total).toBe(0);
  });

  it('исключает объекты с занятыми и заблокированными датами', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const guest = await registerUser(app, 'guest1@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);

    const checkIn = dateOffset(15);
    const checkOut = dateOffset(18);

    const withoutDates = await search({}).expect(200);
    expect(withoutDates.body.total).toBe(1);

    await request(server())
      .post('/api/bookings')
      .set(authHeader(guest.token))
      .send({ listingId, checkIn, checkOut, guestsCount: 1 })
      .expect(201);

    const withDates = await search({ checkIn, checkOut }).expect(200);
    expect(withDates.body.total).toBe(0);
  });
});
