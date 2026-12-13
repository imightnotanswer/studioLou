import type { MetadataRoute } from 'next'
import { PAGES, SITE_URL } from '@/lib/siteMeta'

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path, i) => ({
    url: `${SITE_URL}${path === '/' ? '' : path}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: i === 0 ? 1 : 0.8,
  }))
}
