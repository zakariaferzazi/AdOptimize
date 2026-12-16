'use client';

import { useEffect, useRef, useState } from 'react';
import type { MotionValue } from 'motion/react';
import type { mountStudio } from './coin-scene';

type Mount = (host: HTMLDivElement) => ReturnType<typeof mountStudio>;

export function StudioCanvas({ rotateX, rotateY, variant, extras, load, label, className = 'absolute inset-0' }: {
  rotateX: MotionValue<number>;
  rotateY: MotionValue<number>;
  variant?: MotionValue<number>;
  extras?: MotionValue<number>[];
  load: () => Promise<Mount>;
  label: string;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene: ReturnType<Mount> | undefined;
    let disposed = false;
    let loading = false;
    let visible = false;
    let frame = 0;
    let contextLost = false;
    let createScene: Mount | undefined;
    const draw = () => scene?.render(reducedMotion.matches ? 0 : rotateX.get(), reducedMotion.matches ? 0 : rotateY.get(), variant?.get() ?? 0, extras?.map((value) => value.get()));
    const render = () => {
      frame = 0;
      if (!scene || !visible || document.hidden || contextLost) return;
      draw();
    };
    const invalidate = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
    };
    const lost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      console.warn(`${label} WebGL context lost; showing the fallback until restoration.`);
      setReady(false);
      setFailed(true);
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
      draw();
      contextLost = false;
      setReady(true);
      setFailed(false);
    };
    function restored() {
      // Rebuild the PMREM render target; its GPU contents are lost with the context.
      disposeScene();
      try {
        initialize();
      } catch (error) {
        console.error(`Unable to restore ${label} WebGL renderer; keeping the fallback.`, error);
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
          const mount = await load();
          if (disposed) return;
          createScene = mount;
          initialize();
        } catch (error) {
          console.error(`Unable to initialize ${label} WebGL renderer; showing the fallback.`, error);
          if (!disposed) { setReady(false); setFailed(true); }
        }
      }
      invalidate();
    }, { rootMargin: '800px 0px' });
    intersection.observe(node);
    const onResize = () => { scene?.resize(); invalidate(); };
    const resize = new ResizeObserver(onResize);
    resize.observe(node);
    window.addEventListener('resize', onResize);
    const motionChanged = () => { if (!reducedMotion.matches) invalidate(); };
    const unsubscribeX = rotateX.on('change', motionChanged);
    const unsubscribeY = rotateY.on('change', motionChanged);
    const unsubscribeVariant = variant?.on('change', invalidate);
    const unsubscribeExtras = extras?.map((value) => value.on('change', invalidate)) ?? [];
    reducedMotion.addEventListener('change', invalidate);
    document.addEventListener('visibilitychange', invalidate);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      intersection.disconnect();
      resize.disconnect();
      window.removeEventListener('resize', onResize);
      unsubscribeX();
      unsubscribeY();
      unsubscribeVariant?.();
      unsubscribeExtras.forEach((unsubscribe) => unsubscribe());
      reducedMotion.removeEventListener('change', invalidate);
      document.removeEventListener('visibilitychange', invalidate);
      disposeScene();
    };
  }, [extras, label, load, rotateX, rotateY, variant]);

  return (
    <div ref={host} aria-hidden="true" data-studio={ready ? 'ready' : failed ? 'fallback' : 'loading'} className={`peer pointer-events-none ${className} ${ready ? '' : 'invisible'}`} />
  );
}
