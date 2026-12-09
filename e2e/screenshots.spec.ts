import { test } from '@playwright/test'
import { loadExamples, open } from './helpers.ts'

const DIR = process.env.SCREENSHOT_DIR ?? 'screenshots'

test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to capture screenshots')

for (const width of [320, 1280]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`capture ${width} ${scheme}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'one project is enough')
      await page.setViewportSize({ width, height: width === 320 ? 720 : 860 })
      await page.emulateMedia({ colorScheme: scheme })
      await open(page)
      if (scheme === 'light') await page.screenshot({ path: `${DIR}/empty-${width}-${scheme}.png`, fullPage: true })
      await loadExamples(page)
      await page.getByRole('button', { name: 'Dismiss message' }).click()
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: `${DIR}/list-${width}-${scheme}.png`, fullPage: width === 1280 })
      await page.getByRole('button', { name: /^New/ }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Add contact' }).click()
      await page.screenshot({ path: `${DIR}/form-errors-${width}-${scheme}.png` })
    })
  }
}
