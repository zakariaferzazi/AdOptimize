import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing/landing-page';
import { buildPageMetadata } from '@/lib/seo';

const title = 'Free Google Ads Audit & AI Marketing Agent | AdOptimize';
const description = 'Run a free Google Ads audit: review wasted spend, CPA, ROAS and available keyword Quality Scores. Five audits per month. Unlock campaign management with Pro.';

export const metadata: Metadata = buildPageMetadata({ title, description, path: '/' });

export default function AdOptimizeRootPage() {
  return <LandingPage />;
}
