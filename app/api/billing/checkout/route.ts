import { NextResponse } from 'next/server';
import { appOrigin, BillingError, billingEnvironment, billingProducts, organizationId, polarClient, polarRedirect } from '@/lib/billing/config';
import { billingFailure, billingIdentity, checkOrigin, clientIp, readJson } from '@/lib/billing/http';
import { hasComplimentaryProAccess, hash, rateLimit, reserveCustomer, subscription } from '@/lib/billing/store';

export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const identity = await billingIdentity(request);
    await rateLimit(`checkout:${hash(identity.uid)}`, 5, 600);
    const body = await readJson(request);
    if (Object.keys(body).some((key) => key !== 'interval' && key !== 'onboarding') ||
      (body.interval !== 'monthly' && body.interval !== 'yearly') ||
      (body.onboarding !== undefined && typeof body.onboarding !== 'boolean')) {
      throw new BillingError(400, 'Choose monthly or yearly billing.');
    }
    const current = await subscription(identity.uid);
    if (hasComplimentaryProAccess(identity.uid)) {
      throw new BillingError(409, 'Your account already has complimentary Pro access.');
    }
    if (current && ['active', 'past_due', 'trialing'].includes(current.status)) {
      throw new BillingError(409, 'Use the customer portal to manage your existing subscription.');
    }
    const interval = body.interval;
    const productId = billingProducts()[interval];
    const polar = polarClient();
    const product = await polar.products.get(productId);
    const expected = interval === 'monthly' ? 2900 : 9900;
    const prices = product.prices.filter((price) => !price.is_archived);
    const unit = interval === 'monthly' ? 'month' : 'year';
    const mismatches: string[] = [];
    if (product.organization_id !== organizationId()) mismatches.push('product belongs to a different organization');
    if (product.is_archived) mismatches.push('product is archived');
    if (!product.is_recurring || product.recurring_interval !== unit || product.recurring_interval_count !== 1) {
      mismatches.push(`billing cycle must be every 1 ${unit}`);
    }
    if (prices.length !== 1) {
      mismatches.push('product must have exactly one non-archived price');
    } else {
      if (prices[0].amount_type !== 'fixed') {
        mismatches.push('pricing must be fixed-price');
      } else if (prices[0].price_amount !== expected) {
        mismatches.push(`price must be $${expected / 100}`);
      }
      if (prices[0].price_currency !== 'usd') mismatches.push('currency must be USD');
    }
    if (mismatches.length) {
      throw new BillingError(503, `The ${billingEnvironment()} ${interval} Pro product is misconfigured: ${mismatches.join('; ')}. Contact support.`, 'billing_product_mismatch');
    }
    await reserveCustomer(identity.uid);
    const checkout = await polar.checkouts.create({
      products: [productId], external_customer_id: identity.uid,
      ...(identity.emailVerified && identity.email ? { customer_email: identity.email } : {}),
      success_url: `${appOrigin()}/billing/success${body.onboarding ? '?onboarding=1' : ''}`, return_url: `${appOrigin()}/sign-up?plan=${interval}`,
      currency: 'usd', allow_trial: false, allow_discount_codes: false,
      customer_ip_address: clientIp(request),
    });
    return NextResponse.json({ url: polarRedirect(checkout.url) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return billingFailure(error); }
}
