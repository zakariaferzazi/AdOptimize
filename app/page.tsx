import type { Metadata } from 'next';
import { Inter, Inter_Tight } from 'next/font/google';
import { LandingPage } from '@/components/landing/landing-page';
import { buildPageMetadata } from '@/lib/seo';

const title = 'Free Google Ads Audit & AI Marketing Agent | AdOptimize';
const description = 'Run a free Google Ads audit: review wasted spend, CPA, ROAS and available keyword Quality Scores. Five audits per month. Unlock campaign management with Pro.';

const sans = Inter({ subsets: ['latin'], variable: '--font-lp-sans', display: 'swap' });
const display = Inter_Tight({ subsets: ['latin'], weight: ['700', '800', '900'], variable: '--font-lp-display', display: 'swap' });

export const metadata: Metadata = buildPageMetadata({ title, description, path: '/' });

export default function AdOptimizeRootPage() {
  return (
    <div className={`${sans.variable} ${display.variable}`}>
      <LandingPage />
    </div>
  );
}
