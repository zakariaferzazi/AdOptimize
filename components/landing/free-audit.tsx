'use client';

import Link from 'next/link';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Counter, MaskLines, Reveal, ScaleToFit } from './fx';
import { lp } from './landing-style';
import { LandingAuditCta } from './session-cta';

type Tone = { front: string; side: string; top: string };

const tones: Record<'lavender' | 'violet' | 'gold' | 'plinth', Tone> = {
  lavender: { front: 'linear-gradient(90deg,#D9CCFF 0%,#C4B2F7 55%,#B39DF0 100%)', side: 'linear-gradient(180deg,#9F86E6,#8467D6)', top: '#EEE7FF' },
  violet: { front: 'linear-gradient(90deg,#8B5CF6 0%,#7C3AED 55%,#6D28D9 100%)', side: 'linear-gradient(180deg,#5B21B6,#4C1D95)', top: '#B49CFB' },
  gold: { front: 'linear-gradient(90deg,#FFD866 0%,#FBBF24 55%,#F2A814 100%)', side: 'linear-gradient(180deg,#D98A06,#B86E04)', top: '#FFE9A3' },
  plinth: { front: 'linear-gradient(90deg,#FFFFFF,#ECE7FA)', side: 'linear-gradient(180deg,#CFC5EE,#B8ABE3)', top: '#FFFFFF' },
};

const DEPTH = 34;

function Cuboid({ width, height, tone, depth = DEPTH }: { width: number; height: number | MotionValue<number>; tone: Tone; depth?: number }) {
  return (
    <div className="relative" style={{ width: width + depth, height: typeof height === 'number' ? height + depth : undefined }}>
      <motion.div className="absolute bottom-0 left-0" style={{ width, height, background: tone.front, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.25)' }} />
      <motion.div className="absolute bottom-0 origin-bottom-left" style={{ left: width, width: depth, height, background: tone.side, skewY: -45 }} />
      <motion.div className="absolute left-0 origin-bottom-left" style={{ bottom: height, width, height: depth, background: tone.top, skewX: -45, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.45)' }} />
    </div>
  );
}

const bars = [
  { label: 'Core Search · US', tone: tones.lavender, now: 25.83, previous: 19.62 },
  { label: 'Brand · US', tone: tones.violet, now: 8.38, previous: 11.05 },
  { label: 'Shopping · UK', tone: tones.gold, now: 31.4, previous: 22.17 },
];

const MAX_H = 250;
const MAX_V = 32;
const BAR_W = 92;

function Bar({ value, tone, label, index, visible }: { value: number; tone: Tone; label: string; index: number; visible: boolean }) {
  const height = useMotionValue(0);
  const lift = useTransform(height, (h) => -h - DEPTH - 8);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!visible) return;
    const target = (value / MAX_V) * MAX_H;
    if (reduced) { height.set(target); return; }
    const controls = animate(height, target, { type: 'spring', stiffness: 70, damping: 15, delay: index * 0.12 });
    return () => controls.stop();
  }, [visible, value, index, height, reduced]);

  return (
    <div className="relative flex flex-col items-center">
      <div className="relative" style={{ width: BAR_W + DEPTH, height: MAX_H + DEPTH + 44 }}>
        <motion.p className="absolute bottom-0 left-0 text-center text-[26px] font-extrabold tabular-nums tracking-tight text-white" style={{ y: lift, width: BAR_W }}>
          <Counter value={value} decimals={2} prefix="$" />
        </motion.p>
        <div className="absolute bottom-0 left-0"><Cuboid width={BAR_W} height={height} tone={tone} /></div>
      </div>
      <div className="-ml-[14px] -mt-px"><Cuboid width={BAR_W + 28} height={16} tone={tones.plinth} /></div>
      <p className="mt-3 text-sm font-medium text-white/80">{label}</p>
    </div>
  );
}

export function FreeAudit() {
  const [period, setPeriod] = useState<'previous' | 'now'>('now');
  const chartRef = useRef<HTMLDivElement>(null);
  const visible = useInView(chartRef, { once: true, margin: '-15% 0px' });

  return (
    <section id="free-audit" className={`relative overflow-hidden ${lp.darkBg} py-24 text-white sm:py-32`} aria-labelledby="free-audit-heading">
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-10 h-[520px] w-[720px] rounded-full bg-[#7C3AED]/40 blur-[120px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 bottom-0 h-[380px] w-[520px] rounded-full bg-[#1E0752]/70 blur-[100px]" />
      <div className={`${lp.container} relative grid grid-cols-[minmax(0,1fr)] items-center gap-14 lg:grid-cols-[0.85fr_1.15fr]`}>
        <div>
          <p className={lp.eyebrowGold}>01 / Free Google Ads audit</p>
          <h2 id="free-audit-heading" className={`${lp.display} mt-6 text-[clamp(3rem,8vw,6rem)]`}>
            <MaskLines inView lines={['Where did', 'the budget', <>go<span className="text-[#FBBF24]">?</span></>]} />
          </h2>
          <Reveal delay={0.15}>
            <p className="mt-8 max-w-md text-base leading-7 text-white/80 sm:text-lg">
              Connect Google Ads and pick a date range. Find searches that cost money without a conversion, check your return on ad spend and export your findings as a CSV.
            </p>
            <LandingAuditCta className={`${lp.pillWhite} mt-9 w-full sm:w-auto`} />
            <p className="mt-5 max-w-md text-sm leading-6 text-white/60">Five completed audits per calendar month (UTC). No card required. The audit is read-only and does not change your campaigns.</p>
            <Link href="/tools/google-ads-audit" className="mt-3 inline-block text-sm font-semibold text-[#FDE68A] underline decoration-[#FBBF24]/50 underline-offset-4 hover:decoration-[#FBBF24]">See how the free Google Ads audit tool works</Link>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div ref={chartRef}>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm font-semibold text-white/90">Cost per conversion</p>
              <div role="group" aria-label="Reporting period" className="inline-flex rounded-full border border-white/15 bg-white/[0.07] p-1 text-sm backdrop-blur">
                {([['previous', 'Previous period'], ['now', 'This period']] as const).map(([key, text]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={period === key}
                    onClick={() => setPeriod(key)}
                    className={`relative rounded-full px-4 py-2 font-semibold transition-colors ${period === key ? 'text-[#2E1065]' : 'text-white/70 hover:text-white'}`}
                  >
                    {period === key && <motion.span layoutId="period-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                    <span className="relative">{text}</span>
                  </button>
                ))}
              </div>
            </div>
            <ScaleToFit width={560} height={MAX_H + DEPTH + 44 + 84}>
              <div className="flex items-end justify-between px-2">
                {bars.map((bar, index) => (
                  <Bar key={bar.label} index={index} label={bar.label} tone={bar.tone} value={period === 'now' ? bar.now : bar.previous} visible={visible} />
                ))}
              </div>
            </ScaleToFit>
            <p className="mt-6 text-center text-xs text-white/55">Example data · Two periods of equal length</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
