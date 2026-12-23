import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url.replace(/\/$/, '');
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/signup`, lastModified: now, changeFrequency: 'monthly', priority: .8 },
    { url: `${base}/login`, lastModified: now, changeFrequency: 'yearly', priority: .3 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: .2 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: 'yearly', priority: .2 },
    { url: `${base}/refund-policy`, lastModified: now, changeFrequency: 'yearly', priority: .2 },
    { url: `${base}/security`, lastModified: now, changeFrequency: 'yearly', priority: .2 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: 'yearly', priority: .4 },
  ];
}
