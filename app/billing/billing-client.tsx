'use client';

import React from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { SubscriptionManager } from '@/components/billing/subscription-manager';
import { withAdOptimize } from '@/components/providers/with-adoptimize';
import type { PlanInterval } from '@/lib/auth-redirect';

export const BillingClientView = withAdOptimize(function BillingClientViewInner({ preferredPlan }: { preferredPlan?: PlanInterval }) {
  return (
    <AppShell title="Billing">
      <div className="max-w-3xl">
        <SubscriptionManager preferredPlan={preferredPlan} />
      </div>
    </AppShell>
  );
});
