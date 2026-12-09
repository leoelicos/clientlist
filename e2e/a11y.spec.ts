import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { loadExamples, open } from './helpers.ts'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

async function audit(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme })

    test('empty state has no axe violations', async ({ page }) => {
      await open(page)
      await audit(page)
    })

    test('list, toast and no-match state have no axe violations', async ({ page }) => {
      await open(page)
      await loadExamples(page)
      await audit(page)
      await page.getByRole('button', { name: /Favourites/ }).click()
      await page.getByRole('searchbox').fill('nobody-here')
      await expect(page.getByRole('heading', { name: 'No matches' })).toBeVisible()
      await audit(page)
    })

    test('form with errors has no axe violations', async ({ page }) => {
      await open(page)
      await page.getByRole('button', { name: /^New/ }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Add contact' }).click()
      await expect(page.getByRole('alert')).toBeVisible()
      await audit(page)
    })
  })
}

test('forced dark theme via toggle passes axe', async ({ page }) => {
  await open(page)
  await page.getByTestId('theme-toggle').click()
  await page.getByTestId('theme-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await loadExamples(page)
  await audit(page)
})

test('interactive targets are at least 24 by 24 px', async ({ page }) => {
  await open(page)
  await loadExamples(page)
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, input:not([type=file]), select, textarea')]
      .filter((el) => el.offsetParent !== null && !el.classList.contains('skip-link'))
      .filter((el) => {
        if (el.tagName === 'A' && el.closest('p, dd')) return false // inline links are exempt
        const r = el.getBoundingClientRect()
        return r.width < 24 || r.height < 24
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  )
  expect(small).toEqual([])
})

test('skip link moves focus to the contacts', async ({ page }) => {
  await open(page)
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to contacts' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#contacts')).toBeFocused()
})
