'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { MetricCard } from '@/components/dashboard/metric-card';
import { PerformanceChart } from '@/components/dashboard/performance-chart';
import { CampaignDetailDrawer } from '@/components/campaigns/campaign-detail-drawer';
import { KpiCustomizerModal } from '@/components/dashboard/kpi-customizer-modal';
import { DashboardSkeleton } from '@/components/dashboard/dashboard-skeleton';
import { DashboardAnalyticsSections } from '@/components/dashboard/dashboard-analytics-sections';
import { useAdOptimize } from '@/context/adoptimize-context';
import { useClickOutside } from '@/hooks/use-click-outside';
import {
  calculateCampaignsMetrics,
  buildMetricCardData,
  DEFAULT_KPI_ORDER,
  KPI_DEFINITIONS,
  getCurrencySymbol,
} from '@/lib/metrics-calculator';
import {
  DollarSign,
  TrendingUp,
  Target,
  Percent,
  Sliders,
  Filter,
  Calendar,
  ChevronDown,
  Layers,
  ArrowRight,
  ShieldCheck,
  Check,
  X,
  Eye,
  MousePointer,
  BarChart2,
  PieChart,
} from 'lucide-react';
import { Campaign, DateRangePeriod, KpiMetricId, AnomalyAlert } from '@/types/adoptimize';

const METRIC_ICONS: Record<KpiMetricId, React.ComponentType<{ className?: string }>> = {
  spend: DollarSign,
  impressions: Eye,
  clicks: MousePointer,
  ctr: BarChart2,
  cpc: DollarSign,
  conversions: Target,
  conversionRate: Percent,
  cpa: Percent,
  conversionValue: TrendingUp,
  roas: PieChart,
};

import { withAdOptimize } from '@/components/providers/with-adoptimize';
import { getCleanInitialState } from '@/lib/data-provider';
import { authenticatedFetch } from '@/lib/authenticated-fetch';
import type { DashboardDateRangeReport } from '@/lib/google-ads/dashboard-report';

export const DashboardClientView = withAdOptimize(function DashboardClientViewInner({ hasProAccess = true }: { hasProAccess?: boolean }) {
  const {
    state: accountState,
    setState,
    user,
    authLoading,
    isInitialLoading,
    setShowConnectModal,
    showToast,
    handleSaveCampaign,
    selectedCampaign,
    setSelectedCampaign,
    isSyncing,
    syncCooldownRemaining,
    lastSyncTimestamp,
    handleSync,
  } = useAdOptimize();

  const state = hasProAccess ? accountState : { ...getCleanInitialState(), account: accountState.account };
  const { account, campaigns, keywords, searchTerms, deviceBreakdown, networkBreakdown } = state;

  // 1. Campaign Filter State: 'ALL' or specific campaign id (persisted in localStorage)
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('adoptimize_selected_campaign_id');
        if (saved) return saved;
      } catch {
        // ignore
      }
    }
    return 'ALL';
  });
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const campaignDropdownRef = useClickOutside<HTMLDivElement>(() => setShowCampaignDropdown(false), showCampaignDropdown);

  // 2. Date Range Filter State (persisted in localStorage)
  const [dateRange, setDateRange] = useState<DateRangePeriod>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('adoptimize_selected_date_range') as DateRangePeriod;
        if (saved) return saved;
      } catch {
        // ignore
      }
    }
    return 'LAST_7_DAYS';
  });
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const dateDropdownRef = useClickOutside<HTMLDivElement>(() => setShowDateDropdown(false), showDateDropdown);

  const [customDays, setCustomDays] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = Number(window.localStorage.getItem('adoptimize_custom_days'));
        if (saved && !isNaN(saved)) return saved;
      } catch {
        // ignore
      }
    }
    return 14;
  });
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        return window.localStorage.getItem('adoptimize_custom_start_date') || '';
      } catch {
        // ignore
      }
    }
    return '';
  });
  const [customEndDate, setCustomEndDate] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        return window.localStorage.getItem('adoptimize_custom_end_date') || '';
      } catch {
        // ignore
      }
    }
    return '';
  });
  const [appliedCustomRange, setAppliedCustomRange] = useState(() => ({
    startDate: customStartDate, endDate: customEndDate,
  }));
  const [customResult, setCustomResult] = useState<{
    key: string; report?: DashboardDateRangeReport; error?: string;
  } | null>(null);
  const [customRetry, setCustomRetry] = useState(0);
  const isAccountConnected = Boolean(
    account.isConnected && account.clientCustomerId && account.clientCustomerId !== 'Not Connected'
  );
  const needsCustomReport = dateRange === 'CUSTOM' && isAccountConnected && hasProAccess;
  const customRequestKey = JSON.stringify([
    user?.uid, account.clientCustomerId, selectedCampaignId,
    appliedCustomRange.startDate, appliedCustomRange.endDate, lastSyncTimestamp, customRetry,
  ]);
  const customReport = needsCustomReport && customResult?.key === customRequestKey ? customResult.report : undefined;
  const customError = needsCustomReport && customResult?.key === customRequestKey ? customResult.error : undefined;

  useEffect(() => {
    if (!needsCustomReport || authLoading || isInitialLoading) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await authenticatedFetch('/api/google-ads/report', {
          method: 'POST', signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            view: 'dashboard', ...appliedCustomRange,
            ...(selectedCampaignId === 'ALL' ? {} : { campaignId: selectedCampaignId.replace(/^camp-live-/, '') }),
          }),
        });
        const data: { report?: DashboardDateRangeReport; error?: string } = await response.json();
        if (!response.ok || !data.report) throw new Error(data.error || 'Google Ads returned no date-range data.');
        if (!controller.signal.aborted) setCustomResult({ key: customRequestKey, report: data.report });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('[Dashboard] Date-range request failed:', error);
        setCustomResult({
          key: customRequestKey,
          error: error instanceof Error ? error.message : 'The selected date range could not be loaded.',
        });
      }
    };
    void load();
    return () => controller.abort();
  }, [needsCustomReport, authLoading, isInitialLoading, customRequestKey, appliedCustomRange, selectedCampaignId]);

  const handleSelectCampaign = (id: string) => {
    setSelectedCampaignId(id);
    setShowCampaignDropdown(false);
    try {
      window.localStorage.setItem('adoptimize_selected_campaign_id', id);
    } catch {
      // ignore
    }
  };

  const handleSelectDateRange = (range: DateRangePeriod) => {
    if (range === 'CUSTOM') {
      setShowDateDropdown(true);
      setShowCustomPicker(true);
      return;
    }
    setDateRange(range);
    setShowDateDropdown(false);
    setShowCustomPicker(false);
    try {
      window.localStorage.setItem('adoptimize_selected_date_range', range);
    } catch {
      // ignore
    }
  };

  // 3. Customizable KPI Cards State (persisted in localStorage)
  const [activeKpis, setActiveKpis] = useState<KpiMetricId[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem('adoptimize_kpi_preferences');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch {
        // Fall back to default
      }
    }
    return DEFAULT_KPI_ORDER;
  });
  const [isKpiModalOpen, setIsKpiModalOpen] = useState(false);

  // Save KPI preferences handler
  const handleSaveKpis = (newKpis: KpiMetricId[]) => {
    setActiveKpis(newKpis);
    try {
      localStorage.setItem('adoptimize_kpi_preferences', JSON.stringify(newKpis));
      showToast('KPI preferences updated');
    } catch {
      // Ignored
    }
  };

  // Filter campaigns based on selectedCampaignId
  const filteredCampaigns = useMemo(() => {
    if (selectedCampaignId === 'ALL') {
      return campaigns;
    }
    return campaigns.filter((c) => c.id === selectedCampaignId);
  }, [campaigns, selectedCampaignId]);

  // Compute live current & previous period metrics
  const { current: currentMetrics, previous: previousMetrics, periodLabel } = useMemo(() => {
    if (customReport) return {
      current: customReport.current,
      previous: customReport.previous,
      periodLabel: `vs. ${customReport.previousRange.startDate} to ${customReport.previousRange.endDate}`,
    };
    return calculateCampaignsMetrics(filteredCampaigns, dateRange, customDays);
  }, [filteredCampaigns, dateRange, customDays, customReport]);

  // Build card data for all 10 metrics with deltas
  const allCardData = useMemo(() => {
    return buildMetricCardData(currentMetrics, previousMetrics, periodLabel, account.currency);
  }, [currentMetrics, previousMetrics, periodLabel, account.currency]);

  const handleToggleCampaignStatus = async (campaignId: string) => {
    const target = campaigns.find((c) => c.id === campaignId);
    if (!target) return;
    const newStatus = target.status === 'ENABLED' ? 'PAUSED' : 'ENABLED';
    const updated = { ...target, status: newStatus as any };
    await handleSaveCampaign(updated);
  };

  const handleUpdateBudget = async (campaignId: string, newBudget: number) => {
    const target = campaigns.find((c) => c.id === campaignId);
    if (!target) return;
    const updated = { ...target, budgetDaily: newBudget };
    await handleSaveCampaign(updated);
  };

  const getDateLabel = (p: DateRangePeriod) => {
    switch (p) {
      case 'TODAY':
        return 'Today';
      case 'YESTERDAY':
        return 'Yesterday';
      case 'LAST_2_DAYS':
        return 'Last 2 Days';
      case 'LAST_7_DAYS':
        return 'Last 7 Days';
      case 'LAST_14_DAYS':
        return 'Last 14 Days';
      case 'LAST_30_DAYS':
        return 'Last 30 Days';
      case 'THIS_MONTH':
        return 'This Month';
      case 'LAST_MONTH':
        return 'Last Month';
      case 'CUSTOM':
        return `${appliedCustomRange.startDate} to ${appliedCustomRange.endDate}`;
      case 'ALL_TIME':
        return 'All Time';
      default:
        return 'Last 7 Days';
    }
  };

  const handleApplyCustomDates = () => {
    if (customStartDate && customEndDate) {
      if (customStartDate > customEndDate) {
        showToast('Start date must not be after end date.');
        return;
      }
      const diffDays = (Date.parse(customEndDate) - Date.parse(customStartDate)) / 86_400_000 + 1;
      if (!Number.isFinite(diffDays) || diffDays < 1 || diffDays > 366) {
        showToast('Choose a valid date range of 366 days or fewer.');
        return;
      }
      setCustomDays(diffDays);
      setAppliedCustomRange({ startDate: customStartDate, endDate: customEndDate });
      setDateRange('CUSTOM');
      setShowCustomPicker(false);
      setShowDateDropdown(false);
      try {
        window.localStorage.setItem('adoptimize_selected_date_range', 'CUSTOM');
        window.localStorage.setItem('adoptimize_custom_days', String(diffDays));
        window.localStorage.setItem('adoptimize_custom_start_date', customStartDate);
        window.localStorage.setItem('adoptimize_custom_end_date', customEndDate);
      } catch {
        // ignore
      }
    }
  };

  // Loading skeleton active during auth or initial profile hydration
  const isDataStillLoading = isInitialLoading || authLoading;

  if (isDataStillLoading) {
    return (
      <AppShell title="Overview" proLocked={!hasProAccess}>
        <DashboardSkeleton />
      </AppShell>
    );
  }

  return (
    <AppShell title="Overview" proLocked={!hasProAccess}>
      <div className="space-y-6">
        {/* Production Onboarding Banner when Google Ads account is not connected */}
        {!isAccountConnected && (
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-3xl p-5 sm:p-7 text-white shadow-lg border border-slate-700/60 relative overflow-hidden animate-in fade-in duration-200">
            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FBBF24]/20 text-[#6D28D9] border border-[#FBBF24]/30 text-xs font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>Production Environment</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white">
                Connect your active Google Ads account to start monitoring
              </h2>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                Link your Google Ads account to review live performance, investigate campaign issues, and prepare supported optimization proposals.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(true)}
                  className="px-4 sm:px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <span>Connect Google Ads (1-Click)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-slate-400">
                  Standard Google OAuth · Read &amp; Optimize permissions
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Responsive Control & Filter Toolbar */}
        <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-4 border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Left: Campaign & Date Selectors */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Date Range Selector */}
            <div ref={dateDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowDateDropdown(!showDateDropdown);
                  setShowCampaignDropdown(false);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200/90 rounded-xl shadow-2xs hover:bg-slate-100 text-xs text-slate-700 transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold text-slate-900">{getDateLabel(dateRange)}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {showDateDropdown && (
                <div className="absolute left-0 mt-2 w-56 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-2 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    Select Date Range
                  </div>
                  <div className="p-1 space-y-0.5">
                    {[
                      { id: 'TODAY' as DateRangePeriod, label: 'Today' },
                      { id: 'YESTERDAY' as DateRangePeriod, label: 'Yesterday' },
                      { id: 'LAST_2_DAYS' as DateRangePeriod, label: 'Last 2 Days' },
                      { id: 'LAST_7_DAYS' as DateRangePeriod, label: 'Last 7 Days' },
                      { id: 'LAST_14_DAYS' as DateRangePeriod, label: 'Last 14 Days' },
                      { id: 'LAST_30_DAYS' as DateRangePeriod, label: 'Last 30 Days' },
                      { id: 'THIS_MONTH' as DateRangePeriod, label: 'This Month' },
                      { id: 'LAST_MONTH' as DateRangePeriod, label: 'Last Month' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectDateRange(opt.id)}
                        className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                          dateRange === opt.id
                            ? 'bg-[#FFFBEB] text-[#78350F] font-bold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}

                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setShowCustomPicker(!showCustomPicker)}
                        className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                          dateRange === 'CUSTOM'
                            ? 'bg-[#FFFBEB] text-[#78350F] font-bold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>Custom Range</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCustomPicker ? 'rotate-180' : ''}`} />
                      </button>

                      {showCustomPicker && (
                        <div className="p-2 space-y-2 bg-slate-50 rounded-xl mt-1 text-xs">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Start Date</label>
                            <input
                              type="date"
                              aria-label="Start Date"
                              value={customStartDate}
                              onChange={(e) => setCustomStartDate(e.target.value)}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">End Date</label>
                            <input
                              type="date"
                              aria-label="End Date"
                              min={customStartDate || undefined}
                              value={customEndDate}
                              onChange={(e) => setCustomEndDate(e.target.value)}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleApplyCustomDates}
                            disabled={!customStartDate || !customEndDate || customStartDate > customEndDate}
                            className="w-full py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer"
                          >
                            Apply Range
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>


          </div>

          {/* Right: Info & Customize KPIs Button */}
          <div className="flex items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              {filteredCampaigns.length} {filteredCampaigns.length === 1 ? 'campaign' : 'campaigns'} · {getDateLabel(dateRange)}
            </span>
            <button
              type="button"
              onClick={() => setIsKpiModalOpen(true)}
              className="px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer ml-auto md:ml-0"
            >
              <Sliders className="w-3.5 h-3.5 text-[#B45309]" />
              <span>Customize KPIs</span>
            </button>
          </div>
        </div>

        {needsCustomReport && !customReport ? (
          customError ? (
            <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
              {customError}
              <button type="button" onClick={() => setCustomRetry((value) => value + 1)} className="ml-3 font-semibold underline">Try again</button>
            </div>
          ) : (
            <div role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
              Loading selected dates from Google Ads...
            </div>
          )
        ) : (
        <>
        {/* 1. Customizable KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {activeKpis.map((kpiId) => {
            const card = allCardData[kpiId];
            if (!card) return null;
            const Icon = METRIC_ICONS[kpiId] || DollarSign;

            return (
              <MetricCard
                key={kpiId}
                label={card.label}
                value={card.value}
                changeText={card.changeText}
                isPositiveChange={card.isPositiveChange}
                isNegativeBad={card.isNegativeBad}
                icon={Icon as any}
                subContext={card.subContext}
              />
            );
          })}
        </div>

        {/* Performance Overview Chart */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
          <div className="xl:col-span-2 min-w-0">
            <PerformanceChart
              selectedPeriod={dateRange}
              onSelectPeriod={handleSelectDateRange}
              campaigns={filteredCampaigns}
              customDays={customDays}
              currency={account.currency}
              customReport={customReport}
            />
          </div>
          <div className="rounded-3xl bg-slate-950 p-6 text-white shadow-sm flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#FDE68A]">AI Marketing Agent</div>
              <h2 className="mt-3 text-xl font-bold">Ask your AI marketing agent anything.</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">Get clear answers about campaign performance, wasted spend and your next best optimization.</p>
            </div>
            <a href="/chat" className="mt-6 inline-flex w-fit items-center rounded-xl bg-[#FBBF24] px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300">Open AI Marketing Agent</a>
          </div>
        </div>

        {customReport && (
          <p className="text-xs text-slate-500">
            KPIs, performance chart and spend below use the selected dates. Distribution and top elements reflect the last account sync.
          </p>
        )}
        <DashboardAnalyticsSections
          campaigns={filteredCampaigns}
          keywords={keywords}
          searchTerms={searchTerms}
          deviceBreakdown={deviceBreakdown}
          networkBreakdown={networkBreakdown}
          currentMetrics={currentMetrics}
          currency={account.currency}
          monthlySpendCap={account.monthlySpendCap}
          onOpenCampaign={(campaign) => setSelectedCampaign(campaign)}
        />
        </>
        )}
      </div>

      {/* KPI Customizer Modal */}
      <KpiCustomizerModal
        isOpen={isKpiModalOpen}
        onClose={() => setIsKpiModalOpen(false)}
        activeKpis={activeKpis}
        onSaveKpis={handleSaveKpis}
      />

      {/* Campaign Detail Drawer */}
      {selectedCampaign && (
        <CampaignDetailDrawer
          campaign={selectedCampaign}
          isOpen={Boolean(selectedCampaign)}
          onClose={() => setSelectedCampaign(null)}
          onUpdateBudget={(newBudget) => handleUpdateBudget(selectedCampaign.id, newBudget)}
          onToggleStatus={() => handleToggleCampaignStatus(selectedCampaign.id)}
          keywords={keywords.filter((k) => k.campaignId === selectedCampaign.id)}
          searchTerms={searchTerms.filter((st) => st.campaignId === selectedCampaign.id)}
          userEmail={user?.email}
        />
      )}
    </AppShell>
  );
});
