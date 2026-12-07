import { z } from 'zod'
import { defineCollection, defineConfig, fields } from 'v0-cms/config'

const contentSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  status: z.enum(['draft', 'published']).default('published'),
  eyebrow: z.string().optional(),
  category: z.string().optional(),
  actionLabel: z.string().optional(),
  href: fields.url().optional(),
  internalPath: z.string().regex(/^\/[A-Za-z0-9/_#-]*$/).optional(),
  sourceUrl: fields.url().optional(),
  eventDate: fields.date().optional(),
  location: z.string().optional(),
  mode: z.enum(['online', 'in-person', 'hybrid']).optional(),
  eligibility: z.string().optional(),
  availabilityNote: z.string().optional(),
  featured: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
})

export default defineConfig({
  collections: {
    pages: defineCollection({ label: 'Pages', schema: contentSchema }),
    initiatives: defineCollection({ label: 'Initiatives', schema: contentSchema }),
    opportunities: defineCollection({ label: 'Opportunities', schema: contentSchema }),
    events: defineCollection({ label: 'Events', schema: contentSchema }),
  },
})
