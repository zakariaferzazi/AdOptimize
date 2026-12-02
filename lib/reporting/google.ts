import { createSign } from 'node:crypto';

export interface GoogleReportConfig {
  GOOGLE_SERVICE_ACCOUNT_JSON: string;
  GA4_PROPERTY_ID: string;
  FIREBASE_PROJECT_ID: string;
}

export interface TrafficReport {
  sessions: number;
  users: number;
  pageViews: number;
  sources: Array<{ source: string; medium: string; sessions: number }>;
  warnings: string[];
}

async function googleJson(url: string, signal: AbortSignal, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!response.ok) throw new Error(`Google API returned HTTP ${response.status}.`);
  return response.json();
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Google API response.');
  return value as Record<string, unknown>;
}

function count(value: unknown): number {
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error('Invalid Google API count.');
  }
  return Number(value);
}

export async function googleAccessToken(config: GoogleReportConfig, signal: AbortSignal): Promise<string> {
  const account = object(JSON.parse(config.GOOGLE_SERVICE_ACCOUNT_JSON));
  if (typeof account.client_email !== 'string' || typeof account.private_key !== 'string') {
    throw new Error('Google service account is not configured.');
  }
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/identitytoolkit',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url');
  const data = object(await googleJson('https://oauth2.googleapis.com/token', signal, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  }));
  if (typeof data.access_token !== 'string' || !data.access_token) throw new Error('Google did not return an access token.');
  return data.access_token;
}

interface AnalyticsRow {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
}

function analyticsRows(report: Record<string, unknown>): AnalyticsRow[] {
  if (report.rows === undefined && (report.rowCount === 0 || report.rowCount === undefined)) return [];
  if (!Array.isArray(report.rows)) throw new Error('Invalid GA4 report rows.');
  return report.rows.map((row) => {
    const data = object(row);
    if (!Array.isArray(data.metricValues) ||
      data.metricValues.some((item) => typeof object(item).value !== 'string') ||
      (data.dimensionValues !== undefined && (!Array.isArray(data.dimensionValues) ||
        data.dimensionValues.some((item) => typeof object(item).value !== 'string')))) {
      throw new Error('Invalid GA4 report values.');
    }
    return data as AnalyticsRow;
  });
}

export async function collectTraffic(config: GoogleReportConfig, token: string, date: string, signal: AbortSignal): Promise<TrafficReport> {
  if (!/^\d+$/.test(config.GA4_PROPERTY_ID)) throw new Error('GA4 property ID is not configured.');
  const data = object(await googleJson(
    `https://analyticsdata.googleapis.com/v1beta/properties/${config.GA4_PROPERTY_ID}:batchRunReports`,
    signal,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            dateRanges: [{ startDate: date, endDate: date }],
            metrics: [{ name: 'sessions' }, { name: 'totalUsers' }, { name: 'screenPageViews' }],
          },
          {
            dateRanges: [{ startDate: date, endDate: date }],
            dimensions: [{ name: 'sessionSource' }, { name: 'sessionMedium' }],
            metrics: [{ name: 'sessions' }],
            orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
            limit: 5,
          },
        ],
      }),
    },
  ));
  if (!Array.isArray(data.reports) || data.reports.length !== 2) throw new Error('Missing GA4 reports.');
  const reports = data.reports.map(object);
  const warnings = new Set<string>();
  for (const report of reports) {
    const metadata = object(report.metadata);
    if (!['UTC', 'Etc/UTC', 'GMT', 'Etc/GMT'].includes(String(metadata.timeZone))) {
      throw new Error('Set the GA4 property reporting timezone to UTC.');
    }
    if (metadata.subjectToThresholding) warnings.add('GA4 privacy thresholds may limit the results.');
    if (metadata.dataLossFromOtherRow) warnings.add('GA4 grouped some traffic into an (other) row.');
    if (Array.isArray(metadata.samplingMetadatas) && metadata.samplingMetadatas.length) warnings.add('GA4 results are sampled.');
  }
  const totals = analyticsRows(reports[0]);
  if (totals.length > 1) throw new Error('Invalid GA4 totals.');
  const metrics = totals[0]?.metricValues;
  if (totals.length && metrics?.length !== 3) throw new Error('Missing GA4 totals.');
  return {
    sessions: metrics ? count(metrics[0].value) : 0,
    users: metrics ? count(metrics[1].value) : 0,
    pageViews: metrics ? count(metrics[2].value) : 0,
    sources: analyticsRows(reports[1]).map((row) => {
      if (row.dimensionValues?.length !== 2 || row.metricValues?.length !== 1) throw new Error('Missing GA4 traffic source.');
      return {
        source: row.dimensionValues[0].value!,
        medium: row.dimensionValues[1].value!,
        sessions: count(row.metricValues[0].value),
      };
    }),
    warnings: [...warnings],
  };
}

export async function collectSignups(config: GoogleReportConfig, token: string, start: number, end: number, signal: AbortSignal): Promise<number> {
  if (!/^[a-z][a-z0-9-]{4,61}[a-z0-9]$/.test(config.FIREBASE_PROJECT_ID)) throw new Error('Firebase project ID is not configured.');
  let pageToken = '';
  let signups = 0;
  for (let page = 0; page < 100; page++) {
    const params = new URLSearchParams({
      maxResults: '1000',
      fields: 'users(createdAt),nextPageToken',
      ...(pageToken ? { nextPageToken: pageToken } : {}),
    });
    const data = object(await googleJson(
      `https://identitytoolkit.googleapis.com/v1/projects/${config.FIREBASE_PROJECT_ID}/accounts:batchGet?${params}`,
      signal,
      { headers: { Authorization: `Bearer ${token}` } },
    ));
    if (data.users !== undefined && !Array.isArray(data.users)) throw new Error('Invalid Firebase user list.');
    for (const user of (data.users ?? []) as unknown[]) {
      const created = count(object(user).createdAt);
      if (created >= start && created < end) signups++;
    }
    if (data.nextPageToken === undefined || data.nextPageToken === '') return signups;
    if (typeof data.nextPageToken !== 'string' || data.nextPageToken === pageToken) throw new Error('Invalid Firebase pagination.');
    pageToken = data.nextPageToken;
  }
  throw new Error('Firebase report exceeded 100,000 accounts; signup data is incomplete.');
}
