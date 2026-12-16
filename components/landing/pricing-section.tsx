'use client';

import Link from 'next/link';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { PlanCta } from '@/components/billing/plan-cta';
import { ProPlanFeatures } from '@/components/billing/pro-plan-features';
import { BrandLogoIcon } from '@/components/ui/brand-logo';
import { FREE_PLAN_SUMMARY } from '@/lib/plans';
import { EASE, MaskLines, Reveal, usePointerTilt } from './fx';
import { PricingCoin } from './pricing-coin';
import { lp } from './landing-style';
import { LandingPrimaryCta } from './session-cta';

const planButton = 'mt-8 inline-flex h-14 w-full items-center justify-center rounded-full px-6 py-3 text-base font-semibold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none disabled:opacity-60';

const proCard = 'flex h-full min-w-0 flex-col rounded-[28px] border border-white/15 bg-[linear-gradient(160deg,rgba(124,58,237,0.55)_0%,rgba(46,16,101,0.92)_55%,rgba(30,8,72,0.96)_100%)] p-8 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_40px_80px_-30px_rgba(0,0,0,0.6)] backdrop-blur-xl [backface-visibility:hidden] sm:p-9';

function ProArticle({ interval, active }: { interval: 'monthly' | 'yearly'; active: boolean }) {
  const yearly = interval === 'yearly';
  return (
    <article
      aria-hidden={!active}
      inert={!active}
      className={`${proCard} [grid-area:card] ${yearly ? '[transform:rotateY(180deg)]' : ''}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">{yearly ? 'Pro Yearly' : 'Pro Monthly'}</h3>
        {yearly && <span className="rounded-full bg-[#FBBF24] px-3 py-1 text-xs font-bold text-[#2E1065]">Best value</span>}
      </div>
      <p className="mt-6 flex items-baseline gap-1.5">
        <span className={`${lp.display} text-6xl lg:text-[clamp(3.75rem,5.8vw,6rem)]`}>{yearly ? '$99' : '$29'}</span>
        <span className="text-base font-medium text-white/70">/ {yearly ? 'year' : 'month'}</span>
      </p>
      <p className="mt-3 text-sm text-white/70">{yearly ? 'About $8.25 per month, billed yearly. Saves $249 compared with monthly.' : 'Billed monthly. Cancel anytime.'}</p>
      <p className="mt-4 text-[15px] leading-6 text-white/90">Manage campaigns with the agent, review reports and track approved changes.</p>
      <ProPlanFeatures dark />
      <PlanCta interval={interval} label={yearly ? 'Start Pro yearly' : 'Start Pro monthly'} className={`${planButton} bg-white text-[#2E1065] shadow-[0_16px_36px_-14px_rgba(0,0,0,0.6)] hover:bg-[#F5F3FF]`} />
      <Link href="/pricing" className="mt-4 inline-flex items-center justify-center gap-1 text-sm font-semibold text-white/85 underline decoration-white/30 underline-offset-4 hover:text-white">
        See Pro pricing <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

export function PricingSection() {
  const [yearly, setYearly] = useState(false);
  const coinRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: coinRef, offset: ['start end', 'start 55%'] });
  const spinIn = useTransform(scrollYProgress, [0, 1], [300, 0]);
  const flip = useSpring(0, { stiffness: 90, damping: 16 });
  const { x, y, handlers } = usePointerTilt(80, 16);
  const coinY = useTransform([spinIn, flip, x] as const, ([s, f, px]: number[]) => s + f + px * 25);
  const coinX = useTransform(y, (v) => -v * 18);
  const cardTilt = useTransform(x, (v) => v * 5);
  const freeRotate = useTransform(cardTilt, (v) => -10 + v);
  const proRotate = useTransform(cardTilt, (v) => 10 + v);

  const choose = (value: boolean) => {
    setYearly(value);
    flip.set(value ? 360 : 0);
  };

  return (
    <section id="pricing" className="relative overflow-hidden bg-[radial-gradient(ellipse_at_50%_57%,#7945d7_0%,#53269b_40%,#321763_75%,#210e42_100%)] py-20 text-white sm:py-24" aria-labelledby="pricing-heading" {...handlers}>
      <div className={`${lp.container} relative`}>
        <div className="text-center">
          <p className={lp.eyebrowGold}>03 / Pricing</p>
          <h2 id="pricing-heading" className={`${lp.display} mt-5 text-[clamp(2.8rem,7vw,6.6rem)]`}>
            <MaskLines inView lines={['Choose your plan.']} />
          </h2>
          <div role="group" aria-label="Billing interval" className="mt-9 inline-flex rounded-full border border-white/15 bg-white/[0.07] p-1 text-sm backdrop-blur">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={yearly === value}
                onClick={() => choose(value)}
                className={`relative rounded-full px-6 py-2.5 font-semibold transition-colors ${yearly === value ? 'text-[#2E1065]' : 'text-white/70 hover:text-white'}`}
              >
                {yearly === value && <motion.span layoutId="billing-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                <span className="relative">{value ? 'Yearly' : 'Monthly'}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] items-start gap-12 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-[clamp(1rem,2.8vw,4rem)] [perspective:1600px]">
          <Reveal>
            <motion.article
              className="relative flex min-w-0 flex-col rounded-[28px] border border-white/70 bg-[linear-gradient(160deg,rgba(255,255,255,0.98),rgba(240,234,255,0.92))] p-8 text-[#2E1065] shadow-[inset_0_1px_0_#fff,0_40px_80px_-30px_rgba(0,0,0,0.55)] sm:p-9"
              style={{ rotateY: freeRotate, transformPerspective: 1600 }}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F3FF] shadow-[inset_0_0_0_1px_#DDD6FE]"><BrandLogoIcon size={26} className="h-6.5 w-6.5" /></span>
                <h3 className="text-lg font-bold">Free</h3>
              </div>
              <p className="mt-6 flex items-baseline gap-1.5">
                <span className={`${lp.display} text-6xl lg:text-[clamp(3.75rem,5.8vw,6rem)]`}>$0</span>
                <span className="text-base font-medium text-[#4C3A78]/70">/ month</span>
              </p>
              <p className="mt-4 text-[15px] leading-6 text-[#4C3A78]">Five read-only audits each calendar month (UTC), with CSV exports. No card required.</p>
              <div className="mt-6 border-t border-[#2E1065]/10 pt-6">
                <p className="text-sm font-bold">AI Ads Audit only</p>
                <p className="mt-3 text-sm leading-6 text-[#1F2937]">{FREE_PLAN_SUMMARY}</p>
                <p className="mt-3 text-sm leading-6 text-[#6B7280]">Read-only findings and CSV export. Connect your Google Ads account in Settings.</p>
              </div>
              <LandingPrimaryCta className={`${lp.pillPrimary} mt-8 w-full`} />
            </motion.article>
          </Reveal>

          <div ref={coinRef} className="order-first flex flex-col items-center lg:order-none lg:pt-5">
            <div className="relative">
              <div aria-hidden="true" className="absolute bottom-1 left-1/2 h-5 w-2/3 -translate-x-1/2 rounded-[50%] bg-[#1c093d]/50 blur-xl" />
              <PricingCoin rotateY={coinY} rotateX={coinX} />
            </div>
            <motion.p
              key={String(yearly)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="mt-5 text-center"
            >
              <span className="block text-lg font-extrabold text-[#FFD12E]">Save $249</span>
              <span className="text-sm text-white/70">with yearly billing</span>
            </motion.p>
          </div>

          <Reveal delay={0.1}>
            <motion.div className="[perspective:1600px]" style={{ rotateY: proRotate, transformPerspective: 1600 }}>
              <motion.div
                className="grid [grid-template-areas:'card'] [transform-style:preserve-3d]"
                animate={{ rotateY: yearly ? 180 : 0 }}
                transition={{ duration: 0.8, ease: EASE }}
              >
                <ProArticle interval="monthly" active={!yearly} />
                <ProArticle interval="yearly" active={yearly} />
              </motion.div>
            </motion.div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
