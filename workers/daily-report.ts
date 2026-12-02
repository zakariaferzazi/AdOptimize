import type { D1Database } from '../lib/store/d1';
import { collectSignups, collectTraffic, googleAccessToken, type GoogleReportConfig, type TrafficReport } from '../lib/reporting/google';
import { collectBilling, type BillingReport, type PolarReportConfig } from '../lib/reporting/polar';

export interface ReportEnv extends GoogleReportConfig, PolarReportConfig {
  DB: D1Database;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_CHAT_ID: string;
}

interface ReportParts {
  date: string;
  sandbox: boolean;
  traffic?: TrafficReport;
  signups?: number;
  billing?: BillingReport;
}

export function reportWindow(time: number) {
  const end = Date.parse(`${new Date(time).toISOString().slice(0, 10)}T00:00:00Z`);
  const start = end - 86400000;
  return { start, end, date: new Date(start).toISOString().slice(0, 10) };
}

function safeLabel(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').slice(0, 80);
}

export function formatReport(parts: ReportParts): string {
  const { traffic, billing } = parts;
  return [
    `AdOptimize | Daily report${parts.sandbox ? ' [SANDBOX BILLING]' : ''}`,
    `${parts.date} | 00:00-24:00 UTC`,
    '',
    'TRAFFIC | GA4',
    ...(traffic ? [
      `Visits (sessions): ${traffic.sessions}`,
      `Unique visitors (total users): ${traffic.users}`,
      `Page views: ${traffic.pageViews}`,
      '',
      'TOP SOURCES | sessions',
      ...(traffic.sources.length ? traffic.sources.map((row) => `${safeLabel(row.source)} / ${safeLabel(row.medium)}: ${row.sessions}`) : ['No tracked traffic.']),
      ...traffic.warnings,
    ] : ['UNAVAILABLE: check GA4 configuration and Worker logs.']),
    '',
    'SIGNUPS | Firebase account creation',
    parts.signups === undefined ? 'UNAVAILABLE: check Google permissions and Worker logs.' : `New accounts: ${parts.signups}`,
    '',
    'SUBSCRIPTIONS | Polar',
    ...(billing ? [
      `New paid subscriptions (initial orders): ${billing.newPaid}`,
      `Cancellation requests: ${billing.cancellations}`,
      `Active paid subscriptions now: ${billing.active}`,
      `Of those, scheduled to cancel: ${billing.pendingCancellation}`,
      `Paid orders created that day: ${billing.paidOrders}`,
      `Revenue*: ${billing.revenue.length ? billing.revenue.map((item) => `${item.currency} ${(item.cents / 100).toFixed(2)}`).join(', ') : '0 (no paid orders)'}`,
      '*Paid orders created that day, paid by report time; after discounts, excluding tax, before fees/refunds. Not cash received that day.',
    ] : ['UNAVAILABLE: check Polar configuration and Worker logs.']),
    '',
    'GA4 excludes known bots, not all bots. Consent/ad blockers affect coverage; daily data can change for 48 hours. Unique visitors are estimates.',
    'Signups include Free and Pro accounts still present in Firebase at report time; deleted accounts are not counted. Active subscriptions are a delivery-time snapshot.',
  ].join('\n');
}

async function source<T>(name: string, collect: () => Promise<T>): Promise<T | undefined> {
  try { return await collect(); }
  catch {
    console.error(`[Daily report] ${name} unavailable. Check source configuration, permissions, quotas and response format.`);
    return undefined;
  }
}

export async function deliverDailyReport(env: ReportEnv, scheduledTime: number): Promise<void> {
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(env.TELEGRAM_BOT_TOKEN) || !/^\d+$/.test(env.TELEGRAM_CHAT_ID)) {
    throw new Error('Configure a Telegram bot token and private numeric chat ID.');
  }
  const { start, end, date } = reportWindow(scheduledTime);
  const now = Date.now();
  const attempt = crypto.randomUUID();
  const claim = await env.DB.prepare(`INSERT INTO daily_reports (report_date, state, attempt_id, lease_until, updated_at)
    VALUES (?, 'collecting', ?, ?, ?)
    ON CONFLICT(report_date) DO UPDATE SET state = 'collecting', attempt_id = excluded.attempt_id,
      lease_until = excluded.lease_until, updated_at = excluded.updated_at
    WHERE daily_reports.state = 'failed' OR (daily_reports.state = 'collecting' AND daily_reports.lease_until < ?)
    RETURNING report_date`).bind(date, attempt, now + 600000, now, now).first();
  if (!claim) {
    console.log(`[Daily report] ${date} already claimed or delivered; skipping.`);
    return;
  }
  let sending = false;
  try {
    const signal = AbortSignal.timeout(240000);
    const token = source('Google authorization', () => googleAccessToken(env, signal));
    const [traffic, signups, billing] = await Promise.all([
      source('GA4 traffic', async () => {
        const access = await token;
        if (!access) throw new Error('Google authorization unavailable.');
        return collectTraffic(env, access, date, signal);
      }),
      source('Firebase signups', async () => {
        const access = await token;
        if (!access) throw new Error('Google authorization unavailable.');
        return collectSignups(env, access, start, end, signal);
      }),
      source('Polar billing', () => collectBilling(env, start, end, now, signal)),
    ]);
    const text = formatReport({ date, sandbox: env.REPORT_POLAR_ENVIRONMENT === 'sandbox', traffic, signups, billing });
    const lock = await env.DB.prepare(`UPDATE daily_reports SET state = 'sending', updated_at = ?
      WHERE report_date = ? AND attempt_id = ? AND state = 'collecting' AND lease_until >= ? RETURNING report_date`)
      .bind(Date.now(), date, attempt, Date.now()).first();
    if (!lock) throw new Error('Daily report lease expired before delivery.');
    sending = true;
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(15000),
    });
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'ok' in body && body.ok === false) {
      sending = false;
      throw new Error(`Telegram rejected the daily report (HTTP ${response.status}).`);
    }
    if (!response.ok || !body || typeof body !== 'object' || !('ok' in body) || body.ok !== true ||
      !('result' in body) || !body.result || typeof body.result !== 'object' ||
      !('message_id' in body.result) || typeof body.result.message_id !== 'number') {
      throw new Error('Telegram delivery could not be confirmed.');
    }
    const saved = await env.DB.prepare(`UPDATE daily_reports SET state = 'sent', message_id = ?, updated_at = ?
      WHERE report_date = ? AND attempt_id = ? AND state = 'sending' RETURNING report_date`)
      .bind(body.result.message_id, Date.now(), date, attempt).first();
    if (!saved) throw new Error('Daily report delivery marker could not be saved.');
    console.log(`[Daily report] ${date} delivered${!traffic || signups === undefined || !billing ? ' with unavailable sections' : ''}.`);
  } catch {
    const state = sending ? 'uncertain' : 'failed';
    const saved = await env.DB.prepare(`UPDATE daily_reports SET state = ?, updated_at = ?
      WHERE report_date = ? AND attempt_id = ? RETURNING report_date`).bind(state, Date.now(), date, attempt).first();
    if (!saved) console.error('[Daily report] Failed to save delivery failure state.');
    // Never log provider errors: they can contain credentials, request URLs or customer data.
    throw new Error(`Daily report ${date} ${state}. Check configuration; uncertain deliveries need manual review before retry.`);
  }
}

const worker = {
  async scheduled(controller: { scheduledTime: number }, env: ReportEnv): Promise<void> {
    await deliverDailyReport(env, controller.scheduledTime);
  },
};

export default worker;
