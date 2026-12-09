import { useCallback, useEffect, useRef, useState } from 'react'
import { createContact, dedupeKey, updateContact, type Contact, type ContactDraft } from './contact'
import * as store from './storage'

export type LoadState = 'loading' | 'ready' | 'error'

export function useContacts(onMigrated?: (count: number) => void) {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [state, setState] = useState<LoadState>('loading')
  const migratedRef = useRef(onMigrated)
  useEffect(() => {
    migratedRef.current = onMigrated
  })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const imported = await store.migrateLegacy()
        const list = await store.listContacts()
        if (cancelled) return
        setContacts(list)
        if (imported > 0) migratedRef.current?.(imported)
        setState('ready')
      } catch {
        if (!cancelled) setState('error')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const add = useCallback(async (draft: ContactDraft) => {
    const contact = createContact(draft)
    await store.putContact(contact)
    setContacts((list) => [...list, contact])
    return contact
  }, [])

  const update = useCallback(async (existing: Contact, draft: ContactDraft) => {
    const contact = updateContact(existing, draft)
    await store.putContact(contact)
    setContacts((list) => list.map((c) => (c.id === contact.id ? contact : c)))
    return contact
  }, [])

  const toggleFavourite = useCallback(async (existing: Contact) => {
    const contact = { ...existing, favourite: !existing.favourite }
    await store.putContact(contact)
    setContacts((list) => list.map((c) => (c.id === contact.id ? contact : c)))
    return contact
  }, [])

  const remove = useCallback(async (existing: Contact) => {
    await store.deleteContact(existing.id)
    setContacts((list) => list.filter((c) => c.id !== existing.id))
  }, [])

  const restore = useCallback(async (contact: Contact) => {
    await store.putContact(contact)
    setContacts((list) => (list.some((c) => c.id === contact.id) ? list : [...list, contact]))
  }, [])

  /** Adds drafts, skipping people already in the list. Returns [added, skipped]. */
  const importDrafts = useCallback(
    async (drafts: readonly ContactDraft[]): Promise<[number, number]> => {
      const seen = new Set(contacts.map(dedupeKey))
      const now = Date.now()
      const fresh: Contact[] = []
      for (const [i, draft] of drafts.entries()) {
        const contact = createContact(draft, now + i)
        const key = dedupeKey(contact)
        if (seen.has(key)) continue
        seen.add(key)
        fresh.push(contact)
      }
      await store.putContacts(fresh)
      setContacts((list) => [...list, ...fresh])
      return [fresh.length, drafts.length - fresh.length]
    },
    [contacts],
  )

  return { contacts, state, add, update, toggleFavourite, remove, restore, importDrafts }
}
