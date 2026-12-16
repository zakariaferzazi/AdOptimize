'use client';

import { useEffect, useRef, useState } from 'react';
import type { MotionValue } from 'motion/react';
import { CoinFallback } from './fx';
import type { mountCoin } from './coin-scene';

export function PricingCoin({ rotateX, rotateY }: { rotateX: MotionValue<number>; rotateY: MotionValue<number> }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene: ReturnType<typeof mountCoin> | undefined;
    let disposed = false;
    let loading = false;
    let visible = false;
    let frame = 0;
    let contextLost = false;
    let createScene: typeof mountCoin | undefined;
    const render = () => {
      frame = 0;
      if (!scene || !visible || document.hidden || contextLost) return;
      scene.render(reducedMotion.matches ? 0 : rotateX.get(), reducedMotion.matches ? 0 : rotateY.get());
    };
    const invalidate = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
    };
    const lost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      console.warn('Pricing coin WebGL context lost; showing the fallback until restoration.');
      setReady(false);
    };
    const disposeScene = () => {
      scene?.canvas.removeEventListener('webglcontextlost', lost);
      scene?.canvas.removeEventListener('webglcontextrestored', restored);
      scene?.dispose();
      scene = undefined;
    };
    const initialize = () => {
      if (!createScene) return;
      scene = createScene(node);
      scene.canvas.addEventListener('webglcontextlost', lost);
      scene.canvas.addEventListener('webglcontextrestored', restored);
      scene.render(reducedMotion.matches ? 0 : rotateX.get(), reducedMotion.matches ? 0 : rotateY.get());
      contextLost = false;
      setReady(true);
    };
    function restored() {
      // Rebuild the PMREM render target; its GPU contents are lost with the context.
      disposeScene();
      try {
        initialize();
      } catch (error) {
        console.error('Unable to restore the pricing coin WebGL renderer; keeping the fallback.', error);
        setReady(false);
      }
    }
    const intersection = new IntersectionObserver(async ([entry]) => {
      if (disposed) return;
      visible = entry.isIntersecting;
      if (!visible) return;
      if (!scene && !loading) {
        loading = true;
        try {
          const { mountCoin } = await import('./coin-scene');
          if (disposed) return;
          createScene = mountCoin;
          initialize();
        } catch (error) {
          console.error('Unable to initialize the pricing coin WebGL renderer; showing the fallback.', error);
          if (!disposed) setReady(false);
        }
      }
      invalidate();
    });
    intersection.observe(node);
    const resize = new ResizeObserver(() => { scene?.resize(); invalidate(); });
    resize.observe(node);
    const motionChanged = () => { if (!reducedMotion.matches) invalidate(); };
    const unsubscribeX = rotateX.on('change', motionChanged);
    const unsubscribeY = rotateY.on('change', motionChanged);
    reducedMotion.addEventListener('change', invalidate);
    document.addEventListener('visibilitychange', invalidate);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      intersection.disconnect();
      resize.disconnect();
      unsubscribeX();
      unsubscribeY();
      reducedMotion.removeEventListener('change', invalidate);
      document.removeEventListener('visibilitychange', invalidate);
      disposeScene();
    };
  }, [rotateX, rotateY]);

  return (
    <div aria-hidden="true" className="relative h-[280px] w-[280px] sm:h-[320px] sm:w-[320px]">
      <div className={`absolute inset-0 flex items-center justify-center ${ready ? 'invisible' : ''}`}>
        <CoinFallback size={250} />
      </div>
      <div ref={host} data-pricing-coin={ready ? 'ready' : 'fallback'} className={`absolute inset-0 ${ready ? '' : 'invisible'}`} />
    </div>
  );
}
