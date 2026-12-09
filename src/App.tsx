import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { filterContacts, groupContacts, parseVCard, toVCard, type Contact, type ContactDraft, type SortKey } from './lib/contact'
import { downloadText } from './lib/download'
import { SAMPLE_CONTACTS } from './lib/samples'
import { useContacts } from './lib/useContacts'
import { ContactCard } from './components/ContactCard'
import { ContactForm } from './components/ContactForm'
import { Icon } from './components/Icon'
import { InstallButton } from './components/InstallButton'
import { Modal } from './components/Modal'
import { ThemeToggle } from './components/ThemeToggle'

interface Toast {
  id: number
  message: string
  undo?: () => void
}

const slug = (key: string) => (key === '#' ? 'other' : key.toLowerCase().replace(/[^a-z0-9]+/g, '-'))

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

export function App() {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('name')
  const [favouritesOnly, setFavouritesOnly] = useState(false)
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const deferredQuery = useDeferredValue(query)

  const say = useCallback((message: string, undo?: () => void) => {
    setToast({ id: Date.now(), message, ...(undo ? { undo } : {}) })
  }, [])

  const { contacts, state, add, update, toggleFavourite, remove, restore, importDrafts } = useContacts((count) =>
    say(`Imported ${count} contact${count === 1 ? '' : 's'} from the previous version of this app.`),
  )

  const visible = useMemo(
    () => filterContacts(contacts, { query: deferredQuery, sort, favouritesOnly }),
    [contacts, deferredQuery, sort, favouritesOnly],
  )
  const groups = useMemo(() => groupContacts(visible, sort), [visible, sort])
  const favouriteCount = useMemo(() => contacts.filter((c) => c.favourite).length, [contacts])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || editing) return
      if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key === 'n') {
        e.preventDefault()
        setEditing('new')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing])

  const save = async (draft: ContactDraft) => {
    if (editing && editing !== 'new') {
      const saved = await update(editing, draft)
      say(`Saved ${saved.name}.`)
    } else {
      const saved = await add(draft)
      say(`Added ${saved.name}.`)
    }
    setEditing(null)
  }

  const onDelete = async (contact: Contact) => {
    await remove(contact)
    say(`Deleted ${contact.name}.`, () => {
      void restore(contact).then(() => say(`Restored ${contact.name}.`))
    })
  }

  const onFavourite = async (contact: Contact) => {
    const saved = await toggleFavourite(contact)
    say(saved.favourite ? `${saved.name} added to favourites.` : `${saved.name} removed from favourites.`)
  }

  const onExport = () => {
    const stamp = new Date().toISOString().slice(0, 10)
    downloadText(`clientlist-${stamp}.vcf`, toVCard(contacts), 'text/vcard')
    say(`Exported ${contacts.length} contact${contacts.length === 1 ? '' : 's'} as vCard.`)
  }

  const onImportFile = async (file: File | undefined) => {
    if (!file) return
    const drafts = parseVCard(await file.text())
    if (drafts.length === 0) {
      say(`No contacts found in ${file.name}. Choose a .vcf (vCard) file.`)
      return
    }
    const [added, skipped] = await importDrafts(drafts)
    say(`Imported ${added} contact${added === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} already in your list` : ''}.`)
  }

  const onSamples = async () => {
    const [added] = await importDrafts(SAMPLE_CONTACTS)
    say(`Added ${added} example contacts.`)
  }

  const resultText =
    state !== 'ready'
      ? ''
      : query || favouritesOnly
        ? `${visible.length} of ${contacts.length} contact${contacts.length === 1 ? '' : 's'} shown`
        : `${contacts.length} contact${contacts.length === 1 ? '' : 's'}`

  return (
    <>
      <a className="skip-link" href="#contacts">
        Skip to contacts
      </a>
      <header className="topbar">
        <div className="topbar__inner">
          <a className="brand" href="/" aria-label="ClientList home">
            <img src="/favicon.svg" alt="" width="28" height="28" />
            <span>ClientList</span>
          </a>
          <div className="topbar__actions">
            <InstallButton />
            <ThemeToggle />
            <button type="button" className="btn btn--primary btn--small" onClick={() => setEditing('new')} aria-keyshortcuts="n">
              <Icon name="plus" size={18} /> <span>New<span className="hide-narrow"> contact</span></span>
            </button>
          </div>
        </div>
      </header>

      <main id="contacts" className="main" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title">Your contacts, on this device.</h1>
          <p>Private, offline and instant. Nothing leaves your browser unless you export it.</p>
        </section>

        <section className="toolbar" aria-label="Search and filter">
          <div className="search">
            <label htmlFor="search" className="visually-hidden">
              Search contacts
            </label>
            <Icon name="search" size={18} />
            <input
              ref={searchRef}
              id="search"
              type="search"
              placeholder="Search contacts"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-keyshortcuts="/"
              aria-describedby="result-count"
            />
            <kbd className="search__kbd" aria-hidden="true">/</kbd>
          </div>
          <div className="toolbar__row">
            <label className="select">
              <span className="select__label">Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                <option value="name">A–Z</option>
                <option value="recent">Recent</option>
              </select>
            </label>
            <button type="button" className="chip" aria-pressed={favouritesOnly} onClick={() => setFavouritesOnly((v) => !v)}>
              <Icon name="star" size={16} filled={favouritesOnly} /> Favourites
              <span className="chip__count">{favouriteCount}</span>
            </button>
            <span className="toolbar__spacer" />
            <span className="toolbar__data">
              <button type="button" className="btn btn--ghost btn--small" onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size={16} /> Import
              </button>
              <button type="button" className="btn btn--ghost btn--small" onClick={onExport} disabled={contacts.length === 0}>
                <Icon name="download" size={16} /> Export
              </button>
            </span>
            <input
              ref={fileRef}
              type="file"
              accept=".vcf,text/vcard,text/x-vcard"
              hidden
              data-testid="import-input"
              onChange={(e) => {
                void onImportFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>
          <p id="result-count" className="result-count" aria-live="polite">
            {resultText}
          </p>
        </section>

        {state === 'loading' && <p className="status">Loading contacts…</p>}
        {state === 'error' && (
          <p className="status status--error" role="alert">
            This browser blocked local storage, so contacts can’t be saved. Try a normal (non-private) window.
          </p>
        )}

        {state === 'ready' && contacts.length === 0 && (
          <section className="empty" aria-labelledby="empty-title">
            <div className="empty__art" aria-hidden="true">
              <span>A</span><span>G</span><span>K</span>
            </div>
            <h2 id="empty-title">No contacts yet</h2>
            <p>Add someone, import a vCard (.vcf) from your phone, or try ClientList with example contacts.</p>
            <div className="empty__actions">
              <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
                <Icon name="plus" size={18} /> Add a contact
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => void onSamples()}>
                <Icon name="sparkle" size={18} /> Load examples
              </button>
            </div>
          </section>
        )}

        {state === 'ready' && contacts.length > 0 && visible.length === 0 && (
          <section className="empty empty--small" aria-labelledby="nomatch-title">
            <h2 id="nomatch-title">No matches</h2>
            <p>
              Nothing matches {query ? <strong>“{query}”</strong> : 'these filters'}
              {favouritesOnly ? ' in favourites' : ''}.
            </p>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setQuery('')
                setFavouritesOnly(false)
                searchRef.current?.focus()
              }}
            >
              Clear search and filters
            </button>
          </section>
        )}

        {groups.map((group) => (
          <section className="group" key={group.key} aria-labelledby={`group-${slug(group.key)}`}>
            <h2 className="group__title" id={`group-${slug(group.key)}`}>
              {group.key}
              <span className="visually-hidden">, {group.contacts.length} contact{group.contacts.length === 1 ? '' : 's'}</span>
            </h2>
            <div className="grid">
              {group.contacts.map((contact) => (
                <ContactCard key={contact.id} contact={contact} onEdit={setEditing} onDelete={(c) => void onDelete(c)} onToggleFavourite={(c) => void onFavourite(c)} />
              ))}
            </div>
          </section>
        ))}
      </main>

      <footer className="footer">
        <p>
          Stored only in this browser · Works offline · <a href="https://github.com/leoelicos/clientlist">Source on GitHub</a>
        </p>
        <p className="footer__keys">
          Shortcuts: <kbd>/</kbd> search, <kbd>n</kbd> new contact
        </p>
      </footer>

      <output className="toast-region" aria-live="polite">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.message}</span>
            {toast.undo && (
              <button
                type="button"
                className="btn btn--small btn--inverse"
                autoFocus
                onClick={() => {
                  toast.undo?.()
                  setToast(null)
                }}
              >
                Undo
              </button>
            )}
            <button type="button" className="icon-btn icon-btn--inverse" aria-label="Dismiss message" onClick={() => setToast(null)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </output>

      <Modal open={editing !== null} onClose={() => setEditing(null)} label={editing === 'new' ? 'New contact' : 'Edit contact'}>
        <ContactForm
          key={editing === 'new' ? 'new' : (editing?.id ?? 'none')}
          contact={editing === 'new' ? null : editing}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      </Modal>
    </>
  )
}
