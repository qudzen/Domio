/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
import './test-env';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { Response as SupertestResponse } from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { prepareTestDatabase } from './test-db';

function refreshCookieFrom(response: SupertestResponse): string {
  const cookies = response.headers['set-cookie'] as unknown as
    string[] | undefined;
  const cookie = cookies?.find((item) => item.startsWith('refresh_token='));
  if (!cookie) {
    throw new Error('refresh_token cookie отсутствует в ответе');
  }
  return cookie.split(';')[0];
}

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  let counter = 0;
  const nextEmail = (): string => {
    counter += 1;
    return `user${counter}@test.local`;
  };

  const register = (
    email: string,
    password = 'Password123',
    name = 'Тестовый гость',
  ) =>
    request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password, name });

  beforeAll(async () => {
    await prepareTestDatabase();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE TABLE "refresh_tokens", "users" RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('регистрирует пользователя, ставит cookie и не отдаёт passwordHash', async () => {
    const email = nextEmail();
    const response = await register(email).expect(201);

    expect(typeof response.body.accessToken).toBe('string');
    expect(response.body.user.email).toBe(email);
    expect(response.body.user.roles).toContain('USER');
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.passwordHash).toBeUndefined();
    expect(refreshCookieFrom(response)).toContain('refresh_token=');

    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${response.body.accessToken}`)
      .expect(200);

    expect(me.body.email).toBe(email);
    expect(me.body.passwordHash).toBeUndefined();
  });

  it('логин работает и отклоняет неверный пароль', async () => {
    const email = nextEmail();
    await register(email).expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Password123' })
      .expect(200);

    expect(typeof login.body.accessToken).toBe('string');

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword1' })
      .expect(401);
  });

  it('ротирует refresh: два параллельных запроса с одним cookie оба успешны', async () => {
    const email = nextEmail();
    const registration = await register(email).expect(201);
    const firstCookie = refreshCookieFrom(registration);

    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', firstCookie),
      request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', firstCookie),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const accessToken = first.body.accessToken as string;
    expect(typeof accessToken).toBe('string');

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  });

  it('повторное использование старого токена после окна отзывает все токены', async () => {
    const email = nextEmail();
    const registration = await register(email).expect(201);
    const firstCookie = refreshCookieFrom(registration);

    const refreshed = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie)
      .expect(200);
    const secondCookie = refreshCookieFrom(refreshed);

    // grace в тестах = 1 секунда
    await new Promise((resolve) => setTimeout(resolve, 1200));

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', secondCookie)
      .expect(401);
  });

  it('logout отзывает refresh-токен', async () => {
    const email = nextEmail();
    const registration = await register(email).expect(201);
    const cookie = refreshCookieFrom(registration);

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('logout-all отзывает все refresh-токены', async () => {
    const email = nextEmail();
    const registration = await register(email).expect(201);
    const cookie = refreshCookieFrom(registration);
    const accessToken = registration.body.accessToken as string;

    await request(app.getHttpServer())
      .post('/api/auth/logout-all')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('бан блокирует доступ и вход', async () => {
    const email = nextEmail();
    const registration = await register(email).expect(201);
    const accessToken = registration.body.accessToken as string;

    await dataSource.query(
      'UPDATE "users" SET "status" = $1 WHERE "email" = $2',
      ['BANNED', email],
    );

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Password123' })
      .expect(403);
  });

  it('обновляет профиль и выдаёт роль HOST', async () => {
    const email = nextEmail();
    const registration = await register(email).expect(201);
    const accessToken = registration.body.accessToken as string;

    const updated = await request(app.getHttpServer())
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Новое имя', phone: '+79990000000' })
      .expect(200);

    expect(updated.body.name).toBe('Новое имя');
    expect(updated.body.phone).toBe('+79990000000');

    const host = await request(app.getHttpServer())
      .post('/api/users/me/become-host')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    expect(host.body.roles).toContain('HOST');
  });

  it('смена пароля отзывает refresh и меняет пароль для входа', async () => {
    const email = nextEmail();
    const registration = await register(email).expect(201);
    const accessToken = registration.body.accessToken as string;
    const cookie = refreshCookieFrom(registration);

    await request(app.getHttpServer())
      .post('/api/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword123' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Password123' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'NewPassword123' })
      .expect(200);
  });
});
