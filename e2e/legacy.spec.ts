import { expect, test } from '@playwright/test'

test('imports contacts saved by the 2023 version once', async ({ page }) => {
  // Seed the old "contact" database on the same origin before the app runs.
  await page.goto('/favicon.svg')
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('contact', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('contact', { keyPath: 'id', autoIncrement: true })
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const tx = req.result.transaction('contact', 'readwrite')
          tx.objectStore('contact').add({ name: 'Old Friend', home_phone: '02 5550 0000', cell_phone: '0491 570 162', email: 'old@example.com' })
          tx.oncomplete = () => {
            req.result.close()
            resolve()
          }
        }
      }),
  )
  await page.goto('/')
  const card = page.getByRole('article', { name: 'Old Friend' })
  await expect(card).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Imported 1 contact from the previous version of this app.')
  await card.getByRole('button', { name: /^Delete/ }).click()
  await expect(page.getByRole('status')).toContainText('Deleted Old Friend.')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'No contacts yet' })).toBeVisible()
})
