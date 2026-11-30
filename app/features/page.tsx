import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { SlidersHorizontal, ShieldCheck, Zap, ArrowRight, CheckCircle2, Bot, BarChart3 } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/marketing-chrome';
import { FREE_PLAN_SUMMARY } from '@/lib/plans';
import { PSEO_FEATURES } from '@/lib/pseo-data';

export const metadata: Metadata = buildPageMetadata({
  title: 'Google Ads AI Agent Features & Automation | AdOptimize',
  description: 'Start with a free Google Ads audit. Explore Pro AI campaign creation, budgets, bidding, keywords, reports and approval-controlled Google Ads changes.',
  path: '/features',
});

const capabilities = [
  { icon: BarChart3, title: 'Account analysis', desc: 'Ask about performance at account, campaign, ad-group, or keyword level and investigate changes by period, device, or network.' },
  { icon: SlidersHorizontal, title: 'Budgets and bidding', desc: 'Prepare supported changes to daily budgets, campaign bidding strategies, target CPA or ROAS, and max CPC limits.' },
  { icon: ShieldCheck, title: 'Approval-controlled execution', desc: 'Review each proposal’s account, current values, proposed values, and reason before approving execution in Google Ads.' },
  { icon: Zap, title: 'Keywords and waste review', desc: 'Review search terms, non-converting queries, keyword performance, and proposed positive or negative keyword changes.' },
  { icon: Bot, title: 'Campaign creation', desc: 'Draft supported Search and App campaigns with goals, budgets, locations, bidding, ad-group structure, and keywords for review.' },
  { icon: CheckCircle2, title: 'Targeting and conversions', desc: 'Prepare changes to locations, tracking settings, campaign conversion goals, and selected conversion actions when supported.' },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#F5F3FF] text-slate-900 font-sans">
      <MarketingHeader />

      <main className="max-w-5xl mx-auto px-6 py-16 space-y-12">
        <div className="space-y-3 text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-[#6D28D9]">Platform Capabilities</span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">Analyze, build, and manage Google Ads with an AI agent</h1>
          <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">{FREE_PLAN_SUMMARY} Pro Monthly and Pro Yearly include the same advanced capabilities.</p>
        </div>

        <section className="rounded-xl border border-[#DDD6FE] bg-white p-7 space-y-3">
          <h2 className="text-xl font-bold text-[#2E1065]">Free Google Ads audit: AI Ads Audit</h2>
          <p className="text-sm leading-6 text-slate-600">Run five read-only audits per month. Compare period performance, review non-converting reported queries, optional CPA/ROAS targets, budget visibility and low reported keyword Quality Scores. Export findings as CSV without changing your account.</p>
          <Link href="/tools/google-ads-audit" className="inline-flex text-sm font-semibold text-[#6D28D9] underline">Explore the free Google Ads audit tool</Link>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {capabilities.map((capability) => {
            const Icon = capability.icon;
            return (
              <div key={capability.title} className="bg-white rounded-xl p-7 border border-slate-200/80 shadow-xs space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] text-[#6D28D9] flex items-center justify-center"><Icon className="w-5 h-5" /></div>
                <h2 className="text-base font-bold text-slate-900">{capability.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{capability.desc}</p>
              </div>
            );
          })}
        </div>

        <section aria-labelledby="deep-dive-features" className="space-y-5">
          <div className="space-y-1">
            <h2 id="deep-dive-features" className="text-xl font-bold text-[#2E1065]">Explore individual capabilities</h2>
            <p className="text-sm text-slate-600">Inspect how AdOptimize handles anomaly checks, budget proposals, negative keywords, approval safeguards, and execution logs.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PSEO_FEATURES.map((feat) => (
              <Link
                key={feat.slug}
                href={`/features/${feat.slug}`}
                className="group bg-white rounded-xl p-6 border border-slate-200/80 hover:border-[#6D28D9] shadow-xs transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">{feat.badge}</span>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-[#5B21B6]">{feat.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{feat.metaDescription}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B21B6]">
                  Explore {feat.title} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="workspace-previews" className="space-y-5">
          <h2 id="workspace-previews" className="text-xl font-bold text-[#2E1065]">Inside the AdOptimize workspace</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <figure className="rounded-xl border border-[#DDD6FE] bg-white p-3 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/ai-marketing-agent.png"
                alt="AdOptimize Pro AI Marketing Agent chat interface with suggested prompts for wasted spend, campaign analysis, and daily budget optimization"
                width={1055}
                height={768}
                loading="lazy"
                decoding="async"
                className="w-full h-auto rounded-lg border border-slate-200"
              />
              <figcaption className="mt-2.5 text-xs text-slate-600">
                Pro AI Marketing Agent: investigate performance or prepare Google Ads updates with explicit approval before any change runs.
              </figcaption>
            </figure>
            <figure className="rounded-xl border border-[#DDD6FE] bg-white p-3 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/campaign-overview-dashboard.png"
                alt="AdOptimize Pro Overview dashboard showing ad spend, conversions, CPA, ROAS, budget pacing, and campaign performance panels"
                width={1054}
                height={768}
                loading="lazy"
                decoding="async"
                className="w-full h-auto rounded-lg border border-slate-200"
              />
              <figcaption className="mt-2.5 text-xs text-slate-600">
                Pro Overview workspace: track spend, conversions, CPA, ROAS, and budget pacing alongside direct access to the AI Marketing Agent.
              </figcaption>
            </figure>
          </div>
        </section>

        <p className="mx-auto max-w-2xl text-center text-xs text-slate-500">Supported operations depend on Google Ads account permissions, campaign type, data availability, and Google Ads API requirements. AdOptimize does not guarantee advertising outcomes.</p>

        <div className="text-center pt-4">
          <Link href="/pricing" className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#2E1065] text-[#FBBF24] font-bold text-xs rounded-xl shadow-xl">
            <span>View Pro pricing</span><ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
