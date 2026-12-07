import { HomeExperience } from '@/components/home-experience'
import { cms } from '@/lib/cms'

function published<T extends { data: { status: string } }>(items: T[]) {
  return items.filter((item) => item.data.status === 'published')
}

function toDiscoveryItem(item: Awaited<ReturnType<typeof cms.getEntries<'initiatives'>>>[number]) {
  return {
    slug: item.slug,
    title: item.data.title,
    description: item.data.description,
    category: item.data.category,
    tags: item.data.tags,
    featured: item.data.featured,
  }
}

export default async function Page() {
  const [initiatives, opportunities, events] = await Promise.all([
    cms.getEntries('initiatives'),
    cms.getEntries('opportunities'),
    cms.getEntries('events'),
  ])

  return <HomeExperience
    initiatives={published(initiatives).map(toDiscoveryItem)}
    opportunities={published(opportunities).map(toDiscoveryItem)}
    events={published(events).map(toDiscoveryItem)}
  />
}
