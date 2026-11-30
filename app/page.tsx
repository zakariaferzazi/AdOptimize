import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing/landing-page';
import { absoluteUrl, buildPageMetadata, DEFAULT_OG_IMAGE, serializeJsonLd } from '@/lib/seo';
import { FREE_PLAN_SUMMARY } from '@/lib/plans';

const title = 'Free Google Ads Audit & AI Marketing Agent | AdOptimize';
const description = 'Run a free Google Ads audit: review wasted spend, CPA, ROAS and available keyword Quality Scores. Five audits per month. Unlock campaign management with Pro.';

export const metadata: Metadata = buildPageMetadata({ title, description, path: '/' });

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'AdOptimize',
  url: absoluteUrl('/'),
  image: absoluteUrl(DEFAULT_OG_IMAGE),
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description,
  offers: [
    { '@type': 'Offer', name: 'Free — AI Ads Audit', price: '0', priceCurrency: 'USD', description: FREE_PLAN_SUMMARY, url: absoluteUrl('/tools/google-ads-audit') },
    { '@type': 'Offer', name: 'Pro Monthly', price: '29.00', priceCurrency: 'USD', availability: 'https://schema.org/InStock', description: 'Billed monthly', url: absoluteUrl('/pricing') },
    { '@type': 'Offer', name: 'Pro Yearly', price: '99.00', priceCurrency: 'USD', availability: 'https://schema.org/InStock', description: 'Billed yearly', url: absoluteUrl('/pricing') },
  ],
};

export default function AdOptimizeRootPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <LandingPage />
    </>
  );
}
