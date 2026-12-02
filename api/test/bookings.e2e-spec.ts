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

describe('Bookings (e2e)', () => {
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

  async function setupListing(overrides: Record<string, unknown> = {}) {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const listingId = await createPublishedListing(
      app,
      dataSource,
      host.token,
      overrides,
    );
    return { host, listingId };
  }

  it('создаёт бронь и считает стоимость на сервере', async () => {
    const { listingId } = await setupListing({ pricePerNight: 5000 });
    const guest = await registerUser(app, 'guest1@test.local');

    const response = await request(server())
      .post('/api/bookings')
      .set(authHeader(guest.token))
      .send({
        listingId,
        checkIn: dateOffset(5),
        checkOut: dateOffset(8),
        guestsCount: 2,
      })
      .expect(201);

    expect(response.body.status).toBe('PENDING');
    expect(response.body.totalPrice).toBe(15000);
    expect(response.body.nights).toBe(3);
  });

  it('не даёт забронировать пересекающиеся даты', async () => {
    const { listingId } = await setupListing();
    const guest1 = await registerUser(app, 'guest1@test.local');
    const guest2 = await registerUser(app, 'guest2@test.local');

    const dates = {
      checkIn: dateOffset(5),
      checkOut: dateOffset(8),
      guestsCount: 1,
    };

    await request(server())
      .post('/api/bookings')
      .set(authHeader(guest1.token))
      .send({ listingId, ...dates })
      .expect(201);

    await request(server())
      .post('/api/bookings')
      .set(authHeader(guest2.token))
      .send({ listingId, ...dates })
      .expect(409);
  });

  it('запрещает бронировать свой объект', async () => {
    const { host, listingId } = await setupListing();

    await request(server())
      .post('/api/bookings')
      .set(authHeader(host.token))
      .send({
        listingId,
        checkIn: dateOffset(5),
        checkOut: dateOffset(7),
        guestsCount: 1,
      })
      .expect(403);
  });

  it('запрещает больше гостей, чем вмещает объект', async () => {
    const { listingId } = await setupListing({ maxGuests: 3 });
    const guest = await registerUser(app, 'guest1@test.local');

    await request(server())
      .post('/api/bookings')
      .set(authHeader(guest.token))
      .send({
        listingId,
        checkIn: dateOffset(5),
        checkOut: dateOffset(7),
        guestsCount: 5,
      })
      .expect(400);
  });

  it('проводит переходы статусов подтверждение/отмена', async () => {
    const { host, listingId } = await setupListing();
    const guest = await registerUser(app, 'guest1@test.local');

    const created = await request(server())
      .post('/api/bookings')
      .set(authHeader(guest.token))
      .send({
        listingId,
        checkIn: dateOffset(5),
        checkOut: dateOffset(7),
        guestsCount: 1,
      })
      .expect(201);

    const bookingId = created.body.id as number;

    await request(server())
      .post(`/api/bookings/${bookingId}/confirm`)
      .set(authHeader(host.token))
      .expect(201);

    await request(server())
      .post(`/api/bookings/${bookingId}/confirm`)
      .set(authHeader(host.token))
      .expect(409);

    await request(server())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(authHeader(guest.token))
      .expect(201);

    await request(server())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(authHeader(guest.token))
      .expect(409);
  });

  it('10 параллельных броней на одни даты: успешна ровно одна', async () => {
    const { listingId } = await setupListing();
    const guests = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        registerUser(app, `race${index}@test.local`),
      ),
    );

    const responses = await Promise.all(
      guests.map((guest) =>
        request(server())
          .post('/api/bookings')
          .set(authHeader(guest.token))
          .send({
            listingId,
            checkIn: dateOffset(10),
            checkOut: dateOffset(12),
            guestsCount: 1,
          }),
      ),
    );

    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(9);
  });

  it('параллельно бронь и блокировка на одни даты: успешна одна', async () => {
    const { host, listingId } = await setupListing();
    const guest = await registerUser(app, 'guest1@test.local');
    const checkIn = dateOffset(40);
    const checkOut = dateOffset(42);

    const [bookingResponse, blockResponse] = await Promise.all([
      request(server())
        .post('/api/bookings')
        .set(authHeader(guest.token))
        .send({ listingId, checkIn, checkOut, guestsCount: 1 }),
      request(server())
        .post(`/api/listings/${listingId}/blocked-dates`)
        .set(authHeader(host.token))
        .send({ from: checkIn, to: checkOut }),
    ]);

    const statuses = [bookingResponse.status, blockResponse.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('две параллельные пересекающиеся блокировки: успешна одна', async () => {
    const { host, listingId } = await setupListing();
    const from = dateOffset(50);
    const to = dateOffset(53);

    const [first, second] = await Promise.all([
      request(server())
        .post(`/api/listings/${listingId}/blocked-dates`)
        .set(authHeader(host.token))
        .send({ from, to }),
      request(server())
        .post(`/api/listings/${listingId}/blocked-dates`)
        .set(authHeader(host.token))
        .send({ from, to }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('availability возвращает занятые диапазоны', async () => {
    const { listingId } = await setupListing();
    const guest = await registerUser(app, 'guest1@test.local');
    const checkIn = dateOffset(5);
    const checkOut = dateOffset(8);

    await request(server())
      .post('/api/bookings')
      .set(authHeader(guest.token))
      .send({ listingId, checkIn, checkOut, guestsCount: 1 })
      .expect(201);

    const availability = await request(server())
      .get(`/api/listings/${listingId}/availability`)
      .expect(200);

    expect(availability.body.ranges).toEqual(
      expect.arrayContaining([{ from: checkIn, to: checkOut }]),
    );
  });
});
