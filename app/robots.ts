import { MetadataRoute } from 'next';
import { WORKSPACE_PRIVATE_ROUTES, absoluteUrl, getSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', ...WORKSPACE_PRIVATE_ROUTES],
    },
    host: getSiteUrl(),
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
