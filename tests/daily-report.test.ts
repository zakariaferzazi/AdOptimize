import { readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { deliverDailyReport, formatReport, reportWindow, type ReportEnv } from '@/workers/daily-report';
import type { D1Database } from '@/lib/store/d1';
import { GA4ReportError } from '@/lib/reporting/google';

const sources = vi.hoisted(() => ({ token: vi.fn(), traffic: vi.fn(), signups: vi.fn(), billing: vi.fn() }));
vi.mock('@/lib/reporting/google', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/reporting/google')>(),
  googleAccessToken: sources.token, collectTraffic: sources.traffic, collectSignups: sources.signups,
}));
vi.mock('@/lib/reporting/polar', () => ({ collectBilling: sources.billing }));

let db: D1Database;
let dispose: (() => Promise<void>) | undefined;
let env: ReportEnv;
const time = Date.parse('2026-12-02T09:00:00Z');
const fetchMock = vi.fn<typeof fetch>();
const billing = { newPaid: 2, cancellations: 1, active: 10, pendingCancellation: 1, paidOrders: 3, revenue: [{ currency: 'USD', cents: 8700 }] };
const traffic = { timezone: 'UTC' as const, sessions: 100, users: 80, pageViews: 150, sources: [{ source: 'google', medium: 'cpc', sessions: 40 }], warnings: [] };
const delivered = () => Response.json({ ok: true, result: { message_id: 123 } });
const state = () => db.prepare('SELECT state, message_id FROM daily_reports').first<{ state: string; message_id: number | null }>();

beforeAll(async () => {
  const platform = await getPlatformProxy<{ DB: D1Database }>({ configPath: 'wrangler.jsonc', persist: false });
  db = platform.env.DB;
  dispose = platform.dispose;
  const sql = readFileSync('migrations\\0007_daily_reports.sql', 'utf8');
  await db.batch(sql.split(';').map((part) => part.trim()).filter(Boolean).map((part) => db.prepare(part)));
}, 30000);
beforeEach(async () => {
  await db.prepare('DELETE FROM daily_reports').run();
  env = {
    DB: db, TELEGRAM_BOT_TOKEN: '123456:test-only-bot-token', TELEGRAM_CHAT_ID: '12345',
    GOOGLE_SERVICE_ACCOUNT_JSON: '{}', GA4_PROPERTY_ID: '12345', FIREBASE_PROJECT_ID: 'test-project',
    REPORT_POLAR_ENVIRONMENT: 'production', REPORT_POLAR_ACCESS_TOKEN: 'test-only-read-token',
    REPORT_POLAR_ORGANIZATION_ID: '', REPORT_POLAR_PRODUCT_MONTHLY_ID: '', REPORT_POLAR_PRODUCT_YEARLY_ID: '',
  };
  sources.token.mockReset().mockResolvedValue('test-google-token');
  sources.traffic.mockReset().mockResolvedValue(traffic);
  sources.signups.mockReset().mockResolvedValue(5);
  sources.billing.mockReset().mockResolvedValue(billing);
  fetchMock.mockReset().mockImplementation(async () => delivered());
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
afterAll(async () => { await dispose?.(); });

describe('daily Telegram report', () => {
  it('uses the previous UTC calendar day, including leap-day and year boundaries', () => {
    expect(reportWindow(Date.parse('2028-03-01T09:00:00Z'))).toEqual({
      date: '2028-02-29', start: Date.parse('2028-02-29T00:00:00Z'), end: Date.parse('2028-03-01T00:00:00Z'),
    });
    expect(reportWindow(Date.parse('2027-01-01T09:00:00Z')).date).toBe('2026-12-31');
  });

  it('persists delivery and suppresses repeat and concurrent cron invocations', async () => {
    await Promise.all([deliverDailyReport(env, time), deliverDailyReport(env, time)]);
    await deliverDailyReport(env, time + 900000);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(sources.token).toHaveBeenCalledOnce();
    expect(await state()).toEqual({ state: 'sent', message_id: 123 });
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.text).toContain('2026-12-01 | 00:00-24:00 UTC');
    expect(body.text).toContain('👤 Unique visitors: 80');
    expect(body.text).toContain('New accounts: 5');
    expect(body.text).toContain('💰 Revenue: USD 87.00');
    expect(body.text).not.toContain('TRAFFIC | GA4');
    expect(body.text).not.toContain('GA4 excludes known bots');
    expect(body.text).not.toContain('Not cash received that day');
    expect(body.chat_id).toBe('12345');
    expect(body.parse_mode).toBeUndefined();
  });

  it('discloses unavailable sources without inventing zero counts or logging provider secrets', async () => {
    sources.traffic.mockRejectedValueOnce(new Error('credential-do-not-log'));
    await deliverDailyReport(env, time);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.text).toContain('Traffic unavailable: check GA4');
    expect(body.text).not.toContain('Visits (sessions): 0');
    expect(body.text).toContain('New accounts: 5');
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('credential-do-not-log');
  });

  it('shows actionable GA4 errors without exposing provider details', async () => {
    sources.traffic.mockRejectedValueOnce(new GA4ReportError('access'));
    await deliverDailyReport(env, time);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.text).toContain('Check GA4 Viewer access');
    expect(vi.mocked(console.error)).toHaveBeenCalledWith(expect.stringContaining('enable the Google Analytics Data API'));
  });

  it('labels Morocco traffic separately from UTC signups and billing', () => {
    const text = formatReport({
      date: '2026-07-01', sandbox: false, signups: 1, billing,
      traffic: { ...traffic, timezone: 'Africa/Casablanca' },
    });
    expect(text).toContain('2026-07-01 | Signups and billing: 00:00-24:00 UTC');
    expect(text).toContain('📅 Traffic: 00:00-24:00 Morocco time');
    expect(text).toContain('👀 Visits (sessions): 100');
  });

  it('recovers expired collection leases, but never repeats an in-flight send', async () => {
    await db.prepare("INSERT INTO daily_reports VALUES (?, 'collecting', 'old', 0, 0, NULL)").bind('2026-12-01').run();
    await deliverDailyReport(env, time);
    expect(fetchMock).toHaveBeenCalledOnce();
    await db.prepare("UPDATE daily_reports SET state = 'sending'").run();
    await deliverDailyReport(env, time);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('retries explicit Telegram rejections on the next scheduled attempt', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ok: false, description: 'rate limited' }, { status: 429 }));
    await expect(deliverDailyReport(env, time)).rejects.toThrow('failed');
    expect((await state())?.state).toBe('failed');
    await deliverDailyReport(env, time + 900000);
    expect((await state())?.state).toBe('sent');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not blindly retry when a send times out and may already have reached Telegram', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network timeout'));
    await expect(deliverDailyReport(env, time)).rejects.toThrow('uncertain');
    expect((await state())?.state).toBe('uncertain');
    await deliverDailyReport(env, time + 900000);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('preserves uncertainty if Telegram accepted the message but saving delivery failed', async () => {
    await db.prepare("CREATE TRIGGER fail_sent BEFORE UPDATE ON daily_reports WHEN NEW.state = 'sent' BEGIN SELECT RAISE(ABORT, 'test failure'); END").run();
    try {
      await expect(deliverDailyReport(env, time)).rejects.toThrow('uncertain');
      expect((await state())?.state).toBe('uncertain');
    } finally { await db.prepare('DROP TRIGGER fail_sent').run(); }
    await deliverDailyReport(env, time + 900000);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('sends an explicit setup alert when Google authorization is unavailable but never reports zero signups', async () => {
    sources.token.mockRejectedValueOnce(new Error('invalid key'));
    await deliverDailyReport(env, time);
    expect(sources.traffic).not.toHaveBeenCalled();
    expect(sources.signups).not.toHaveBeenCalled();
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.text).toContain('Signups unavailable: check Google permissions');
    expect(body.text).not.toContain('New accounts: 0');
  });

  it('keeps bounded, untrusted source labels within Telegram limits and labels sandbox billing', () => {
    const text = formatReport({
      date: '2026-12-01', sandbox: true, billing, signups: 0,
      traffic: {
        ...traffic, sources: Array.from({ length: 5 }, () => ({
          source: `untrusted\nsource${'x'.repeat(500)}`, medium: 'm'.repeat(500), sessions: 10,
        })),
      },
    });
    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text).not.toContain('untrusted\nsource');
    expect(text).toContain('[SANDBOX BILLING]');
    expect(text).not.toContain('Not cash received that day');
  });
});
