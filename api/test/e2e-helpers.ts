/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { mkdirSync } from 'fs';
import helmet from 'helmet';
import { resolve } from 'path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { helmetOptions } from '../src/config/helmet.config';
import { prepareTestDatabase } from './test-db';

export interface TestContext {
  app: INestApplication;
  dataSource: DataSource;
}

export interface TestUser {
  token: string;
  userId: number;
  email: string;
}

export async function createTestApp(): Promise<TestContext> {
  await prepareTestDatabase();

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>();
  app.use(helmet(helmetOptions));
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const uploadsDir = resolve(process.env.UPLOADS_DIR ?? './uploads');
  mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });

  await app.init();

  const dataSource = app.get(DataSource);
  return { app, dataSource };
}

export async function truncateAll(dataSource: DataSource): Promise<void> {
  await dataSource.query(
    `TRUNCATE TABLE
       "audit_logs", "favorites", "reviews", "bookings", "blocked_dates",
       "listing_amenities", "listing_photos", "listings", "amenities",
       "refresh_tokens", "users"
     RESTART IDENTITY CASCADE`,
  );
}

export async function registerUser(
  app: INestApplication,
  email: string,
  name = 'Тестовый пользователь',
  password = 'Password123',
): Promise<TestUser> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ email, password, name })
    .expect(201);

  return {
    token: response.body.accessToken as string,
    userId: response.body.user.id as number,
    email,
  };
}

export async function makeHost(
  app: INestApplication,
  dataSource: DataSource,
  email: string,
): Promise<TestUser> {
  const user = await registerUser(app, email, 'Хозяин');
  await dataSource.query(
    `UPDATE "users" SET "roles" = 'USER,HOST' WHERE "id" = $1`,
    [user.userId],
  );
  return user;
}

export async function makeAdmin(
  app: INestApplication,
  dataSource: DataSource,
  email: string,
): Promise<TestUser> {
  const user = await registerUser(app, email, 'Админ');
  await dataSource.query(
    `UPDATE "users" SET "roles" = 'USER,ADMIN' WHERE "id" = $1`,
    [user.userId],
  );
  return user;
}

export async function createPublishedListing(
  app: INestApplication,
  dataSource: DataSource,
  hostToken: string,
  overrides: Record<string, unknown> = {},
): Promise<number> {
  const payload = {
    title: 'Тестовый объект у метро',
    description:
      'Описание тестового объекта, достаточной длины для прохождения валидации.',
    type: 'apartment',
    city: 'Москва',
    address: 'ул. Тестовая, 1',
    pricePerNight: 5000,
    maxGuests: 3,
    rooms: 1,
    checkInTime: '14:00',
    checkOutTime: '12:00',
    ...overrides,
  };

  const response = await request(app.getHttpServer())
    .post('/api/listings')
    .set('Authorization', `Bearer ${hostToken}`)
    .send(payload)
    .expect(201);

  const listingId = response.body.id as number;
  await dataSource.query(
    `UPDATE "listings" SET "status" = 'PUBLISHED' WHERE "id" = $1`,
    [listingId],
  );
  return listingId;
}

export function authHeader(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export function dateOffset(days: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
