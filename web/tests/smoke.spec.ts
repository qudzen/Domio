import { expect, test } from '@playwright/test'

const isIgnorable = (text: string, url: string): boolean =>
  text.includes('picsum.photos') ||
  url.includes('picsum.photos') ||
  // Ожидаемый ответ /auth/refresh для анонимного посетителя.
  (text.includes('Failed to load resource') &&
    text.includes('401 (Unauthorized)'))

test('страницы открываются без ошибок консоли и React', async ({
  page,
  request,
}) => {
  const apiResponse = await request.get(
    'http://localhost:3000/api/listings?limit=1',
  )
  const apiData = (await apiResponse.json()) as {
    items: { id: number }[]
  }
  const listingId = apiData.items[0]?.id ?? 1

  const routes = [
    '/',
    '/search',
    '/register',
    '/login',
    `/listings/${listingId}`,
  ]

  for (const route of routes) {
    const errors: string[] = []

    const onPageError = (error: Error): void => {
      errors.push(`pageerror: ${error.message}`)
    }
    const onConsole = (message: {
      type: () => string
      text: () => string
      location: () => { url: string }
    }): void => {
      if (message.type() !== 'error') return
      const text = message.text()
      const location = message.location()
      if (isIgnorable(text, location?.url ?? '')) return
      errors.push(`console: ${text}`)
    }

    page.on('pageerror', onPageError)
    page.on('console', onConsole)

    await page.goto(route)
    await page.waitForLoadState('networkidle')

    const body = await page.locator('body').innerText()
    expect(body, `Unexpected Application Error на ${route}`).not.toContain(
      'Unexpected Application Error',
    )
    expect(body).not.toContain('resolveDispatcher')
    expect(errors, errors.join('\n')).toEqual([])

    page.off('pageerror', onPageError)
    page.off('console', onConsole)
  }
})

test('переключатель темы включает и выключает тёмную тему', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Тема оформления' }).click()
  await page.getByRole('menuitem', { name: 'Тёмная' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)

  await page.getByRole('button', { name: 'Тема оформления' }).click()
  await page.getByRole('menuitem', { name: 'Светлая' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
})
