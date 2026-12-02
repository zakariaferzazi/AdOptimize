import { createPolar } from '@polar-sh/sdk/2026-10';

export interface PolarReportConfig {
  REPORT_POLAR_ENVIRONMENT: string;
  REPORT_POLAR_ACCESS_TOKEN: string;
  REPORT_POLAR_ORGANIZATION_ID: string;
  REPORT_POLAR_PRODUCT_MONTHLY_ID: string;
  REPORT_POLAR_PRODUCT_YEARLY_ID: string;
}

export interface BillingReport {
  newPaid: number;
  cancellations: number;
  active: number;
  pendingCancellation: number;
  paidOrders: number;
  revenue: Array<{ currency: string; cents: number }>;
}

async function pages<T>(load: (page: number) => Promise<{ items: T[]; pagination: { max_page: number } }>): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= 100; page++) {
    const result = await load(page);
    if (!Array.isArray(result.items) || !Number.isSafeInteger(result.pagination.max_page) || result.pagination.max_page < 0) {
      throw new Error('Invalid Polar pagination.');
    }
    items.push(...result.items);
    if (page >= result.pagination.max_page) return items;
  }
  throw new Error('Polar report exceeded 10,000 records; billing data is incomplete.');
}

export async function collectBilling(config: PolarReportConfig, start: number, end: number, now: number, signal: AbortSignal): Promise<BillingReport> {
  if (!['production', 'sandbox'].includes(config.REPORT_POLAR_ENVIRONMENT)) throw new Error('Choose a Polar reporting environment.');
  const ids = [config.REPORT_POLAR_ORGANIZATION_ID, config.REPORT_POLAR_PRODUCT_MONTHLY_ID, config.REPORT_POLAR_PRODUCT_YEARLY_ID];
  if (!config.REPORT_POLAR_ACCESS_TOKEN || ids.some((id) => !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) || ids[1] === ids[2]) {
    throw new Error('Polar reporting credentials and product IDs are not configured.');
  }
  const client = createPolar({
    accessToken: config.REPORT_POLAR_ACCESS_TOKEN,
    environment: config.REPORT_POLAR_ENVIRONMENT === 'sandbox' ? 'sandbox' : 'production',
    organizationId: config.REPORT_POLAR_ORGANIZATION_ID,
    timeout: 15,
  });
  const filter = { organization_id: ids[0], product_id: ids.slice(1), limit: 100 };
  const [orders, subscriptions, canceled] = await Promise.all([
    pages((page) => client.orders.list({
      ...filter, page,
      created_after: new Date(start - 1).toISOString(),
      created_before: new Date(end).toISOString(),
    }, { signal })),
    pages((page) => client.subscriptions.list({ ...filter, page, status: 'active' }, { signal })),
    pages((page) => client.subscriptions.list({
      ...filter, page,
      canceled_at_after: new Date(start).toISOString(),
      canceled_at_before: new Date(end).toISOString(),
    }, { signal })),
  ]);
  const timestamp = (value: string): number => {
    const time = Date.parse(value);
    if (!Number.isFinite(time)) throw new Error('Invalid Polar timestamp.');
    return time;
  };
  const inDay = (value: string | null) => value !== null && timestamp(value) >= start && timestamp(value) < end;
  const paid = orders.filter((order) => order.paid && inDay(order.created_at));
  const revenue = new Map<string, number>();
  for (const order of paid) {
    if (!Number.isSafeInteger(order.net_amount) || order.net_amount < 0 || !/^[a-z]{3}$/i.test(order.currency)) {
      throw new Error('Invalid Polar order amount.');
    }
    const currency = order.currency.toUpperCase();
    revenue.set(currency, (revenue.get(currency) ?? 0) + order.net_amount);
  }
  const active = subscriptions.filter((item) => item.status === 'active' &&
    timestamp(item.current_period_end) > now && (!item.ends_at || timestamp(item.ends_at) > now));
  return {
    newPaid: new Set(paid.filter((order) => order.billing_reason === 'subscription_create' && order.subscription_id).map((order) => order.subscription_id)).size,
    cancellations: new Set(canceled.filter((item) => inDay(item.canceled_at)).map((item) => item.id)).size,
    active: active.length,
    pendingCancellation: active.filter((item) => item.cancel_at_period_end).length,
    paidOrders: paid.length,
    revenue: [...revenue].sort(([a], [b]) => a.localeCompare(b)).map(([currency, cents]) => ({ currency, cents })),
  };
}
