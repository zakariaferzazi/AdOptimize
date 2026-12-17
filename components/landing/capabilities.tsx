'use client';

import Link from 'next/link';
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EASE, MaskLines, OrbitRing, usePointerTilt } from './fx';
import { KeyIcon, MagnifierIcon, MegaphoneIcon, ShieldIcon } from './hand-off-icons';
import { lp } from './landing-style';
import { StudioCanvas } from './studio-canvas';

const loadHandOff = () => import('./hand-off-scene').then(({ mountHandOff }) => mountHandOff);

const items = [
  {
    title: 'Investigate a spike in costs',
    text: 'Compare matching periods by device, network or day. Check which search terms used your budget without bringing in conversions.',
    href: '/features/google-ads-anomaly-detection',
    Icon: MagnifierIcon,
  },
  {
    title: 'Refine your keywords',
    text: 'Review costly searches, then choose which terms to exclude. The agent can also add keywords and change bids.',
    href: '/features/negative-keyword-harvester',
    Icon: KeyIcon,
  },
  {
    title: 'Plan your next campaign',
    text: 'Give the agent a goal, a budget and a location. Review the proposed Search or App campaign and choose whether to launch it paused.',
    href: '/features/ai-budget-optimizer',
    Icon: MegaphoneIcon,
  },
  {
    title: 'Stay in control',
    text: 'Review the old and new settings together. Once you approve a change, the agent checks Google Ads and records whether the update succeeded, failed or still needs verification.',
    href: '/features/audit-log-rollback-trail',
    Icon: ShieldIcon,
  },
];

export function Capabilities() {
  const outerRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: outerRef, offset: ['start start', 'end end'] });
  const { x, y, handlers } = usePointerTilt(80, 16);
  const model = useMotionValue(0);
  const entrance = useMotionValue(0);
  const rotateY = useTransform(x, (v) => v * 16);
  const rotateX = useTransform(y, (v) => -v * 12);
  const modelY = useTransform(() => rotateY.get() + entrance.get());

  useEffect(() => {
    if (model.get() === active) return;
    model.set(active);
    if (reduced) { entrance.set(0); return; }
    entrance.set(-70);
    const transition = animate(entrance, 0, { duration: 0.65, ease: EASE });
    return () => transition.stop();
  }, [active, entrance, model, reduced]);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const update = () => setPinned(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    if (!pinned) return;
    setActive(Math.min(items.length - 1, Math.max(0, Math.floor(value * items.length))));
  });

  const select = (index: number) => {
    const outer = outerRef.current;
    if (!pinned || !outer) { setActive(index); return; }
    const top = outer.getBoundingClientRect().top + window.scrollY;
    const travel = outer.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + travel * ((index + 0.3) / items.length), behavior: reduced ? 'auto' : 'smooth' });
  };

  const { Icon } = items[active];

  return (
    <section id="capabilities" ref={outerRef} aria-labelledby="capabilities-heading" className="relative bg-[radial-gradient(ellipse_at_25%_48%,#ceb8f5_0%,#e8def9_42%,#f7f4fc_82%)] lg:h-[320vh]">
      <div className="overflow-hidden lg:sticky lg:top-0 lg:h-screen">
        <div aria-hidden="true" className="lp-rays-soft pointer-events-none absolute inset-0" />
        <div className={`${lp.container} relative grid h-full items-center gap-4 py-20 lg:grid-cols-2 lg:gap-[5vw] lg:py-0`}>
          <div className="contents lg:block">
            <div className="order-1">
              <p className={lp.eyebrowPurple}>02 / Pro · AI Marketing Agent</p>
              <h2 id="capabilities-heading" className={`${lp.display} mt-5 text-[clamp(2.8rem,7vw,6.6rem)] text-[#2E1065] lg:text-[clamp(2.8rem,5vw,5rem)]`}>
                <MaskLines inView lines={['What can I', <span key="h" className="text-[#7C3AED]">hand off?</span>]} />
              </h2>
            </div>
            <div className="relative order-2 mx-auto flex h-[clamp(12rem,80vw,24rem)] w-full items-center justify-center lg:mt-4 lg:h-[clamp(12rem,42vh,25rem)]" {...handlers}>
              <div aria-hidden="true" className="absolute bottom-[8%] left-1/2 h-5 w-[60%] -translate-x-1/2 rounded-[50%] bg-[#4C1D95]/30 blur-lg" />
              <div className="relative aspect-[5/4] w-full max-w-[52vh]">
                <StudioCanvas rotateX={rotateX} rotateY={modelY} variant={model} label="Capability model" load={loadHandOff} />
                <motion.div className="invisible absolute inset-[22%] peer-data-[studio=fallback]:visible [perspective:1000px]" style={{ rotateX, rotateY }}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={active}
                      className="lp-float-slow h-full w-full drop-shadow-[0_30px_30px_rgba(76,29,149,0.35)]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, transition: { duration: 0.3, ease: EASE } }}
                      exit={{ opacity: 0, transition: { duration: 0.3 } }}
                    >
                      <Icon />
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
                <div className="invisible absolute inset-0 peer-data-[studio=fallback]:visible">
                  <OrbitRing className="inset-x-[7%] inset-y-[10%] -rotate-[8deg]" />
                </div>
              </div>
            </div>
          </div>

          <div className="order-3 min-w-0">
            <ol className="divide-y divide-[#2E1065]/12">
              {items.map((item, index) => {
                const open = index === active;
                return (
                  <li key={item.title}>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`handoff-${index}`}
                      onClick={() => select(index)}
                      className="group flex w-full items-center gap-5 py-5 text-left"
                    >
                      <span className={`text-xs font-bold tabular-nums ${open ? 'text-[#7C3AED]' : 'text-[#2E1065]/45'}`}>{String(index + 1).padStart(2, '0')}</span>
                      <span className={`flex-1 text-lg font-bold tracking-tight transition-colors sm:text-xl lg:text-[clamp(1.25rem,2.15vw,2.15rem)] ${open ? 'text-[#7C3AED]' : 'text-[#2E1065] group-hover:text-[#6D28D9]'}`}>{item.title}</span>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${open ? 'border-[#7C3AED] bg-[#7C3AED] shadow-[0_0_0_5px_rgba(124,58,237,0.15)]' : 'border-[#2E1065]/20 text-[#2E1065]/60 group-hover:border-[#7C3AED] group-hover:text-[#7C3AED]'}`}>
                        {open ? <span className="h-2 w-2 rounded-full bg-white" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          id={`handoff-${index}`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1, transition: { duration: 0.45, ease: EASE } }}
                          exit={{ height: 0, opacity: 0, transition: { duration: 0.3, ease: EASE } }}
                          className="overflow-hidden"
                        >
                          <div className="pb-6 pl-10 pr-12">
                            <p className="text-base leading-7 text-[#4C3A78]">{item.text}</p>
                            <Link href={item.href} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#6D28D9] underline decoration-[#6D28D9]/30 underline-offset-4 hover:decoration-[#6D28D9]">
                              Explore feature <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
