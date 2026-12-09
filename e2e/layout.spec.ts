import { expect, test } from '@playwright/test'
import { addContact, expectNoHorizontalScroll, loadExamples, open } from './helpers.ts'

test.describe('320px phone', () => {
  test.use({ viewport: { width: 320, height: 640 } })

  test('no sideways scrolling in any state', async ({ page }) => {
    await open(page)
    await expectNoHorizontalScroll(page)
    await loadExamples(page)
    await expectNoHorizontalScroll(page)
    await addContact(page, 'Maximiliana Wolfeschlegelsteinhausenbergerdorff', {
      email: 'a.really.long.email.address.for.testing@subdomain.example.com',
      notes: 'Supercalifragilisticexpialidocious-and-then-some-more-unbroken-text',
    })
    await expectNoHorizontalScroll(page)
    await page.getByRole('button', { name: /^New/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Add contact' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expectNoHorizontalScroll(page)
    const box = await page.getByRole('dialog').boundingBox()
    expect(box?.width ?? 999).toBeLessThanOrEqual(320)
  })

  test('dark mode also fits', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await open(page)
    await loadExamples(page)
    await expectNoHorizontalScroll(page)
  })
})

test('text reflows at 200% zoom equivalent (640px)', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 })
  await open(page)
  await loadExamples(page)
  await expectNoHorizontalScroll(page)
})
