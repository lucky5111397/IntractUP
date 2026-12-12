import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

export type ContentCollection = 'pages' | 'initiatives' | 'opportunities' | 'events'

export type ContentData = {
  title: string
  description: string
  status: 'draft' | 'published'
  eyebrow?: string
  category?: string
  actionLabel?: string
  href?: string
  internalPath?: string
  sourceUrl?: string
  eventDate?: string
  location?: string
  mode?: 'online' | 'in-person' | 'hybrid'
  eligibility?: string
  availabilityNote?: string
  featured: boolean
  tags: string[]
}

export type ContentEntry = {
  slug: string
  body: string
  data: ContentData
}

function parseValue(value: string): string | boolean | string[] {
  const trimmed = value.trim()
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return trimmed.slice(1, -1).split(',').map((item) => item.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean)
  }
  return trimmed.replace(/^['"]|['"]$/g, '')
}

function parseFrontmatter(source: string): { data: Record<string, unknown>; body: string } {
  if (!source.startsWith('---')) return { data: {}, body: source }
  const end = source.indexOf('\n---', 3)
  if (end === -1) return { data: {}, body: source }

  const frontmatter = source.slice(3, end).trim()
  const body = source.slice(end + 4).replace(/^\r?\n/, '')
  const data: Record<string, unknown> = {}

  for (const line of frontmatter.split(/\r?\n/)) {
    const separator = line.indexOf(':')
    if (separator < 1) continue
    const key = line.slice(0, separator).trim()
    const value = line.slice(separator + 1).trim()
    if (key) data[key] = parseValue(value)
  }
  return { data, body }
}

function contentDirectory(collection: ContentCollection) {
  return path.join(process.cwd(), 'content', collection)
}

export async function getEntries(collection: ContentCollection): Promise<ContentEntry[]> {
  const directory = contentDirectory(collection)
  if (!existsSync(directory)) return []

  return readdirSync(directory)
    .filter((filename) => filename.endsWith('.md'))
    .sort((a, b) => a.localeCompare(b))
    .map((filename) => {
      const source = readFileSync(path.join(directory, filename), 'utf8')
      const { data, body } = parseFrontmatter(source)
      const mode = data.mode
      return {
        slug: filename.replace(/\.md$/, ''),
        body,
        data: {
          title: typeof data.title === 'string' ? data.title : '',
          description: typeof data.description === 'string' ? data.description : '',
          status: data.status === 'draft' ? 'draft' : 'published',
          eyebrow: typeof data.eyebrow === 'string' ? data.eyebrow : undefined,
          category: typeof data.category === 'string' ? data.category : undefined,
          actionLabel: typeof data.actionLabel === 'string' ? data.actionLabel : undefined,
          href: typeof data.href === 'string' ? data.href : undefined,
          internalPath: typeof data.internalPath === 'string' ? data.internalPath : undefined,
          sourceUrl: typeof data.sourceUrl === 'string' ? data.sourceUrl : undefined,
          eventDate: typeof data.eventDate === 'string' ? data.eventDate : undefined,
          location: typeof data.location === 'string' ? data.location : undefined,
          mode: mode === 'online' || mode === 'in-person' || mode === 'hybrid' ? mode : undefined,
          eligibility: typeof data.eligibility === 'string' ? data.eligibility : undefined,
          availabilityNote: typeof data.availabilityNote === 'string' ? data.availabilityNote : undefined,
          featured: data.featured === true,
          tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [],
        },
      }
    })
}

export async function getEntry(collection: ContentCollection, slug: string): Promise<ContentEntry | null> {
  if (!/^[A-Za-z0-9_-]+$/.test(slug)) return null
  const entries = await getEntries(collection)
  return entries.find((entry) => entry.slug === slug) ?? null
}
