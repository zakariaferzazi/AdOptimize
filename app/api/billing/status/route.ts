import { NextResponse } from 'next/server';
import { billingEnvironment, billingProducts } from '@/lib/billing/config';
import { billingFailure, billingIdentity } from '@/lib/billing/http';
import { customer, hasComplimentaryProAccess, hasPaidAccess, hash, rateLimit, subscription } from '@/lib/billing/store';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const identity = await billingIdentity(request);
    await rateLimit(`status:${hash(identity.uid)}`, 60, 60);
    const [state, owner] = await Promise.all([subscription(identity.uid), customer(identity.uid)]);
    const paid = hasPaidAccess(state);
    const complimentary = !paid && hasComplimentaryProAccess(identity.uid);
    return NextResponse.json({
      environment: billingEnvironment(), hasAccess: paid || complimentary, hasCustomer: Boolean(owner?.customer_id),
      status: complimentary ? 'complimentary' : state?.status || 'none',
      periodEnd: complimentary ? null : state?.period_end || null,
      cancelAtPeriodEnd: !complimentary && Boolean(state?.cancel_at_period_end),
      interval: !complimentary && state ? state.product_id === billingProducts().monthly ? 'monthly' : 'yearly' : null,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return billingFailure(error); }
}
