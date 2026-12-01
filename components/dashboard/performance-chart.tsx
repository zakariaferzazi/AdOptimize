'use client';

import React, { useState, useMemo, useRef } from 'react';
import { ChevronDown, ArrowUpRight, TrendingUp, TrendingDown, Layers, Calendar, DollarSign, Target, MousePointer } from 'lucide-react';
import { DateRangePeriod, Campaign } from '@/types/adoptimize';
import { useClickOutside } from '@/hooks/use-click-outside';
import { formatCurrency, getCurrencySymbol } from '@/lib/metrics-calculator';
import type { DashboardDateRangeReport } from '@/lib/google-ads/dashboard-report';

export type ChartMetric = 'spend' | 'conversionValue' | 'conversions' | 'cpa' | 'roas' | 'ctr' | 'cpc';

interface PerformanceChartProps {
  selectedPeriod: DateRangePeriod;
  onSelectPeriod: (period: DateRangePeriod) => void;
  campaigns?: Campaign[];
  customDays?: number;
  currency?: string;
  customReport?: DashboardDateRangeReport;
}

export function PerformanceChart({
  selectedPeriod,
  onSelectPeriod,
  campaigns = [],
  customDays = 14,
  currency = 'USD',
  customReport,
}: PerformanceChartProps) {
  const [activeMetric, setActiveMetric] = useState<ChartMetric>('spend');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);
  const periodDropdownRef = useClickOutside<HTMLDivElement>(() => setShowPeriodDropdown(false), showPeriodDropdown);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  // Dynamically compute time series based on selected period and active campaigns
  const daysData = useMemo(() => {
    if (campaigns.length === 0 && !customReport) {
      return [];
    }

    // Check if campaigns have real historical daily points from Google Ads
    const points = customReport?.historicalPoints ?? campaigns.flatMap((c) => c.historicalPoints || []);
    const hasRealHistory = points.length > 0;

    if (hasRealHistory) {
      const datesMap = new Map<string, { spend: number; conversions: number; convValue: number; clicks: number; impressions: number }>();

      points.forEach((p) => {
        if (!datesMap.has(p.date)) {
          datesMap.set(p.date, { spend: 0, conversions: 0, convValue: 0, clicks: 0, impressions: 0 });
        }
        const item = datesMap.get(p.date)!;
        item.spend += p.spend || 0;
        item.conversions += p.conversions || 0;
        item.convValue += p.conversionValue || 0;
        item.clicks += p.clicks || 0;
        item.impressions += p.impressions || 0;
      });

      const sortedDates = Array.from(datesMap.keys()).sort();
      if (sortedDates.length === 0) return [];

      let selectedDates = sortedDates;
      let offset = 7;

      if (selectedPeriod === 'TODAY') {
        // Show recent daily trajectory ending with Today (up to 7 days)
        selectedDates = sortedDates.slice(-Math.min(7, sortedDates.length));
        offset = 1;
      } else if (selectedPeriod === 'YESTERDAY') {
        // Show recent daily trajectory ending with Yesterday
        const yesterdayEnd = sortedDates.length > 1 ? sortedDates.slice(0, -1) : sortedDates;
        selectedDates = yesterdayEnd.slice(-Math.min(7, yesterdayEnd.length));
        offset = 1;
      } else if (selectedPeriod === 'LAST_2_DAYS') {
        selectedDates = sortedDates.slice(-2);
        offset = 2;
      } else if (selectedPeriod === 'LAST_7_DAYS') {
        selectedDates = sortedDates.slice(-7);
        offset = 7;
      } else if (selectedPeriod === 'LAST_14_DAYS') {
        selectedDates = sortedDates.slice(-14);
        offset = 14;
      } else if (selectedPeriod === 'LAST_30_DAYS') {
        selectedDates = sortedDates.slice(-30);
        offset = 30;
      } else if (selectedPeriod === 'THIS_MONTH') {
        const todayDate = new Date();
        const daysInMonth = todayDate.getDate();
        selectedDates = sortedDates.slice(-Math.min(daysInMonth, sortedDates.length));
        offset = daysInMonth;
      } else if (selectedPeriod === 'CUSTOM') {
        selectedDates = customReport
          ? sortedDates.filter((date) => date >= customReport.dateRange.startDate && date <= customReport.dateRange.endDate)
          : sortedDates.slice(-Math.max(1, customDays));
        offset = customReport
          ? (Date.parse(customReport.dateRange.endDate) - Date.parse(customReport.dateRange.startDate)) / 86_400_000 + 1
          : Math.max(1, customDays);
      } else if (selectedPeriod === 'ALL_TIME') {
        selectedDates = sortedDates;
        offset = Math.max(1, Math.round(sortedDates.length / 2));
      }

      if (selectedDates.length > 0) {
        return selectedDates.map((ds) => {
          const item = datesMap.get(ds)!;
          const dObj = new Date(ds + 'T00:00:00');
          const label = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          const dateFull = dObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

          const daySpend = Number(item.spend.toFixed(2));
          const dayConversions = item.conversions;
          const dayConversionValue = Number(item.convValue.toFixed(2));
          const dayClicks = item.clicks;
          const dayImpressions = item.impressions;

          const cpa = dayConversions > 0 ? daySpend / dayConversions : 0;
          const roas = daySpend > 0 ? dayConversionValue / daySpend : 0;
          const ctr = dayImpressions > 0 ? (dayClicks / dayImpressions) * 100 : 0;
          const cpc = dayClicks > 0 ? daySpend / dayClicks : 0;

          // Lookup real prior period day from Google Ads historical points
          const dateIdx = sortedDates.indexOf(ds);
          const prevIdx = dateIdx - offset;
          const previousDate = new Date(ds + 'T12:00:00Z');
          previousDate.setUTCDate(previousDate.getUTCDate() - offset);
          const prevItem = customReport
            ? datesMap.get(previousDate.toISOString().slice(0, 10))
            : prevIdx >= 0 ? datesMap.get(sortedDates[prevIdx]) : null;

          const prevDaySpend = prevItem ? Number(prevItem.spend.toFixed(2)) : 0;
          const prevDayConversions = prevItem ? prevItem.conversions : 0;
          const prevDayConversionValue = prevItem ? Number(prevItem.convValue.toFixed(2)) : 0;
          const prevDayClicks = prevItem ? prevItem.clicks : 0;
          const prevDayImpressions = prevItem ? prevItem.impressions : 0;

          const prevCpa = prevDayConversions > 0 ? prevDaySpend / prevDayConversions : 0;
          const prevRoas = prevDaySpend > 0 ? prevDayConversionValue / prevDaySpend : 0;
          const prevCtr = prevDayImpressions > 0 ? (prevDayClicks / prevDayImpressions) * 100 : 0;
          const prevCpc = prevDayClicks > 0 ? prevDaySpend / prevDayClicks : 0;

          return {
            label,
            dateFull,
            current: {
              spend: daySpend,
              conversions: dayConversions,
              conversionValue: dayConversionValue,
              cpa: Math.round(cpa * 100) / 100,
              roas: Math.round(roas * 100) / 100,
              ctr: Math.round(ctr * 10) / 10,
              cpc: Math.round(cpc * 100) / 100,
            },
            previous: {
              spend: prevDaySpend,
              conversions: prevDayConversions,
              conversionValue: prevDayConversionValue,
              cpa: Math.round(prevCpa * 100) / 100,
              roas: Math.round(prevRoas * 100) / 100,
              ctr: Math.round(prevCtr * 10) / 10,
              cpc: Math.round(prevCpc * 100) / 100,
            },
          };
        });
      }
    }

    return [];
  }, [campaigns, selectedPeriod, customDays, customReport]);

  // Helper to format values based on metric
  const formatMetricVal = (val: number, metric: ChartMetric) => {
    switch (metric) {
      case 'spend':
      case 'conversionValue':
        return formatCurrency(val, currency, 2);
      case 'cpa':
      case 'cpc':
        return formatCurrency(val, currency, 2);
      case 'roas':
        return `${val.toFixed(2)}x`;
      case 'ctr':
        return `${val.toFixed(2)}%`;
      case 'conversions':
        return val.toLocaleString();
    }
  };

  const getMetricTitle = (m: ChartMetric) => {
    switch (m) {
      case 'spend': return 'Total Spend';
      case 'conversionValue': return 'Conversion Value (Revenue)';
      case 'conversions': return 'Conversions';
      case 'roas': return 'ROAS';
      case 'cpa': return 'CPA';
      case 'ctr': return 'CTR';
      case 'cpc': return 'Avg. CPC';
    }
  };

  const currentValues = daysData.map((d) => d.current[activeMetric]);
  const prevValues = daysData.map((d) => d.previous[activeMetric]);

  const allVals = [...currentValues, ...prevValues];
  const maxVal = allVals.length > 0 ? Math.max(...allVals) * 1.25 || 100 : 100;
  const minVal = 0;

  const width = 680;
  const height = 220;
  const paddingX = 40;
  const paddingY = 30;

  const getCoordinates = (values: number[]) => {
    if (values.length === 1 && customReport) {
      return [{ x: width / 2, y: height - paddingY - (values[0] / (maxVal || 1)) * (height - 2 * paddingY) }];
    }
    if (values.length <= 1) return [];
    return values.map((val, idx) => {
      const x = paddingX + (idx / (values.length - 1)) * (width - 2 * paddingX);
      const denominator = maxVal - minVal || 1;
      const y = height - paddingY - ((val - minVal) / denominator) * (height - 2 * paddingY);
      return { x, y };
    });
  };

  const createSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
    if (pts.length < 2) return '';
    let d = `M ${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = i > 0 ? pts[i - 1] : pts[0];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = i !== pts.length - 2 ? pts[i + 2] : p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    return d;
  };

  const primaryCoords = getCoordinates(currentValues);
  const secondaryCoords = getCoordinates(prevValues);

  const primaryPath = createSmoothPath(primaryCoords);
  const secondaryPath = createSmoothPath(secondaryCoords);
  const primaryAreaPath =
    primaryCoords.length > 0
      ? `${primaryPath} L ${primaryCoords[primaryCoords.length - 1].x},${height - paddingY} L ${primaryCoords[0].x},${height - paddingY} Z`
      : '';

  const hoveredIdx = hoverIndex !== null ? hoverIndex : primaryCoords.length - 1;
  const hoveredPoint = primaryCoords[hoveredIdx] || null;
  const hoveredData = daysData[hoveredIdx] || null;
  const dateLabelIndexes = useMemo(() => {
    if (daysData.length <= 8) return daysData.map((_, index) => index);
    const indexes = new Set<number>([0, daysData.length - 1]);
    const step = (daysData.length - 1) / 6;
    for (let index = 1; index < 6; index += 1) {
      indexes.add(Math.round(index * step));
    }
    return Array.from(indexes).sort((a, b) => a - b);
  }, [daysData]);

  const getPeriodLabel = (p: DateRangePeriod) => {
    switch (p) {
      case 'TODAY': return 'Today';
      case 'YESTERDAY': return 'Yesterday';
      case 'LAST_2_DAYS': return 'Last 2 Days';
      case 'LAST_7_DAYS': return 'Last 7 Days';
      case 'LAST_14_DAYS': return 'Last 14 Days';
      case 'LAST_30_DAYS': return 'Last 30 Days';
      case 'THIS_MONTH': return 'This Month';
      case 'LAST_MONTH': return 'Last Month';
      case 'CUSTOM': return customReport
        ? `${customReport.dateRange.startDate} to ${customReport.dateRange.endDate}`
        : `Custom (${customDays}d)`;
      case 'ALL_TIME': return 'All Time';
      default: return 'Last 30 Days';
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between select-none">
      {/* Top Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Performance Overview
            </h2>
            <span className="text-xs font-bold text-[#B45309] bg-[#FFFBEB] px-2 py-0.5 rounded-full border border-[#FDE68A]/60">
              {getMetricTitle(activeMetric)}
            </span>
          </div>

          {/* Metric Selector Tabs */}
          <div className="flex items-center gap-1.5 mt-2 overflow-x-auto py-1">
            {[
              { id: 'spend' as ChartMetric, label: 'Spend' },
              { id: 'conversionValue' as ChartMetric, label: 'Revenue' },
              { id: 'conversions' as ChartMetric, label: 'Conversions' },
              { id: 'roas' as ChartMetric, label: 'ROAS' },
              { id: 'cpa' as ChartMetric, label: 'CPA' },
              { id: 'ctr' as ChartMetric, label: 'CTR' },
              { id: 'cpc' as ChartMetric, label: 'CPC' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveMetric(tab.id)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
                  activeMetric === tab.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Legend & Date Range Dropdown */}
        <div className="flex items-center gap-3">
          {/* Legend dots */}
          <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6D28D9]" />
              <span>Current</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 border border-slate-400" />
              <span>Previous</span>
            </div>
          </div>

          {/* Period Selector Dropdown */}
          <div ref={periodDropdownRef} className="relative">
            <button
              onClick={() => setShowPeriodDropdown(!showPeriodDropdown)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>{getPeriodLabel(selectedPeriod)}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showPeriodDropdown && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-30 animate-in fade-in zoom-in-95 duration-75">
                {[
                  { id: 'TODAY' as DateRangePeriod, label: 'Today' },
                  { id: 'YESTERDAY' as DateRangePeriod, label: 'Yesterday' },
                  { id: 'LAST_2_DAYS' as DateRangePeriod, label: 'Last 2 Days' },
                  { id: 'LAST_7_DAYS' as DateRangePeriod, label: 'Last 7 Days' },
                  { id: 'LAST_14_DAYS' as DateRangePeriod, label: 'Last 14 Days' },
                  { id: 'LAST_30_DAYS' as DateRangePeriod, label: 'Last 30 Days' },
                  { id: 'THIS_MONTH' as DateRangePeriod, label: 'This Month' },
                  { id: 'LAST_MONTH' as DateRangePeriod, label: 'Last Month' },
                  { id: 'CUSTOM' as DateRangePeriod, label: 'Custom Range' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectPeriod(item.id);
                      setShowPeriodDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-medium rounded-xl transition-colors cursor-pointer ${
                      selectedPeriod === item.id
                        ? 'bg-[#FFFBEB] text-[#78350F] font-bold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SVG Canvas Area */}
      {daysData.length === 0 ? (
        <div className="h-[240px] flex flex-col items-center justify-center text-center p-6 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 mt-4">
          <div className="w-10 h-10 rounded-2xl bg-[#FFFBEB] text-[#B45309] flex items-center justify-center mb-3">
            <TrendingUp className="w-5 h-5 stroke-[2.2]" />
          </div>
          <h4 className="text-sm font-bold text-slate-800">No Campaign Activity in this Period</h4>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            Zero ad spend or conversions recorded for this date selection. Select another campaign or broader date range.
          </p>
        </div>
      ) : (
        <>
          {/* Live Hover/Selected Value Summary Strip (Non-obstructive, shows full context cleanly) */}
          {hoveredData && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-slate-50/90 rounded-2xl border border-slate-200/80 text-xs mt-3 select-none">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800 text-xs">
                  {hoveredData.dateFull}
                </span>
                <span className="text-[10px] font-mono text-[#92400E] bg-[#FEF3C7]/70 px-1.5 py-0.5 rounded border border-[#FDE68A] font-semibold">
                  {hoveredData.label}
                </span>
              </div>

              <div className="flex items-center gap-3.5 text-xs">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-slate-500 text-[11px] font-medium">{getMetricTitle(activeMetric)}:</span>
                  <span className="font-mono font-bold text-slate-950 text-sm text-[#B45309]">
                    {formatMetricVal(Number(hoveredData.current[activeMetric] || 0), activeMetric)}
                  </span>
                </div>

                {Number(hoveredData.previous[activeMetric] || 0) > 0 && (() => {
                  const curVal = Number(hoveredData.current[activeMetric] || 0);
                  const prevVal = Number(hoveredData.previous[activeMetric] || 0);
                  const diffPercent = ((curVal - prevVal) / prevVal) * 100;
                  const isPositiveChange = diffPercent >= 0;
                  const isGood = (activeMetric === 'cpa' || activeMetric === 'cpc') ? !isPositiveChange : isPositiveChange;
                  return (
                    <div className={`flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isGood ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]' : 'bg-rose-100 text-rose-800 border border-rose-200'
                    }`}>
                      {isPositiveChange ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      <span>{isPositiveChange ? '+' : ''}{diffPercent.toFixed(1)}% vs prev</span>
                    </div>
                  );
                })()}

                <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-500 pl-3 border-l border-slate-200">
                  <span>Spend: <strong className="text-slate-800 font-mono">{getCurrencySymbol(currency)}{Number(hoveredData.current.spend || 0).toFixed(0)}</strong></span>
                  <span>Conv: <strong className="text-slate-800 font-mono">{Number(hoveredData.current.conversions || 0).toFixed(0)}</strong></span>
                  <span>ROAS: <strong className="text-slate-800 font-mono">{Number(hoveredData.current.roas || 0).toFixed(1)}x</strong></span>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Chart Canvas with Smooth Cursor Tracking */}
          <div
            ref={chartContainerRef}
            onMouseMove={(e) => {
              if (!chartContainerRef.current || daysData.length === 0) return;
              const rect = chartContainerRef.current.getBoundingClientRect();
              const relX = e.clientX - rect.left;
              const ratio = Math.max(0, Math.min(1, relX / rect.width));
              const idx = Math.round(ratio * (daysData.length - 1));
              setHoverIndex(idx);
            }}
            onTouchMove={(e) => {
              if (!chartContainerRef.current || daysData.length === 0 || !e.touches[0]) return;
              const rect = chartContainerRef.current.getBoundingClientRect();
              const relX = e.touches[0].clientX - rect.left;
              const ratio = Math.max(0, Math.min(1, relX / rect.width));
              const idx = Math.round(ratio * (daysData.length - 1));
              setHoverIndex(idx);
            }}
            onMouseLeave={() => setHoverIndex(null)}
            className="relative w-full h-[220px] mt-3 cursor-crosshair group select-none"
          >
            {/* Y Axis Guide Lines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[10px] text-slate-400 font-mono">
              <div className="border-b border-slate-100/90 pb-0.5 flex justify-between">
                <span>{formatMetricVal(maxVal, activeMetric)}</span>
              </div>
              <div className="border-b border-slate-100/90 pb-0.5 flex justify-between">
                <span>{formatMetricVal(maxVal * 0.66, activeMetric)}</span>
              </div>
              <div className="border-b border-slate-100/90 pb-0.5 flex justify-between">
                <span>{formatMetricVal(maxVal * 0.33, activeMetric)}</span>
              </div>
              <div className="border-b border-slate-100/90 pb-0.5 flex justify-between">
                <span>0</span>
              </div>
            </div>

            {/* SVG Curves & Tracking Visuals */}
            <svg
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.10" />
                  <stop offset="70%" stopColor="#6D28D9" stopOpacity="0.02" />
                  <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Gradient Area under current curve */}
              <path d={primaryAreaPath} fill="url(#emeraldGradient)" />

              {/* Secondary comparison line (Subtle Dashed Slate) */}
              <path
                d={secondaryPath}
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                strokeLinecap="round"
                className="opacity-45"
              />

              {/* Primary current line (Slender, refined, crisp 1.6px line) */}
              <path
                d={primaryPath}
                fill="none"
                stroke="#6D28D9"
                strokeWidth="1.6"
                strokeLinecap="round"
              />

              {/* Subtle vertical hover tracking guide */}
              {hoveredPoint && (
                <g className="transition-all duration-75">
                  <line
                    x1={hoveredPoint.x}
                    y1={paddingY - 10}
                    x2={hoveredPoint.x}
                    y2={height - paddingY + 5}
                    stroke="#94a3b8"
                    strokeDasharray="2 2"
                    strokeWidth="0.8"
                    className="opacity-50"
                  />
                  {/* Secondary Line Intersection Dot */}
                  {secondaryCoords[hoveredIdx] && (
                    <circle
                      cx={secondaryCoords[hoveredIdx].x}
                      cy={secondaryCoords[hoveredIdx].y}
                      r={2.5}
                      fill="#ffffff"
                      stroke="#94a3b8"
                      strokeWidth={1}
                    />
                  )}
                  {/* Crisp dot on hovered trend point */}
                  <circle
                    cx={hoveredPoint.x}
                    cy={hoveredPoint.y}
                    r={3}
                    fill="#ffffff"
                    stroke="#6D28D9"
                    strokeWidth={1.75}
                  />
                </g>
              )}
            </svg>
          </div>

          {/* X Axis Date Labels */}
          <div className="flex justify-between items-center px-4 pt-3 border-t border-slate-100 text-xs font-medium text-slate-500">
            {dateLabelIndexes.map((idx) => {
              const d = daysData[idx];
              return (
              <button
                key={idx}
                onClick={() => setHoverIndex(idx)}
                className={`transition-colors cursor-pointer ${
                  hoveredIdx === idx ? 'text-slate-950 font-bold' : 'hover:text-slate-900'
                }`}
              >
                {d.label}
              </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
