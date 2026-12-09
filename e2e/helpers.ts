import { expect, type Page } from '@playwright/test'

export async function open(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'No contacts yet' })).toBeVisible()
}

export async function addContact(page: Page, name: string, fields: { mobile?: string; home?: string; email?: string; notes?: string } = {}) {
  await page.getByRole('button', { name: /^New/ }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel(/^Name/).fill(name)
  if (fields.mobile) await dialog.getByLabel('Mobile').fill(fields.mobile)
  if (fields.home) await dialog.getByLabel('Home phone').fill(fields.home)
  if (fields.email) await dialog.getByLabel('Email').fill(fields.email)
  if (fields.notes) await dialog.getByLabel('Notes').fill(fields.notes)
  await dialog.getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('heading', { name, level: 3 })).toBeVisible()
}

export async function loadExamples(page: Page) {
  await page.getByRole('button', { name: 'Load examples' }).click()
  await expect(page.getByText('6 contacts', { exact: true })).toBeVisible()
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}
