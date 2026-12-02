import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

const pad = (value: number): string => String(value).padStart(2, '0')

function dateOffset(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

async function registerViaUi(
  page: Page,
  email: string,
  password: string,
  name: string,
): Promise<void> {
  await page.goto('/register')
  await page.getByLabel('Имя', { exact: true }).fill(name)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.getByLabel('Повторите пароль', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click()
  await expect(page).toHaveURL(/\/profile/)
}

async function loginViaUi(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page).toHaveURL(/\/profile/)
}

async function expectImageLoaded(image: ReturnType<Page['locator']>) {
  await expect(image).toBeVisible()
  await expect
    .poll(async () =>
      image.evaluate((element) => (element as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0)
}

test.describe('Основной сценарий', () => {
  test.describe.configure({ retries: 1 })

  test('регистрация → хозяин → объект с фото → модерация → бронь → подтверждение', async ({
    browser,
    request,
  }) => {
    test.setTimeout(180_000)

    const suffix = Date.now()
    const hostEmail = `e2e_host_${suffix}@test.local`
    const guestEmail = `e2e_guest_${suffix}@test.local`
    const password = 'Password123'
    const title = `E2E объект ${suffix}`
    const b = browser as Browser

    const hostContext = await b.newContext()
    const adminContext = await b.newContext()
    const guestContext = await b.newContext()

    try {
      const hostPage = await hostContext.newPage()
      await registerViaUi(hostPage, hostEmail, password, 'E2E Хозяин')
      await hostPage.getByRole('button', { name: 'Стать хозяином' }).click()
      await expect(
        hostPage.getByText('У вас есть роль хозяина'),
      ).toBeVisible({ timeout: 15_000 })

      await hostPage.goto('/host/listings/new')
      await hostPage.getByLabel('Заголовок', { exact: true }).fill(title)
      await hostPage
        .getByLabel('Описание', { exact: true })
        .fill('Просторный объект для e2e проверки основного сценария приложения.')
      await hostPage.getByLabel('Город', { exact: true }).fill('Москва')
      await hostPage.getByLabel('Адрес', { exact: true }).fill('ул. E2E, 1')
      await hostPage.getByRole('button', { name: 'Сохранить' }).click()

      await expect(hostPage).toHaveURL(/\/host\/listings\/\d+\/edit/)
      const match = hostPage.url().match(/\/host\/listings\/(\d+)\/edit/)
      expect(match).not.toBeNull()
      const listingId = Number(match?.[1])

      await hostPage
        .locator('input[type=file]')
        .setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PNG })
      await expectImageLoaded(hostPage.locator('img[alt="Фото объекта"]').first())

      await hostPage
        .getByRole('button', { name: 'Отправить на модерацию' })
        .click()
      await expect(hostPage.getByText('На модерации').first()).toBeVisible({
        timeout: 15_000,
      })

      const adminPage = await adminContext.newPage()
      await loginViaUi(adminPage, 'admin@domio.local', 'Admin12345')
      await adminPage.goto('/admin/listings')

      const adminCard = adminPage
        .locator('[data-slot="card"]')
        .filter({ hasText: title })
        .first()
      await expect(adminCard).toBeVisible({ timeout: 15_000 })
      await adminCard.getByRole('button', { name: 'Опубликовать' }).click()
      await expect(
        adminPage.getByText('Объект опубликован').first(),
      ).toBeVisible({ timeout: 15_000 })

      const guestPage = await guestContext.newPage()
      await registerViaUi(guestPage, guestEmail, password, 'E2E Гость')

      await guestPage.goto(`/listings/${listingId}`)
      await expect(guestPage.getByRole('heading', { name: title })).toBeVisible()
      await expectImageLoaded(guestPage.locator(`img[alt="${title}"]`).first())

      const loginResponse = await request.post(
        'http://localhost:3000/api/auth/login',
        { data: { email: guestEmail, password } },
      )
      expect(loginResponse.ok()).toBeTruthy()
      const loginBody = (await loginResponse.json()) as { accessToken: string }

      const bookingResponse = await request.post(
        'http://localhost:3000/api/bookings',
        {
          headers: { Authorization: `Bearer ${loginBody.accessToken}` },
          data: {
            listingId,
            checkIn: dateOffset(60),
            checkOut: dateOffset(62),
            guestsCount: 1,
          },
        },
      )
      expect(bookingResponse.status()).toBe(201)

      await guestPage.goto('/trips')
      await expect(guestPage.getByText(title).first()).toBeVisible()

      await hostPage.goto('/host/bookings')
      const hostBookingCard = hostPage
        .locator('[data-slot="card"]')
        .filter({ hasText: title })
        .first()
      await expect(hostBookingCard).toBeVisible({ timeout: 15_000 })
      await hostBookingCard
        .getByRole('button', { name: 'Подтвердить' })
        .click()
      await expect(
        hostPage.getByText('Бронь подтверждена').first(),
      ).toBeVisible({ timeout: 15_000 })

      await guestPage.goto('/trips')
      await expect(guestPage.getByText('Подтверждена').first()).toBeVisible({
        timeout: 15_000,
      })
    } finally {
      await hostContext.close()
      await adminContext.close()
      await guestContext.close()
    }
  })
})
