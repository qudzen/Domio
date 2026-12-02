/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
import './test-env';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  authHeader,
  createPublishedListing,
  createTestApp,
  dateOffset,
  makeHost,
  registerUser,
  truncateAll,
} from './e2e-helpers';

describe('Reviews (e2e)', () => {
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

  async function setupBookingWithDates(
    checkIn: string,
    checkOut: string,
  ): Promise<{ listingId: number; bookingId: number; guestToken: string }> {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);
    const guest = await registerUser(app, 'reviewguest@test.local');

    const rows = await dataSource.query<{ id: number }[]>(
      `INSERT INTO "bookings"
        ("listingId", "guestId", "checkIn", "checkOut", "guestsCount", "totalPrice", "status")
       VALUES ($1, $2, $3, $4, 1, 10000, 'CONFIRMED')
       RETURNING "id"`,
      [listingId, guest.userId, checkIn, checkOut],
    );

    return {
      listingId,
      bookingId: rows[0].id,
      guestToken: guest.token,
    };
  }

  it('разрешает отзыв после завершения и пересчитывает рейтинг', async () => {
    const { listingId, bookingId, guestToken } = await setupBookingWithDates(
      dateOffset(-6),
      dateOffset(-3),
    );

    await request(server())
      .post(`/api/bookings/${bookingId}/review`)
      .set(authHeader(guestToken))
      .send({ rating: 5, text: 'Отличное жильё, рекомендую!' })
      .expect(201);

    const listing = await request(server())
      .get(`/api/listings/${listingId}`)
      .expect(200);

    expect(listing.body.ratingCount).toBe(1);
    expect(listing.body.ratingAvg).toBe(5);

    const reviews = await request(server())
      .get(`/api/listings/${listingId}/reviews`)
      .expect(200);
    expect(reviews.body.total).toBe(1);
    expect(reviews.body.items[0].rating).toBe(5);
  });

  it('запрещает второй отзыв на одну бронь', async () => {
    const { bookingId, guestToken } = await setupBookingWithDates(
      dateOffset(-6),
      dateOffset(-3),
    );

    await request(server())
      .post(`/api/bookings/${bookingId}/review`)
      .set(authHeader(guestToken))
      .send({ rating: 4, text: 'Хорошо, но есть нюансы' })
      .expect(201);

    await request(server())
      .post(`/api/bookings/${bookingId}/review`)
      .set(authHeader(guestToken))
      .send({ rating: 5, text: 'Ещё один отзыв' })
      .expect(409);
  });

  it('запрещает отзыв до завершения проживания', async () => {
    const { listingId, guestToken } = await setupBookingWithDates(
      dateOffset(5),
      dateOffset(8),
    );
    void listingId;

    const rows = await dataSource.query<{ id: number }[]>(
      `SELECT "id" FROM "bookings" ORDER BY "id" DESC LIMIT 1`,
    );

    await request(server())
      .post(`/api/bookings/${rows[0].id}/review`)
      .set(authHeader(guestToken))
      .send({ rating: 5, text: 'Слишком рано' })
      .expect(400);
  });
});
