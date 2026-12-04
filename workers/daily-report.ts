import type { D1Database } from '../lib/store/d1';
import { collectSignups, collectTraffic, GA4_FAILURE_MESSAGES, GA4ReportError, googleAccessToken, type GA4Failure, type GoogleReportConfig, type TrafficReport } from '../lib/reporting/google';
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
  trafficFailure?: GA4Failure;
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
  const moroccoTraffic = traffic?.timezone === 'Africa/Casablanca';
  return [
    `AdOptimize | Daily report${parts.sandbox ? ' [SANDBOX BILLING]' : ''}`,
    `${parts.date} | ${moroccoTraffic ? 'Signups and billing: ' : ''}00:00-24:00 UTC`,
    '',
    ...(traffic ? [
      ...(moroccoTraffic ? ['📅 Traffic: 00:00-24:00 Morocco time'] : []),
      `👀 Visits (sessions): ${traffic.sessions}`,
      `👤 Unique visitors: ${traffic.users}`,
      `📄 Page views: ${traffic.pageViews}`,
      ...(traffic.sources.length
        ? traffic.sources.map((row) => `🌐 ${safeLabel(row.source)} / ${safeLabel(row.medium)}: ${row.sessions} sessions`)
        : ['🌐 Traffic sources: no tracked traffic.']),
      ...traffic.warnings.map((warning) => `⚠️ ${warning}`),
    ] : [`⚠️ Traffic unavailable: ${parts.trafficFailure ? GA4_FAILURE_MESSAGES[parts.trafficFailure] : 'check GA4 configuration and Worker logs.'}`]),
    '',
    parts.signups === undefined ? '⚠️ Signups unavailable: check Google permissions and Worker logs.' : `📝 New accounts: ${parts.signups}`,
    '',
    ...(billing ? [
      `💳 New paid subscriptions: ${billing.newPaid}`,
      `❌ Cancellation requests: ${billing.cancellations}`,
      `✅ Active paid subscriptions: ${billing.active}`,
      `⏳ Scheduled to cancel: ${billing.pendingCancellation}`,
      `🛒 Paid orders created that day: ${billing.paidOrders}`,
      `💰 Revenue: ${billing.revenue.length ? billing.revenue.map((item) => `${item.currency} ${(item.cents / 100).toFixed(2)}`).join(', ') : '0 (no paid orders)'}`,
    ] : ['⚠️ Subscriptions unavailable: check Polar configuration and Worker logs.']),
  ].join('\n');
}

async function source<T>(name: string, collect: () => Promise<T>, onGA4Failure?: (reason: GA4Failure) => void): Promise<T | undefined> {
  try { return await collect(); }
  catch (error) {
    if (error instanceof GA4ReportError && onGA4Failure) {
      onGA4Failure(error.reason);
      console.error(`[Daily report] ${name} unavailable: ${GA4_FAILURE_MESSAGES[error.reason]}`);
    } else {
      console.error(`[Daily report] ${name} unavailable. Check source configuration, permissions, quotas and response format.`);
    }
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
    let trafficFailure: GA4Failure | undefined;
    const [traffic, signups, billing] = await Promise.all([
      source('GA4 traffic', async () => {
        const access = await token;
        if (!access) throw new Error('Google authorization unavailable.');
        return collectTraffic(env, access, date, signal);
      }, (reason) => { trafficFailure = reason; }),
      source('Firebase signups', async () => {
        const access = await token;
        if (!access) throw new Error('Google authorization unavailable.');
        return collectSignups(env, access, start, end, signal);
      }),
      source('Polar billing', () => collectBilling(env, start, end, now, signal)),
    ]);
    const text = formatReport({ date, sandbox: env.REPORT_POLAR_ENVIRONMENT === 'sandbox', traffic, trafficFailure, signups, billing });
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
