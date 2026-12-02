/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
import './test-env';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  authHeader,
  createPublishedListing,
  createTestApp,
  makeHost,
  registerUser,
  truncateAll,
} from './e2e-helpers';

describe('Favorites (e2e)', () => {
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

  it('добавляет идемпотентно, возвращает список и убирает', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const guest = await registerUser(app, 'guest1@test.local');
    const listingId = await createPublishedListing(app, dataSource, host.token);

    await request(server())
      .put(`/api/favorites/${listingId}`)
      .set(authHeader(guest.token))
      .expect(200);
    await request(server())
      .put(`/api/favorites/${listingId}`)
      .set(authHeader(guest.token))
      .expect(200);

    const list = await request(server())
      .get('/api/favorites')
      .set(authHeader(guest.token))
      .expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].id).toBe(listingId);

    await request(server())
      .delete(`/api/favorites/${listingId}`)
      .set(authHeader(guest.token))
      .expect(200);

    const empty = await request(server())
      .get('/api/favorites')
      .set(authHeader(guest.token))
      .expect(200);
    expect(empty.body).toHaveLength(0);
  });

  it('не даёт добавить несуществующий объект', async () => {
    const guest = await registerUser(app, 'guest1@test.local');
    await request(server())
      .put('/api/favorites/999999')
      .set(authHeader(guest.token))
      .expect(404);
  });
});
