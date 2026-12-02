# Domio

Сайт посуточной аренды квартир и домов: хозяева публикуют объекты, гости ищут
жильё и бронируют даты, администратор модерирует объекты и управляет
пользователями.

Fullstack-проект на **NestJS + PostgreSQL + React (Vite)**. Сделан как первая
рабочая версия (MVP) по техническому заданию из `DOMIO_AGENT_SPEC.md`.

> Живой демо-стенд не развёрнут — проект запускается локально (см. ниже).

## Возможности

**Гость (USER)**
- Поиск по городу, датам, гостям, цене, типу и удобствам, сортировка и пагинация.
- Карточка объекта: галерея, описание, правила, рейтинг, отзывы, календарь занятости.
- Бронирование с расчётом стоимости на сервере, отмена своих броней.
- Отзывы после завершения проживания, избранное, профиль и смена пароля.

**Хозяин (HOST)**
- Создание и редактирование объектов, удобства, загрузка и порядок фото.
- Отправка на модерацию, архив, мягкое удаление.
- Входящие брони: подтвердить / отклонить / отменить.
- Календарь объекта и блокировка дат.

**Администратор (ADMIN)**
- Модерация объектов (approve / reject с причиной).
- Пользователи: поиск, бан/разбан, роли.
- Все брони и принудительная отмена.
- Скрытие отзывов, статистика, audit log.

**Технически**
- JWT-аутентификация с ротацией refresh-токенов (httpOnly cookie), argon2.
- Защита от двойного бронирования на уровне PostgreSQL (exclusion constraint).
- Роли и права проверяются на сервере.
- Swagger-документация, rate limit, helmet/CORS, загрузка фото на диск.
- Светлая/тёмная тема, адаптивный интерфейс на shadcn/ui + Tailwind.

## Стек

| Слой | Технологии |
|---|---|
| Backend | NestJS, TypeORM, PostgreSQL, class-validator, Swagger, `@nestjs/jwt`, argon2, multer, Jest + Supertest |
| Frontend | React 19, Vite, TypeScript, React Router, TanStack Query, axios, React Hook Form + Zod, Tailwind CSS v4, shadcn/ui, `react-day-picker`, `sonner` |
| Инфраструктура | Docker Compose (только PostgreSQL), Playwright для браузерных тестов |

## Структура

```
Domio/
  api/                 # NestJS API (src, migrations, seed, тесты)
  web/                 # React + Vite (src, Playwright-тесты)
  docs/decisions.md    # принятые решения
  docker-compose.yml   # PostgreSQL для локального запуска
  README.md
  PROJECT_GUIDE.md     # инфраструктура, БД, API, фото
  HOW_IT_WORKS.md      # как всё работает «до функций»
```

## Требования

- **Node.js 22+** и npm
- **Docker** (для PostgreSQL) или установленный локально PostgreSQL 16+
- Windows / macOS / Linux

## Быстрый старт

### 1. Клонировать репозиторий

```bash
git clone https://github.com/qudzen/Domio.git
cd Domio
```

### 2. Поднять базу данных (Docker)

```bash
docker compose up -d
```

PostgreSQL будет доступен на `localhost:5433`, пользователь/пароль/БД — `domio`
(порт 5433 выбран, чтобы не конфликтовать с локальным Postgres на 5432).

> Альтернатива без Docker: создайте БД `domio` в своём PostgreSQL и укажите её
> в `api/.env` (`DATABASE_URL`).

### 3. Настроить и запустить API

```bash
cd api
cp .env.example .env          # Windows PowerShell: copy .env.example .env
npm install
```

Откройте `api/.env` и сгенерируйте свой `JWT_ACCESS_SECRET` (минимум 32 символа):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Остальные значения по умолчанию подходят для Docker-базы. Затем:

```bash
npm run migration:run   # создать схему
npm run seed            # тестовые пользователи, объекты, брони, отзывы
npm run start:dev       # API на http://localhost:3000
```

- Swagger: http://localhost:3000/api/docs
- API-префикс: `/api`

### 4. Запустить фронтенд (новый терминал)

```bash
cd web
cp .env.example .env          # Windows PowerShell: copy .env.example .env
npm install
npm run dev -- --port 5173 --strictPort
```

Откройте **http://localhost:5173**.

> Запускайте именно на `5173`: API разрешает CORS только для `WEB_ORIGIN`
> (`http://localhost:5173`). `--strictPort` не даст Vite молча уехать на 5174.

## Тестовые аккаунты (после `npm run seed`)

| Роль | Email | Пароль |
|---|---|---|
| Администратор | `admin@domio.local` | `Admin12345` |
| Хозяин | `host1@domio.local` | `Password123` |
| Хозяин | `host2@domio.local` | `Password123` |
| Гость | `guest1@domio.local` | `Password123` |
| Гость | `guest2@domio.local` | `Password123` |
| Гость | `guest3@domio.local` | `Password123` |

В seed: 9 опубликованных объектов в 4 городах, брони в разных статусах, отзывы,
8 удобств.

## Полезные команды

**api/**

| Команда | Что делает |
|---|---|
| `npm run start:dev` | запуск API с watch |
| `npm run build` | production-сборка |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm test` | unit-тесты |
| `npm run test:e2e` | e2e-тесты (сами готовят тестовую БД `domio_test`) |
| `npm run migration:run` / `migration:revert` | применить / откатить миграции |
| `npm run seed` | заполнить БД тестовыми данными (идемпотентно) |
| `npm run uploads:cleanup` | удалить файлы-сироты из `uploads/` |

**web/**

| Команда | Что делает |
|---|---|
| `npm run dev` | dev-сервер Vite |
| `npm run build` | typecheck + production-сборка |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run test:smoke` | Playwright: smoke + сценарий основного пути |

### Тесты

Перед первым запуском браузерных тестов установите Chromium для Playwright:

```bash
cd web
npx playwright install chromium
npm run test:smoke
```

`test:smoke` сам поднимает API и dev-сервер (если не запущены), выполняет seed и
проверяет страницы и основной сценарий. e2e на бэкенде используют отдельную БД
`domio_test`, которая создаётся и мигрируется автоматически.

## Переменные окружения

`api/.env` (см. `api/.env.example`):

| Переменная | Назначение |
|---|---|
| `DATABASE_URL` | строка подключения к PostgreSQL |
| `PORT` | порт API (3000) |
| `WEB_ORIGIN` | origin фронтенда для CORS |
| `JWT_ACCESS_SECRET` | секрет access-токенов (≥ 32 символов) |
| `JWT_ACCESS_TTL` | время жизни access-токена (`15m`) |
| `REFRESH_TTL_DAYS` | срок refresh-токена (дни) |
| `REFRESH_GRACE_SECONDS` | окно конкурентной ротации refresh |
| `UPLOADS_DIR` | папка для загруженных фото |
| `COOKIE_SECURE` | `true` для HTTPS-cookie |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | админ из seed |

`web/.env`: `VITE_API_URL=http://localhost:3000`.

`.env` в репозиторий не коммитится — создаётся из `.env.example`.

## Безопасность и данные

- Пароли хранятся как `argon2`-хэши; refresh-токены — только SHA-256 хэш.
- Access-токен живёт в памяти фронтенда, refresh — в httpOnly cookie.
- Двойное бронирование исключается PostgreSQL `EXCLUDE`-ограничением.
- Загруженные фото лежат локально (`api/uploads/`), проверяются по сигнатуре
  JPEG/PNG/WebP; каталог не коммитится.

## Известные ограничения

Учебный MVP: нет email-уведомлений, платежей, чата, карт и геопоиска,
многоязычности; фото только на локальном диске; деплой/CI не настроены.
Подробнее — `PROJECT_GUIDE.md` и `docs/decisions.md`.

## Документация

- [`PROJECT_GUIDE.md`](PROJECT_GUIDE.md) — БД, миграции, API, загрузка фото, тесты.
- [`HOW_IT_WORKS.md`](HOW_IT_WORKS.md) — как устроен сайт от UI до функций.
- [`docs/decisions.md`](docs/decisions.md) — принятые решения.
- [`DOMIO_AGENT_SPEC.md`](DOMIO_AGENT_SPEC.md) — исходное ТЗ.

## Частые проблемы

- **`EADDRINUSE` на 3000/5173** — порт занят; остановите лишний процесс.
- **CORS / «Не удалось…» в браузере** — фронт открыт не на `localhost:5173`
  или API не запущен; проверьте `WEB_ORIGIN` и `VITE_API_URL`.
- **`resolveDispatcher() is null`** — старый кэш Vite; удалите
  `web/node_modules/.vite` и запустите dev с `--force`.
- **Картинки `/uploads/*` не грузятся** — проверьте, что API запущен; для отдачи
  выставлен `Cross-Origin-Resource-Policy: cross-origin`.
- **Ошибка авторизации при `git push`** — используйте Personal Access Token как
  пароль или GitHub CLI (`gh auth login`).
