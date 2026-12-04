import { generateKeyPairSync, verify } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectSignups, collectTraffic, GA4ReportError, googleAccessToken } from '@/lib/reporting/google';
import { collectBilling } from '@/lib/reporting/polar';

const polar = vi.hoisted(() => ({ orders: vi.fn(), subscriptions: vi.fn(), create: vi.fn() }));
vi.mock('@polar-sh/sdk/2026-10', () => ({
  createPolar: (config: unknown) => {
    polar.create(config);
    return { orders: { list: polar.orders }, subscriptions: { list: polar.subscriptions } };
  },
}));

const fetchMock = vi.fn<typeof fetch>();
const config = {
  GA4_PROPERTY_ID: '123456',
  FIREBASE_PROJECT_ID: 'test-project',
  GOOGLE_SERVICE_ACCOUNT_JSON: '',
  REPORT_POLAR_ENVIRONMENT: 'production',
  REPORT_POLAR_ACCESS_TOKEN: 'test-only-read-token',
  REPORT_POLAR_ORGANIZATION_ID: '11111111-1111-4111-8111-111111111111',
  REPORT_POLAR_PRODUCT_MONTHLY_ID: '22222222-2222-4222-8222-222222222222',
  REPORT_POLAR_PRODUCT_YEARLY_ID: '33333333-3333-4333-8333-333333333333',
};
const start = Date.parse('2026-12-01T00:00:00Z');
const end = start + 86400000;
const signal = () => AbortSignal.timeout(10000);
const json = (body: unknown, status = 200) => Response.json(body, { status });
const page = <T>(items: T[], max_page = 1) => ({ items, pagination: { max_page } });
const metric = (value: number) => ({ value: String(value) });
const analytics = () => ({
  reports: [
    { metadata: { timeZone: 'UTC' }, rowCount: 1, rows: [{ metricValues: [metric(120), metric(90), metric(230)] }] },
    {
      metadata: { timeZone: 'UTC' }, rowCount: 2,
      rows: [
        { dimensionValues: [{ value: 'google' }, { value: 'cpc' }], metricValues: [metric(80)] },
        { dimensionValues: [{ value: '(direct)' }, { value: '(none)' }], metricValues: [metric(40)] },
      ],
    },
  ],
});

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  polar.orders.mockReset().mockResolvedValue(page([]));
  polar.subscriptions.mockReset().mockResolvedValue(page([]));
  polar.create.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('Google reporting sources', () => {
  it('signs a short-lived service-account JWT for read-only analytics and Firebase access', async () => {
    const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const privateKey = keys.privateKey.export({ type: 'pkcs8', format: 'pem' });
    fetchMock.mockResolvedValue(json({ access_token: 'oauth-test-token' }));
    await expect(googleAccessToken({
      ...config,
      GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'report@test-project.iam.gserviceaccount.com', private_key: privateKey }),
    }, signal())).resolves.toBe('oauth-test-token');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://oauth2.googleapis.com/token');
    const assertion = new URLSearchParams(String(init?.body)).get('assertion')!;
    const [header, payload, signature] = assertion.split('.');
    expect(verify('RSA-SHA256', Buffer.from(`${header}.${payload}`), keys.publicKey, Buffer.from(signature, 'base64url'))).toBe(true);
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    expect(claims.exp - claims.iat).toBe(3600);
    expect(claims.scope).toContain('analytics.readonly');
    expect(claims.scope).toContain('identitytoolkit');
  });

  it('reports GA4 sessions, distinct total users and session sources for an exact date', async () => {
    fetchMock.mockResolvedValue(json(analytics()));
    const result = await collectTraffic(config, 'test-token', '2026-12-01', signal());
    expect(result).toMatchObject({
      timezone: 'UTC', sessions: 120, users: 90, pageViews: 230,
      sources: [{ source: 'google', medium: 'cpc', sessions: 80 }, { source: '(direct)', medium: '(none)', sessions: 40 }],
    });
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request.requests[0].dateRanges).toEqual([{ startDate: '2026-12-01', endDate: '2026-12-01' }]);
    expect(request.requests[1].dimensions).toEqual([{ name: 'sessionSource' }, { name: 'sessionMedium' }]);
  });

  it('accepts Morocco property time for both reports and keeps the requested calendar date', async () => {
    const data = analytics();
    for (const report of data.reports) report.metadata.timeZone = 'Africa/Casablanca';
    fetchMock.mockResolvedValueOnce(json(data));
    const result = await collectTraffic(config, 'test-token', '2026-07-01', signal());
    expect(result).toMatchObject({ timezone: 'Africa/Casablanca', sessions: 120, users: 90 });
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request.requests.map((item: { dateRanges: unknown }) => item.dateRanges))
      .toEqual([[{ startDate: '2026-07-01', endDate: '2026-07-01' }], [{ startDate: '2026-07-01', endDate: '2026-07-01' }]]);
  });

  it('distinguishes a valid empty GA4 report from unavailable or malformed results', async () => {
    fetchMock.mockResolvedValueOnce(json({ reports: [{ metadata: { timeZone: 'UTC' } }, { metadata: { timeZone: 'UTC' } }] }));
    expect(await collectTraffic(config, 'token', '2026-12-01', signal())).toMatchObject({ users: 0, sessions: 0, sources: [] });
    fetchMock.mockResolvedValueOnce(json({ reports: [] }));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toMatchObject({ reason: 'response' });
    fetchMock.mockResolvedValueOnce(json({ error: 'private provider detail' }, 403));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toEqual(new GA4ReportError('access'));
  });

  it('rejects timezone mismatches and invalid counts instead of reporting misleading totals', async () => {
    const timezone = analytics();
    timezone.reports[0].metadata.timeZone = 'America/New_York';
    fetchMock.mockResolvedValueOnce(json(timezone));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toMatchObject({ reason: 'timezone' });
    timezone.reports[0].metadata.timeZone = 'Africa/Casablanca';
    fetchMock.mockResolvedValueOnce(json(timezone));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toMatchObject({ reason: 'timezone' });
    const invalid = analytics();
    invalid.reports[0].rows[0].metricValues[0].value = 'NaN';
    fetchMock.mockResolvedValueOnce(json(invalid));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toMatchObject({ reason: 'response' });
  });

  it('classifies GA4 setup, quota, and network failures without exposing provider details', async () => {
    await expect(collectTraffic({ ...config, GA4_PROPERTY_ID: '' }, 'token', '2026-12-01', signal()))
      .rejects.toMatchObject({ reason: 'configuration' });
    fetchMock.mockResolvedValueOnce(json({ error: 'private detail' }, 404));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toMatchObject({ reason: 'request' });
    fetchMock.mockResolvedValueOnce(json({ error: 'private detail' }, 429));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toMatchObject({ reason: 'quota' });
    fetchMock.mockRejectedValueOnce(new Error('secret URL'));
    await expect(collectTraffic(config, 'token', '2026-12-01', signal())).rejects.toEqual(new GA4ReportError('network'));
  });

  it('discloses GA4 thresholding and sampled data', async () => {
    const data = analytics();
    Object.assign(data.reports[0].metadata, { subjectToThresholding: true, samplingMetadatas: [{}] });
    fetchMock.mockResolvedValue(json(data));
    const result = await collectTraffic(config, 'token', '2026-12-01', signal());
    expect(result.warnings).toEqual(expect.arrayContaining([expect.stringContaining('thresholds'), expect.stringContaining('sampled')]));
  });

  it('counts account creation once across Firebase pages with a half-open UTC window', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ users: [{ createdAt: String(start - 1) }, { createdAt: String(start) }], nextPageToken: 'next-page' }))
      .mockResolvedValueOnce(json({ users: [{ createdAt: String(end - 1) }, { createdAt: String(end) }] }));
    expect(await collectSignups(config, 'token', start, end, signal())).toBe(2);
    const url = new URL(String(fetchMock.mock.calls[1][0]));
    expect(url.searchParams.get('nextPageToken')).toBe('next-page');
    expect(url.searchParams.get('fields')).toBe('users(createdAt),nextPageToken');
  });

  it('does not silently count missing creation times or truncated Firebase results', async () => {
    fetchMock.mockResolvedValueOnce(json({ users: [{}] }));
    await expect(collectSignups(config, 'token', start, end, signal())).rejects.toThrow('count');
    fetchMock.mockImplementation(async (url) => {
      const current = Number(new URL(String(url)).searchParams.get('nextPageToken') || 0);
      return json({ users: [], nextPageToken: String(current + 1) });
    });
    await expect(collectSignups(config, 'token', start, end, signal())).rejects.toThrow('incomplete');
    expect(fetchMock).toHaveBeenCalledTimes(101);
  });
});

describe('Polar daily reporting', () => {
  it('paginates and separates initial subscriptions, cancellations, current access and currency totals', async () => {
    const order = {
      paid: true, created_at: new Date(start).toISOString(), net_amount: 2900, currency: 'usd',
      billing_reason: 'subscription_create', subscription_id: 'sub-a',
    };
    polar.orders
      .mockResolvedValueOnce(page([
        order, { ...order, paid: false, subscription_id: 'unpaid' },
        { ...order, created_at: new Date(end).toISOString(), subscription_id: 'tomorrow' },
      ], 2))
      .mockResolvedValueOnce(page([
        { ...order, billing_reason: 'subscription_cycle' },
        { ...order, currency: 'eur', net_amount: 9900, subscription_id: 'sub-b' },
      ], 2));
    polar.subscriptions.mockImplementation(async (query) => query.status ? page([
      { status: 'active', current_period_end: new Date(end + 86400000).toISOString(), ends_at: null, cancel_at_period_end: true },
      { status: 'active', current_period_end: new Date(end).toISOString(), ends_at: null, cancel_at_period_end: false },
    ]) : page([
      { id: 'sub-a', canceled_at: new Date(start).toISOString() },
      { id: 'sub-a', canceled_at: new Date(start).toISOString() },
      { id: 'sub-b', canceled_at: new Date(end).toISOString() },
    ]));
    expect(await collectBilling(config, start, end, end + 1000, signal())).toEqual({
      newPaid: 2, cancellations: 1, active: 1, pendingCancellation: 1, paidOrders: 3,
      revenue: [{ currency: 'EUR', cents: 9900 }, { currency: 'USD', cents: 5800 }],
    });
    expect(polar.orders.mock.calls[1][0].page).toBe(2);
    expect(polar.create).toHaveBeenCalledWith(expect.objectContaining({ environment: 'production', accessToken: 'test-only-read-token' }));
    expect(polar.orders.mock.calls[0][0].product_id).toEqual([config.REPORT_POLAR_PRODUCT_MONTHLY_ID, config.REPORT_POLAR_PRODUCT_YEARLY_ID]);
  });

  it('fails explicitly on a provider failure, bad amounts or incomplete pagination', async () => {
    polar.orders.mockRejectedValueOnce(new Error('provider failed'));
    await expect(collectBilling(config, start, end, end, signal())).rejects.toThrow('provider failed');
    polar.orders.mockResolvedValueOnce(page([{ paid: true, created_at: new Date(start).toISOString(), net_amount: NaN, currency: 'usd' }]));
    await expect(collectBilling(config, start, end, end, signal())).rejects.toThrow('amount');
    polar.subscriptions.mockResolvedValueOnce(page([{ status: 'active', current_period_end: 'invalid' }]));
    await expect(collectBilling(config, start, end, end, signal())).rejects.toThrow('timestamp');
    polar.orders.mockResolvedValue(page([], 101));
    await expect(collectBilling(config, start, end, end, signal())).rejects.toThrow('incomplete');
  });
});
