import type { Campaign } from '@/types/adoptimize';
import type { CalculatedPeriodMetrics } from '@/lib/metrics-calculator';
import { invalidArgument } from '@/lib/mcp/errors';
import { validateAuditOptions } from './audit';
import { accountToday, dateFilter, micros, previousPeriod, resolveDateRange, runGaql, type GoogleAdsContext } from './gaql';
import { finalizeMetrics, getAccountInfo } from './reporting';

export async function runDashboardDateRangeReport(context: GoogleAdsContext, input: Record<string, unknown>) {
  const options = validateAuditOptions(input);
  if (!options.startDate || !options.endDate) throw invalidArgument('Choose valid start and end dates.');
  const campaignId = input.campaignId;
  if (campaignId !== undefined && (typeof campaignId !== 'string' || !/^\d+$/.test(campaignId))) {
    throw invalidArgument('Choose a valid campaign ID.');
  }
  const account = await getAccountInfo(context);
  if (account.isManager) throw invalidArgument('Select a client Google Ads account, not a manager account.');
  const dateRange = resolveDateRange(options, account.timeZone);
  if (dateRange.endDate > accountToday(account.timeZone).toISOString().slice(0, 10)) {
    throw invalidArgument('The selected period cannot include future dates in the account time zone.');
  }
  const previousRange = previousPeriod(dateRange);
  const rows = await runGaql(context, `
    SELECT segments.date, metrics.impressions, metrics.clicks, metrics.cost_micros,
           metrics.conversions, metrics.conversions_value
    FROM campaign
    WHERE campaign.status != 'REMOVED'
      ${campaignId ? `AND campaign.id = ${campaignId}` : ''}
      AND ${dateFilter({ ...dateRange, startDate: previousRange.startDate })}
    ORDER BY segments.date
  `);
  const totals = () => ({ cost: 0, impressions: 0, clicks: 0, conversions: 0, conversionValue: 0 });
  const current = totals();
  const previous = totals();
  const daily = new Map<string, ReturnType<typeof totals>>();
  for (const row of rows) {
    const date = String(row.segments?.date || '');
    if (date < previousRange.startDate || date > dateRange.endDate) continue;
    const values = {
      cost: micros(row.metrics?.costMicros) || 0,
      impressions: Number(row.metrics?.impressions || 0),
      clicks: Number(row.metrics?.clicks || 0),
      conversions: Number(row.metrics?.conversions || 0),
      conversionValue: Number(row.metrics?.conversionsValue || 0),
    };
    const day = daily.get(date) || totals();
    const period = date >= dateRange.startDate ? current : previous;
    for (const key of Object.keys(values) as Array<keyof typeof values>) {
      day[key] += values[key];
      period[key] += values[key];
    }
    daily.set(date, day);
  }
  const calculate = (values: ReturnType<typeof totals>): CalculatedPeriodMetrics => {
    const metrics = finalizeMetrics(values);
    return {
      spend: metrics.cost, impressions: metrics.impressions, clicks: metrics.clicks,
      conversions: metrics.conversions, conversionValue: metrics.conversionValue,
      ctr: metrics.ctr ?? 0, cpc: metrics.avgCpc ?? 0, cpa: metrics.cpa ?? 0,
      roas: metrics.roas ?? 0, conversionRate: metrics.conversionRate ?? 0,
    };
  };
  const historicalPoints: Campaign['historicalPoints'] = [];
  const day = new Date(`${previousRange.startDate}T12:00:00Z`);
  while (day.toISOString().slice(0, 10) <= dateRange.endDate) {
    const date = day.toISOString().slice(0, 10);
    historicalPoints.push({ date, ...calculate(daily.get(date) || totals()) });
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return {
    dateRange, previousRange, currency: account.currency,
    current: calculate(current), previous: calculate(previous), historicalPoints,
  };
}

export type DashboardDateRangeReport = Awaited<ReturnType<typeof runDashboardDateRangeReport>>;
