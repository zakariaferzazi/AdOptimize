import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthFlow } from '@/components/auth/auth-flow';
import { AUTH_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Create an AdOptimize account',
  description: 'Create an AdOptimize account to run five free read-only Google Ads audits per month or choose Pro for campaign management.',
  alternates: { canonical: 'https://adoptimize.app/sign-up' },
  robots: AUTH_ROBOTS,
};

export default function SignUpPage() {
  return <Suspense><AuthFlow mode="sign-up" /></Suspense>;
}
