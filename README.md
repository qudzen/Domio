# Domio

Сайт посуточной аренды квартир: хозяева публикуют объекты, гости ищут жильё и
бронируют даты, администратор модерирует объекты и управляет пользователями.

Первая рабочая версия (MVP). Техническое задание — `DOMIO_AGENT_SPEC.md`.

## Стек

- **Backend:** NestJS, TypeORM, PostgreSQL, class-validator, Swagger,
  `@nestjs/jwt`, argon2, helmet, throttler, multer. Тесты — Jest + Supertest.
- **Frontend:** React, Vite, TypeScript, React Router, TanStack Query, axios,
  React Hook Form + Zod, Tailwind CSS (v4), react-day-picker, sonner,
  lucide-react.
- **БД:** PostgreSQL (локальный сервер или Docker).

## Структура

```
api/    NestJS (src/, test/, migrations, seed)
web/    React + Vite
docs/   decisions.md
docker-compose.yml
```

## Требования

- Node.js 22+
- PostgreSQL 16+ (локально) **или** Docker
- npm

## Запуск

### 1. База данных

**Вариант A — Docker (используется по умолчанию).**

```bash
docker compose up -d
```

Postgres будет доступен на `localhost:5433`, пользователь/БД `domio`.
Порт 5433 выбран, чтобы не конфликтовать с локальным PostgreSQL на 5432.
Строка подключения: `postgresql://domio:domio@localhost:5433/domio`
(уже прописана в `.env.example`).

**Вариант B — локальный PostgreSQL.**

Если Docker не нужен, создайте БД `domio` на локальном сервере и укажите
его в `DATABASE_URL`, например:

```bash
createdb -h localhost -U postgres domio
```

```
DATABASE_URL=postgresql://postgres:<пароль>@localhost:5432/domio
```

### 2. API

```bash
cd api
cp .env.example .env      # Windows: copy .env.example .env
# отредактируйте DATABASE_URL под свою БД
npm install
npm run migration:run
npm run seed              # тестовые пользователи, объекты, брони, отзывы
npm run start:dev         # http://localhost:3000
```

- Swagger: http://localhost:3000/api/docs
- API-префикс: `/api`

### 3. Web

```bash
cd web
cp .env.example .env      # Windows: copy .env.example .env
npm install
npm run dev               # http://localhost:5173
```

## Скрипты

**api/**

| Скрипт | Назначение |
|---|---|
| `npm run start:dev` | Запуск с watch |
| `npm run build` | Сборка |
| `npm run lint` | ESLint (+fix) |
| `npm run format` | Prettier |
| `npm test` | Unit-тесты |
| `npm run test:e2e` | e2e-тесты (перед запуском готовит тестовую БД) |
| `npm run test:db:prepare` | Создать/мигрировать тестовую БД `domio_test` |
| `npm run migration:generate` | Сгенерировать миграцию из сущностей |
| `npm run migration:run` | Применить миграции |
| `npm run migration:revert` | Откатить последнюю миграцию |
| `npm run seed` | Наполнить БД тестовыми данными |
| `npm run uploads:cleanup` | Удалить файлы-сироты из `uploads/` (`-- --dry-run` — только показать) |

**web/**

| Скрипт | Назначение |
|---|---|
| `npm run dev` | Dev-сервер Vite |
| `npm run build` | Типчек + сборка |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run test:smoke` | Playwright: smoke + основной сценарий |
| `npm run preview` | Просмотр production-сборки |

## Схема БД

Таблицы: `users`, `refresh_tokens`, `listings`, `listing_photos`, `amenities`,
`listing_amenities`, `bookings`, `blocked_dates`, `reviews`, `favorites`,
`audit_logs`. Схема меняется только через миграции (`synchronize: false`).

### Защита от двойного бронирования

В ручной миграции
(`src/database/migrations/*-AddBookingConstraints.ts`) включено расширение
`btree_gist` и добавлено exclusion-ограничение:

```sql
ALTER TABLE "bookings"
  ADD CONSTRAINT "booking_no_overlap"
  EXCLUDE USING gist (
    "listingId" WITH =,
    daterange("checkIn", "checkOut", '[)') WITH &&
  ) WHERE ("status" IN ('PENDING'::"bookings_status_enum",
                        'CONFIRMED'::"bookings_status_enum"));
```

Оно не даёт создать пересекающиеся активные брони на один объект. Дополнительно
проверяется `checkOut > checkIn` и диапазон рейтинга `1..5`.

## Тестовые аккаунты (после `npm run seed`)

- **Админ:** `admin@domio.local` / `Admin12345` (из `api/.env`).
- **Хозяева:** `host1@domio.local`, `host2@domio.local` / `Password123`.
- **Гости:** `guest1@domio.local`, `guest2@domio.local`,
  `guest3@domio.local` / `Password123`.
- В seed: 9 опубликованных объектов в 4 городах, брони в разных статусах,
  пара отзывов, 8 удобств.

## Аутентификация

- `POST /api/auth/register`, `POST /api/auth/login` — возвращают access-токен
  (в памяти) и ставят `refresh_token` cookie.
- `POST /api/auth/refresh` — ротация refresh-токена.
- `POST /api/auth/logout`, `POST /api/auth/logout-all` — выход.
- `GET /api/auth/me` — текущий пользователь.
- `PATCH /api/users/me`, `POST /api/users/me/password`,
  `POST /api/users/me/become-host`.
- Пароли хэшируются `argon2`; в БД refresh-токен хранится только как SHA-256.
- e2e используют отдельную БД `domio_test` и готовятся автоматически.

## Возможности

- **Аутентификация:** регистрация/вход, refresh с ротацией, logout,
  logout-all, бан, роли, профиль, смена пароля, `become-host`.
- **Объекты:** создание/редактирование, удобства, загрузка и порядок фото,
  отправка на модерацию, архив, мягкое удаление, календарь блокировок.
- **Модерация:** approve/reject с причиной.
- **Поиск:** город, даты, гости, цена, тип, удобства, сортировка, пагинация;
  фильтры хранятся в URL.
- **Бронирования:** создание с серверным расчётом цены, подтверждение/отклонение
  хозяином, отмена, защита от пересечений и гонок.
- **Отзывы и избранное:** отзывы после завершённого проживания с пересчётом
  рейтинга; избранное.
- **Админка:** статистика, модерация, пользователи (бан/роли), брони, audit log.

Страницы: `/`, `/search`, `/listings/:id`, `/login`, `/register`, `/profile`,
`/trips`, `/favorites`, `/host/listings`, `/host/listings/new`,
`/host/listings/:id/edit`, `/host/bookings`, `/host/listings/:id/calendar`,
`/admin`, `/admin/listings`, `/admin/users`, `/admin/bookings`, `/admin/audit`.

## Статус

Реализованы этапы 0–7 ТЗ: каркас, аутентификация, объекты и фото, модерация,
поиск, бронирования (включая e2e на гонку), админка с audit log, отзывы и
избранное, полный seed. Все `lint`, `build`, unit- и e2e-тесты проходят.
