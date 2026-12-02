# Domio — полное описание проекта

Документ описывает, как устроен и работает Domio: архитектура, БД, все эндпоинты,
загрузка изображений, фронтенд, тесты и типовые операции. ТЗ — `DOMIO_AGENT_SPEC.md`,
принятые решения — `docs/decisions.md`.

---

## 1. Что это

Сервис посуточной аренды жилья.

Роли:
- **USER** (гость) — по умолчанию у всех после регистрации: бронирует, отменяет свои
  брони, оставляет отзывы, избранное, профиль.
- **HOST** — всё как USER + создаёт/редактирует свои объекты, управляет фото,
  подтверждает/отклоняет брони на свои объекты, блокирует даты.
- **ADMIN** — модерация объектов, управление пользователями, все брони, audit log.

Статусы объектов (`listings.status`):
`DRAFT → PENDING → PUBLISHED | REJECTED`, плюс `ARCHIVED`.
Статусы броней (`bookings.status`):
`PENDING → CONFIRMED | REJECTED | CANCELLED`.

---

## 2. Стек

**Backend (`api/`):** NestJS 11, TypeORM 0.3 (`synchronize: false`), PostgreSQL,
class-validator/class-transformer, Swagger, `@nestjs/jwt`, argon2, cookie-parser,
helmet, `@nestjs/throttler`, multer, Jest + Supertest.

**Frontend (`web/`):** React 19, Vite, TypeScript, React Router, TanStack Query,
axios, React Hook Form + Zod, Tailwind CSS v4 (`@tailwindcss/vite`),
`react-day-picker`, `sonner`, `lucide-react`.

**Инфраструктура:** Docker Compose с одним сервисом Postgres. Приложение — только
локально, деплоя нет.

---

## 3. Структура

```
Domio/
  api/                         # NestJS
    src/
      main.ts                  # bootstrap (префикс /api, CORS, helmet, cookies, static, Swagger)
      app.module.ts            # корневой модуль, глобальные guard-ы
      config/env.validation.ts # валидация .env через Zod
      common/
        decorators/            # @Public, @OptionalAuth, @Roles, @CurrentUser
        filters/               # единый формат ошибок
        guards/                # JwtAuthGuard, RolesGuard
      database/
        data-source.ts         # DataSource для TypeORM CLI и тестов
        migrations/            # миграции (включая ручную с constraint-ами)
        seed.ts                # идемпотентный seed
      auth/                    # регистрация, вход, refresh-ротация, logout
      users/                   # профиль, смена пароля, become-host
      listings/                # объекты, фото, удобства, поиск, availability
      bookings/                # брони, расчёт цены, blocked dates
      reviews/                 # отзывы и пересчёт рейтинга
      favorites/               # избранное
      admin/                   # модерация, пользователи, брони, stats, audit
      audit/                   # AuditLog + AuditService
    test/                      # e2e + helpers + prepare-test-db
    uploads/                   # загруженные фото (в .gitignore)
  web/                         # React + Vite
    src/
      api/                     # axios-клиент и функции запросов
      auth/                    # AuthContext, useAuth, ProtectedRoute, GuestRoute
      components/              # ListingCard, FavoriteButton, ui/*
      pages/                   # все страницы (в т.ч. host/, admin/)
      lib/                     # даты, формат, статусы
      routes.tsx               # маршруты
  docker-compose.yml           # Postgres (хост-порт 5433)
  docs/decisions.md
  README.md
  PROJECT_GUIDE.md             # этот файл
```

---

## 4. Окружение и конфиг

`api/.env` (образец — `api/.env.example`):

```
DATABASE_URL=postgresql://domio:domio@localhost:5433/domio
PORT=3000
WEB_ORIGIN=http://localhost:5173
JWT_ACCESS_SECRET=<строка минимум 32 символа, сгенерируй свою>
JWT_ACCESS_TTL=15m
REFRESH_TTL_DAYS=30
REFRESH_GRACE_SECONDS=20
UPLOADS_DIR=./uploads
COOKIE_SECURE=false
ADMIN_EMAIL=admin@domio.local
ADMIN_PASSWORD=Admin12345
```

`web/.env`:

```
VITE_API_URL=http://localhost:3000
```

Конфиг валидируется Zod при старте (`src/config/env.validation.ts`): отсутствие/
некорректность обязательных переменных → приложение не запускается.
`COOKIE_SECURE`, `REFRESH_TTL_DAYS`, `REFRESH_GRACE_SECONDS` приводятся к нужным
типам. `JWT_ACCESS_SECRET` должен быть не короче 32 символов; в production
значения, начинающиеся с `change-me`, отклоняются. Пример генерации:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

Важно: `WEB_ORIGIN` должен совпадать с адресом фронта, иначе браузер заблокирует
запросы из-за CORS (например, фронт на `5174`, а разрешён `5173`).

---

## 5. Запуск

```powershell
# 1. База (Docker, порт 5433, чтобы не конфликтовать с локальным Postgres на 5432)
docker compose up -d

# 2. API
cd api
npm install
npm run migration:run
npm run seed
npm run start:dev          # http://localhost:3000, Swagger http://localhost:3000/api/docs

# 3. Web (второй терминал)
cd web
npm install
npm run dev -- --port 5173 --strictPort   # http://localhost:5173
```

Тестовые аккаунты (после seed):
- админ: `admin@domio.local` / `Admin12345`
- хозяева: `host1@domio.local`, `host2@domio.local` / `Password123`
- гости: `guest1@domio.local`, `guest2@domio.local`, `guest3@domio.local` / `Password123`

---

## 6. База данных

### 6.1 Как посмотреть БД

Docker Postgres: хост `localhost`, порт **5433**, пользователь `domio`, пароль `domio`,
база `domio` (тестовая — `domio_test`).

Через `psql` в контейнере:

```powershell
docker exec -it domio-postgres psql -U domio -d domio
# внутри:
\dt                       # таблицы
\d listings               # структура таблицы
SELECT * FROM listings;   # данные
\q
```

Одной командой без интерактива:

```powershell
docker exec domio-postgres psql -U domio -d domio -c "SELECT id,title,city,status FROM listings;"
docker exec domio-postgres psql -U domio -d domio -c "SELECT count(*) FROM bookings;"
```

GUI (DBeaver / pgAdmin / TablePlus): host `localhost`, port `5433`, database `domio`,
user `domio`, password `domio`. Для тестовой БД — database `domio_test`.

Если в проекте включён Docker, можно также открыть shell:
`docker exec -it domio-postgres bash` → `psql -U domio -d domio`.

> Локальный (нативный) PostgreSQL на 5432 не используется приложением. Порт 5433 —
> специально, чтобы не конфликтовать.

### 6.2 Таблицы

Имена таблиц — snake_case во множественном числе, колонки — camelCase (в SQL в
двойных кавычках).

| Таблица | Назначение |
|---|---|
| `users` | пользователи |
| `refresh_tokens` | refresh-токены (хранится SHA-256) |
| `listings` | объекты |
| `listing_photos` | фото объекта |
| `amenities` | справочник удобств |
| `listing_amenities` | M2M объект↔удобство |
| `bookings` | брони |
| `blocked_dates` | заблокированные хозяином даты |
| `reviews` | отзывы |
| `favorites` | избранное (составной PK) |
| `audit_logs` | журнал админ-действий |
| `migrations` | служебная таблица TypeORM |

### 6.3 Поля сущностей

**User** — `id`, `email` (unique), `passwordHash`, `name`, `phone?`, `roles`
(simple-array, default `USER`, например `USER,HOST`), `status` enum `ACTIVE/BANNED`,
`createdAt`, `updatedAt`.

**RefreshToken** — `id`, `userId` (FK→users), `tokenHash` (unique), `userAgent?`,
`ip?`, `expiresAt`, `revokedAt?`, `createdAt`. Индекс по `userId`.

**Listing** — `id`, `hostId` (FK→users), `title`(120), `description`(text),
`type` (`apartment/house/room`), `city`, `address`, `pricePerNight` (int),
`maxGuests`, `rooms`, `checkInTime`/`checkOutTime` (`"HH:MM"`), `rules?`,
`status` enum, `rejectReason?`, `ratingAvg` (float), `ratingCount` (int),
`createdAt`, `updatedAt`, `deletedAt?` (soft delete). Индекс
`(city,status,pricePerNight)`.

**ListingPhoto** — `id`, `listingId` (FK, onDelete CASCADE), `url`, `position`.

**Amenity** — `id`, `name` (unique).

**ListingAmenity** — `listingId`, `amenityId` (составной PK, M2M).

**Booking** — `id`, `listingId`, `guestId` (FK→users), `checkIn`/`checkOut` (DATE),
`guestsCount`, `totalPrice` (int), `status` enum, `cancelledById?`, `createdAt`,
`updatedAt`. Индексы `(listingId,checkIn,checkOut)` и `(guestId)`.

**BlockedDate** — `id`, `listingId`, `from`/`to` (DATE), `reason?`.

**Review** — `id`, `bookingId` (OneToOne, unique), `listingId`, `authorId`, `rating`
(1..5), `text`, `hidden` (bool), `createdAt`.

**Favorite** — `userId`, `listingId` (составной PK).

**AuditLog** — `id`, `actorId?`, `action`, `entity`, `entityId` (строка), `meta`
(jsonb?), `ip?`, `createdAt`.

### 6.4 Защита от двойного бронирования

Ручная миграция `AddBookingConstraints` включает `btree_gist` и добавляет:

```sql
ALTER TABLE "bookings" ADD CONSTRAINT "booking_no_overlap"
EXCLUDE USING gist (
  "listingId" WITH =,
  daterange("checkIn", "checkOut", '[)') WITH &&
) WHERE ("status" IN ('PENDING'::"bookings_status_enum",
                      'CONFIRMED'::"bookings_status_enum"));

ALTER TABLE "bookings" ADD CONSTRAINT "booking_dates_valid" CHECK ("checkOut" > "checkIn");
ALTER TABLE "reviews" ADD CONSTRAINT "review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
```

Для блокировок дат есть отдельное ограничение (миграция `AddBlockedDatesConstraint`):

```sql
ALTER TABLE "blocked_dates" ADD CONSTRAINT "blocked_dates_no_overlap"
EXCLUDE USING gist (
  "listingId" WITH =,
  daterange("from", "to", '[)') WITH &&
);
```

Диапазоны блокировок и броней — полуинтервалы `[from, to)`: `to` не включается.
Кроме constraint, создание брони и блокировки берёт `pessimistic_write` (SELECT
FOR UPDATE) по строке `listings.id`, поэтому операции на одном объекте
сериализуются даже при параллельных запросах.

Ночь = день заезда включён, день выезда — нет. При нарушении exclusion-constraint
PostgreSQL отдаёт код `23P01`, сервис превращает это в `409 «Эти даты уже заняты»`.

### 6.5 Миграции

```powershell
cd api
npm run migration:run        # применить
npm run migration:revert     # откатить последнюю
npm run migration:generate -- src/database/migrations/Name   # сгенерировать из сущностей
npm run migration:create -- src/database/migrations/Name     # пустая (для ручного SQL)
```

Важно: `migration:generate` видит «лишние» ручные constraint-ы и предлагает их
удалить — такую миграцию запускать не нужно. Ручные ограничения живут отдельной
миграцией.

---

## 7. Backend: общая архитектура

### 7.1 Bootstrap (`src/main.ts`)

- `setGlobalPrefix('api')` — все роуты под `/api`.
- `helmet()` с CSP включённым и `Cross-Origin-Resource-Policy: cross-origin`
  (нужно для картинок `/uploads/*` на другом origin). CSP отключается только для
  маршрута `/api/docs*`, чтобы работал Swagger UI.
- `cookieParser()` — чтение refresh-cookie.
- `enableCors({ origin: WEB_ORIGIN, credentials: true })`.
- Статические файлы: `useStaticAssets(<UPLOADS_DIR>, { prefix: '/uploads/' })`.
- Глобальный `ValidationPipe`: `whitelist`, `forbidNonWhitelisted`, `transform`
  (+ неявное приведение типов). Лишние поля в DTO → `400`.
- Глобальный `AllExceptionsFilter` — единый формат `{statusCode, message, error}`.
- Swagger на `/api/docs` (`useGlobalPrefix: true`).
- Слушает `PORT` (3000).

### 7.2 Глобальные guard-ы

Подключаются в `app.module.ts` через `APP_GUARD`, выполняются по порядку:

1. **ThrottlerGuard** — rate limit. По умолчанию 100/мин, `/auth/login` и
   `/auth/register` — 10/мин. В тестах (`NODE_ENV=test`) отключён.
2. **JwtAuthGuard** — проверяет Bearer-токен, **перечитывает пользователя из БД**
   на каждом запросе и отклоняет `BANNED`. Кладёт `request.user` (без `passwordHash`).
   - `@Public()` — пускает без токена.
   - `@OptionalAuth()` — пускает без токена, но если токен валиден, подставляет
     пользователя (нужно для «неопубликованный объект виден владельцу/админу»).
3. **RolesGuard** — если на методе есть `@Roles(...)`, проверяет пересечение ролей.

Декораторы:
- `@Public()` — открытый маршрут.
- `@OptionalAuth()` — необязательная авторизация.
- `@Roles(Role.HOST, ...)` — требуемые роли (любая из).
- `@CurrentUser()` — текущий пользователь из запроса.

### 7.3 Формат ошибок

```json
{ "statusCode": 400, "message": "Текст или массив", "error": "Bad Request" }
```

`passwordHash` никогда не попадает в ответы (все наружу отдаётся через
`toPublicUser`).

---

## 8. Аутентификация (подробно)

### Пароли и токены
- Пароль ≥ 8 символов, хэш `argon2` (argon2id).
- Email приводится к нижнему регистру, уникален (`409`, если занят).
- **Access JWT**: payload `{sub, roles}`, TTL `JWT_ACCESS_TTL` (15m). На фронте
  хранится только в памяти.
- **Refresh**: 48 случайных байт (`crypto.randomBytes`) в hex; в cookie
  `refresh_token`; в БД — только SHA-256 хэш. Cookie: `httpOnly`, `SameSite=Lax`,
  `path=/api/auth`, `Secure` по `COOKIE_SECURE`, срок `REFRESH_TTL_DAYS`.
- **Ротация**: при `/auth/refresh` старый токен помечается `revokedAt` и
  `replacedById` (id нового токена), выдаётся новый. Если тот же старый токен
  приходит повторно в пределах `REFRESH_GRACE_SECONDS` (по умолчанию 20 c) —
  это считается гонкой: сервис идёт по цепочке `replacedById` до актуального
  токена и ротирует его без массового отзыва, оба запроса получают `200`.
  Если токен отозван ротацией давно, либо отозван logout/баном — отзываются
  ВСЕ токены пользователя → `401`.
- Бан (`status=BANNED`) блокирует и вход, и любые запросы (guard проверяет БД).

### Эндпоинты `/api/auth`
| Метод | Путь | Доступ | Что делает |
|---|---|---|---|
| POST | `/auth/register` | public | `{email,password,name}` → пользователь + access + refresh-cookie |
| POST | `/auth/login` | public | `{email,password}` → access + refresh-cookie |
| POST | `/auth/refresh` | public | по cookie → новый access + **новый** refresh (ротация) |
| POST | `/auth/logout` | public | отзывает текущий refresh, чистит cookie |
| POST | `/auth/logout-all` | auth | отзывает все refresh пользователя |
| GET | `/auth/me` | auth | текущий пользователь |

### Профиль `/api/users`
| Метод | Путь | Что делает |
|---|---|---|
| GET | `/users/me` | текущий пользователь |
| PATCH | `/users/me` | обновить `name`, `phone` |
| POST | `/users/me/password` | `{currentPassword,newPassword}`; отзывает все refresh |
| POST | `/users/me/become-host` | добавляет роль `HOST` |

---

## 9. Объекты и фото

### 9.1 Статусы и переходы
- Создание → `DRAFT`.
- `POST /listings/:id/submit` — `DRAFT`/`REJECTED` → `PENDING` (нужно ≥ 1 фото).
- Админ: `PENDING → PUBLISHED` (approve) или `PENDING → REJECTED` + причина.
- Редактирование опубликованного (`PATCH`) → `PENDING` **только** если меняются
  `title`, `description`, `type`, `city` или `address`. Изменение цены, числа
  гостей/комнат, времени заезда/выезда, правил и удобств сохраняет `PUBLISHED`
  (у уже созданных броней остаётся их `totalPrice`).
- `POST /listings/:id/archive` → `ARCHIVED`.
- `DELETE /listings/:id` — soft delete (`deletedAt`), запрещено при активных
  будущих бронях (`409`). При удалении удаляются строки `listing_photos` и файлы
  фото с диска.

### 9.2 Валидация создания/редактирования
`title` 5–120, `description` 20–5000, `type ∈ {apartment,house,room}`,
`city`/`address` непустые, `pricePerNight > 0`, `maxGuests` 1–30, `rooms` 1–20,
`checkInTime`/`checkOutTime` в формате `HH:MM`, `rules` до 2000.

### 9.3 Эндпоинты `/api/listings`
| Метод | Путь | Доступ | Что делает |
|---|---|---|---|
| GET | `/listings` | public | поиск/фильтры (см. §10) |
| GET | `/listings/my` | HOST | мои объекты всех статусов |
| GET | `/listings/:id` | public/optional | детали; неопубликованный — 404 кроме владельца/админа |
| GET | `/listings/:id/availability` | public/optional | занятые диапазоны |
| POST | `/listings` | HOST | создать (DRAFT) |
| PATCH | `/listings/:id` | владелец/админ | редактировать |
| POST | `/listings/:id/submit` | владелец | на модерацию |
| POST | `/listings/:id/archive` | владелец | в архив |
| DELETE | `/listings/:id` | владелец | мягко удалить |
| PUT | `/listings/:id/amenities` | владелец/админ | `{amenityIds:[...]}` |
| POST | `/listings/:id/photos` | владелец | загрузка фото (multipart) |
| DELETE | `/listings/:id/photos/:photoId` | владелец | удалить фото + файл |
| PATCH | `/listings/:id/photos/order` | владелец | `{photoIds:[...]}` порядок |
| GET | `/amenities` | public | справочник удобств |

Чужой объект при изменении → `403`.

---

## 10. Поиск

`GET /api/listings` — только `PUBLISHED` и не удалённые.

Параметры (все необязательные): `city` (регистронезависимое вхождение),
`checkIn`, `checkOut` (оба или ни одного), `guests`, `priceMin`, `priceMax`,
`type`, `amenities` (id через запятую — объект должен иметь **все**),
`sort` (`price_asc|price_desc|rating|newest`, по умолчанию `newest`),
`page` (1), `limit` (12, максимум 50).

Логика (QueryBuilder):
- `city`: `LOWER(city) LIKE %...%` с экранированием `%`, `_`, `\`
  (`ESCAPE '\'`), чтобы спецсимволы не превращались в маску.
- `guests`: `maxGuests >= guests`.
- цена/тип — прямые условия.
- `amenities`: подзапрос по `listing_amenities` с
  `HAVING COUNT(DISTINCT amenityId) = N`.
- даты: `NOT EXISTS` брони `PENDING/CONFIRMED` с пересечением `daterange &&`,
  и то же для `blocked_dates`.
- сортировка и `skip/take`; обложка — первое фото (`position`).

Ответ: `{ items, total, page, limit }`, элемент:
`{id,title,city,type,pricePerNight,maxGuests,rooms,ratingAvg,ratingCount,cover}`.

---

## 11. Бронирования

### 11.1 Создание (`POST /api/bookings`, авторизован)
`{listingId, checkIn, checkOut, guestsCount}`.
Проверки:
- объект существует и `PUBLISHED`;
- нельзя бронировать свой объект (`403`);
- `checkIn >= сегодня`, `checkOut > checkIn`;
- `1 <= guestsCount <= maxGuests`;
- нет пересечения с `BlockedDate` (`409`);
- нет пересечения с активной бронью (`409`);
- `totalPrice = ночи × pricePerNight` — **только на сервере**;
- создание в транзакции; constraint как финальная защита от гонки.

### 11.2 Остальные эндпоинты
| Метод | Путь | Доступ |
|---|---|---|
| GET | `/bookings/my?status=` | авторизован (мои поездки) |
| GET | `/bookings/incoming?status=` | HOST (брони на мои объекты) |
| GET | `/bookings/:id` | гость/хозяин/админ |
| POST | `/bookings/:id/confirm` | хозяин (PENDING→CONFIRMED) |
| POST | `/bookings/:id/reject` | хозяин (PENDING→REJECTED) |
| POST | `/bookings/:id/cancel` | гость/хозяин (PENDING/CONFIRMED→CANCELLED) |

Отмена после наступления `checkIn` запрещена (`400`). Недопустимые переходы → `409`.

«Завершена» не хранится: бронь завершена, если `CONFIRMED` и `checkOut <= сегодня`.

### 11.3 Blocked dates
| Метод | Путь | Доступ |
|---|---|---|
| POST | `/listings/:id/blocked-dates` | владелец, `{from,to,reason?}`; нельзя пересекать активные брони |
| DELETE | `/listings/:id/blocked-dates/:blockId` | владелец |

`GET /listings/:id/availability` возвращает `{ranges, bookings, blocked}`, где
`ranges` — объединение занятых и заблокированных интервалов (для календаря).

---

## 12. Отзывы и рейтинг

- `POST /api/bookings/:id/review` — только гость этой брони; только если бронь
  `CONFIRMED` и `checkOut <= сегодня`; один отзыв на бронь. `{rating 1..5, text}`.
- После создания/скрытия пересчитываются `ratingAvg` и `ratingCount`
  (`AVG`/`COUNT` по невидимым) в той же транзакции.
- `GET /api/listings/:id/reviews?page&limit` — публично, без `hidden`, с именем
  автора и пагинацией.

---

## 13. Избранное

| Метод | Путь | Что делает |
|---|---|---|
| GET | `/favorites` | список опубликованных избранных (с обложкой) |
| PUT | `/favorites/:listingId` | добавить (идемпотентно) |
| DELETE | `/favorites/:listingId` | убрать |

---

## 14. Админка (`/api/admin/*`, только ADMIN)

| Метод | Путь | Что делает |
|---|---|---|
| GET | `/admin/stats` | пользователи, объекты/брони по статусам, брони по дням (30), топ-5 городов |
| GET | `/admin/listings?status=` | список (по умолчанию PENDING), пагинация |
| POST | `/admin/listings/:id/approve` | PENDING→PUBLISHED |
| POST | `/admin/listings/:id/reject` | `{reason}`; PENDING→REJECTED |
| GET | `/admin/users?search=` | поиск по email/имени, пагинация |
| POST | `/admin/users/:id/ban` | BANNED + отзыв refresh; нельзя себя |
| POST | `/admin/users/:id/unban` | ACTIVE |
| POST | `/admin/users/:id/roles` | `{roles: Role[]}`; нельзя снять ADMIN с себя |
| GET | `/admin/bookings?status&listingId&guestId` | все брони |
| POST | `/admin/bookings/:id/cancel` | принудительная отмена |
| POST | `/admin/reviews/:id/hide` | скрыть отзыв + пересчёт рейтинга |
| GET | `/admin/audit-logs?actorId&entity` | журнал |

**Audit log:** каждое изменяющее действие пишется через `AuditService.log`:
кто (`actorId`), действие (`listing.approve`, `user.ban`, …), сущность, id,
`meta` с ключевыми значениями, IP.

**Бан и последствия (в одной транзакции):** публикуемые объекты хозяина
переводятся в `ARCHIVED`, будущие `PENDING/CONFIRMED` брони на его объекты и
брони, где он гость, переводятся в `CANCELLED`, все refresh-токены отзываются.
Разбан (`unban`) только возвращает `ACTIVE` и **не** публикует объекты обратно.
Правки объекта/удобств админом через обычные эндпоинты тоже пишутся в audit
(`listing.update.admin`, `listing.amenities.admin`).

---

## 15. Загрузка изображений (подробно)

### 15.1 Где хранятся
- Каталог: `UPLOADS_DIR` (по умолчанию `./uploads`, т.е. `api/uploads/`).
- В БД (`listing_photos.url`) хранится **относительный** путь: `/uploads/<имя>`.
- Раздача: `main.ts` → `useStaticAssets(uploadsDir, { prefix: '/uploads/' })`,
  значит файл доступен по `http://localhost:3000/uploads/<имя>`.
- Каталог создаётся при старте и при инициализации Multer (`mkdirSync recursive`).
- `api/uploads/` в `.gitignore`.

### 15.2 Ограничения
- MIME: только `image/jpeg`, `image/png`, `image/webp`; иначе `400`.
- Содержимое проверяется по сигнатуре (первые байты): JPEG `FF D8 FF`,
  PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF....WEBP`. Файл с подходящим
  `Content-Type`, но неподходящим содержимым отклоняется (`400`) и удаляется.
- Размер: до 5 МБ на файл.
- До 10 файлов за запрос и максимум 10 фото на объект.
- Имена генерируются (`randomUUID()` + расширение по MIME), оригинальные не
  используются. Пользовательское имя файла нигде не сохраняется.

### 15.3 Как это работает по шагам
1. Фронт (`PhotosManager` в `ListingFormPage`) выбирает файлы через
   `<input type="file" multiple>` и вызывает `uploadPhotos(listingId, files)`.
2. `api/listings.ts`:
   ```ts
   const formData = new FormData()
   files.forEach((file) => formData.append('files', file))
   await api.post(`/listings/${id}/photos`, formData)
   ```
   axios сам выставляет `multipart/form-data` с boundary (дефолтный
   `Content-Type: application/json` в клиенте не задаётся).
3. Запрос идёт с Bearer-токеном (интерцептор axios) → `JwtAuthGuard`.
4. Контроллер: `@UseInterceptors(FilesInterceptor('files', 10))` +
   `@UploadedFiles() files`. Поле формы — именно **`files`**.
5. Multer (`MulterModule.registerAsync` в `ListingsModule`):
   - `diskStorage` пишет в `UPLOADS_DIR` с именем `randomUUID() + ext`;
   - `fileFilter` проверяет MIME;
   - `limits: { fileSize: 5MB, files: 10 }`.
6. `ListingsService.addPhotos`:
   - проверяет владельца объекта;
   - считает существующие фото; если `existing + new > 10` → `400`;
   - назначает `position` (продолжает с максимальной);
   - сохраняет `{listingId, url: '/uploads/<file>', position}`.
7. Ответ — массив созданных `ListingPhoto`. Фронт инвалидирует запрос
   `['listing', id]` и перерисовывает галерею.
8. Просмотр: `assetUrl(url)` на фронте — если URL начинается с `http(s)`, берётся
   как есть (seed-фото с picsum), иначе добавляется `VITE_API_URL`:
   `http://localhost:3000/uploads/<file>`.

### 15.4 Удаление и порядок
- `DELETE /listings/:id/photos/:photoId` — владелец; удаляет запись и файл с
  диска (`fs.unlink`, ошибки игнорируются).
- `PATCH /listings/:id/photos/order` с `{photoIds:[...]}` — задаёт `position` по
  порядку массива (используется кнопками ↑/↓ на фронте).
- Если загрузка завершается ошибкой (чужой объект, превышен лимит, неверная
  сигнатура, ошибка БД), уже записанные Multer-файлы удаляются с диска.
- При soft-delete объекта строки `listing_photos` и файлы на диске удаляются.
- Для поиска файлов без записей в БД есть команда
  `npm run uploads:cleanup` (в `api/`), с `-- --dry-run` только печатает список.

### 15.5 Пример запроса вручную
```bash
curl -X POST http://localhost:3000/api/listings/1/photos \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -F "files=@photo1.jpg" -F "files=@photo2.png"
```

### 15.6 Seed-фото
В seed фото не загружаются на диск, а сразу хранятся как внешние URL
`https://picsum.photos/seed/<seed>-1/900/600`. Фронт показывает их напрямую.

---

## 16. Frontend

### 16.1 Маршруты
| Путь | Доступ | Страница |
|---|---|---|
| `/` | все | главная: поиск + свежие объекты |
| `/search` | все | поиск, фильтры в URL, пагинация |
| `/listings/:id` | все | карточка, галерея, отзывы, календарь, бронь, избранное |
| `/login`, `/register` | гости | формы |
| `/profile` | авторизован | профиль/пароль/become-host/сессии |
| `/trips` | авторизован | поездки: предстоящие/завершённые/отменённые, отзыв |
| `/favorites` | авторизован | избранное |
| `/host/listings` | HOST | мои объекты, статусы, действия |
| `/host/listings/new` | HOST | создание |
| `/host/listings/:id/edit` | HOST | редактирование + фото |
| `/host/bookings` | HOST | входящие брони |
| `/host/listings/:id/calendar` | HOST | занятые/заблокированные даты |
| `/admin` | ADMIN | дашборд |
| `/admin/listings` | ADMIN | модерация |
| `/admin/users` | ADMIN | пользователи |
| `/admin/bookings` | ADMIN | брони |
| `/admin/audit` | ADMIN | audit log |
| `*` | все | 404 |

### 16.2 Авторизация на фронте
- Access-токен **только в памяти** (`api/client.ts`, переменная `accessToken`),
  не в localStorage.
- При старте `AuthProvider` вызывает `restoreSession()` → `POST /auth/refresh`
  (через отдельный axios-инстанс без интерцепторов). Запрос общий
  (`sessionPromise`), чтобы React StrictMode не сделал двойной refresh и не
  «сжёг» ротацию.
- Request-интерцептор добавляет `Authorization: Bearer <token>`.
- Response-интерцептор: на `401` (кроме auth-роутов) один раз делает общий
  refresh и повторяет запрос; при неудаче сбрасывает сессию (`unauthorizedHandler`).
- `withCredentials: true` — cookie refresh ходит автоматически.
- `ProtectedRoute` — при отсутствии пользователя редирект на `/login` (с `from`),
  при нехватке роли показывает «Нет доступа». `GuestRoute` — не пускает
  авторизованных на `/login` и `/register`.

### 16.3 Слой API (`web/src/api/`)
- `client.ts` — axios, токен, интерцепторы, `assetUrl`, `restoreSession`.
- `auth.ts`, `listings.ts`, `bookings.ts`, `reviews.ts`, `favorites.ts`,
  `admin.ts` — типизированные функции запросов.
- `types.ts` — все типы (User, Listing, Booking, …).
- `errors.ts` — `getApiErrorMessage` достаёт текст из ответа сервера.

### 16.4 Данные и состояния
- Всё через TanStack Query (`useQuery`/`useMutation`). После мутаций
  инвалидируются нужные ключи.
- Ключи: `['favorites']`, `['amenities']`, `['my-listings']`, `['listing',id]`,
  `['home-listings']`, `['search', params]`, `['my-bookings']`,
  `['incoming-bookings']`, `['availability',id]`, `['reviews',id,page]`,
  `['admin-stats']`, `['admin-listings',status,page]`,
  `['admin-users',search,page]`, `['admin-bookings',status,page]`,
  `['admin-audit',entity,page]`.
- Формы — React Hook Form + Zod; ошибки сервера (400/409) показываются тостом и
  под формой.
- Даты — `react-day-picker` в режиме `range`; занятые диапазоны отключаются по
  `/availability`. Строки дат — `YYYY-MM-DD` (без часовых поясов).
- `/search` хранит все фильтры в query-параметрах URL (кнопка «Применить»).

### 16.5 UI
Свои компоненты в `components/ui/`: `Button`, `Input`, `Textarea`, `Select`,
`Modal`, `Card`, `Table`, `Badge`, `Skeleton`, `Pagination`. Стили — только
утилиты Tailwind, палитра `brand` в `@theme` (`index.css`).

---

## 17. Seed

`npm run seed` (в `api/`) — идемпотентно:
- админ из `ADMIN_EMAIL`/`ADMIN_PASSWORD` (роли USER+ADMIN);
- 8 удобств (Wi-Fi, Кухня, Стиральная машина, Кондиционер, Парковка, Телевизор,
  Балкон, Можно с животными);
- 2 хозяина, 3 гостя (пароль `Password123`);
- 9 опубликованных объектов в Москве, СПб, Казани, Сочи (фото — picsum);
- брони в разных статусах (включая завершённые) и 2 отзыва с пересчитанным
  рейтингом.

Повторный запуск не дублирует данные (поиск по email/имени/ключу).

---

## 18. Тесты

**Unit** (`npm test`): расчёт ночей и стоимости (`booking-price.spec.ts`) +
дефолтный тест контроллера.

**E2E** (`npm run test:e2e`): отдельная БД `domio_test`, создаётся и мигрируется
автоматически (`pretest:e2e` → `test:db:prepare`). Очистка таблиц между тестами —
`TRUNCATE ... RESTART IDENTITY CASCADE`. Покрыто:
1. Auth: регистрация/логин/me/refresh-ротация/повторное использование/ logout /
   logout-all / бан.
2. Доступ (роли/чужой объект/чужая бронь/админка).
3. Брони: создание, серверная цена, пересечения, свой объект, лимит гостей,
   переходы статусов, availability.
4. **Гонка:** 10 параллельных броней на одни даты → ровно один `201`, девять `409`.
5. Отзывы: только после проживания, без дублей, пересчёт рейтинга.

```powershell
cd api
npm test
npm run test:e2e
```

**Frontend:** `npm run lint`, `npm run build` (typecheck + Vite), `npm run format`,
`npm run test:smoke` (Playwright).

`npm run test:smoke` поднимает API и dev-сервер (если они не запущены), выполняет
`seed` и проверяет:
- `/`, `/search`, `/register`, `/login`, `/listings/:id` — нет ошибок консоли,
  `pageerror` и текста «Unexpected Application Error»;
- основной путь: регистрация → стать хозяином → создание объекта с фото →
  модерация админом → бронь гостем → подтверждение хозяином; загруженное фото
  проверяется по `naturalWidth > 0`.

Фактические результаты (02.12.2026):
- `api`: `lint` ✅, `build` ✅, `npm test` — 3/3 ✅;
- `api`: `npm run test:e2e` — 46/46 ✅ (8 suites, включая гонки броней/блокировок);
- `web`: `lint` ✅, `build` ✅, `npm run test:smoke` — 2/2 ✅.

---

## 19. Частые проблемы

- **«Не удалось зарегистрироваться/войти» (общий текст)** — запрос не дошёл до API:
  API не запущен, неверный `VITE_API_URL`, или CORS (адрес фронта ≠ `WEB_ORIGIN`).
  Открой DevTools → Network: статус `(failed)`/CORS = именно это.
- **Фронт на 5174, а CORS на 5173** — запусти на 5173
  (`npm run dev -- --port 5173 --strictPort`) или поправь `WEB_ORIGIN`.
- **401** — истёк access и refresh не сработал (cookie/порт/CORS), либо бан.
- **409 при брони** — даты заняты/пересекаются с блокировкой.
- **`EADDRINUSE :::3000`** — уже запущен API; останови лишний процесс.
- **Пароль БД** — берётся из `DATABASE_URL`; для Docker это `domio/domio`.
- **`resolveDispatcher() is null` / «can't access property useRef»** на
  `/register` или `DayPicker` — дубли/старый кэш React. Проверь
  `npm ls react react-dom` (одна версия, без дублей), очисти
  `web/node_modules/.vite`, при необходимости переустанови `web/node_modules`.
  В `vite.config.ts` задан `resolve.dedupe: ['react', 'react-dom']`.
- **Картинки из `/uploads/*` не отображаются** на другом origin — виноват
  `Cross-Origin-Resource-Policy`. В `helmet` стоит
  `crossOriginResourcePolicy: { policy: 'cross-origin' }`; проверь в DevTools
  ответ `GET /uploads/<file>` и заголовок.

---

## 20. Известные ограничения

- Нет email-уведомлений, подтверждения почты и сброса пароля.
- Нет платежей и возвратов; оплата офлайн.
- Нет чата/WebSocket.
- Нет карт и геопоиска (город — просто строка).
- Фото хранятся только на локальном диске (`UPLOADS_DIR`), без S3/MinIO.
- «Сегодня» считается по времени сервера (UTC-дата из `toISOString`), часовые
  пояса пользователя не учитываются.
- Роли хранятся как `simple-array` (`USER,HOST`) у пользователя.
- Seed-фото грузятся с внешнего `picsum.photos`, а не лежат локально.
- Нет мониторинга, Sentry, кэширования, очередей/cron.
- Деплой/CI/Dockerfile для приложений не делались (только Postgres в compose).

---

## 21. Полезные команды

```powershell
docker compose up -d                          # поднять БД
docker compose down                           # остановить БД (volume сохраняется)
docker exec -it domio-postgres psql -U domio -d domio   # psql
cd api; npm run start:dev                      # API
cd api; npm run seed                           # seed
cd api; npm run migration:run                  # миграции
cd api; npm test; npm run test:e2e             # тесты
cd web; npm run dev -- --port 5173 --strictPort
cd web; npm run build; npm run lint
```
