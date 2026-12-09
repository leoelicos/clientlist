import { openDB } from 'idb'
import { describe, expect, it } from 'vitest'
import { createContact, emptyDraft } from './contact'
import * as store from './storage'

const make = (name: string, t = 1) => createContact({ ...emptyDraft(), name }, t)

describe('storage', () => {
  it('saves, lists, updates and deletes contacts', async () => {
    const a = make('Ada')
    await store.putContact(a)
    await store.putContact({ ...a, name: 'Ada K' })
    expect(await store.listContacts()).toEqual([{ ...a, name: 'Ada K' }])
    await store.deleteContact(a.id)
    expect(await store.listContacts()).toEqual([])
  })

  it('bulk saves and clears', async () => {
    await store.putContacts([make('A'), make('B')])
    expect(await store.listContacts()).toHaveLength(2)
    await store.clearContacts()
    expect(await store.listContacts()).toHaveLength(0)
  })

  it('persists across connections', async () => {
    await store.putContact(make('Ada'))
    await store.closeDb()
    expect(await store.listContacts()).toHaveLength(1)
  })
})

describe('legacy migration', () => {
  it('maps legacy rows and drops nameless ones', () => {
    expect(store.legacyToDraft({ id: 1, name: ' Ada ', home_phone: '1', cell_phone: '2', email: 'a@b.co' })).toEqual({
      name: 'Ada', home: '1', mobile: '2', email: 'a@b.co', notes: '', favourite: false,
    })
    expect(store.legacyToDraft({ id: 2, name: '' })).toBeNull()
    expect(store.legacyToDraft({ id: 3, name: 'X', home_phone: 42 })).toMatchObject({ home: '' })
  })

  it('imports the 2023 "contact" database once and leaves it in place', async () => {
    const legacy = await openDB(store.LEGACY_DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore('contact', { keyPath: 'id', autoIncrement: true })
      },
    })
    await legacy.add('contact', { name: 'Grace', home_phone: '02 5550 1234', cell_phone: '', email: 'grace@example.org' })
    await legacy.add('contact', { name: '', home_phone: '', cell_phone: '', email: '' })
    legacy.close()

    expect(await store.migrateLegacy(10)).toBe(1)
    const [grace] = await store.listContacts()
    expect(grace).toMatchObject({ name: 'Grace', home: '02 5550 1234', email: 'grace@example.org' })

    expect(await store.migrateLegacy(20)).toBe(0)
    expect(await store.listContacts()).toHaveLength(1)
    const again = await openDB(store.LEGACY_DB_NAME)
    expect(await again.count('contact')).toBe(2)
    again.close()
  })

  it('does nothing when there is no legacy database', async () => {
    expect(await store.migrateLegacy()).toBe(0)
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(store.LEGACY_DB_NAME)
  })
})
