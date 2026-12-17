import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PSEO_COMPARISONS } from '@/lib/comparison-data';
import { MaskLines, Reveal, TiltCard } from './fx';
import { lp } from './landing-style';

const competitors = PSEO_COMPARISONS.flatMap((comparison) => comparison.pricing ? [{
  name: comparison.competitorName,
  slug: comparison.slug,
  pricing: comparison.pricing,
}] : []);

export function Comparisons() {
  return (
    <section id="compare" className="relative overflow-hidden bg-[linear-gradient(180deg,#F4EFFF_0%,#FFFFFF_100%)] py-24 sm:py-32" aria-labelledby="comparison-heading">
      <div aria-hidden="true" className="lp-rays-soft pointer-events-none absolute inset-0" />
      <div className={`${lp.container} relative`}>
        <p className={lp.eyebrowPurple}>04 / Compare your options</p>
        <h2 id="comparison-heading" className={`${lp.display} mt-5 max-w-4xl text-[clamp(2.4rem,5.6vw,4.6rem)] text-[#2E1065]`}>
          <MaskLines inView lines={['An agent that works.', <span key="p" className="text-[#7C3AED]">Pricing that makes sense.</span>]} />
        </h2>
        <Reveal delay={0.1}>
          <p className="mt-6 max-w-2xl text-base leading-7 text-[#4C3A78] sm:text-lg">Get an agent that builds, manages and optimizes Google Ads. Compare published entry prices and the work each plan includes before you commit.</p>
        </Reveal>

        <div className="mt-14 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-3">
          <Reveal>
            <TiltCard className="rounded-[28px]" max={6}>
              <div className={`rounded-[28px] ${lp.darkBg} p-7 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_40px_70px_-30px_rgba(46,16,101,0.8)] sm:p-8`}>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#FBBF24]">AdOptimize Pro</p>
                <h3 className="mt-3 text-2xl font-bold tracking-tight">Your Google Ads agent, ready to work.</h3>
                <p className={`${lp.display} mt-6 text-5xl`}>$29<span className="font-sans text-base font-medium tracking-normal text-purple-100">/month</span></p>
                <p className="mt-2 text-sm text-purple-100">Or $99/year — $8.25/month equivalent, paid yearly.</p>
                <ul className="mt-6 space-y-3 text-sm leading-6">
                  {[
                    'Build campaigns, ad groups and ad copy from your brief',
                    'Investigate cost spikes, wasted spend and growth opportunities',
                    'Adjust budgets, bidding strategies, CPA and ROAS targets',
                    'Find search-term opportunities; manage keywords, negatives and bids',
                    'Refine location targeting, exclusions and network settings',
                    'Pause, resume and organize campaigns and ad groups',
                    'Manage campaign dates, tracking URLs and conversion goals',
                    'Review account health, keyword quality and conversion setup',
                    'Compare performance across periods, devices and networks',
                    'Use performance dashboards, detailed reports and CSV exports',
                    'Review proposed changes before execution in Google Ads',
                    'Trace proposals, approvals and execution results in activity history',
                  ].map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <a href="#pricing" className="mt-7 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-[#FBBF24] px-6 py-3 text-sm font-semibold text-[#2E1065] shadow-[0_0_24px_rgba(251,191,36,0.45)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  Choose your Pro plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </TiltCard>
          </Reveal>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            {competitors.map((competitor, index) => (
              <Reveal key={competitor.slug} delay={0.06 * index} className={index === competitors.length - 1 ? 'sm:col-span-2' : ''}>
                <article className="group h-full min-w-0 rounded-[22px] border border-white bg-white/75 p-6 shadow-[inset_0_1px_0_#fff,0_18px_40px_-24px_rgba(76,29,149,0.45)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-[inset_0_1px_0_#fff,0_28px_50px_-24px_rgba(76,29,149,0.55)] sm:p-7">
                  <h3 className="text-base font-bold text-[#2E1065]">{competitor.name}</h3>
                  <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#2E1065]">{competitor.pricing.label}</p>
                  <p className="mt-3 text-sm leading-6 text-[#4C3A78]">{competitor.pricing.detail}</p>
                  <Link href={`/compare/${competitor.slug}`} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-[#6D28D9] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
                    Compare with AdOptimize <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    <span className="sr-only"> — {competitor.name}</span>
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        </div>

        <p className="mt-8 text-xs leading-5 text-[#6B7280]">
          Vendor sources and billing details are linked in each comparison. Checked 27 November 2026. Prices and promotions may change; feature sets, account allowances and spend limits differ. Applicable taxes and Google Ads media spend are separate from AdOptimize Pro.
        </p>
      </div>
    </section>
  );
}
