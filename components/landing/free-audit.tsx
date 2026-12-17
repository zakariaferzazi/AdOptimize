'use client';

import Link from 'next/link';
import { animate, motion, useInView, useMotionValue, useReducedMotion, type MotionValue } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Counter, MaskLines, Reveal, ScaleToFit } from './fx';
import { lp } from './landing-style';
import { LandingAuditCta } from './session-cta';
import { StudioCanvas } from './studio-canvas';

const AUDIT_CANVAS = { width: 800, height: 480 };

type Tone = { face: string; shade: string; light: string };

const tones: Record<'lavender' | 'violet' | 'gold' | 'plinth', Tone> = {
  lavender: { face: '#a98bde', shade: '#7c58b7', light: '#e3cbff' },
  violet: { face: '#7638d9', shade: '#4f19a5', light: '#b18af9' },
  gold: { face: '#d4a137', shade: '#ac7514', light: '#ffe789' },
  plinth: { face: '#e0d3fa', shade: '#9c83c3', light: '#fcf7ff' },
};

const DEPTH = 34;

function Cuboid({ width, height, tone, depth = DEPTH }: { width: number; height: number | MotionValue<number>; tone: Tone; depth?: number }) {
  const plinth = typeof height === 'number';
  const grooves = plinth ? '' : 'repeating-linear-gradient(90deg,#fff1 0 1px,transparent 1px 7px,#230b5d16 7px 8px),';
  return (
    <div className="relative" style={{ width: width + depth, height: plinth ? height : undefined }}>
      <motion.div className="absolute bottom-0 origin-bottom-left rounded-r-[4px]" style={{ left: width - 2, width: depth + 2, height, skewY: -45, background: `linear-gradient(90deg,${tone.shade},${tone.face} 92%,${tone.light})` }} />
      <motion.div className="absolute left-0 origin-bottom-left rounded-[6px]" style={{ bottom: height, width, height: depth, skewX: -45, background: `linear-gradient(165deg,${tone.light},${tone.face})`, boxShadow: 'inset 0 -2px 1px #fffd,inset 0 1px 1px #fff8' }} />
      <motion.div className="absolute bottom-0 left-0 rounded-[4px]" style={{ width, height, background: `${grooves}linear-gradient(90deg,${tone.light},${tone.face} 12% 87%,${tone.shade})`, boxShadow: 'inset 0 2px 1px #fff6,inset 0 -3px 3px #2a105d55' }} />
    </div>
  );
}

const bars = [
  { label: 'Core Search · US', tone: tones.lavender, now: 25.83, previous: 19.62 },
  { label: 'Brand · US', tone: tones.violet, now: 8.38, previous: 11.05 },
  { label: 'Shopping · UK', tone: tones.gold, now: 31.4, previous: 22.17 },
];

const MAX_H = 390;
const MAX_V = 32;
const BAR_W = 142;
const COLUMN_W = AUDIT_CANVAS.width / 3;
const loadAudit = () => import('./audit-scene').then(({ mountAuditChart }) => mountAuditChart);

function Bar({ value, tone, label, index, visible, height }: { value: number; tone: Tone; label: string; index: number; visible: boolean; height: MotionValue<number> }) {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!visible) return;
    const target = (value / MAX_V) * MAX_H;
    if (reduced) { height.set(target); return; }
    const controls = animate(height, target, { type: 'spring', stiffness: 70, damping: 15, delay: index * 0.12 });
    return () => controls.stop();
  }, [visible, value, index, height, reduced]);

  return (
    <div className="relative flex flex-col items-center" style={{ width: COLUMN_W }}>
      <div className="lp-audit-css relative w-full" style={{ height: AUDIT_CANVAS.height }}>
        <div className="absolute bottom-[28px] left-1/2 -translate-x-1/2 drop-shadow-[0_8px_6px_#15062f88]" style={{ marginLeft: -DEPTH / 2 }}>
          <Cuboid width={BAR_W + 56} height={12} tone={tones.plinth} depth={DEPTH + 4} />
          <div className="absolute bottom-[12px] left-7"><Cuboid width={BAR_W} height={height} tone={tone} /></div>
        </div>
      </div>
      <p className="mt-3 text-center text-[44px] leading-none font-extrabold tabular-nums tracking-tight text-white">
        <Counter value={value} decimals={2} prefix="$" />
      </p>
      <p className="mt-3 text-center text-[24px] leading-none font-medium text-white/80">{label}</p>
    </div>
  );
}

export function FreeAudit() {
  const [period, setPeriod] = useState<'previous' | 'now'>('now');
  const chartRef = useRef<HTMLDivElement>(null);
  const visible = useInView(chartRef, { once: true, margin: '-15% 0px' });
  const still = useMotionValue(0);
  const first = useMotionValue(bars[0].now / MAX_V * MAX_H);
  const second = useMotionValue(bars[1].now / MAX_V * MAX_H);
  const third = useMotionValue(bars[2].now / MAX_V * MAX_H);
  const heights = useMemo(() => [first, second, third], [first, second, third]);

  return (
    <section id="free-audit" className={`relative overflow-hidden ${lp.darkBg} py-20 text-white sm:py-24`} aria-labelledby="free-audit-heading">
      <div className={`${lp.container} relative grid grid-cols-[minmax(0,1fr)] items-center gap-7 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14`}>
        <div>
          <p className={lp.eyebrowGold}>01 / Free Google Ads audit</p>
          <h2 id="free-audit-heading" className={`${lp.display} mt-6 text-[clamp(3rem,8vw,6rem)]`}>
            <MaskLines inView lines={['Where did', 'the budget', <>go<span className="text-[#FBBF24]">?</span></>]} />
          </h2>
          <Reveal delay={0.15}>
            <p className="mt-6 max-w-md text-[17px] leading-7 text-white/80 sm:mt-8 sm:text-lg">
              Connect Google Ads and pick a date range. Find searches that cost money without a conversion, check your return on ad spend and export your findings as a CSV.
            </p>
            <LandingAuditCta className={`${lp.pillWhite} mt-9 w-full sm:w-auto`} />
            <p className="mt-5 max-w-md text-sm leading-6 text-white/60">Five completed audits per calendar month (UTC). No card required. The audit is read-only and does not change your campaigns.</p>
            <Link href="/tools/google-ads-audit" className="mt-3 inline-block text-sm font-semibold text-[#FDE68A] underline decoration-[#FBBF24]/50 underline-offset-4 hover:decoration-[#FBBF24]">See how the free Google Ads audit tool works</Link>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div ref={chartRef}>
            <div className="mb-4 flex flex-col items-center gap-3">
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
            <ScaleToFit width={AUDIT_CANVAS.width} height={AUDIT_CANVAS.height + 100}>
              <div className="relative">
                <StudioCanvas rotateX={still} rotateY={still} extras={heights} label="Audit chart" load={loadAudit} className="absolute inset-x-0 top-0 h-[480px]" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-[6%] top-[440px] h-8 rounded-[50%] bg-[#12042d]/60 blur-xl" />
                <div className="relative flex items-end justify-between [&_.lp-audit-css]:invisible peer-data-[studio=fallback]:[&_.lp-audit-css]:visible">
                  {bars.map((bar, index) => (
                    <Bar key={bar.label} index={index} label={bar.label} tone={bar.tone} height={heights[index]} value={period === 'now' ? bar.now : bar.previous} visible={visible} />
                  ))}
                </div>
              </div>
            </ScaleToFit>
            <p className="mt-6 text-center text-xs text-white/55">Example data · Two periods of equal length</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
