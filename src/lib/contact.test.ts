import { describe, expect, it } from 'vitest'
import {
  createContact,
  dedupeKey,
  emptyDraft,
  filterContacts,
  groupContacts,
  groupKey,
  hueFor,
  initials,
  isValid,
  matches,
  normaliseDraft,
  parseVCard,
  sortContacts,
  telHref,
  toVCard,
  updateContact,
  validateDraft,
  type ContactDraft,
} from './contact'

const draft = (over: Partial<ContactDraft> = {}): ContactDraft => ({ ...emptyDraft(), name: 'Ada Lovelace', ...over })

describe('normaliseDraft', () => {
  it('collapses whitespace and lowercases email', () => {
    expect(normaliseDraft(draft({ name: '  Ada   Lovelace ', email: ' ADA@Example.COM ', mobile: ' 0400  000 000 ' }))).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      mobile: '0400 000 000',
    })
  })
})

describe('validateDraft', () => {
  it('accepts a name-only contact', () => {
    expect(isValid(validateDraft(draft()))).toBe(true)
  })
  it('requires a name', () => {
    expect(validateDraft(draft({ name: '   ' }))).toEqual({ name: 'Enter a name.' })
  })
  it('limits name length', () => {
    expect(validateDraft(draft({ name: 'x'.repeat(81) })).name).toMatch(/80 characters/)
  })
  it.each(['0400 000 000', '+61 (2) 5550-1234', '000', '+1 555.123.4567'])('accepts phone %s', (mobile) => {
    expect(validateDraft(draft({ mobile }))).toEqual({})
  })
  it.each([
    ['abc', /digits, spaces/],
    ['12', /between 3 and 15/],
    ['1234567890123456', /between 3 and 15/],
    ['1'.repeat(33), /32 characters/],
  ])('rejects phone %s', (home, message) => {
    expect(validateDraft(draft({ home })).home).toMatch(message)
  })
  it('validates email', () => {
    expect(validateDraft(draft({ email: 'nope' })).email).toMatch(/name@example.com/)
    expect(validateDraft(draft({ email: `${'a'.repeat(250)}@x.io` })).email).toMatch(/too long/)
    expect(validateDraft(draft({ email: 'a@b.co' }))).toEqual({})
  })
  it('limits notes', () => {
    expect(validateDraft(draft({ notes: 'n'.repeat(501) })).notes).toMatch(/500/)
  })
})

describe('create and update', () => {
  it('creates with timestamps and id', () => {
    const c = createContact(draft({ email: 'A@B.CO' }), 100, 'id-1')
    expect(c).toMatchObject({ id: 'id-1', email: 'a@b.co', createdAt: 100, updatedAt: 100 })
  })
  it('creates a unique id by default', () => {
    expect(createContact(draft()).id).not.toBe(createContact(draft()).id)
  })
  it('updates fields and updatedAt but keeps createdAt', () => {
    const c = createContact(draft(), 100, 'x')
    const u = updateContact(c, draft({ name: 'Ada King' }), 200)
    expect(u).toMatchObject({ id: 'x', name: 'Ada King', createdAt: 100, updatedAt: 200 })
  })
})

describe('display helpers', () => {
  it('builds initials', () => {
    expect(initials('ada lovelace')).toBe('AL')
    expect(initials('Cher')).toBe('C')
    expect(initials('Mary Ann  Evans')).toBe('ME')
    expect(initials('  ')).toBe('?')
  })
  it('gives a stable hue', () => {
    expect(hueFor('Ada')).toBe(hueFor('Ada'))
    expect(hueFor('Ada')).toBeGreaterThanOrEqual(0)
    expect(hueFor('Ada')).toBeLessThan(360)
  })
  it('builds tel links', () => {
    expect(telHref('+61 (2) 5550-1234')).toBe('tel:+61255501234')
    expect(telHref('0400 000 000')).toBe('tel:0400000000')
  })
  it('groups by first letter, folding accents', () => {
    expect(groupKey('émile')).toBe('E')
    expect(groupKey('42 Club')).toBe('#')
  })
})

describe('search, sort and group', () => {
  const ada = createContact(draft({ mobile: '+61 491 570 156', email: 'ada@example.com', favourite: true }), 1, 'a')
  const grace = createContact(draft({ name: 'Grace Hopper', home: '(02) 5550 1234', notes: 'COBOL pioneer' }), 3, 'g')
  const zoe = createContact(draft({ name: 'Zoë Saldaña' }), 2, 'z')
  const all = [grace, zoe, ada]

  it('matches name, email, notes, accents and phone digits', () => {
    expect(matches(ada, 'lovelace')).toBe(true)
    expect(matches(ada, 'example.com')).toBe(true)
    expect(matches(grace, 'cobol')).toBe(true)
    expect(matches(zoe, 'zoe saldana')).toBe(true)
    expect(matches(ada, '570 156')).toBe(true)
    expect(matches(grace, '5550-1234')).toBe(true)
    expect(matches(grace, 'lovelace')).toBe(false)
    expect(matches(ada, '')).toBe(true)
  })
  it('sorts by name and by recent', () => {
    expect(sortContacts(all, 'name').map((c) => c.id)).toEqual(['a', 'g', 'z'])
    expect(sortContacts(all, 'recent').map((c) => c.id)).toEqual(['g', 'z', 'a'])
  })
  it('filters favourites', () => {
    expect(filterContacts(all, { query: '', sort: 'name', favouritesOnly: true }).map((c) => c.id)).toEqual(['a'])
  })
  it('groups favourites first then letters', () => {
    const groups = groupContacts(sortContacts(all, 'name'), 'name')
    expect(groups.map((g) => g.key)).toEqual(['Favourites', 'G', 'Z'])
  })
  it('uses one group when sorting by recent', () => {
    expect(groupContacts(sortContacts(all, 'recent'), 'recent')).toHaveLength(1)
    expect(groupContacts([], 'recent')).toEqual([])
  })
})

describe('vCard', () => {
  it('round-trips contacts including escaped characters', () => {
    const c = createContact(draft({ name: 'Ada, Countess; of Lovelace', mobile: '+61 491 570 156', home: '02 5550 1234', email: 'ada@example.com', notes: 'line 1\nline 2', favourite: true }), 1)
    const text = toVCard([c])
    expect(text).toContain('BEGIN:VCARD')
    expect(text).toContain('FN:Ada\\, Countess\\; of Lovelace')
    const [back] = parseVCard(text)
    expect(back).toEqual({ name: c.name, mobile: c.mobile, home: c.home, email: c.email, notes: c.notes, favourite: true })
  })
  it('returns empty string for no contacts', () => {
    expect(toVCard([])).toBe('')
  })
  it('parses folded lines, N fallback, item prefixes and vCard 4 tel URIs', () => {
    const text = [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'N:Hopper;Grace;;;',
      'item1.TEL;VALUE=uri;TYPE=cell:tel:+1-555-0100',
      'TEL;TYPE=home,voice:+1 555 0101',
      'EMAIL:grace@exa',
      ' mple.org',
      'END:VCARD',
      'BEGIN:VCARD',
      'END:VCARD',
      'garbage',
      'BEGIN:VCARD',
      'EMAIL:only@example.com',
      'END:VCARD',
    ].join('\r\n')
    expect(parseVCard(text)).toEqual([
      { name: 'Grace Hopper', mobile: '+1-555-0100', home: '+1 555 0101', email: 'grace@example.org', notes: '', favourite: false },
      { name: 'only@example.com', mobile: '', home: '', email: 'only@example.com', notes: '', favourite: false },
    ])
  })
  it('puts extra phones into home when mobile is taken', () => {
    const [c] = parseVCard('BEGIN:VCARD\nFN:A\nTEL:1111\nTEL:2222\nTEL:3333\nEND:VCARD')
    expect(c).toMatchObject({ mobile: '1111', home: '2222' })
  })
})

describe('dedupeKey', () => {
  it('ignores case, accents and phone formatting', () => {
    expect(dedupeKey({ name: 'Zoë  Saldaña', email: 'Z@X.IO', mobile: '0400 000 000' })).toBe(
      dedupeKey({ name: 'zoe saldana', email: 'z@x.io', mobile: '0400000000' }),
    )
  })
})
