import { expect, test } from '@playwright/test'
import { addContact, open } from './helpers.ts'

test.use({ serviceWorkers: 'allow' })

test('works offline after the first visit', async ({ page, context }) => {
  await open(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // Wait until the service worker controls the page so the shell is precached.
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await addContact(page, 'Offline Olive')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('article', { name: 'Offline Olive' })).toBeVisible()
  await addContact(page, 'Still Offline Sam')
  await context.setOffline(false)
})

test('ships an installable manifest', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest')
  expect(res.ok()).toBe(true)
  const manifest = await res.json()
  expect(manifest).toMatchObject({ short_name: 'ClientList', display: 'standalone', start_url: '/' })
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)
})
