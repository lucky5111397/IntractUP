import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MarkdownContent } from '@/components/markdown-content'
import { getEntries, getEntry } from '@/lib/content'

const collections = ['initiatives', 'opportunities', 'events'] as const
type ContentCollection = (typeof collections)[number]

export async function generateStaticParams() {
  const groups = await Promise.all(collections.map(async (collection) => {
    const entries = await getEntries(collection)
    return entries.filter((entry) => entry.data.status === 'published').map((entry) => ({ collection, slug: entry.slug }))
  }))
  return groups.flat()
}

export async function generateMetadata({ params }: { params: Promise<{ collection: string; slug: string }> }): Promise<Metadata> {
  const { collection: requestedCollection, slug } = await params
  if (!collections.includes(requestedCollection as ContentCollection)) return {}
  const entry = await getEntry(requestedCollection as ContentCollection, slug)
  if (!entry || entry.data.status !== 'published') return {}
  return { title: entry.data.title, description: entry.data.description }
}

export default async function DirectoryDetailPage({ params }: { params: Promise<{ collection: string; slug: string }> }) {
  const { collection: requestedCollection, slug } = await params
  if (!collections.includes(requestedCollection as ContentCollection)) notFound()

  const collection = requestedCollection as ContentCollection
  const entry = await getEntry(collection, slug)
  if (!entry || entry.data.status !== 'published') notFound()

  const typeLabel = collection === 'events' ? 'EVENT FORMAT' : collection === 'opportunities' ? 'OPPORTUNITY' : 'INITIATIVE'
  const metadata = [
    entry.data.eventDate && ['Date', entry.data.eventDate],
    entry.data.location && ['Location', entry.data.location],
    entry.data.mode && ['Mode', entry.data.mode.replace('-', ' ')],
    entry.data.eligibility && ['Eligibility', entry.data.eligibility],
  ].filter((item): item is [string, string] => Boolean(item))

  return <main className="content-page">
    <section className="content-hero detail-hero">
      <p className="eyebrow"><span className="status-dot" />{entry.data.eyebrow ?? typeLabel}</p>
      <h1>{entry.data.title}</h1>
      <p className="content-description">{entry.data.description}</p>
      <span className="content-hero-mark" aria-hidden="true">iu<span>↗</span></span>
    </section>
    <div className="detail-layout">
      <article className="cms-body"><MarkdownContent markdown={entry.body} /></article>
      <aside className="detail-aside" aria-label="Program details">
        <span className="eyebrow">{typeLabel}</span>
        {metadata.length > 0 && <dl className="detail-metadata">{metadata.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
        {entry.data.availabilityNote && <p className="availability-note">{entry.data.availabilityNote}</p>}
        {entry.data.href && <a className="button button-primary" href={entry.data.href} target="_blank" rel="noopener noreferrer">{entry.data.actionLabel ?? 'Open official link'} <span aria-hidden="true">↗</span></a>}
        {entry.data.internalPath && <Link className="button button-dark" href={entry.data.internalPath}>{entry.data.actionLabel ?? 'Open tool'} <span aria-hidden="true">↗</span></Link>}
        {entry.data.sourceUrl && <a className="detail-source" href={entry.data.sourceUrl} target="_blank" rel="noopener noreferrer">Source on InteractUp <span aria-hidden="true">↗</span></a>}
        <Link className="detail-back" href={`/${collection}`}>← Back to {collection}</Link>
      </aside>
    </div>
  </main>
}
