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
  makeAdmin,
  makeHost,
  registerUser,
  truncateAll,
} from './e2e-helpers';

describe('Admin (e2e)', () => {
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

  const setListingStatus = async (id: number, status: string) => {
    await dataSource.query(
      'UPDATE "listings" SET "status" = $1 WHERE "id" = $2',
      [status, id],
    );
  };

  const createFutureBooking = async (
    guestToken: string,
    listingId: number,
  ): Promise<number> => {
    const response = await request(server())
      .post('/api/bookings')
      .set(authHeader(guestToken))
      .send({
        listingId,
        checkIn: dateOffset(10),
        checkOut: dateOffset(12),
        guestsCount: 1,
      })
      .expect(201);
    return response.body.id as number;
  };

  it('одобряет и отклоняет объекты, пишет audit log', async () => {
    const admin = await makeAdmin(app, dataSource, 'admin@test.local');
    const host = await makeHost(app, dataSource, 'host@test.local');
    const approveId = await createPublishedListing(app, dataSource, host.token);
    const rejectId = await createPublishedListing(app, dataSource, host.token, {
      title: 'Второй объект на модерации',
    });
    await setListingStatus(approveId, 'PENDING');
    await setListingStatus(rejectId, 'PENDING');

    const pending = await request(server())
      .get('/api/admin/listings?status=PENDING')
      .set(authHeader(admin.token))
      .expect(200);
    expect(
      pending.body.items.some((item: { id: number }) => item.id === approveId),
    ).toBe(true);

    const approved = await request(server())
      .post(`/api/admin/listings/${approveId}/approve`)
      .set(authHeader(admin.token))
      .expect(201);
    expect(approved.body.status).toBe('PUBLISHED');

    await request(server())
      .post(`/api/admin/listings/${rejectId}/reject`)
      .set(authHeader(admin.token))
      .send({})
      .expect(400);

    const rejected = await request(server())
      .post(`/api/admin/listings/${rejectId}/reject`)
      .set(authHeader(admin.token))
      .send({ reason: 'Недостаточно фотографий' })
      .expect(201);
    expect(rejected.body.status).toBe('REJECTED');
    expect(rejected.body.rejectReason).toBe('Недостаточно фотографий');

    const audit = await request(server())
      .get('/api/admin/audit-logs')
      .set(authHeader(admin.token))
      .expect(200);
    const actions = audit.body.items.map(
      (item: { action: string }) => item.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining(['listing.approve', 'listing.reject']),
    );
  });

  it('бан хозяина архивирует объекты и отменяет будущие брони', async () => {
    const admin = await makeAdmin(app, dataSource, 'admin@test.local');
    const host = await makeHost(app, dataSource, 'host@test.local');
    const guest = await registerUser(app, 'guest1@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);
    const bookingId = await createFutureBooking(guest.token, listingId);

    await request(server())
      .post(`/api/admin/users/${host.userId}/ban`)
      .set(authHeader(admin.token))
      .expect(201);

    const listingRows = await dataSource.query<{ status: string }[]>(
      'SELECT "status" FROM "listings" WHERE "id" = $1',
      [listingId],
    );
    expect(listingRows[0].status).toBe('ARCHIVED');

    const bookingRows = await dataSource.query<{ status: string }[]>(
      'SELECT "status" FROM "bookings" WHERE "id" = $1',
      [bookingId],
    );
    expect(bookingRows[0].status).toBe('CANCELLED');

    await request(server())
      .get('/api/auth/me')
      .set(authHeader(host.token))
      .expect(401);

    await request(server())
      .post(`/api/admin/users/${host.userId}/unban`)
      .set(authHeader(admin.token))
      .expect(201);

    const afterUnban = await dataSource.query<{ status: string }[]>(
      'SELECT "status" FROM "listings" WHERE "id" = $1',
      [listingId],
    );
    expect(afterUnban[0].status).toBe('ARCHIVED');
  });

  it('бан гостя отменяет его будущие брони', async () => {
    const admin = await makeAdmin(app, dataSource, 'admin@test.local');
    const host = await makeHost(app, dataSource, 'host@test.local');
    const guest = await registerUser(app, 'guest1@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);
    const bookingId = await createFutureBooking(guest.token, listingId);

    await request(server())
      .post(`/api/admin/users/${guest.userId}/ban`)
      .set(authHeader(admin.token))
      .expect(201);

    const rows = await dataSource.query<{ status: string }[]>(
      'SELECT "status" FROM "bookings" WHERE "id" = $1',
      [bookingId],
    );
    expect(rows[0].status).toBe('CANCELLED');
  });

  it('запрещает бан себя и снятие ADMIN с себя', async () => {
    const admin = await makeAdmin(app, dataSource, 'admin@test.local');

    await request(server())
      .post(`/api/admin/users/${admin.userId}/ban`)
      .set(authHeader(admin.token))
      .expect(400);

    await request(server())
      .post(`/api/admin/users/${admin.userId}/roles`)
      .set(authHeader(admin.token))
      .send({ roles: ['USER', 'HOST'] })
      .expect(400);

    const updated = await request(server())
      .post(`/api/admin/users/${admin.userId}/roles`)
      .set(authHeader(admin.token))
      .send({ roles: ['USER', 'ADMIN'] })
      .expect(201);
    expect(updated.body.roles).toContain('ADMIN');
  });

  it('принудительно отменяет бронь', async () => {
    const admin = await makeAdmin(app, dataSource, 'admin@test.local');
    const host = await makeHost(app, dataSource, 'host@test.local');
    const guest = await registerUser(app, 'guest1@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);
    const bookingId = await createFutureBooking(guest.token, listingId);

    const cancelled = await request(server())
      .post(`/api/admin/bookings/${bookingId}/cancel`)
      .set(authHeader(admin.token))
      .expect(201);
    expect(cancelled.body.status).toBe('CANCELLED');
  });

  it('скрывает отзыв и пересчитывает рейтинг', async () => {
    const admin = await makeAdmin(app, dataSource, 'admin@test.local');
    const host = await makeHost(app, dataSource, 'host@test.local');
    const guest = await registerUser(app, 'guest1@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);

    const rows = await dataSource.query<{ id: number }[]>(
      `INSERT INTO "bookings"
        ("listingId","guestId","checkIn","checkOut","guestsCount","totalPrice","status")
       VALUES ($1,$2,$3,$4,1,10000,'CONFIRMED') RETURNING "id"`,
      [listingId, guest.userId, dateOffset(-5), dateOffset(-2)],
    );
    const bookingId = rows[0].id;

    const review = await request(server())
      .post(`/api/bookings/${bookingId}/review`)
      .set(authHeader(guest.token))
      .send({ rating: 5, text: 'Отличное место' })
      .expect(201);

    await request(server())
      .post(`/api/admin/reviews/${review.body.id}/hide`)
      .set(authHeader(admin.token))
      .expect(201);

    const reviews = await request(server())
      .get(`/api/listings/${listingId}/reviews`)
      .expect(200);
    expect(reviews.body.total).toBe(0);

    const listing = await request(server())
      .get(`/api/listings/${listingId}`)
      .expect(200);
    expect(listing.body.ratingCount).toBe(0);
    expect(listing.body.ratingAvg).toBe(0);
  });

  it('пишет audit log при правке объекта и удобств админом', async () => {
    const admin = await makeAdmin(app, dataSource, 'admin@test.local');
    const host = await makeHost(app, dataSource, 'host@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);
    const amenityRepository = dataSource.getRepository(Amenity);
    const amenity = await amenityRepository.save(
      amenityRepository.create({ name: 'Wi-Fi' }),
    );

    await request(server())
      .patch(`/api/listings/${listingId}`)
      .set(authHeader(admin.token))
      .send({ pricePerNight: 6100 })
      .expect(200);

    await request(server())
      .put(`/api/listings/${listingId}/amenities`)
      .set(authHeader(admin.token))
      .send({ amenityIds: [amenity.id] })
      .expect(200);

    const audit = await request(server())
      .get('/api/admin/audit-logs?entity=listing')
      .set(authHeader(admin.token))
      .expect(200);
    const actions = audit.body.items.map(
      (item: { action: string }) => item.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining([
        'listing.update.admin',
        'listing.amenities.admin',
      ]),
    );
  });
});
