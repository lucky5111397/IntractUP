import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MarkdownContent } from '@/components/markdown-content'
import { CohortPlanner } from '@/components/cohort-planner'
import { CommunityTools } from '@/components/community-tools'
import { ContactFlow } from '@/components/contact-flow'
import { DirectoryExplorer } from '@/components/directory-explorer'
import { getEntries, getEntry } from '@/lib/content'

export async function generateStaticParams() {
  const pages = await getEntries('pages')
  return pages.filter((page) => page.data.status === 'published').map((page) => ({ collection: page.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }): Promise<Metadata> {
  const { collection } = await params
  const page = await getEntry('pages', collection)
  if (!page || page.data.status !== 'published') return {}
  return { title: page.data.title, description: page.data.description }
}

export default async function ContentPage({ params }: { params: Promise<{ collection: string }> }) {
  const { collection: pageSlug } = await params
  const page = await getEntry('pages', pageSlug)
  if (!page || page.data.status !== 'published') notFound()

  const listingCollection = pageSlug === 'initiatives' || pageSlug === 'opportunities' || pageSlug === 'events' ? pageSlug : null
  const listing = listingCollection ? await getEntries(listingCollection) : []
  const items = listing.filter((item) => item.data.status === 'published').map((item) => ({
    slug: item.slug,
    title: item.data.title,
    description: item.data.description,
    category: item.data.category,
    tags: item.data.tags,
    body: item.body,
    href: item.data.href,
    internalPath: item.data.internalPath,
    actionLabel: item.data.actionLabel,
    eventDate: item.data.eventDate,
    location: item.data.location,
    mode: item.data.mode,
    eligibility: item.data.eligibility,
    availabilityNote: item.data.availabilityNote,
  }))

  return <main className="content-page">
    <section className="content-hero">
      <p className="eyebrow"><span className="status-dot" />{page.data.eyebrow ?? page.data.category ?? 'INTERACTUP'}</p>
      <h1>{page.data.title}</h1>
      <p className="content-description">{page.data.description}</p>
      <span className="content-hero-mark" aria-hidden="true">iu<span>↗</span></span>
    </section>
    <article className="cms-body"><MarkdownContent markdown={page.body} /></article>
    {pageSlug === 'contact' && <ContactFlow />}
    {pageSlug === 'community' && <CommunityTools />}
    {pageSlug === 'colleges' && <CohortPlanner />}
    {listingCollection && <DirectoryExplorer items={items} kind={listingCollection[0].toUpperCase() + listingCollection.slice(1)} />}
    <div className="content-back"><span>KEEP EXPLORING</span><Link href="/initiatives">Find your next step <span aria-hidden="true">↗</span></Link></div>
  </main>
}
