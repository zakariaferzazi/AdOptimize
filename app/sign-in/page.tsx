import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthFlow } from '@/components/auth/auth-flow';
import { AUTH_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Sign in to AdOptimize',
  description: 'Sign in to manage your AdOptimize account and Google Ads workspace. Contact support if you need help accessing your account.',
  alternates: { canonical: 'https://adoptimize.app/sign-in' },
  robots: AUTH_ROBOTS,
};

export default function SignInPage() {
  return <Suspense><AuthFlow mode="sign-in" /></Suspense>;
}
