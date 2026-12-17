'use client';

import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowDown, ArrowRight, Check } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CoinStacks, EASE, GlassPodium, GlassSphere, Swoosh, usePointerTilt } from './fx';
import { ApprovePanel, DonePanel, DraftPanel, FindingsPanel, PromptPanel, WastePanel } from './hero-panels';
import { LandingPrimaryCta } from './session-cta';
import { lp } from './landing-style';

type Stage = { eyebrow: string; lead: string; pre: string; accent: string; post: string; sub: string; chip: string };

const stages: Stage[] = [
  { eyebrow: 'The prompt', lead: 'Tell it what', pre: 'you ', accent: 'want', post: '.', sub: 'Ask your Google Ads agent to find wasted spend.', chip: 'Send prompt' },
  { eyebrow: 'The agent investigates', lead: 'It digs into', pre: 'your ', accent: 'account', post: '.', sub: 'It checks what each conversion costs.', chip: 'Inspect spending' },
  { eyebrow: 'Wasted spend', lead: 'Wasted', pre: 'spend, ', accent: 'found', post: '.', sub: 'Three keywords spent $1,036 with no conversions.', chip: 'Draft campaign' },
  { eyebrow: 'Campaign draft', lead: 'The campaign', pre: 'drafts ', accent: 'itself', post: '.', sub: 'Three ad groups are ready. The draft is paused.', chip: 'Review changes' },
  { eyebrow: 'Approval', lead: 'You approve.', pre: 'It ', accent: 'applies', post: '.', sub: 'Review the numbers before anything changes.', chip: 'Approve demo' },
  { eyebrow: 'Executed', lead: 'Done. And', pre: '', accent: 'recorded', post: '.', sub: 'Check the outcome in your activity history.', chip: 'Explore free audit' },
];

const LAST = stages.length - 1;
function useFitScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ scale: number; height: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => {
      const style = getComputedStyle(node);
      const height = Number(style.getPropertyValue('--hero-scene-height'));
      const width = Number(style.getPropertyValue('--hero-scene-width'));
      const byHeight = (node.clientHeight - 68) / height;
      const scale = Math.max(0.12, Math.min(1.25, node.clientWidth / width, byHeight));
      setFit((old) => old?.scale === scale && old.height === height && old.width === width ? old : { scale, height, width });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, fit };
}

function BarsIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
      <rect x="1" y="8" width="3" height="7" rx="1" fill="currentColor" opacity="0.55" />
      <rect x="6.5" y="4" width="3" height="11" rx="1" fill="currentColor" opacity="0.8" />
      <rect x="12" y="1" width="3" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

function Wipe({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <span className="block overflow-hidden pb-[0.12em] -mb-[0.12em]">
      <motion.span
        className={`block ${className}`}
        initial={{ y: '115%', rotate: 2 }}
        animate={{ y: '0%', rotate: 0, transition: { delay, duration: 0.75, ease: EASE } }}
        exit={{ y: '-115%', rotate: -1, transition: { delay: delay * 0.4, duration: 0.34, ease: [0.55, 0, 0.75, 0.2] } }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 26, restDelta: 0.0005 });
  const raysY = useTransform(scrollYProgress, [0, 1], ['0%', '-10%']);
  const { x: px, y: py, handlers } = usePointerTilt(70, 18);
  const panelX = useTransform(px, (v) => reduced ? 0 : v * 18);
  const panelY = useTransform(py, (v) => reduced ? 0 : v * 7);
  const podiumX = useTransform(px, (v) => reduced ? 0 : v * 6);
  const podiumY = useTransform(py, (v) => reduced ? 0 : v * 3);
  const sphereAx = useTransform(px, (v) => reduced ? 0 : v * -26);
  const sphereAy = useTransform(py, (v) => reduced ? 0 : v * -18);
  const sphereBx = useTransform(px, (v) => reduced ? 0 : v * 18);
  const sphereBy = useTransform(py, (v) => reduced ? 0 : v * 14);
  const sphereCx = useTransform(px, (v) => reduced ? 0 : v * -12);
  const sphereCy = useTransform(py, (v) => reduced ? 0 : v * 10);
  const { ref: fitRef, fit } = useFitScale();

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    setStage(Math.min(LAST, Math.max(0, Math.floor(value * stages.length))));
  });

  const goTo = useCallback((index: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const travel = section.offsetHeight - window.innerHeight;
    const target = top + travel * ((Math.max(0, Math.min(LAST, index)) + 0.2) / stages.length);
    window.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' });
  }, [reduced]);

  const onChip = () => {
    if (stage === LAST) {
      document.getElementById('free-audit')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    goTo(stage + 1);
  };

  const current = stages[stage];
  const panels = [
    <PromptPanel key="prompt" onSend={() => goTo(1)} />,
    <FindingsPanel key="findings" />,
    <WastePanel key="waste" />,
    <DraftPanel key="draft" />,
    <ApprovePanel key="approve" onApprove={() => goTo(5)} onRevise={() => goTo(3)} onCancel={() => goTo(0)} />,
    <DonePanel key="done" />,
  ];

  return (
    <section id="how-it-works" ref={sectionRef} aria-labelledby="hero-title" className="relative h-[600vh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden" {...handlers} onPointerCancel={handlers.onPointerLeave}>
        <div aria-hidden="true" className="lp-hero-bg absolute inset-0" />
        <motion.div aria-hidden="true" className="lp-rays absolute -inset-[12%] opacity-40" style={{ y: raysY }} />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_72%_60%,rgba(167,139,250,0.2),transparent_70%)]"
          style={{ opacity: scrollYProgress }}
        />

        <div className="sr-only">
          <h1 id="hero-title">Your Google Ads agent. Built to take action.</h1>
          <p>
            Build campaigns from a prompt, investigate performance and find wasted spend. Manage keywords and negatives, control targeting and conversion goals, and adjust budgets and bidding with your AI Marketing Agent. You approve changes before they are applied.
          </p>
          <ol>
            {stages.map((item) => <li key={item.eyebrow}>{item.eyebrow}: {item.lead} {item.pre}{item.accent}{item.post} {item.sub}</li>)}
          </ol>
        </div>

        <div className={`${lp.container} relative grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-2 pb-40 pt-20 sm:pt-24 hero-wide:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] hero-wide:grid-rows-1 hero-wide:items-center hero-wide:gap-6 hero-wide:pb-24 hero-wide:pt-20`}>
          <div className="relative z-10 flex flex-col hero-wide:-mt-10" aria-hidden="true">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={stage} className="flex flex-col">
                <Wipe className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#7C3AED] sm:text-xs">
                  <BarsIcon />{current.eyebrow}
                </Wipe>
                <p className={`${lp.display} mt-3 text-[clamp(2.5rem,10.5vw,4rem)] text-[#2E1065] sm:mt-5 hero-wide:text-[clamp(3.8rem,6.3vw,6.4rem)]`}>
                  <Wipe delay={0.06}>{current.lead}</Wipe>
                  <Wipe delay={0.14} className="text-[#7C3AED]">
                    {current.pre}
                    <span className="relative inline-block">
                      {current.accent}
                      <Swoosh className="-bottom-[0.06em] left-[-2%] h-[0.2em] w-[104%]" delay={0.6} />
                    </span>
                    {current.post}
                  </Wipe>
                </p>
                <Wipe delay={0.24} className="mt-3 max-w-md text-base font-medium leading-7 text-[#4C3A78] sm:mt-6 sm:text-xl">{current.sub}</Wipe>
              </motion.div>
            </AnimatePresence>
          </div>

          <div ref={fitRef} className="relative flex min-h-0 flex-col items-center justify-start [--hero-scene-height:350] [--hero-scene-width:600] hero-wide:h-full hero-wide:justify-center hero-wide:[--hero-scene-height:430] hero-wide:[--hero-scene-width:700]">
            <div className="relative shrink-0" style={{ width: fit ? fit.width * fit.scale : undefined, height: fit ? fit.height * fit.scale : undefined, visibility: fit ? undefined : 'hidden' }}>
              <div className="absolute left-0 top-0 origin-top-left" style={{ width: fit?.width, height: fit?.height, zoom: fit?.scale }}>
                <div className="absolute bottom-[-10px] left-1/2 -translate-x-1/2">
                  <motion.div style={{ x: podiumX, y: podiumY }}><GlassPodium width={640} /></motion.div>
                </div>
                <div className="absolute inset-0">
                  <motion.div className="absolute inset-0 flex items-start justify-center pt-5 hero-wide:items-center hero-wide:pt-0" style={{ x: panelX, y: panelY }}>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={stage}
                        className="relative hero-wide:-mt-16"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: { duration: 0.4, ease: EASE } }}
                        exit={{ opacity: 0, transition: { duration: 0.25, ease: EASE } }}
                        style={{ transformOrigin: '50% 100%' }}
                      >
                        {panels[stage]}
                        {(stage === 2 || stage === 5) && (
                          <div className="absolute -bottom-14 -right-12">
                            <CoinStacks columns={stage === 2 ? [5, 7, 4] : [6, 4]} coinWidth={58} delay={0.5} />
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>
                </div>
                <GlassSphere size={44} className="lp-float left-[44%] top-[-6%]" x={sphereAx} y={sphereAy} />
                <GlassSphere size={92} className="lp-float-b right-[3%] top-[-8%]" x={sphereBx} y={sphereBy} />
                <GlassSphere size={66} className="lp-float-c left-[2%] top-[44%] z-10" x={sphereCx} y={sphereCy} />
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.button
                key={stage}
                type="button"
                onClick={onChip}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.35, duration: 0.5, ease: EASE } }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
                className="relative z-20 mt-3 inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full border border-white/90 bg-white/75 pl-2 pr-4 text-sm font-semibold text-[#2E1065] shadow-[0_10px_30px_-12px_rgba(76,29,149,0.55)] backdrop-blur-md transition-transform hover:-translate-y-0.5 active:scale-95 hero-wide:mt-6"
              >
                <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-[#6D28D9] px-1.5 text-[11px] font-bold text-white">
                  {stage === 4 ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : String(stage + 1).padStart(2, '0')}
                </span>
                {current.chip}
                {stage === LAST ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : <ArrowDown className="lp-nudge h-4 w-4" aria-hidden="true" />}
              </motion.button>
            </AnimatePresence>
          </div>
        </div>

        <div className="absolute bottom-14 left-[clamp(1rem,6vw,8rem)] z-20 hero-wide:bottom-12">
          <LandingPrimaryCta className={lp.pillPrimary} />
          <p className="mt-2.5 text-xs font-medium text-[#4C3A78]/80 sm:text-sm">Pro Monthly: $29/month. Activate after setup.</p>
        </div>

        <nav aria-label="Story steps" className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 text-[11px] font-bold tabular-nums text-[#2E1065]/70 hero-wide:bottom-14">
          <span aria-hidden="true">01</span>
          {stages.map((item, index) => (
            <button
              key={item.eyebrow}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Step ${index + 1}: ${item.eyebrow}`}
              aria-current={index === stage ? 'step' : undefined}
              className="group flex h-6 items-center px-0.5"
            >
              <span className={`block h-[3px] rounded-full transition-all duration-500 ${index === stage ? 'w-9 bg-[#6D28D9]' : 'w-3 bg-[#2E1065]/25 group-hover:bg-[#2E1065]/50'}`} />
            </button>
          ))}
          <span aria-hidden="true">06</span>
        </nav>

        <motion.div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-20 h-[3px] origin-left bg-gradient-to-r from-[#A78BFA] to-[#6D28D9]" style={{ scaleX: progress }} />
      </div>
    </section>
  );
}
