/** IndexedDB persistence. All database access lives here. */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { createContact, type Contact, type ContactDraft } from './contact'

export const DB_NAME = 'clist'
export const LEGACY_DB_NAME = 'contact'
const DB_VERSION = 1

interface ClistDB extends DBSchema {
  contacts: { key: string; value: Contact; indexes: { 'by-updated': number } }
  meta: { key: string; value: { key: string; value: unknown } }
}

let dbPromise: Promise<IDBPDatabase<ClistDB>> | null = null

export function db(): Promise<IDBPDatabase<ClistDB>> {
  dbPromise ??= openDB<ClistDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      const store = database.createObjectStore('contacts', { keyPath: 'id' })
      store.createIndex('by-updated', 'updatedAt')
      database.createObjectStore('meta', { keyPath: 'key' })
    },
  })
  return dbPromise
}

/** Closes the connection (used by tests between runs). */
export async function closeDb(): Promise<void> {
  if (!dbPromise) return
  const database = await dbPromise
  database.close()
  dbPromise = null
}

export async function listContacts(): Promise<Contact[]> {
  return (await db()).getAll('contacts')
}

export async function putContact(contact: Contact): Promise<Contact> {
  await (await db()).put('contacts', contact)
  return contact
}

export async function putContacts(contacts: readonly Contact[]): Promise<void> {
  const tx = (await db()).transaction('contacts', 'readwrite')
  await Promise.all([...contacts.map((c) => tx.store.put(c)), tx.done])
}

export async function deleteContact(id: string): Promise<void> {
  await (await db()).delete('contacts', id)
}

export async function clearContacts(): Promise<void> {
  await (await db()).clear('contacts')
}

async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await (await db()).get('meta', key)
  return row?.value as T | undefined
}

async function setMeta(key: string, value: unknown): Promise<void> {
  await (await db()).put('meta', { key, value })
}

interface LegacyContact {
  id?: number
  name?: unknown
  home_phone?: unknown
  cell_phone?: unknown
  email?: unknown
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '')

export function legacyToDraft(row: LegacyContact): ContactDraft | null {
  const name = str(row.name).trim()
  if (!name) return null
  return { name, home: str(row.home_phone), mobile: str(row.cell_phone), email: str(row.email), notes: '', favourite: false }
}

async function legacyExists(): Promise<boolean> {
  if (typeof indexedDB.databases !== 'function') return false
  const list = await indexedDB.databases()
  return list.some((d) => d.name === LEGACY_DB_NAME)
}

/**
 * One-time import of contacts saved by the 2021-2023 version (IndexedDB "contact").
 * The old database is left untouched. Returns how many contacts were imported.
 */
export async function migrateLegacy(now = Date.now()): Promise<number> {
  if (await getMeta<boolean>('legacyMigrated')) return 0
  let imported = 0
  if (await legacyExists()) {
    const legacy = await openDB(LEGACY_DB_NAME)
    try {
      if (legacy.objectStoreNames.contains(LEGACY_DB_NAME)) {
        const rows = (await legacy.getAll(LEGACY_DB_NAME)) as LegacyContact[]
        const contacts = rows
          .map(legacyToDraft)
          .filter((d): d is ContactDraft => d !== null)
          .map((d, i) => createContact(d, now + i))
        await putContacts(contacts)
        imported = contacts.length
      }
    } finally {
      legacy.close()
    }
  }
  await setMeta('legacyMigrated', true)
  return imported
}
