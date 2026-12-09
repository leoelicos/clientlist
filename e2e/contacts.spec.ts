import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { addContact, loadExamples, open } from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await open(page)
})

test('adds a contact that survives a reload', async ({ page }) => {
  await addContact(page, 'Ada Lovelace', { mobile: '+61 491 570 156', email: 'ada@example.com', notes: 'Engine notes' })
  await expect(page.getByRole('status')).toContainText('Added Ada Lovelace.')
  const card = page.getByRole('article', { name: 'Ada Lovelace' })
  await expect(card.getByRole('link', { name: /Call Ada Lovelace/ })).toHaveAttribute('href', 'tel:+61491570156')
  await expect(card.getByRole('link', { name: /Email Ada Lovelace/ })).toHaveAttribute('href', 'mailto:ada@example.com')
  await page.reload()
  await expect(page.getByRole('article', { name: 'Ada Lovelace' })).toContainText('Engine notes')
})

test('validates the form with a focusable error summary', async ({ page }) => {
  await page.getByRole('button', { name: /^New/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Mobile').fill('abc')
  await dialog.getByRole('button', { name: 'Add contact' }).click()
  const summary = dialog.getByRole('alert')
  await expect(summary).toBeFocused()
  await expect(summary).toContainText('There are 2 problems')
  await summary.getByRole('link', { name: 'Enter a name.' }).click()
  await expect(dialog.getByLabel(/^Name/)).toBeFocused()
  await expect(dialog.getByLabel(/^Name/)).toHaveAttribute('aria-invalid', 'true')
})

test('edits, favourites, deletes and undoes', async ({ page }) => {
  await addContact(page, 'Grace Hopper', { home: '(02) 5550 1234' })
  await page.getByRole('button', { name: 'Edit Grace Hopper' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel(/^Name/)).toBeFocused()
  await dialog.getByLabel(/^Name/).fill('Rear Admiral Grace Hopper')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  const card = page.getByRole('article', { name: 'Rear Admiral Grace Hopper' })
  await expect(card).toBeVisible()

  await card.getByRole('button', { name: /^Favourite/ }).click()
  await expect(card.getByRole('button', { name: /^Favourite/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: /Favourites/, level: 2 })).toBeVisible()

  await card.getByRole('button', { name: /^Delete/ }).click()
  await expect(page.getByRole('heading', { name: 'No contacts yet' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('article', { name: 'Rear Admiral Grace Hopper' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('article', { name: 'Rear Admiral Grace Hopper' })).toBeVisible()
})

test('searches by name or phone digits and filters favourites', async ({ page }) => {
  await loadExamples(page)
  const search = page.getByRole('searchbox', { name: 'Search contacts' })
  await search.fill('hopper')
  await expect(page.getByTestId('contact-card')).toHaveCount(1)
  await search.fill('5550 9876')
  await expect(page.getByRole('article', { name: 'Katherine Johnson' })).toBeVisible()
  await expect(page.getByTestId('contact-card')).toHaveCount(1)
  await search.fill('')
  await page.getByRole('button', { name: /Favourites/ }).click()
  await expect(page.getByText('2 of 6 contacts shown')).toBeVisible()
  await page.getByLabel('Sort').selectOption('recent')
  await expect(page.getByRole('heading', { name: /Recently updated/ })).toBeVisible()
})

test('keyboard: / focuses search, n opens the form, Escape closes and restores focus', async ({ page }) => {
  await page.keyboard.press('/')
  await expect(page.getByRole('searchbox')).toBeFocused()
  await page.getByRole('searchbox').blur()
  const newButton = page.getByRole('button', { name: /^New/ })
  await newButton.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(newButton).toBeFocused()
  await page.locator('body').click({ position: { x: 5, y: 300 } })
  await page.keyboard.press('n')
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('exports and re-imports a vCard', async ({ page }, testInfo) => {
  await loadExamples(page)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^clientlist-\d{4}-\d{2}-\d{2}\.vcf$/)
  const file = testInfo.outputPath('contacts.vcf')
  await download.saveAs(file)
  const text = await readFile(file, 'utf8')
  expect(text.match(/BEGIN:VCARD/g)).toHaveLength(6)
  expect(text).toContain('FN:Ada Lovelace')

  await page.getByTestId('import-input').setInputFiles(file)
  await expect(page.getByRole('status')).toContainText('Imported 0 contacts, skipped 6 already in your list.')
  await page.getByTestId('import-input').setInputFiles({
    name: 'new.vcf',
    mimeType: 'text/vcard',
    buffer: Buffer.from('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Radia Perlman\r\nTEL;TYPE=CELL:+61 491 570 161\r\nEND:VCARD\r\n'),
  })
  await expect(page.getByRole('article', { name: 'Radia Perlman' })).toBeVisible()
  await expect(page.getByText('7 contacts', { exact: true })).toBeVisible()
})

test('theme toggle cycles and persists', async ({ page }) => {
  const toggle = page.getByTestId('theme-toggle')
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
