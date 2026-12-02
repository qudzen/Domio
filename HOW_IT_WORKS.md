# Domio — как работает сайт (подробно, до функций)

Этот документ описывает, как устроен и работает Domio «от браузера до SQL»:
провайдеры, маршруты, авторизацию, каждую страницу, API-функции, backend-модули,
методы сервисов, работу с фото, темы, тесты и типовые пользовательские сценарии.

Смежные документы:
- `DOMIO_AGENT_SPEC.md` — исходное ТЗ.
- `DOMIO_FIXES.md` — задание на исправления.
- `DOMIO_FRONTEND_REDESIGN.md` — задание на редизайн.
- `PROJECT_GUIDE.md` — инфраструктура, БД, запуск, тесты.
- `docs/decisions.md` — принятые решения и отступления.

---

## 1. Что делает сайт

Сервис посуточной аренды жилья.

Роли (`users.roles`, массив строк `USER/HOST/ADMIN`):
- **USER** — гость: ищет жильё, бронирует, отменяет свои брони, оставляет отзывы,
  добавляет в избранное, редактирует профиль.
- **HOST** — всё как USER + создаёт и ведёт объекты, загружает фото, подтверждает
  и отклоняет брони на свои объекты, блокирует даты.
- **ADMIN** — модерация объектов, пользователи (бан/роли), все брони, скрытие
  отзывов, audit log, статистика.

Статусы объекта: `DRAFT → PENDING → PUBLISHED | REJECTED`, плюс `ARCHIVED`.
Статусы брони: `PENDING → CONFIRMED | REJECTED | CANCELLED`.

---

## 2. Путь одного запроса

```
Браузер (React)
  └─ компонент страницы
       └─ TanStack Query (useQuery/useMutation)
            └─ функция из web/src/api/*.ts
                 └─ axios-инстанс api (baseURL = VITE_API_URL + /api, withCredentials)
                      └─ HTTP + Bearer access-токен
                           └─ NestJS: global prefix /api
                                └─ ThrottlerGuard → JwtAuthGuard → RolesGuard
                                     └─ Controller → Service → TypeORM Repository
                                          └─ PostgreSQL (Docker)
```

- Access-токен живёт только в памяти фронта и добавляется интерцептором.
- Refresh-токен — в `httpOnly` cookie `refresh_token` (path `/api/auth`).
- Все ответы — JSON; ошибки — `{statusCode, message, error}`.

---

## 3. Frontend: точка входа и провайдеры

`web/src/main.tsx`:

```tsx
<StrictMode>
  <ThemeProvider>                 // light/dark/system
    <QueryClientProvider>        // TanStack Query, retry=1, без refetch по фокусу
      <AuthProvider>             // пользователь + access-токен в памяти
        <RouterProvider router={router} />
        <Toaster position="top-right" richColors />   // shadcn Sonner
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
</StrictMode>
```

### Тема (`ThemeProvider`)
Файлы: `components/theme-context.ts`, `components/theme-provider.tsx`,
`components/theme-toggle.tsx`.

- Тип темы: `light | dark | system`.
- Хранится в `localStorage` под ключом `domio-theme`.
- При изменении: на `<html>` вешается/снимается класс `dark`, выставляется
  `color-scheme`, при `system` слушается `prefers-color-scheme`.
- Контекст: `{ theme, resolvedTheme, setTheme }`; хук `useAppTheme()`.
- `ThemeToggle` — dropdown в шапке: Светлая / Тёмная / Системная.
- Токены темы — CSS-переменные в `index.css` (`:root` и `.dark`), стили только
  утилитами Tailwind.

### TanStack Query
- Один `QueryClient` на приложение.
- Данные страниц — через `useQuery`, изменения — через `useMutation` с
  инвалидацией нужных ключей.
- Skeleton-загрузка, пустые состояния, тосты ошибок через `sonner`.

### Роутер
`web/src/routes.tsx` — `createBrowserRouter`. В корне маршрута:
`element: <Layout />`, `errorElement: <ErrorPage />`. Внутри — все страницы.
Маршруты и права не менялись при редизайне.

### Авторизация на фронте
Файлы: `auth/useAuth.ts`, `auth/AuthContext.tsx`, `auth/ProtectedRoute.tsx`,
`auth/GuestRoute.tsx`, `api/client.ts`.

- **Access-токен** — переменная модуля в `api/client.ts` (`accessToken`), не в
  `localStorage`.
- **`restoreSession()`** — `POST /auth/refresh` через отдельный axios-инстанс без
  интерцепторов; промис общий (`sessionPromise`), чтобы StrictMode не делал два
  refresh и не «сжёг» ротацию.
- **Request-интерцептор** — добавляет `Authorization: Bearer <token>`.
- **Response-интерцептор** — на `401` (кроме `/auth/*`) один раз делает общий
  refresh, повторяет запрос; при неудаче вызывает `unauthorizedHandler` → сброс
  пользователя.
- **`AuthProvider`** при старте вызывает `restoreSession()`, хранит `user`,
  `isLoading`; методы `login/register/logout/logoutAll/refreshSession/setUser`.
- **`ProtectedRoute`** — без пользователя редирект на `/login` (с `from`); при
  нехватке роли — «Нет доступа».
- **`GuestRoute`** — не пускает авторизованных на `/login` и `/register`.

### API-слой (`web/src/api/`)

| Файл | Функции |
|---|---|
| `client.ts` | `API_URL`, `assetUrl(url)`, `getAccessToken`, `setAccessToken`, `setUnauthorizedHandler`, `api` (axios), `restoreSession` |
| `errors.ts` | `getApiErrorMessage(error, fallback)` — достаёт `message` (строку/массив) |
| `auth.ts` | `loginRequest`, `registerRequest`, `logoutRequest`, `logoutAllRequest`, `updateProfileRequest`, `changePasswordRequest`, `becomeHostRequest` |
| `listings.ts` | `searchListings`, `getListing`, `getMyListings`, `getAmenities`, `createListing`, `updateListing`, `submitListing`, `archiveListing`, `deleteListing`, `setListingAmenities`, `uploadPhotos`, `deletePhoto`, `reorderPhotos`, `getAvailability` |
| `bookings.ts` | `createBooking`, `getMyBookings`, `getIncomingBookings`, `getBooking`, `confirmBooking`, `rejectBooking`, `cancelBooking`, `addBlockedDate`, `removeBlockedDate` |
| `reviews.ts` | `createReview`, `getListingReviews` |
| `favorites.ts` | `getFavorites`, `addFavorite`, `removeFavorite` |
| `admin.ts` | `getAdminStats`, `getAdminListings`, `approveListing`, `rejectListing`, `getAdminUsers`, `banUser`, `unbanUser`, `setUserRoles`, `getAdminBookings`, `adminCancelBooking`, `hideReview`, `getAuditLogs` |
| `types.ts` | все TypeScript-типы (User, Listing, Booking, Review, AdminStats, …) |

`assetUrl` оставляет абсолютные URL (seed `picsum.photos`) и префиксует
относительные `/uploads/...` адресом API.

### Составные компоненты

- **`ListingCard`** — карточка объекта: фото 4:3, рейтинг, город/гости, цена,
  бейдж типа, кнопка избранного, hover-подъём и zoom фото.
- **`FavoriteButton`** — сердце на карточке: `useQuery(['favorites'])`, мутация
  add/remove, при отсутствии пользователя — редирект на `/login`.
- **`field.tsx`** — `Input`, `Textarea`, `Select`: shadcn-примитивы + `Label` +
  текст ошибки; совместимы с `{...register()}` из RHF. `Select` — нативный
  `<select>` (Radix Select не является нативным form-control).
- **`app-modal.tsx`** — `Modal` на shadcn `Dialog` (пропсы `open/onClose/title`).
- **`app-pagination.tsx`** — `Pagination` на shadcn `Pagination` + `Button`.
- **`layout/Header`** — sticky-шапка: логотип, навигация (Поиск/Поездки/
  Избранное), `ThemeToggle`, меню пользователя (`Avatar` + `DropdownMenu`) или
  кнопки Войти/Регистрация.
- **`layout/Footer`** — три колонки ссылок и копирайт.
- **`layout/Layout`** — общий каркас: Header, `<main>` с `Outlet`, Footer.
- **UI-кит** — `components/ui/*` (shadcn): button, input, textarea, select,
  label, dialog, dropdown-menu, table, badge, skeleton, pagination, tabs,
  calendar, popover, card, separator, avatar, sonner.

### Хелперы (`web/src/lib/`)
- `date.ts`: `toISODate`, `parseISODate`, `todayISO`, `nightsBetween`,
  `formatDate`.
- `format.ts`: `formatPrice` (₽, `Intl.NumberFormat`), `formatRating`.
- `status.ts`: подписи и варианты бейджей статусов объектов/броней.
- `utils.ts`: `cn` (clsx/tailwind-merge).

### Карта страниц

| Маршрут | Доступ | Что делает |
|---|---|---|
| `/` | все | hero-поиск + свежие объекты |
| `/search` | все | фильтры в URL, сетка, пагинация |
| `/listings/:id` | все | карточка, галерея, отзывы, календарь, бронь, избранное |
| `/login`, `/register` | гости | вход/регистрация |
| `/profile` | авторизован | профиль, пароль, become-host, сессии |
| `/trips` | авторизован | поездки (вкладки), отмена, отзыв |
| `/favorites` | авторизован | избранное |
| `/host/listings` | HOST | объекты и действия |
| `/host/listings/new` | HOST | создание |
| `/host/listings/:id/edit` | HOST | редактирование + фото |
| `/host/bookings` | HOST | входящие брони |
| `/host/listings/:id/calendar` | HOST | занятые/заблокированные даты |
| `/admin` | ADMIN | дашборд |
| `/admin/listings` | ADMIN | модерация |
| `/admin/users` | ADMIN | пользователи |
| `/admin/bookings` | ADMIN | брони |
| `/admin/audit` | ADMIN | audit log |
| `*` | все | 404; ошибки рендера — `ErrorPage` |

### Страницы подробно

**Главная (`pages/HomePage.tsx`)**
- Локальное состояние: `city`, `guests`, диапазон дат (`DateRange`).
- `useQuery(['home-listings'])` → `searchListings({sort:'newest', limit:6})`.
- Даты — shadcn `Calendar` в `Popover`.
- «Найти» собирает query-параметры и переходит на `/search?...`.
- Skeleton при загрузке, пустое состояние с иконкой.

**Поиск (`pages/SearchPage.tsx`)**
- Источник истины — `useSearchParams()` (URL). Все фильтры: `city`, `guests`,
  `priceMin`, `priceMax`, `type`, `amenities`, `checkIn`, `checkOut`, `sort`,
  `page`.
- Локальные состояния для полей; кнопка «Применить» пишет их в URL.
- `useQuery(['search', searchParams.toString()])` → `searchListings(params)`.
- Сортировка меняет URL сразу, пагинация меняет `page`.
- `getAmenities` для чекбоксов. Skeleton/пустое состояние.

**Карточка объекта (`pages/ListingDetailPage.tsx`)**
- `useQuery(['listing', id])`, `['availability', id]`, `['reviews', id, page]`.
- Галерея фото, описание, правила, удобства, хост, рейтинг.
- Календарь занятости: `Calendar` с `disabled` для прошедших и занятых дат
  (по `availability.ranges`).
- `BookingForm`: выбор диапазона, число гостей, клиентский расчёт ночей/цены для
  подсказки; итог берётся из ответа сервера. Мутация `createBooking`,
  инвалидирует `availability` и `my-bookings`.
- Хозяину объект бронировать нельзя (показывается пояснение).
- `FavoriteButton`, список отзывов с пагинацией.

**Вход/регистрация (`LoginPage`, `RegisterPage`)**
- RHF + Zod, поля `field.Input`, ошибки сервера показываются под формой и тостом.
- После успеха — переход на `from` или `/profile`.

**Профиль (`ProfilePage`)**
- Формы: имя/телефон (`updateProfileRequest`), смена пароля
  (`changePasswordRequest`, отзывает все refresh), «Стать хозяином»
  (`becomeHostRequest`), выход/выход со всех устройств.
- Мутации инвалидируют/обновляют `user`.

**Поездки (`TripsPage`)**
- `useQuery(['my-bookings'])`; вкладки — shadcn `Tabs`:
  предстоящие (`PENDING/CONFIRMED` и `checkOut >= today`), завершённые
  (`CONFIRMED` и `checkOut < today`), отменённые (`CANCELLED/REJECTED`).
- Отмена (`cancelBooking`) доступна до начала проживания.
- Для завершённых — отзыв (`ReviewModal` → `createReview`).

**Избранное (`FavoritesPage`)** — `useQuery(['favorites'])`, сетка карточек,
пустое состояние с иконкой.

**Объекты хозяина (`HostListingsPage`)** — `useQuery(['my-listings'])`; действия:
редактировать, на модерацию (`submitListing`), архив (`archiveListing`), удалить
(`deleteListing`), календарь. Показываются статус и причина отклонения.

**Форма объекта (`ListingFormPage`)**
- `useQuery(['amenities'])`, `useQuery(['listing', id])` для редактирования.
- RHF + Zod; создание — `createListing`, затем `setListingAmenities`.
- Новый объект после создания ведёт на `/host/listings/:id/edit`, чтобы
  загрузить фото.
- `PhotosManager`: загрузка (`uploadPhotos`, multipart), удаление (`deletePhoto`),
  порядок стрелками (`reorderPhotos`), инвалидация `['listing', id]`.

**Входящие брони (`HostBookingsPage`)** — `useQuery(['incoming-bookings'])`,
подтвердить/отклонить/отменить.

**Календарь хозяина (`HostCalendarPage`)** — `getListing` + `getAvailability`;
блокировка диапазона (`addBlockedDate`), снятие (`removeBlockedDate`), список
блокировок.

**Админка** (`pages/admin/*`, `AdminLayout`):
- `/admin` — `getAdminStats` (пользователи, объекты/брони по статусам, брони по
  дням, топ городов), простая столбчатая визуализация на `div`.
- `/admin/listings` — `getAdminListings(status,page)`, approve/reject с причиной.
- `/admin/users` — поиск, бан/разбан, редактирование ролей.
- `/admin/bookings` — фильтры по статусу, принудительная отмена.
- `/admin/audit` — журнал, фильтр по сущности, пагинация.

### Ключи TanStack Query

`['home-listings']`, `['search', queryString]`, `['listing', id]`,
`['availability', id]`, `['reviews', id, page]`, `['amenities']`,
`['my-listings']`, `['my-bookings']`, `['incoming-bookings']`, `['favorites']`,
`['admin-stats']`, `['admin-listings', status, page]`,
`['admin-users', search, page]`, `['admin-bookings', status, page]`,
`['admin-audit', entity, page]`.

---

## 4. Backend: общий pipeline

`api/src/main.ts`:
- `NestFactory.create<NestExpressApplication>`.
- `setGlobalPrefix('api')`.
- `helmet` через middleware: CSP включён, кроме `/api/docs*` (Swagger);
  `Cross-Origin-Resource-Policy: cross-origin` для картинок.
- `cookieParser()`.
- CORS только `WEB_ORIGIN`, `credentials: true`.
- Статика: `useStaticAssets(UPLOADS_DIR, { prefix: '/uploads/' })`.
- Глобальный `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`).
- Глобальный `AllExceptionsFilter` — единый формат ошибок.
- Swagger на `/api/docs`.
- `listen(PORT)`.

### Глобальные guard-ы (порядок)
1. **`ThrottlerGuard`** — 100/мин, `/auth/login|register` — 10/мин, в тестах
   отключён.
2. **`JwtAuthGuard`** — Bearer-токен, перечитывает пользователя из БД каждый
   запрос, отклоняет `BANNED`; понимает `@Public()` и `@OptionalAuth()`.
3. **`RolesGuard`** — проверяет `@Roles(...)` по ролям пользователя.

Декораторы: `@Public`, `@OptionalAuth`, `@Roles`, `@CurrentUser`.
Фильтр ошибок: `{statusCode, message, error}`; необработанные — лог и 500.

### Модули и функции

#### Auth (`auth/`)
`AuthService`:
- `register(dto, meta)` — проверка уникальности email, `argon2.hash`, создание
  пользователя (`USER`), выдача пары токенов.
- `login(dto, meta)` — поиск по email, `argon2.verify`, проверка бана, очистка
  просроченных refresh, выдача пары.
- `refresh(rawToken, meta)` — находит токен по SHA-256; если отозван не ротацией
  — отзывает всё и 401; иначе `performRotation`.
- `performRotation(tokenId, meta)` — транзакция с `pessimistic_write`: идёт по
  цепочке `replacedById` в пределах `REFRESH_GRACE_SECONDS`; ротирует актуальный
  токен; при истечении окна/цепочки/бане отзывает всё и отдаёт ошибку после
  коммита.
- `logout(rawToken)` — помечает текущий refresh отозванным.
- `logoutAll(userId)` — отзывает все refresh.
- приватные: `makeRefreshPayload`, `createRefreshToken`, `signAccessToken`,
  `hashToken`, `revokeAllInManager`.

`AuthController`: `POST /auth/register`, `/login`, `/refresh`, `/logout`,
`/logout-all`, `GET /auth/me`. Ставит/чистит cookie `refresh_token`.

#### Users (`users/`)
`UsersService`: `findByEmail`, `findById`, `findAuthUser` (без passwordHash),
`create`, `updateProfile`, `changePassword` (проверяет текущий, хэширует новый,
отзывает refresh), `becomeHost` (добавляет `HOST`), `revokeAllRefreshTokens`.
`UsersController`: `GET/PATCH /users/me`, `POST /users/me/password`,
`POST /users/me/become-host`.

#### Listings (`listings/`)
`ListingsService`:
- `search(query)` — только `PUBLISHED`; фильтры city (LIKE с экранированием
  `% _ \`), guests, price, type; amenities через подзапрос «все выбранные»;
  даты — `NOT EXISTS` с `daterange &&` по броням и блокировкам; сортировка,
  пагинация; обложка — первое фото.
- `findMy(hostId)` — объекты хозяина всех статусов.
- `findOne(id, viewer?)` — детали с фото/удобствами/хостом; неопубликованный
  виден только владельцу/админу (иначе 404).
- `create(hostId, dto)` — `DRAFT`.
- `update(id, user, dto)` — правки; в `PENDING` переводит только изменение
  title/description/type/city/address; админ-правка пишет audit.
- `submit(id, user)` — `DRAFT/REJECTED → PENDING`, требует ≥1 фото.
- `archive(id, user)` — `ARCHIVED`.
- `remove(id, user)` — запрещено при будущих активных бронях; soft delete +
  удаление фото с диска.
- `setAmenities`, `addPhotos`, `deletePhoto`, `reorderPhotos`.
- `availability(id, viewer?)` — занятые/заблокированные диапазоны.
- `listAmenities`.
- приватные: `assertImageSignature` (магия байтов JPEG/PNG/WebP),
  `cleanupFiles` (удаление Multer-файлов при ошибке), `getOwned`, `getManageable`,
  `loadDetail`, `toDetail`, `removeFile`.

`ListingsController` и `AmenitiesController` — эндпоинты из `PROJECT_GUIDE.md`.
Multer: `diskStorage`, случайное имя `randomUUID`, только image MIME, 5 МБ,
до 10 файлов.

#### Bookings (`bookings/`)
`BookingsService`:
- `create(guest, dto)` — транзакция с `pessimistic_write` по `listings.id`;
  проверки (опубликован, не свой объект, даты, гости, блокировки, пересечения);
  цена = ночи × цена; `23P01` → 409.
- `myBookings`, `incoming`, `findOne`, `confirm`, `reject`, `cancel`.
- `addBlockedDate`, `removeBlockedDate` — транзакция с блокировкой строки
  объекта; `23P01` → 409.
- приватные: `getOwnedListing`, `loadEntity`, `loadBooking`, `assertParticipant`,
  `assertHost`, `mapBooking`.
- `booking-price.ts`: `calculateNights`, `calculateTotalPrice` (unit-тест).

#### Reviews (`reviews/`)
`ReviewsService`: `create` (только гость завершённой `CONFIRMED`-брони, один
отзыв), `listByListing` (без hidden, пагинация), `hide` (админ), `recalculateRating`
(`AVG/COUNT` в транзакции).

#### Favorites (`favorites/`)
`list` (опубликованные, с обложкой), `add` (идемпотентно), `remove`.

#### Admin (`admin/`)
`AdminService`: `getStats`, `listListings`, `approve`, `reject`, `listUsers`,
`ban` (архивирует опубликованные объекты хозяина, отменяет будущие брони,
отзывает refresh, пишет audit), `unban`, `setRoles` (нельзя снять ADMIN с себя),
`listBookings`, `cancelBooking`, `hideReview`, `listAuditLogs`.

#### Audit (`audit/`)
`AuditService.log({actorId, action, entity, entityId, meta, ip})` — запись в
`audit_logs`.

#### Seed (`database/seed.ts`)
Идемпотентно: админ, 2 хозяина, 3 гостя (`Password123`), 8 удобств, 9 объектов
в 4 городах (фото picsum), брони разных статусов, 2 отзыва, пересчёт рейтинга.
При `NODE_ENV=production` не запускается.

#### Скрипт очистки (`database/cleanup-uploads.ts`)
Находит файлы в `UPLOADS_DIR` без записей в `listing_photos` и удаляет;
`--dry-run` только печатает.

---

## 5. Данные и БД (кратко)

Таблицы: `users`, `refresh_tokens`, `listings`, `listing_photos`, `amenities`,
`listing_amenities`, `bookings`, `blocked_dates`, `reviews`, `favorites`,
`audit_logs`.

Ключевые ограничения:
- `booking_no_overlap` — exclusion по `bookings` для `PENDING/CONFIRMED`.
- `blocked_dates_no_overlap` — exclusion по `blocked_dates`.
- `booking_dates_valid`, `review_rating_range`.
- Даты — `DATE`, работа как со строками `YYYY-MM-DD`, ночь = `[checkIn, checkOut)`.

Подробное описание полей — в `PROJECT_GUIDE.md`.

---

## 6. Загрузка изображений (как работает)

1. `PhotosManager` кладёт файлы в `FormData` под ключом `files` и вызывает
   `uploadPhotos(listingId, files)`.
2. axios отправляет `POST /api/listings/:id/photos` (multipart).
3. `FilesInterceptor('files', 10)` + Multer пишет в `UPLOADS_DIR` со случайным
   именем, проверяя MIME и размер.
4. `ListingsService.addPhotos` проверяет владельца, сигнатуру содержимого, лимит
   10 фото на объект, назначает `position`, сохраняет `/uploads/<file>`.
   При любой ошибке Multer-файлы удаляются.
5. Раздача — `GET /uploads/<file>` (статика, CORP `cross-origin`).
6. Фронт: `assetUrl` префиксует относительные URL, абсолютные (picsum) оставляет.
7. Удаление фото — удаляет запись и файл; удаление объекта — файлы и записи.

---

## 7. Сквозные сценарии

**Регистрация и вход**
1. `/register` → `registerRequest` → `POST /auth/register`.
2. Сервер создаёт пользователя, выдаёт access + refresh-cookie.
3. Контекст кладёт access в память, user в состояние; редирект на `/profile`.
4. При перезагрузке `restoreSession()` делает refresh и восстанавливает сессию.

**Хозяин создаёт объект**
1. «Стать хозяином» → `becomeHostRequest` → роль HOST.
2. `/host/listings/new` → форма → `createListing` (DRAFT).
3. На `/edit` загружаются фото, выбираются удобства, сохраняются.
4. «На модерацию» → `submitListing` (нужно фото) → PENDING.

**Модерация**
1. Админ в `/admin/listings` видит PENDING.
2. Approve → `POST /admin/listings/:id/approve` → PUBLISHED.
3. Reject с причиной → REJECTED; хозяин видит причину.

**Поиск и бронь**
1. `/search` собирает фильтры в URL → `searchListings`.
2. Занятые даты исключаются на сервере.
3. На `/listings/:id` выбираются даты в календаре (занятые отключены).
4. `createBooking` → сервер считает цену, проверяет пересечения/блокировки
   (гонки сериализуются + exclusion).
5. Гость видит бронь в `/trips`, хозяин — в `/host/bookings`.
6. Хозяин подтверждает/отклоняет; гость может отменить до заезда.

**Отзыв**
1. После завершения (`CONFIRMED` и `checkOut <= сегодня`) в `/trips` доступна
   кнопка «Оставить отзыв».
2. `createReview` → запись + пересчёт `ratingAvg/ratingCount`.
3. Отзыв виден на карточке; админ может скрыть его (рейтинг пересчитывается).

**Бан**
1. `POST /admin/users/:id/ban` в транзакции: статус BANNED, архивирует
   опубликованные объекты хозяина, отменяет будущие брони (его и на его
   объекты), отзывает refresh, пишет audit.
2. `unban` возвращает ACTIVE, но не публикует объекты обратно.

---

## 8. Тесты и проверки

- `api`: Jest unit (расчёт ночей/цены) + e2e 46 тестов (auth, доступ, CRUD
  объектов/фото, поиск, блокировки, брони, гонки, отзывы, избранное, админка).
- `web`: Playwright `npm run test:smoke`:
  - smoke по `/`, `/search`, `/register`, `/login`, `/listings/:id`;
  - переключение тёмной темы;
  - полный сценарий: регистрация → хозяин → объект с фото → модерация → бронь →
    подтверждение.
- `web`: `npm run lint`, `npm run build`.

Команды:
```powershell
cd api; npm run lint; npm test; npm run test:e2e
cd web; npm run lint; npm run build; npm run test:smoke
```

---

## 9. Где что искать

- Тема и токены: `web/src/index.css`, `web/src/components/theme-*`.
- Провайдеры/роутинг: `web/src/main.tsx`, `web/src/routes.tsx`.
- Авторизация: `web/src/auth/*`, `web/src/api/client.ts`.
- API-функции: `web/src/api/*`.
- Страницы/кабинеты: `web/src/pages/*`.
- UI и обёртки: `web/src/components/*`, `web/src/components/ui/*`.
- Backend модули: `api/src/{auth,users,listings,bookings,reviews,favorites,admin,audit}`.
- БД/миграции/seed: `api/src/database/*`.
- Тесты: `api/test/*`, `web/tests/*`.

---

## 10. Ограничения

- Нет email-уведомлений, платежей, чата, карт, многоязычности.
- Фото только на локальном диске, без S3.
- «Сегодня» — по времени сервера, часовые пояса не учитываются.
- Роли — `simple-array` (`USER,HOST`) у пользователя.
- Seed-фото с внешнего `picsum.photos`.
- Деплой/CI/Dockerfile приложений не делались.
