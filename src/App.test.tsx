import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import * as store from './lib/storage'

async function setup() {
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('heading', { name: 'No contacts yet' })
  return user
}

async function addContact(user: ReturnType<typeof userEvent.setup>, name: string, extra: { mobile?: string; email?: string } = {}) {
  await user.click(screen.getByRole('button', { name: /^New/ }))
  const dialog = await screen.findByRole('dialog')
  await user.type(within(dialog).getByLabelText(/^Name/), name)
  if (extra.mobile) await user.type(within(dialog).getByLabelText('Mobile'), extra.mobile)
  if (extra.email) await user.type(within(dialog).getByLabelText('Email'), extra.email)
  await user.click(within(dialog).getByRole('button', { name: 'Add contact' }))
  await screen.findByRole('heading', { name, level: 3 })
}

describe('App', () => {
  it('adds a contact and persists it to IndexedDB', async () => {
    const user = await setup()
    await addContact(user, 'Ada Lovelace', { mobile: '0491 570 156', email: 'ada@example.com' })
    expect(screen.getByRole('link', { name: /Call Ada Lovelace, mobile/ })).toHaveAttribute('href', 'tel:0491570156')
    expect(screen.getByRole('link', { name: /Email Ada Lovelace/ })).toHaveAttribute('href', 'mailto:ada@example.com')
    expect(screen.getByRole('status')).toHaveTextContent('Added Ada Lovelace.')
    expect(await store.listContacts()).toHaveLength(1)
  })

  it('shows an error summary and inline errors for invalid input', async () => {
    const user = await setup()
    await user.click(screen.getByRole('button', { name: /^New/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Email'), 'nope')
    await user.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    const summary = within(dialog).getByRole('alert')
    expect(summary).toHaveTextContent('There are 2 problems')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(within(dialog).getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true')
    await user.type(within(dialog).getByLabelText(/^Name/), 'Fixed')
    await user.clear(within(dialog).getByLabelText('Email'))
    await waitFor(() => expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument())
  })

  it('edits, favourites, deletes and undoes', async () => {
    const user = await setup()
    await addContact(user, 'Grace Hopper')
    await user.click(screen.getByRole('button', { name: 'Edit Grace Hopper' }))
    const dialog = await screen.findByRole('dialog')
    const name = within(dialog).getByLabelText(/^Name/)
    await user.clear(name)
    await user.type(name, 'Grace B. Hopper')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await screen.findByRole('heading', { name: 'Grace B. Hopper', level: 3 })

    const star = screen.getByRole('button', { name: 'Favourite Grace B. Hopper' })
    await user.click(star)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Favourite Grace B. Hopper' })).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.getByRole('heading', { name: /Favourites/, level: 2 })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete Grace B. Hopper' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Grace B. Hopper', level: 3 })).not.toBeInTheDocument())
    const undo = screen.getByRole('button', { name: 'Undo' })
    expect(undo).toHaveFocus()
    await user.click(undo)
    await screen.findByRole('heading', { name: 'Grace B. Hopper', level: 3 })
    expect(await store.listContacts()).toHaveLength(1)
  })

  it('loads examples, searches, filters favourites and clears', async () => {
    const user = await setup()
    await user.click(screen.getByRole('button', { name: 'Load examples' }))
    await screen.findByText('6 contacts')
    await user.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'turing')
    await screen.findByText('1 of 6 contacts shown')
    expect(screen.getAllByTestId('contact-card')).toHaveLength(1)
    await user.clear(screen.getByRole('searchbox'))
    await user.click(screen.getByRole('button', { name: /Favourites/ }))
    await screen.findByText('2 of 6 contacts shown')
    await user.type(screen.getByRole('searchbox'), 'zzz')
    await screen.findByRole('heading', { name: 'No matches' })
    await user.click(screen.getByRole('button', { name: 'Clear search and filters' }))
    await screen.findByText('6 contacts')
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('imports a vCard file and skips duplicates', async () => {
    const user = await setup()
    const vcf = 'BEGIN:VCARD\r\nFN:Linus\r\nTEL:0400 000 001\r\nEND:VCARD\r\nBEGIN:VCARD\r\nFN:Linus\r\nTEL:0400000001\r\nEND:VCARD\r\n'
    await user.upload(screen.getByTestId('import-input'), new File([vcf], 'c.vcf', { type: 'text/vcard' }))
    await screen.findByText('Imported 1 contact, skipped 1 already in your list.')
    await user.upload(screen.getByTestId('import-input'), new File(['hello'], 'x.vcf', { type: 'text/vcard' }))
    expect(await screen.findByText(/No contacts found in x.vcf/)).toBeInTheDocument()
  })

  it('supports / and n shortcuts', async () => {
    const user = await setup()
    await user.keyboard('/')
    expect(screen.getByRole('searchbox')).toHaveFocus()
    await user.keyboard('{Escape}')
    screen.getByRole('searchbox').blur()
    await user.keyboard('n')
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
