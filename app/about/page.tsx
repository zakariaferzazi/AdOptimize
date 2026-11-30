import type { Metadata } from 'next';
import { buildPageMetadata, FOUNDER_NAME, FOUNDER_SOCIAL_X } from '@/lib/seo';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/marketing-chrome';

export const metadata: Metadata = buildPageMetadata({
  title: 'About Us - AdOptimize | Mission & Background',
  description: 'Learn what AdOptimize does and how its AI marketing agent helps users analyze, create, and manage Google Ads campaigns.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#F5F3FF] text-slate-900">
      <MarketingHeader />

      <main className="max-w-3xl mx-auto px-6 py-16 space-y-8">
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
            Our Mission
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            A practical AI agent for Google Ads work
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            AdOptimize connects Google Ads account data with an AI marketing agent so users can investigate performance, prepare campaigns, and manage approved changes in one workspace.
          </p>
        </div>

        <div className="bg-white rounded-xl p-8 border border-slate-200/80 shadow-xs space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">Why We Built AdOptimize</h2>
          <p>
            Google Ads accounts generate detailed performance and configuration data, but finding the cause of a change and turning that finding into a reviewed action can require switching between reports and campaign settings.
          </p>
          <p>
            AdOptimize is designed for in-house marketers, freelancers, and agencies who want help understanding campaign, keyword, search-term, conversion, and bidding data—and, with approval, applying supported account changes. Start with the Free AI Ads Audit plan: five read-only Google Ads audits per calendar month (UTC). Pro Monthly and Pro Yearly unlock the dashboard, campaign workspace, AI Marketing Agent and advanced management features.
          </p>
          <p>The agent can explain account performance, create supported Search or App campaigns, and prepare changes to budgets, bidding, status, dates, networks, locations, keywords, negatives, tracking, and conversion goals. Results are not guaranteed, and users review and approve each proposed change before it is executed in Google Ads.</p>
          <div className="border-t border-slate-100 pt-4">
            <h2 className="text-base font-bold text-slate-900">Founder</h2>
            <p className="mt-1">
              AdOptimize is founded by <span className="font-semibold text-slate-900">{FOUNDER_NAME}</span>. Follow updates on{' '}
              <a href={FOUNDER_SOCIAL_X} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#5B21B6] underline">
                X (@ZFXeroinX)
              </a>
              .
            </p>
          </div>
        </div>

        <div className="text-center pt-4">
          <Link
            href="/sign-up?next=/audit"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#2E1065] text-[#FBBF24] font-bold text-xs rounded-xl shadow-lg hover:bg-slate-900 transition-colors"
          >
            <span>Start with a Free Google Ads Audit</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
