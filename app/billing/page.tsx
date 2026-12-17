import type { Metadata } from 'next';
import { BillingClientView } from './billing-client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Billing | AdOptimize', robots: { index: false, follow: false } };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  return <BillingClientView preferredPlan={plan === 'monthly' || plan === 'yearly' ? plan : undefined} />;
}
