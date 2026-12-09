/** Pure contact model: validation, search, sorting, grouping and vCard I/O. */

export interface Contact {
  id: string
  name: string
  mobile: string
  home: string
  email: string
  notes: string
  favourite: boolean
  createdAt: number
  updatedAt: number
}

export type ContactDraft = Pick<Contact, 'name' | 'mobile' | 'home' | 'email' | 'notes' | 'favourite'>

export type FieldErrors = Partial<Record<'name' | 'mobile' | 'home' | 'email' | 'notes', string>>

export type SortKey = 'name' | 'recent'

export const LIMITS = { name: 80, phone: 32, email: 254, notes: 500 } as const

export const emptyDraft = (): ContactDraft => ({
  name: '',
  mobile: '',
  home: '',
  email: '',
  notes: '',
  favourite: false,
})

const collapse = (value: string): string => value.replace(/\s+/g, ' ').trim()

export function normaliseDraft(draft: ContactDraft): ContactDraft {
  return {
    name: collapse(draft.name),
    mobile: collapse(draft.mobile),
    home: collapse(draft.home),
    email: draft.email.trim().toLowerCase(),
    notes: draft.notes.trim(),
    favourite: draft.favourite,
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_CHARS = /^\+?[\d\s().-]+$/

export const digitsOf = (phone: string): string => phone.replace(/\D/g, '')

function phoneError(value: string, label: string): string | undefined {
  if (!value) return undefined
  if (value.length > LIMITS.phone) return `${label} must be ${LIMITS.phone} characters or fewer.`
  if (!PHONE_CHARS.test(value)) return `${label} can only use digits, spaces, +, -, ( and ).`
  const digits = digitsOf(value).length
  if (digits < 3 || digits > 15) return `${label} needs between 3 and 15 digits.`
  return undefined
}

/** Returns field errors for a draft; an empty object means it is valid. */
export function validateDraft(input: ContactDraft): FieldErrors {
  const draft = normaliseDraft(input)
  const errors: FieldErrors = {}
  if (!draft.name) errors.name = 'Enter a name.'
  else if (draft.name.length > LIMITS.name) errors.name = `Name must be ${LIMITS.name} characters or fewer.`
  const mobile = phoneError(draft.mobile, 'Mobile')
  if (mobile) errors.mobile = mobile
  const home = phoneError(draft.home, 'Home phone')
  if (home) errors.home = home
  if (draft.email) {
    if (draft.email.length > LIMITS.email) errors.email = 'Email is too long.'
    else if (!EMAIL.test(draft.email)) errors.email = 'Enter an email like name@example.com.'
  }
  if (draft.notes.length > LIMITS.notes) errors.notes = `Notes must be ${LIMITS.notes} characters or fewer.`
  return errors
}

export const isValid = (errors: FieldErrors): boolean => Object.keys(errors).length === 0

export function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function createContact(draft: ContactDraft, now = Date.now(), id = createId()): Contact {
  return { id, ...normaliseDraft(draft), createdAt: now, updatedAt: now }
}

export function updateContact(contact: Contact, draft: ContactDraft, now = Date.now()): Contact {
  return { ...contact, ...normaliseDraft(draft), updatedAt: now }
}

export function initials(name: string): string {
  const parts = collapse(name).split(' ').filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/** Stable hue (0-359) from a name so avatars keep their colour. */
export function hueFor(name: string): number {
  let hash = 0
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  return hash % 360
}

const fold = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Matches every whitespace-separated term against name, email, notes, or phone digits. */
export function matches(contact: Contact, query: string): boolean {
  const terms = fold(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  const haystack = fold([contact.name, contact.email, contact.notes].join(' '))
  const phones = [digitsOf(contact.mobile), digitsOf(contact.home)]
  return terms.every((term) => {
    if (haystack.includes(term)) return true
    const digits = digitsOf(term)
    return digits.length >= 2 && digits.length === term.replace(/[\s()+.-]/g, '').length && phones.some((p) => p.includes(digits))
  })
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

export function sortContacts(list: readonly Contact[], key: SortKey): Contact[] {
  const copy = [...list]
  if (key === 'recent') return copy.sort((a, b) => b.updatedAt - a.updatedAt || collator.compare(a.name, b.name))
  return copy.sort((a, b) => collator.compare(a.name, b.name) || a.createdAt - b.createdAt)
}

export interface FilterOptions {
  query: string
  sort: SortKey
  favouritesOnly: boolean
}

export function filterContacts(list: readonly Contact[], options: FilterOptions): Contact[] {
  const filtered = list.filter((c) => (!options.favouritesOnly || c.favourite) && matches(c, options.query))
  return sortContacts(filtered, options.sort)
}

export function groupKey(name: string): string {
  const letter = fold(name.trim()).charAt(0).toUpperCase()
  return /[A-Z]/.test(letter) ? letter : '#'
}

export interface Group {
  key: string
  contacts: Contact[]
}

/** Groups an already-sorted list. Favourites come first under "★" when sorting by name. */
export function groupContacts(sorted: readonly Contact[], key: SortKey): Group[] {
  if (key === 'recent') return sorted.length ? [{ key: 'Recently updated', contacts: [...sorted] }] : []
  const groups: Group[] = []
  const favourites = sorted.filter((c) => c.favourite)
  if (favourites.length) groups.push({ key: 'Favourites', contacts: favourites })
  for (const contact of sorted) {
    if (contact.favourite) continue
    const k = groupKey(contact.name)
    const last = groups[groups.length - 1]
    if (last && last.key === k) last.contacts.push(contact)
    else groups.push({ key: k, contacts: [contact] })
  }
  return groups
}

/** tel: href that keeps a leading + and digits only. */
export function telHref(phone: string): string {
  const trimmed = phone.trim()
  return `tel:${trimmed.startsWith('+') ? '+' : ''}${digitsOf(trimmed)}`
}

// ---------- vCard 3.0 ----------

const escapeV = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')

const unescapeV = (value: string): string =>
  value.replace(/\\([\\,;nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c))

export function toVCard(contacts: readonly Contact[]): string {
  return contacts
    .map((c) => {
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${escapeV(c.name)}`, `N:${escapeV(c.name)};;;;`]
      if (c.mobile) lines.push(`TEL;TYPE=CELL:${escapeV(c.mobile)}`)
      if (c.home) lines.push(`TEL;TYPE=HOME:${escapeV(c.home)}`)
      if (c.email) lines.push(`EMAIL;TYPE=INTERNET:${escapeV(c.email)}`)
      if (c.notes) lines.push(`NOTE:${escapeV(c.notes)}`)
      if (c.favourite) lines.push('CATEGORIES:Favourites')
      lines.push('END:VCARD')
      return lines.join('\r\n')
    })
    .join('\r\n')
    .concat(contacts.length ? '\r\n' : '')
}

/** Parses vCard 2.1/3.0/4.0 text into drafts. Unknown properties are ignored. */
export function parseVCard(text: string): ContactDraft[] {
  // Unfold continuation lines (RFC 6350 §3.2).
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const drafts: ContactDraft[] = []
  let current: ContactDraft | null = null
  let structuredName = ''
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const head = line.slice(0, colon)
    const value = unescapeV(line.slice(colon + 1))
    const [propRaw = '', ...params] = head.split(';')
    const prop = propRaw.replace(/^item\d+\./i, '').toUpperCase()
    const paramText = params.join(';').toUpperCase()
    if (prop === 'BEGIN' && value.toUpperCase() === 'VCARD') {
      current = emptyDraft()
      structuredName = ''
      continue
    }
    if (!current) continue
    if (prop === 'END') {
      if (!current.name && structuredName) current.name = structuredName
      if (current.name || current.mobile || current.home || current.email) {
        if (!current.name) current.name = current.email || current.mobile || current.home
        drafts.push(normaliseDraft(current))
      }
      current = null
      continue
    }
    switch (prop) {
      case 'FN':
        current.name = value
        break
      case 'N': {
        const [family = '', given = ''] = value.split(';')
        structuredName = [given, family].filter(Boolean).join(' ')
        break
      }
      case 'TEL': {
        const isHome = paramText.includes('HOME')
        if (isHome && !current.home) current.home = value.replace(/^tel:/i, '')
        else if (!current.mobile) current.mobile = value.replace(/^tel:/i, '')
        else if (!current.home) current.home = value.replace(/^tel:/i, '')
        break
      }
      case 'EMAIL':
        if (!current.email) current.email = value
        break
      case 'NOTE':
        current.notes = value
        break
      case 'CATEGORIES':
        if (/favou?rite|starred/i.test(value)) current.favourite = true
        break
      default:
        break
    }
  }
  return drafts
}

/** Key used to avoid importing the same person twice. */
export const dedupeKey = (c: Pick<Contact, 'name' | 'email' | 'mobile'>): string =>
  [fold(collapse(c.name)), c.email.trim().toLowerCase(), digitsOf(c.mobile)].join('|')
