'use client'

import { useMemo, useState } from 'react'

const contactReasons = [
  { value: 'community', label: 'Joining the community' },
  { value: 'program', label: 'Programs and participation' },
  { value: 'campus', label: 'Campus or education collaboration' },
  { value: 'partnership', label: 'Organization partnership' },
  { value: 'other', label: 'Something else' },
]

const officialLinks = {
  whatsapp: 'https://wa.me/918383848516',
  community: 'https://chat.whatsapp.com/HrgxdxPQEn9DAlp4PFH6d0',
  application: 'https://forms.gle/EJ5njy2RpcLyCZdo7',
}

export function ContactFlow() {
  const [reason, setReason] = useState(contactReasons[0].value)
  const [message, setMessage] = useState('')
  const selectedReason = contactReasons.find((item) => item.value === reason)?.label ?? 'Something else'
  const whatsappHref = useMemo(() => {
    const body = message.trim() || `Hi InteractUp, I’d like to ask about ${selectedReason.toLowerCase()}. Please share the current details.`
    return `${officialLinks.whatsapp}?text=${encodeURIComponent(body)}`
  }, [message, selectedReason])

  return <section className="contact-flow" aria-labelledby="contact-flow-title">
    <div className="contact-compose">
      <p className="eyebrow">A DIRECT, HUMAN HANDOFF</p>
      <h2 id="contact-flow-title">What would you<br />like to talk about?</h2>
      <p className="contact-intro">Choose a topic and, if you want, add a short note. We’ll open the WhatsApp contact linked from InteractUp’s official website.</p>
      <label className="contact-field">
        <span>01 / YOUR TOPIC</span>
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          {contactReasons.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className="contact-field">
        <span>02 / OPTIONAL NOTE</span>
        <textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500} rows={4} placeholder="Add context for your message (up to 500 characters)" />
        <small>{message.length}/500 · Keep personal or sensitive details out of your message.</small>
      </label>
      <a className="button button-dark contact-submit" href={whatsappHref} target="_blank" rel="noopener noreferrer">
        Continue to WhatsApp <span aria-hidden="true">↗</span>
      </a>
      <p className="contact-consent">This opens WhatsApp with your message prefilled. Nothing is sent from this site; review it and press Send in WhatsApp when you’re ready. Your message isn’t stored here.</p>
    </div>
    <aside className="contact-paths" aria-label="Other official InteractUp links">
      <span className="eyebrow">OTHER OFFICIAL PATHS</span>
      <a href={officialLinks.community} target="_blank" rel="noopener noreferrer">
        <span className="contact-path-index">01</span><span><strong>Join the community</strong><small>Official WhatsApp group invite</small></span><span aria-hidden="true">↗</span>
      </a>
      <a href={officialLinks.application} target="_blank" rel="noopener noreferrer">
        <span className="contact-path-index">02</span><span><strong>Apply or register</strong><small>Official application form</small></span><span aria-hidden="true">↗</span>
      </a>
      <p className="contact-source">Destinations checked against the links published on <a href="https://www.interactup.in/" target="_blank" rel="noopener noreferrer">interactup.in</a>. External services have their own privacy practices.</p>
    </aside>
  </section>
}
