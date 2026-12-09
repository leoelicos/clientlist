import type { ContactDraft } from './contact'

/** Example contacts offered on an empty list. All numbers use reserved fictional ranges. */
export const SAMPLE_CONTACTS: readonly ContactDraft[] = [
  { name: 'Ada Lovelace', mobile: '+61 491 570 156', home: '', email: 'ada@example.com', notes: 'Analytical Engine notes — ask about Bernoulli numbers.', favourite: true },
  { name: 'Grace Hopper', mobile: '+61 491 570 157', home: '(02) 5550 1234', email: 'grace@example.org', notes: 'Bring a nanosecond of wire.', favourite: false },
  { name: 'Alan Turing', mobile: '+61 491 570 158', home: '', email: 'alan@example.net', notes: '', favourite: false },
  { name: 'Katherine Johnson', mobile: '+61 491 570 159', home: '(03) 5550 9876', email: 'katherine@example.com', notes: 'Orbital mechanics, double-checks everything.', favourite: true },
  { name: 'Linus Torvalds', mobile: '', home: '(07) 5550 4321', email: 'linus@example.org', notes: '', favourite: false },
  { name: 'Margaret Hamilton', mobile: '+61 491 570 160', home: '', email: 'margaret@example.net', notes: 'Apollo guidance software.', favourite: false },
]
