'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

type DirectoryItem = {
  slug: string
  title: string
  description: string
  category?: string
  tags?: string[]
  body: string
  href?: string
  actionLabel?: string
  eventDate?: string
  location?: string
  mode?: 'online' | 'in-person' | 'hybrid'
  eligibility?: string
  availabilityNote?: string
}

export function DirectoryExplorer({ items, kind }: { items: DirectoryItem[]; kind: string }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [location, setLocation] = useState('All')
  const [mode, setMode] = useState('All')
  const categories = useMemo(() => ['All', ...Array.from(new Set(items.map((item) => item.category).filter((value): value is string => Boolean(value))))], [items])
  const locations = useMemo(() => Array.from(new Set(items.map((item) => item.location).filter((value): value is string => Boolean(value)))), [items])
  const modes = useMemo(() => Array.from(new Set(items.map((item) => item.mode).filter((value): value is 'online' | 'in-person' | 'hybrid' => Boolean(value)))), [items])
  const filtered = items.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category
    const matchesLocation = location === 'All' || item.location === location
    const matchesMode = mode === 'All' || item.mode === mode
    const searchable = `${item.title} ${item.description} ${item.tags?.join(' ') ?? ''} ${item.eligibility ?? ''} ${item.location ?? ''} ${item.mode ?? ''}`.toLowerCase()
    return matchesCategory && matchesLocation && matchesMode && searchable.includes(query.trim().toLowerCase())
  })
  const collectionPath = kind.toLowerCase()

  function resetFilters() {
    setQuery('')
    setCategory('All')
    setLocation('All')
    setMode('All')
  }

  return <section className="directory-explorer" aria-label={`${kind} directory`}>
    <div className="directory-toolbar">
      <label className="search-field"><span aria-hidden="true">⌕</span><span className="sr-only">Search {kind.toLowerCase()}</span><input type="search" placeholder={`Search ${kind.toLowerCase()}`} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="filter-list" aria-label="Filter by category">{categories.map((value) => <button key={value} className={category === value ? 'filter-chip is-active' : 'filter-chip'} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>)}</div>
      {(locations.length > 0 || modes.length > 0) && <div className="directory-selects">
        {locations.length > 0 && <label>Location<select aria-label="Filter by location" value={location} onChange={(event) => setLocation(event.target.value)}><option value="All">All locations</option>{locations.map((value) => <option key={value}>{value}</option>)}</select></label>}
        {modes.length > 0 && <label>Mode<select aria-label="Filter by mode" value={mode} onChange={(event) => setMode(event.target.value)}><option value="All">All modes</option>{modes.map((value) => <option key={value} value={value}>{value.replace('-', ' ')}</option>)}</select></label>}
      </div>}
    </div>
    <div className="directory-grid" aria-live="polite">
      {filtered.map((item, index) => <article className={`directory-card directory-card-${index % 3}`} key={item.slug}>
        <div className="card-topline"><span className="eyebrow">{item.category ?? kind}</span><span className="directory-index">{String(index + 1).padStart(2, '0')}</span></div>
        <div><h2><Link href={`/${collectionPath}/${item.slug}`}>{item.title}</Link></h2><p>{item.description}</p><div className="directory-tags">{item.tags?.map((tag) => <span key={tag}>{tag}</span>)}</div>
          {(item.location || item.mode || item.eventDate || item.eligibility) && <dl className="directory-metadata">
            {item.eventDate && <div><dt>Date</dt><dd>{item.eventDate}</dd></div>}
            {item.location && <div><dt>Location</dt><dd>{item.location}</dd></div>}
            {item.mode && <div><dt>Mode</dt><dd>{item.mode.replace('-', ' ')}</dd></div>}
            {item.eligibility && <div><dt>Eligibility</dt><dd>{item.eligibility}</dd></div>}
          </dl>}
        </div>
        <details><summary>Details & availability <span aria-hidden="true">＋</span></summary><p>{item.body}</p>{item.availabilityNote && <p className="availability-note">{item.availabilityNote}</p>}</details>
        <div className="directory-actions">
          <Link className="directory-detail-link" href={`/${collectionPath}/${item.slug}`}>View full details <span aria-hidden="true">↗</span></Link>
          {item.href && <a className="directory-apply-link" href={item.href} target="_blank" rel="noopener noreferrer">{item.actionLabel ?? 'Open official link'} <span aria-hidden="true">↗</span></a>}
        </div>
      </article>)}
      {filtered.length === 0 && <div className="empty-state"><span className="eyebrow">NOTHING IN THIS FILTER</span><p>Try another search or clear your filters.</p><button className="text-link" onClick={resetFilters}>Reset search <span aria-hidden="true">↗</span></button></div>}
    </div>
    {kind === 'Events' && <p className="directory-note">Items are listed formats or gallery references unless a date is shown. Dates, venues, and registration status are not inferred; confirm current details using official channels.</p>}
  </section>
}
