import type { Metadata } from 'next';
import { CheckoutSuccess } from '@/components/billing/checkout-success';

export const metadata: Metadata = { title: 'Payment | AdOptimize', robots: { index: false, follow: false } };

export default async function BillingSuccessPage({ searchParams }: { searchParams: Promise<{ onboarding?: string }> }) {
  const { onboarding } = await searchParams;
  return <CheckoutSuccess onboarding={onboarding === '1'} />;
}
