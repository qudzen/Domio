# Решения по ходу разработки

## Этап 0. Каркас

- **Docker как основная БД.** Рабочая БД — Postgres из `docker-compose.yml`.
  На машине разработки нативный PostgreSQL 19 уже занимает `localhost:5432`,
  поэтому контейнер проброшен на хост-порт `5433`:
  `postgresql://domio:domio@localhost:5433/domio` (см. `api/.env`).
  Локальный сервер остаётся запасным вариантом (тогда меняется порт/пользователь
  в `DATABASE_URL`).
- **Enum-ы.** Все перечисления реализованы как нативные PostgreSQL-типы
  (`type: 'enum'` в TypeORM): `users_status_enum`, `listings_status_enum`,
  `bookings_status_enum`. В exclusion-constraint литералы статусов явно
  приводятся к типу: `'PENDING'::"bookings_status_enum"`.
- **Роли.** `User.roles` хранится как `simple-array` (text) со значением по
  умолчанию `'USER'` — проще, чем отдельная таблица ролей.
- **Даты брони.** `checkIn`/`checkOut` — колонки `DATE`, в коде строки
  `YYYY-MM-DD`; ночь = день заезда включительно, день выезда — нет.
- **Swagger и helmet.** CSP в helmet отключён (`contentSecurityPolicy: false`),
  иначе Swagger UI не загружается. Документация доступна на `/api/docs`
  (`useGlobalPrefix: true`).
- **Валидация конфига.** Переменные окружения проверяются Zod при старте
  (`src/config/env.validation.ts`); `COOKIE_SECURE` приводится к boolean.
- **Join-таблица удобств.** `listing_amenities` с колонками `listingId` и
  `amenityId` (имена колонок в camelCase, как требует ТЗ).
- **Фронтовый Tailwind v4** подключён через `@tailwindcss/vite`; палитра
  `brand` задана в `@theme` в `web/src/index.css`.
- **Тесты фронта.** На этапе 0 тестовый раннер во фронте не заводился: ТЗ
  требует e2e на бэкенде и unit-тест расчёта ночей; фронтовые тесты не
  описаны. `lint`/`build`/`format` для `web` настроены.

## Этап 1. Аутентификация

- **Без Passport.** `@nestjs/passport` нет в зафиксированном стеке, поэтому
  `JwtAuthGuard` реализован напрямую на `JwtService.verifyAsync`. Глобальные
  guard-ы: `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard` (через `APP_GUARD`).
- **Статус бана проверяется на каждом запросе** в `JwtAuthGuard`: пользователь
  перечитывается из БД, `BANNED` → `401`.
- **Ротация refresh-токенов** атомарная: старый токен помечается отозванным
  условным `UPDATE ... WHERE revokedAt IS NULL`. Если `affected = 0` (гонка)
  или пришёл уже отозванный токен — отзываются все токены пользователя (`401`).
- **Refresh-cookie:** `httpOnly`, `SameSite=Lax`, `path=/api/auth`, `Secure`
  по `COOKIE_SECURE`. В БД хранится только SHA-256 хэш (48 случайных байт).
- **Rate limit:** глобальный throttler 100/мин, у `/auth/login` и
  `/auth/register` — 10/мин. В тестах throttler отключён через `skipIf`.
- **e2e-тесты** используют отдельную БД `domio_test`
  (`TEST_DATABASE_URL` или значение по умолчанию). БД создаётся и мигрируется
  автоматически: `npm run test:db:prepare` (также выполняется как `pretest:e2e`).
  Между тестами таблицы очищаются `TRUNCATE ... RESTART IDENTITY CASCADE`.
- **Frontend:** access-токен только в памяти. При старте вызывается
  `/auth/refresh` через общий `sessionPromise` — это защищает от двойного
  refresh в React StrictMode. Axios-интерцептор на `401` делает один общий
  refresh и повторяет запрос; при неудаче сбрасывает сессию.
- **Выход/смена пароля/бан** отзывают все refresh-токены пользователя.

## Этапы 2–7

- **Optional-auth.** Публичные `GET /listings/:id` и `/availability` используют
  `@OptionalAuth()`: без токена отдают только опубликованное, с токеном
  владелец/админ видят и неопубликованные объекты.
- **Деньги.** `pricePerNight` и `totalPrice` — целые в рублях (для простоты, не
  в копейках); на фронте выводятся через `Intl.NumberFormat('ru-RU', RUB)`.
- **Загрузка фото.** Multer `diskStorage`, имена файлов — `randomUUID()` +
  расширение по MIME (JPEG/PNG/WebP), лимит 5 МБ и 10 файлов, раздача через
  `useStaticAssets('/uploads/')`. В БД — относительный URL `/uploads/<file>`.
- **Поиск.** QueryBuilder + подзапрос по `listing_amenities` для режима
  «все удобства»; занятые даты исключаются `NOT EXISTS` с `daterange &&`.
- **Двойное бронирование.** Кроме проверки пересечений в сервисе, работает
  exclusion-constraint; ошибка `23P01` (`QueryFailedError.driverError.code`)
  переводится в `409 «Эти даты уже заняты»`. e2e с 10 параллельными запросами
  подтверждает ровно одну успешную бронь.
- **Рейтинг.** Пересчитывается в транзакции по невидимым/видимым отзывам
  (`AVG`/`COUNT`), после создания отзыва и после скрытия админом.
- **Audit log.** Пишется явными вызовами `AuditService.log(...)` во всех
  изменяющих admin-методах (кто, действие, сущность, id, meta, IP).
- **Seed.** Идемпотентный: пользователи по email, удобства по имени, объекты по
  `(title, hostId)`, фото только при отсутствии, брони по
  `(listingId, guestId, checkIn)`, отзывы по booking.
- **Frontend-фильтры.** Состояние `/search` хранится в query-параметрах URL;
  выбор дат — `react-day-picker` (range), занятые даты отключены по
  `/availability`.

## Исправления по DOMIO_FIXES

- **Задача 1.** Дублей React не было (единый `react@19.3.1`): добавлен
  `resolve.dedupe` и очищен `web/node_modules/.vite`, чтобы исключить старый кэш.
  Добавлен Playwright smoke + сценарий основного пути (`npm run test:smoke`).
- **Задача 2.** `helmet` с `crossOriginResourcePolicy: { policy: 'cross-origin' }`,
  чтобы браузер не блокировал `/uploads/*` с другого origin.
- **Задача 3.** Добавлены `REFRESH_GRACE_SECONDS` (по умолчанию 20) и колонка
  `refresh_tokens.replacedById`. В пределах grace повторный refresh идёт по
  цепочке замен и не разлогинивает; после окна — отзыв всех токенов и 401.
- **Задача 4.** Добавлен exclusion-constraint на `blocked_dates`; бронь и
  блокировка берут `pessimistic_write` по строке объекта, поэтому гонки
  сериализуются. `23P01` → 409.
- **Задача 5.** Multer-файлы удаляются при любой ошибке загрузки; содержимое
  проверяется по сигнатуре (JPEG/PNG/WebP); мягкое удаление объекта удаляет
  файлы и строки фото; добавлен `npm run uploads:cleanup [-- --dry-run]`.
- **Задача 6.** Бан в одной транзакции архивирует опубликованные объекты хозяина
  и отменяет его/его гостей будущие брони, затем пишет audit. Разбан не
  возвращает объекты в публикацию.
- **Задача 7.** Изменения объекта/удобств админом через обычные эндпоинты
  пишутся в audit (`listing.update.admin`, `listing.amenities.admin`).
- **Задача 8.** В `PENDING` возвращает только изменение title/description/type/
  city/address; цена/гости/комнаты/время/правила/удобства сохраняют статус.
- **Задача 9.** `JWT_ACCESS_SECRET` ≥ 32 символов; `change-me*` запрещён в
  production; CSP снова включён (для `/api/docs` отключается только CSP);
  seed не запускается при `NODE_ENV=production`.
- **Задача 10.** Поиск по городу экранирует `%`, `_`, `\` с `ESCAPE '\'`;
  при успешном логине удаляются просроченные refresh-токены.
- **Коммиты.** Проект не является git-репозиторием (`git` отсутствует), поэтому
  отдельные коммиты по задачам не создавались — изменения внесены в рабочую
  директорию.

## Редизайн фронтенда (shadcn/ui)

- **Акцент темы:** тёплый терракотовый `--primary: oklch(0.56 0.15 38)` на
  тёплой нейтральной базе, `--radius: 0.75rem`, шрифт Geist (пресет Nova).
  Палитра `brand` удалена из `index.css`, всё переведено на токены shadcn
  (`primary`, `accent`, `muted`, `border`, `foreground`).
- **Компоненты:** добавлены через `npx shadcn` (button, input, textarea, select,
  label, dialog, dropdown-menu, table, badge, skeleton, pagination, tabs,
  calendar, popover, card, separator, avatar, sonner). Старые самописные
  `components/ui/*` с заглавной буквы удалены (иначе конфликт регистра на
  Windows). Добавлены составные обёртки `field.tsx` (label+input+error),
  `app-modal.tsx` (Dialog), `app-pagination.tsx` (Pagination + Button).
- **Нативный `select`:** для форм на React Hook Form используется стилизованный
  нативный `<select>` в `field.tsx`, потому что Radix Select не является
  нативным form-control и не работает с `register` без Controller. Компонент
  `ui/select` из shadcn добавлен, но в формах не применяется.
- **`ui/form`:** CLI для пресета не вернул файл `form.tsx`; формы остаются на
  RHF + Zod + собственных `Field`-обёртках (валидация и поведение не менялись).
- **Скиллы (`vercel-react-best-practices`, `emil-design-eng`):** в окружении нет
  CLI `skills`, поэтому применил правила вручную: короткие переходы, hover-подъём
  карточек, `prefers-reduced-motion`, фокус-кольца, `alt` у фото, без анимаций в
  таблицах/формах.
- **Логика не тронута:** маршруты, доступ, `api/`, `AuthContext`, ключи TanStack
  Query, Zod-валидация и бэкенд остались прежними. Playwright-селекторы карточек
  обновлены на `[data-slot="card"]`.

### Тема: фон и тёмный режим (по запросу пользователя)

- Кремовый тёплый фон убран. База теперь нейтральная прохладная:
  `--background: oklch(0.985 0.002 250)`, `muted/accent` — холодные нейтрали,
  акцент `primary` остался терракотовым.
- Добавлена **тёмная тема** через `next-themes` (`attribute="class"`,
  `light/dark/system`) и переключатель в шапке. Это осознанно переопределяет
  пункт ТЗ «тёмную тему не делать» по прямому запросу пользователя.
- Тёмные токены — прохладный slate с более светлым терракотовым акцентом;
  `color-scheme` переключается вместе с темой, sonner следует теме.
