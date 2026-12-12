'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { landing } from './landing-ui';

function subscribeToMotionPreference(onChange: () => void) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  motion.addEventListener('change', onChange);
  return () => motion.removeEventListener('change', onChange);
}

export function BadgeCarousel({ children }: { children: ReactNode }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [interacting, setInteracting] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => true,
  );

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || reducedMotion || interacting) return;

    let frame: number;
    let previousTime: number | undefined;
    let position = strip.scrollLeft;
    let direction = 1;

    const tick = (time: number) => {
      if (previousTime !== undefined) {
        const maxScroll = strip.scrollWidth - strip.clientWidth;
        position += direction * Math.min(time - previousTime, 50) * 0.025;
        if (position >= maxScroll) {
          position = maxScroll;
          direction = -1;
        } else if (position <= 0) {
          position = 0;
          direction = 1;
        }
        strip.scrollLeft = position;
      }
      previousTime = time;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, interacting]);

  return (
    <section aria-label="Featured directories" className="border-t border-[#DDD6FE] bg-white">
      <div className={`${landing.container} py-6`}>
        <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#6B7280]">Featured on</h2>
        <div
          ref={stripRef}
          className="flex touch-pan-y items-center gap-4 overflow-hidden py-2 motion-reduce:flex-wrap motion-reduce:overflow-visible [&>*]:shrink-0"
          onMouseEnter={() => setInteracting(true)}
          onMouseLeave={() => setInteracting(false)}
          onFocus={() => setInteracting(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false);
          }}
        >
          {children}
        </div>
      </div>
    </section>
  );
}
