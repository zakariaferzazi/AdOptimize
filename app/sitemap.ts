import { MetadataRoute } from 'next';
import { PSEO_TOOLS, PSEO_SOLUTIONS, PSEO_FEATURES } from '@/lib/pseo-data';
import { PSEO_COMPARISONS } from '@/lib/comparison-data';
import { BLOG_POSTS } from '@/lib/blog-data';
import { absoluteUrl, SITE_CONTENT_UPDATED } from '@/lib/seo';

// Only public, indexable pages belong here. Sign-in, billing and workspace routes are excluded (see PRIVATE_ROUTES).
const STATIC_ROUTES: string[] = [
  '/',
  '/pricing',
  '/tools',
  '/features',
  '/solutions',
  '/compare',
  '/blog',
  '/faq',
  '/about',
  '/contact',
  '/security',
  '/subprocessors',
  '/privacy-policy',
  '/terms-of-service',
  '/refund-policy',
  '/cookie-policy',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const contentUpdated = new Date(SITE_CONTENT_UPDATED);

  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((path) => ({
    url: absoluteUrl(path),
    lastModified: contentUpdated,
  }));

  PSEO_FEATURES.forEach((feat) => {
    entries.push({ url: absoluteUrl(`/features/${feat.slug}`), lastModified: contentUpdated });
  });

  PSEO_TOOLS.forEach((tool) => {
    entries.push({ url: absoluteUrl(`/tools/${tool.slug}`), lastModified: contentUpdated });
  });

  PSEO_SOLUTIONS.forEach((sol) => {
    entries.push({ url: absoluteUrl(`/solutions/${sol.slug}`), lastModified: contentUpdated });
  });

  PSEO_COMPARISONS.forEach((comp) => {
    entries.push({ url: absoluteUrl(`/compare/${comp.slug}`), lastModified: new Date(comp.checkedAt) });
  });

  BLOG_POSTS.forEach((post) => {
    entries.push({ url: absoluteUrl(`/blog/${post.slug}`), lastModified: new Date(post.updatedAt) });
  });

  return entries;
}

