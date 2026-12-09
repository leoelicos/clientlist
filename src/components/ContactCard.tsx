import { hueFor, initials, telHref, type Contact } from '../lib/contact'
import { Icon } from './Icon'

interface Props {
  contact: Contact
  onEdit: (contact: Contact) => void
  onDelete: (contact: Contact) => void
  onToggleFavourite: (contact: Contact) => void
}

export function ContactCard({ contact, onEdit, onDelete, onToggleFavourite }: Props) {
  const headingId = `contact-${contact.id}`
  return (
    <article className="card" aria-labelledby={headingId} data-testid="contact-card">
      <div className="card__top">
        <span className="avatar" style={{ '--hue': hueFor(contact.name) } as React.CSSProperties} aria-hidden="true">
          {initials(contact.name)}
        </span>
        <h3 className="card__name" id={headingId}>
          {contact.name}
        </h3>
        <button
          type="button"
          className={`icon-btn star${contact.favourite ? ' star--on' : ''}`}
          aria-pressed={contact.favourite}
          aria-label={`Favourite ${contact.name}`}
          onClick={() => onToggleFavourite(contact)}
        >
          <Icon name="star" filled={contact.favourite} />
        </button>
      </div>

      <dl className="card__details">
        {contact.mobile && (
          <div className="detail">
            <dt><Icon name="phone" size={16} /><span className="visually-hidden">Mobile</span></dt>
            <dd><a href={telHref(contact.mobile)} aria-label={`Call ${contact.name}, mobile ${contact.mobile}`}>{contact.mobile}</a></dd>
          </div>
        )}
        {contact.home && (
          <div className="detail">
            <dt><Icon name="home" size={16} /><span className="visually-hidden">Home phone</span></dt>
            <dd><a href={telHref(contact.home)} aria-label={`Call ${contact.name}, home ${contact.home}`}>{contact.home}</a></dd>
          </div>
        )}
        {contact.email && (
          <div className="detail">
            <dt><Icon name="mail" size={16} /><span className="visually-hidden">Email</span></dt>
            <dd><a href={`mailto:${contact.email}`} aria-label={`Email ${contact.name} at ${contact.email}`}>{contact.email}</a></dd>
          </div>
        )}
        {contact.notes && (
          <div className="detail detail--notes">
            <dt><Icon name="note" size={16} /><span className="visually-hidden">Notes</span></dt>
            <dd>{contact.notes}</dd>
          </div>
        )}
        {!contact.mobile && !contact.home && !contact.email && !contact.notes && (
          <p className="card__empty">No details yet.</p>
        )}
      </dl>

      <div className="card__actions">
        <button type="button" className="btn btn--small" onClick={() => onEdit(contact)} aria-label={`Edit ${contact.name}`}>
          <Icon name="edit" size={16} /> Edit
        </button>
        <button type="button" className="btn btn--small btn--danger" onClick={() => onDelete(contact)} aria-label={`Delete ${contact.name}`}>
          <Icon name="trash" size={16} /> Delete
        </button>
      </div>
    </article>
  )
}
