import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { PostPaymentConnect } from '@/components/billing/post-payment-connect';
import { safeNext } from '@/lib/auth-redirect';
import { FREE_WORKSPACE_PATHS } from '@/lib/plans';

export const metadata: Metadata = { title: 'Welcome | AdOptimize', robots: { index: false, follow: false } };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ plan?: string; next?: string }> }) {
  const { plan, next } = await searchParams;
  const destination = safeNext(next, '/audit');
  const freeDestination = FREE_WORKSPACE_PATHS.includes(destination) ? destination : '/audit';

  return (
    <main className="min-h-screen bg-[#F5F3FF] p-4 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-[28px] bg-white p-8 shadow-xl sm:p-10 space-y-5">
        <CheckCircle2 className="h-10 w-10 text-[#6D28D9]" aria-hidden="true" />
        <h1 className="text-2xl font-extrabold text-slate-900">Welcome to AdOptimize</h1>
        {plan === 'pro' ? (
          <>
            <p className="text-sm text-slate-600">Your Pro plan is confirmed. Connect Google Ads to get started with your AI Marketing Agent.</p>
            <PostPaymentConnect />
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600">Your account is ready. Continue to your workspace to get started.</p>
            <Link href={freeDestination} className="inline-block rounded-full bg-[#6D28D9] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5B21B6]">Continue to your workspace</Link>
          </>
        )}
      </div>
    </main>
  );
}
