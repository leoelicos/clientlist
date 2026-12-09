import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { LIMITS, emptyDraft, isValid, validateDraft, type Contact, type ContactDraft, type FieldErrors } from '../lib/contact'
import { Icon } from './Icon'

type Field = 'name' | 'mobile' | 'home' | 'email' | 'notes'

const FIELDS: ReadonlyArray<{
  key: Field
  label: string
  type: string
  autoComplete: string
  inputMode?: 'tel' | 'email'
  hint?: string
  max: number
}> = [
  { key: 'name', label: 'Name', type: 'text', autoComplete: 'name', max: LIMITS.name },
  { key: 'mobile', label: 'Mobile', type: 'tel', autoComplete: 'tel', inputMode: 'tel', hint: 'Optional. Include + and country code for international numbers.', max: LIMITS.phone },
  { key: 'home', label: 'Home phone', type: 'tel', autoComplete: 'tel', inputMode: 'tel', hint: 'Optional.', max: LIMITS.phone },
  { key: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email', hint: 'Optional.', max: LIMITS.email },
]

interface Props {
  contact: Contact | null
  onSave: (draft: ContactDraft) => Promise<void>
  onCancel: () => void
}

export function ContactForm({ contact, onSave, onCancel }: Props) {
  const id = useId()
  const [draft, setDraft] = useState<ContactDraft>(() =>
    contact
      ? { name: contact.name, mobile: contact.mobile, home: contact.home, email: contact.email, notes: contact.notes, favourite: contact.favourite }
      : emptyDraft(),
  )
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)

  // Errors are derived from the draft once the user has tried to submit, so they can never go stale.
  const errors: FieldErrors = useMemo(() => (submitted ? validateDraft(draft) : {}), [draft, submitted])

  const set = (key: keyof ContactDraft, value: string | boolean) => setDraft((prev) => ({ ...prev, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateDraft(draft)
    setSubmitted(true)
    if (!isValid(found)) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setSaving(true)
    try {
      await onSave(draft)
    } finally {
      setSaving(false)
    }
  }

  const errorList = Object.entries(errors) as Array<[Field, string]>
  const describedBy = (key: Field, hint?: string) =>
    [hint ? `${id}-${key}-hint` : '', errors[key] ? `${id}-${key}-error` : ''].filter(Boolean).join(' ') || undefined

  return (
    <form className="form" noValidate onSubmit={submit} aria-labelledby={`${id}-title`}>
      <header className="form__head">
        <h2 id={`${id}-title`}>{contact ? 'Edit contact' : 'New contact'}</h2>
        <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">
          <Icon name="close" />
        </button>
      </header>

      {errorList.length > 0 && (
        <div ref={summaryRef} className="error-summary" role="alert" tabIndex={-1} aria-labelledby={`${id}-summary`}>
          <h3 id={`${id}-summary`}>
            {errorList.length === 1 ? 'There is 1 problem' : `There are ${errorList.length} problems`}
          </h3>
          <ul>
            {errorList.map(([key, message]) => (
              <li key={key}>
                <a href={`#${id}-${key}`} onClick={(e) => { e.preventDefault(); document.getElementById(`${id}-${key}`)?.focus() }}>
                  {message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="form__body">
        {FIELDS.map((f) => (
          <div className="field" key={f.key}>
            <label htmlFor={`${id}-${f.key}`}>
              {f.label}
              {f.key === 'name' && <span className="req"> (required)</span>}
            </label>
            {f.hint && <p className="field__hint" id={`${id}-${f.key}-hint`}>{f.hint}</p>}
            {errors[f.key] && (
              <p className="field__error" id={`${id}-${f.key}-error`}>
                <span className="visually-hidden">Error: </span>
                {errors[f.key]}
              </p>
            )}
            <input
              id={`${id}-${f.key}`}
              name={f.key}
              type={f.type}
              autoComplete={f.autoComplete}
              inputMode={f.inputMode}
              maxLength={f.max + 20}
              value={draft[f.key]}
              required={f.key === 'name'}
              aria-required={f.key === 'name' ? true : undefined}
              aria-invalid={errors[f.key] ? true : undefined}
              aria-describedby={describedBy(f.key, f.hint)}
              onChange={(e) => set(f.key, e.target.value)}
              spellCheck={f.key === 'name' ? false : undefined}
              data-autofocus={f.key === 'name' ? true : undefined}
            />
          </div>
        ))}
        <div className="field">
          <label htmlFor={`${id}-notes`}>Notes</label>
          <p className="field__hint" id={`${id}-notes-hint`}>Optional. Up to {LIMITS.notes} characters.</p>
          {errors.notes && (
            <p className="field__error" id={`${id}-notes-error`}>
              <span className="visually-hidden">Error: </span>
              {errors.notes}
            </p>
          )}
          <textarea
            id={`${id}-notes`}
            name="notes"
            rows={3}
            value={draft.notes}
            aria-invalid={errors.notes ? true : undefined}
            aria-describedby={describedBy('notes', 'hint')}
            onChange={(e) => set('notes', e.target.value)}
          />
        </div>
        <div className="check">
          <input id={`${id}-fav`} type="checkbox" checked={draft.favourite} onChange={(e) => set('favourite', e.target.checked)} />
          <label htmlFor={`${id}-fav`}>Favourite</label>
        </div>
      </div>

      <footer className="form__foot">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {contact ? 'Save changes' : 'Add contact'}
        </button>
      </footer>
    </form>
  )
}
