# Domio

Сайт посуточной аренды квартир и домов: хозяева публикуют объекты, гости ищут
жильё и бронируют даты, администратор модерирует объекты и управляет
пользователями.

Fullstack-проект на **NestJS + PostgreSQL + React (Vite)**. Первая рабочая
версия (MVP).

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

**Frontend**

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-000000?style=for-the-badge&logo=shadcnui&logoColor=white)
![Radix UI](https://img.shields.io/badge/Radix_UI-161618?style=for-the-badge&logo=radixui&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?style=for-the-badge&logo=reactquery&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![React Hook Form](https://img.shields.io/badge/React_Hook_Form-EC5990?style=for-the-badge&logo=reacthookform&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)
![Lucide](https://img.shields.io/badge/Lucide-F56565?style=for-the-badge&logo=lucide&logoColor=white)
![Sonner](https://img.shields.io/badge/Sonner-000000?style=for-the-badge&logo=sonner&logoColor=white)
![DayPicker](https://img.shields.io/badge/react--day--picker-2D3748?style=for-the-badge)

**Backend**

![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![TypeORM](https://img.shields.io/badge/TypeORM-FE0803?style=for-the-badge)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![argon2](https://img.shields.io/badge/argon2-2A2A2A?style=for-the-badge)
![Swagger](https://img.shields.io/badge/Swagger-85EA2D?style=for-the-badge&logo=swagger&logoColor=black)
![Multer](https://img.shields.io/badge/Multer-1E293B?style=for-the-badge)

**Инфраструктура и качество**

![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Jest](https://img.shields.io/badge/Jest-C21325?style=for-the-badge&logo=jest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white)
![Prettier](https://img.shields.io/badge/Prettier-F7B93E?style=for-the-badge&logo=prettier&logoColor=black)

## Структура

```
Domio/
  api/                 # NestJS API (src, migrations, seed, тесты)
  web/                 # React + Vite (src, Playwright-тесты)
  docker-compose.yml   # PostgreSQL для локального запуска
  README.md
```

## Требования

- **Node.js 22+** и npm
- **Docker** (для PostgreSQL) или установленный локально PostgreSQL 16+
- Windows / macOS / Linux

## Быстрый старт

Нужны **Node.js 22+** и **Docker** — остальное подготовит скрипт.

```bash
git clone https://github.com/qudzen/Domio.git
cd Domio
npm install        # корневые зависимости (concurrently)
npm run setup      # .env, PostgreSQL, зависимости, миграции и seed
npm run dev        # запускает API и Web одновременно
```

Откройте http://localhost:5173 (сайт) и http://localhost:3000/api/docs (Swagger).
Остановить — `Ctrl+C`. База останавливается командой `npm run db:down`.

Что делает `npm run setup`:
- создаёт `api/.env` и `web/.env` из примеров, если их нет;
- генерирует `JWT_ACCESS_SECRET`, если он пустой или дефолтный;
- поднимает PostgreSQL в Docker (порт `5433`) и ждёт готовности;
- ставит зависимости `api/` и `web/`, если нет `node_modules`;
- применяет миграции и запускает идемпотентный seed.

### Без Docker

Используете локальный PostgreSQL? Скопируйте `api/.env.example` → `api/.env`,
поправьте `DATABASE_URL` под свой сервер и выполните `npm run setup` (Docker
пропустится с предупреждением), затем `npm run dev`.

### Ручной запуск (если нужен контроль)

```bash
docker compose up -d

cd api
cp .env.example .env
npm install
npm run migration:run
npm run seed
npm run start:dev

# во втором терминале
cd web
cp .env.example .env
npm install
npm run dev -- --port 5173 --strictPort
```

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

**В корне проекта**

| Команда | Что делает |
|---|---|
| `npm run setup` | первичная настройка (env, БД, зависимости, миграции, seed) |
| `npm run dev` | запуск API и Web одновременно |
| `npm run db:up` / `npm run db:down` | поднять / остановить PostgreSQL |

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