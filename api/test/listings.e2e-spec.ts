/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call */
import './test-env';
import { mkdir, readdir, rm } from 'fs/promises';
import { basename, resolve } from 'path';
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

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const NOT_IMAGE = Buffer.from('это точно не картинка', 'utf8');

const uploadsDir = resolve(process.env.UPLOADS_DIR ?? './uploads-test');

describe('Listings (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const server = () => app.getHttpServer();

  const createDraft = async (
    token: string,
    overrides: Record<string, unknown> = {},
  ): Promise<number> => {
    const response = await request(server())
      .post('/api/listings')
      .set(authHeader(token))
      .send({
        title: 'Черновик объекта',
        description:
          'Описание черновика достаточной длины для прохождения валидации.',
        type: 'apartment',
        city: 'Москва',
        address: 'ул. Черновая, 1',
        pricePerNight: 4000,
        maxGuests: 2,
        rooms: 1,
        checkInTime: '14:00',
        checkOutTime: '12:00',
        ...overrides,
      })
      .expect(201);
    return response.body.id as number;
  };

  const fileCount = async (): Promise<number> => {
    try {
      return (await readdir(uploadsDir)).length;
    } catch {
      return 0;
    }
  };

  beforeAll(async () => {
    const context = await createTestApp();
    app = context.app;
    dataSource = context.dataSource;
  });

  beforeEach(async () => {
    await truncateAll(dataSource);
    await rm(uploadsDir, { recursive: true, force: true });
    await mkdir(uploadsDir, { recursive: true });
  });

  afterAll(async () => {
    await app.close();
    await rm(uploadsDir, { recursive: true, force: true });
  });

  it('создаёт, читает, редактирует и архивирует объект', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createDraft(host.token);

    const my = await request(server())
      .get('/api/listings/my')
      .set(authHeader(host.token))
      .expect(200);
    expect(my.body.some((item: { id: number }) => item.id === id)).toBe(true);

    await request(server())
      .post(`/api/listings/${id}/archive`)
      .set(authHeader(host.token))
      .expect(201);

    const archived = await request(server())
      .get(`/api/listings/${id}`)
      .set(authHeader(host.token))
      .expect(200);
    expect(archived.body.status).toBe('ARCHIVED');
  });

  it('правка цены сохраняет PUBLISHED, правка заголовка → PENDING', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createPublishedListing(app, dataSource, host.token);

    const priceUpdate = await request(server())
      .patch(`/api/listings/${id}`)
      .set(authHeader(host.token))
      .send({ pricePerNight: 7777 })
      .expect(200);
    expect(priceUpdate.body.status).toBe('PUBLISHED');
    expect(priceUpdate.body.pricePerNight).toBe(7777);

    const titleUpdate = await request(server())
      .patch(`/api/listings/${id}`)
      .set(authHeader(host.token))
      .send({ title: 'Новое название объекта' })
      .expect(200);
    expect(titleUpdate.body.status).toBe('PENDING');
  });

  it('submit требует фото и переводит в PENDING', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createDraft(host.token);

    await request(server())
      .post(`/api/listings/${id}/submit`)
      .set(authHeader(host.token))
      .expect(400);

    await request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token))
      .attach('files', PNG, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);

    const submitted = await request(server())
      .post(`/api/listings/${id}/submit`)
      .set(authHeader(host.token))
      .expect(201);
    expect(submitted.body.status).toBe('PENDING');
  });

  it('чужая правка объекта запрещена', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const stranger = await makeHost(app, dataSource, 'host2@test.local');
    const id = await createDraft(host.token);

    await request(server())
      .patch(`/api/listings/${id}`)
      .set(authHeader(stranger.token))
      .send({ pricePerNight: 1000 })
      .expect(403);
  });

  it('загружает фото, отдаёт с CORP cross-origin и удаляет', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createDraft(host.token);

    const upload = await request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token))
      .attach('files', PNG, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);

    const url = upload.body[0].url as string;
    const fileResponse = await request(server()).get(url).expect(200);
    expect(fileResponse.headers['cross-origin-resource-policy']).toBe(
      'cross-origin',
    );

    await request(server())
      .delete(`/api/listings/${id}/photos/${upload.body[0].id}`)
      .set(authHeader(host.token))
      .expect(200);
    expect(await fileCount()).toBe(0);
  });

  it('отклоняет файл с неподходящей сигнатурой и удаляет его с диска', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createDraft(host.token);

    await request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token))
      .attach('files', NOT_IMAGE, {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    expect(await fileCount()).toBe(0);
  });

  it('11-е фото отклоняется и не оставляет файлов', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createDraft(host.token);

    let uploadRequest = request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token));
    for (let index = 0; index < 10; index += 1) {
      uploadRequest = uploadRequest.attach('files', PNG, {
        filename: `p${index}.png`,
        contentType: 'image/png',
      });
    }
    await uploadRequest.expect(201);
    expect(await fileCount()).toBe(10);

    await request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token))
      .attach('files', PNG, { filename: 'extra.png', contentType: 'image/png' })
      .expect(400);

    expect(await fileCount()).toBe(10);
  });

  it('меняет порядок фото', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createDraft(host.token);

    const upload = await request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token))
      .attach('files', PNG, { filename: 'a.png', contentType: 'image/png' })
      .attach('files', PNG, { filename: 'b.png', contentType: 'image/png' })
      .expect(201);

    const ids = upload.body.map((photo: { id: number }) => photo.id);
    const reordered = await request(server())
      .patch(`/api/listings/${id}/photos/order`)
      .set(authHeader(host.token))
      .send({ photoIds: [ids[1], ids[0]] })
      .expect(200);

    expect(reordered.body[0].id).toBe(ids[1]);
  });

  it('мягкое удаление убирает файлы', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createPublishedListing(app, dataSource, host.token);

    await request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token))
      .attach('files', PNG, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    expect(await fileCount()).toBe(1);

    await request(server())
      .delete(`/api/listings/${id}`)
      .set(authHeader(host.token))
      .expect(200);

    expect(await fileCount()).toBe(0);
    await request(server()).get(`/api/listings/${id}`).expect(404);
  });

  it('нельзя удалить объект с будущей бронью', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createPublishedListing(app, dataSource, host.token);
    const guest = await registerUser(app, 'guest1@test.local');

    await request(server())
      .post('/api/bookings')
      .set(authHeader(guest.token))
      .send({
        listingId: id,
        checkIn: dateOffset(10),
        checkOut: dateOffset(12),
        guestsCount: 1,
      })
      .expect(201);

    await request(server())
      .delete(`/api/listings/${id}`)
      .set(authHeader(host.token))
      .expect(409);
  });

  it('скрипт cleanup не нужен: файл после удаления недоступен', async () => {
    const host = await makeHost(app, dataSource, 'host@test.local');
    const id = await createPublishedListing(app, dataSource, host.token);
    const upload = await request(server())
      .post(`/api/listings/${id}/photos`)
      .set(authHeader(host.token))
      .attach('files', PNG, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    const filename = basename(upload.body[0].url as string);
    await request(server())
      .delete(`/api/listings/${id}`)
      .set(authHeader(host.token));
    await request(server()).get(`/uploads/${filename}`).expect(404);
  });
});
