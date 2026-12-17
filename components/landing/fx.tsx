'use client';

import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { StudioCanvas } from './studio-canvas';

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Pointer position within an element, normalised to -1..1 and spring-smoothed. */
export function usePointerTilt(stiffness = 90, damping = 18) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness, damping, mass: 0.6 });
  const sy = useSpring(y, { stiffness, damping, mass: 0.6 });
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(((event.clientX - rect.left) / rect.width) * 2 - 1);
    y.set(((event.clientY - rect.top) / rect.height) * 2 - 1);
  };
  const onPointerLeave = () => { x.set(0); y.set(0); };
  return { x: sx, y: sy, handlers: { onPointerMove, onPointerLeave } };
}

export function GlassSphere({ size, className = '', style, x, y }: {
  size: number;
  className?: string;
  style?: CSSProperties;
  x?: MotionValue<number>;
  y?: MotionValue<number>;
}) {
  return (
    <motion.span
      aria-hidden="true"
      className={`pointer-events-none absolute block rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        x,
        y,
        background:
          'radial-gradient(ellipse at 27% 22%, #fff 0%, #fffc 4%, transparent 11%), radial-gradient(ellipse at 74% 79%, #f8efff99, transparent 18%), radial-gradient(circle at 34% 30%, #f5eaff38 22%, #c3ade578 60%, #8764beaa 82%, #f4e7ffad 100%)',
        boxShadow:
          'inset 0 0 0 1px #fff8, inset -2px -2px 3px #8764be55, 0 8px 12px -7px #4c1d9566',
        ...style,
      }}
    />
  );
}

const loadPodium = () => import('./podium-scene').then(({ mountPodium }) => mountPodium);

export function GlassPodium({ width, className = '' }: { width: number; className?: string }) {
  const h = width * 0.14;
  const still = useMotionValue(0);
  return (
    <div aria-hidden="true" className={`pointer-events-none relative ${className}`} style={{ width, height: h + 15 }}>
      <div className="absolute inset-x-[6%] bottom-[-18px] h-10 rounded-[50%] bg-[#5B21B6]/20 blur-md" />
      <StudioCanvas rotateX={still} rotateY={still} label="Hero podium" load={loadPodium} />
      <div className="absolute inset-0 peer-data-[studio=ready]:invisible">
        <div
          className="absolute inset-x-0 bottom-0 rounded-[50%]"
          style={{
            height: h,
            background: 'linear-gradient(90deg,#9680c9,#c5afe6 34%,#b396da 70%,#9176c0)',
            boxShadow: 'inset 0 -1px 0 #fffb, inset 0 -3px 4px #f7eaff55, 0 10px 16px -10px #542d8c66',
          }}
        />
        <div
          className="absolute inset-x-0 top-0 rounded-[50%]"
          style={{
            height: h,
            background:
              'radial-gradient(ellipse 55% 55% at 51% 45%, #4323748c 0%, #865cb786 41%, transparent 100%), linear-gradient(105deg,#c6b5e7,#c4ace9 50%,#a386d0)',
            border: '1px solid #fff',
            boxShadow: 'inset 0 -2px 3px #f6eaff88, inset 0 1px 2px #fff9',
          }}
        />
      </div>
    </div>
  );
}

function StackCoin({ w }: { w: number }) {
  const h = w * 0.34;
  const t = w * 0.13;
  const ridges = 'linear-gradient(180deg,#fff1a988,transparent 22%,#6b370099 92%), linear-gradient(90deg,#6b370066,transparent 28% 72%,#6b370099), repeating-linear-gradient(90deg,#a1620e 0 1px,#fdd56b 1px 1.5px,#bf811c 1.5px 3px)';
  return (
    <span className="absolute left-0 block" style={{ width: w, height: h + t }}>
      <span className="absolute inset-x-0 block" style={{ top: h / 2, height: t, background: ridges }} />
      <span className="absolute inset-x-0 block rounded-[50%]" style={{ top: t, height: h, background: ridges }} />
      <span
        className="absolute inset-x-0 top-0 block rounded-[50%]"
        style={{
          height: h,
          background: 'radial-gradient(ellipse at 40% 35%, #FFF3C4 0%, #FCD34D 35%, #F2B027 70%, #C98A12 100%)',
          boxShadow: 'inset 0 0 0 1px #a1620e, inset 0 0 0 2px #fff3c4, inset 0 0 0 4px #d99a1c, 0 1px 1px #6b370066',
        }}
      />
    </span>
  );
}

/** Stacks of gold coins that drop in one by one. */
export function CoinStacks({ columns, coinWidth = 58, className = '', delay = 0 }: {
  columns: number[];
  coinWidth?: number;
  className?: string;
  delay?: number;
}) {
  const t = coinWidth * 0.13;
  const h = coinWidth * 0.34;
  let order = 0;
  return (
    <div aria-hidden="true" className={`pointer-events-none flex items-end ${className}`} style={{ gap: coinWidth * -0.18 }}>
      {columns.map((count, column) => (
        <div key={column} className="relative" style={{ width: coinWidth, height: h + t * (count + 1), zIndex: columns.length - column }}>
          {Array.from({ length: count }, (_, index) => {
            const current = order++;
            return (
              <motion.div
                key={index}
                className="absolute left-0"
                style={{ bottom: index * t, zIndex: index }}
                initial={{ y: -90, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: delay + current * 0.045, type: 'spring', stiffness: 420, damping: 22 }}
              >
                <StackCoin w={coinWidth} />
              </motion.div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Hand-drawn underline that draws itself in. */
export function Swoosh({ className = '', delay = 0.35 }: { className?: string; delay?: number }) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 220 24" preserveAspectRatio="none" className={`pointer-events-none absolute ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#F59E0B" stopOpacity="0.2" />
          <stop offset="0.35" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#FBBF24" />
        </linearGradient>
      </defs>
      <motion.path
        d="M4 16 C 60 6, 130 4, 216 12"
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="5"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ delay, duration: 0.7, ease: EASE }}
      />
    </svg>
  );
}

/** Animated number that tweens from its previous value. Starts when scrolled into view. */
export function Counter({ value, decimals = 0, prefix = '', suffix = '', duration = 1.1, from = 0, className }: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  from?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-10% 0px' });
  const current = useRef(from);
  const reduced = useReducedMotion();
  const format = (n: number) => `${prefix}${n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;

  useEffect(() => {
    const node = ref.current;
    if (!node || !inView) return;
    if (reduced) { node.textContent = format(value); current.current = value; return; }
    const controls = animate(current.current, value, {
      duration,
      ease: EASE,
      onUpdate: (latest) => { current.current = latest; node.textContent = format(latest); },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value, reduced]);

  return <span ref={ref} className={className}>{format(value)}</span>;
}

/** Line-by-line mask reveal used for headlines. */
export function MaskLines({ lines, className = '', lineClassName = '', delay = 0, inView = false }: {
  lines: ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  inView?: boolean;
}) {
  const motionProps = (index: number) => {
    const transition = { delay: delay + index * 0.09, duration: 0.8, ease: EASE };
    return inView
      ? { initial: { y: '108%' }, whileInView: { y: '0%' }, viewport: { once: true, margin: '-12% 0px' }, transition }
      : { initial: { y: '108%' }, animate: { y: '0%' }, exit: { y: '-108%', transition: { duration: 0.32, ease: EASE } }, transition };
  };
  return (
    <span className={className}>
      {lines.map((line, index) => (
        <span key={index} className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
          <motion.span className={`block ${lineClassName}`} {...motionProps(index)}>{line}</motion.span>
        </span>
      ))}
    </span>
  );
}

/** Scroll-in reveal with a slight 3D lift. */
export function Reveal({ children, className = '', delay = 0, y = 40 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-8% 0px' }}
      transition={{ delay, duration: 0.85, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Card that tilts toward the cursor and shows a moving glare. */
export function TiltCard({ children, className = '', max = 7, glare = true, base }: {
  children: ReactNode;
  className?: string;
  max?: number;
  glare?: boolean;
  base?: { rotateX?: number; rotateY?: number; rotateZ?: number };
}) {
  const { x, y, handlers } = usePointerTilt(140, 16);
  const rotateY = useTransform(x, (v) => (base?.rotateY ?? 0) + v * max);
  const rotateX = useTransform(y, (v) => (base?.rotateX ?? 0) - v * max);
  const glareX = useTransform(x, (v) => `${50 + v * 40}%`);
  const glareY = useTransform(y, (v) => `${50 + v * 40}%`);
  const glareBg = useTransform([glareX, glareY], ([gx, gy]) => `radial-gradient(420px circle at ${gx} ${gy}, rgba(255,255,255,0.22), transparent 55%)`);
  return (
    <motion.div
      {...handlers}
      className={`relative [transform-style:preserve-3d] ${className}`}
      style={{ rotateX, rotateY, rotateZ: base?.rotateZ ?? 0, transformPerspective: 1400 }}
      whileHover={{ scale: 1.015 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
    >
      {children}
      {glare && <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: glareBg }} />}
    </motion.div>
  );
}

function CoinLogo({ size }: { size: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 130 130" width={size} height={size} aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-[2px_4px_3px_rgba(120,70,0,0.45)]">
      <defs>
        <linearGradient id={`${id}-s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.18" stopColor="#F8F7FF" />
          <stop offset="0.42" stopColor="#CBC6EA" />
          <stop offset="0.64" stopColor="#8F86C2" />
          <stop offset="0.82" stopColor="#DDD9F5" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
        <linearGradient id={`${id}-dark`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7568A8" />
          <stop offset="1" stopColor="#40366F" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      <g opacity="0.75" filter={`url(#${id}-shadow)`}>
        <polyline points="34,108 69,28 104,108" fill="none" stroke="#553B22" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <polyline points="30,104 65,24 100,104" fill="none" stroke={`url(#${id}-dark)`} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" transform="translate(4 5)" />
      <polyline points="30,104 65,24 100,104" fill="none" stroke={`url(#${id}-s)`} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="44,86 62,70 72,78 90,58" fill="none" stroke={`url(#${id}-dark)`} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" transform="translate(3 4)" />
      <polyline points="44,86 62,70 72,78 90,58" fill="none" stroke={`url(#${id}-s)`} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="79,56 91,56 91,68" fill="none" stroke={`url(#${id}-dark)`} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" transform="translate(3 4)" />
      <polyline points="79,56 91,56 91,68" fill="none" stroke={`url(#${id}-s)`} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M34 103L65 29" fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CoinFace({ size, back = false }: { size: number; back?: boolean }) {
  return (
    <div
      className="absolute inset-0 rounded-full [backface-visibility:hidden]"
      style={{
        transform: `${back ? 'rotateY(180deg) ' : ''}translateZ(${size * 0.055}px)`,
        background:
          'repeating-conic-gradient(from 0deg, #B77A12 0deg 0.9deg, #F8CE55 0.9deg 2deg, #FFE887 2deg 2.55deg, #C88A18 2.55deg 3.6deg)',
        boxShadow: '0 8px 22px rgba(100,54,0,0.38), inset 0 0 0 1px #FFF1A3',
      }}
    >
      <div className="absolute rounded-full" style={{ inset: size * 0.025, border: `${Math.max(2, size * 0.012)}px solid rgba(255,237,154,0.95)`, boxShadow: 'inset 0 0 0 2px rgba(150,91,8,0.45), 0 0 0 1px rgba(255,255,255,0.5)' }} />
      <div
        className="absolute rounded-full"
        style={{
          inset: size * 0.05,
          background:
            'radial-gradient(circle at 31% 22%, #FFFBE1 0%, #FFE58A 12%, #FFD45A 29%, #F2B82C 54%, #D79517 78%, #A96A08 100%)',
          boxShadow:
            'inset 0 0 0 3px rgba(255,240,180,0.82), inset 0 0 0 5px rgba(173,105,10,0.28), inset -10px -12px 28px rgba(146,79,0,0.48), inset 12px 12px 24px rgba(255,255,255,0.42)',
        }}
      >
        <div
          className="absolute rounded-full"
          style={{
            inset: size * 0.055,
            border: `${Math.max(1, size * 0.006)}px solid rgba(255,247,184,0.72)`,
            boxShadow: 'inset 0 0 0 1px rgba(167,101,8,0.36), 0 1px 2px rgba(255,255,255,0.35)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute left-[9%] top-[7%] h-[44%] w-[32%] rounded-[50%] opacity-70 blur-[3px]"
          style={{ background: 'radial-gradient(ellipse at center, rgba(255,255,255,0.95), rgba(255,255,255,0) 68%)', transform: 'rotate(-34deg)' }}
        />
        <CoinLogo size={size * 0.58} />
      </div>
    </div>
  );
}

/** CSS fallback for browsers without WebGL. */
export function CoinFallback({ size, rotateY, rotateX, className = '' }: {
  size: number;
  rotateY?: MotionValue<number>;
  rotateX?: MotionValue<number>;
  className?: string;
}) {
  const slices = 96;
  const radius = size / 2;
  const thickness = size * 0.11;
  const sliceWidth = (2 * Math.PI * radius) / slices + 1.2;
  return (
    <div aria-hidden="true" className={`relative ${className}`} style={{ width: size, height: size, perspective: size * 6 }}>
      <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateY, rotateX }}>
        {Array.from({ length: slices }, (_, index) => (
          <span
            key={index}
            className="absolute left-1/2 top-1/2 block"
            style={{
              width: sliceWidth,
              height: thickness,
              marginLeft: -sliceWidth / 2,
              marginTop: -thickness / 2,
              transform: `rotateZ(${(index * 360) / slices}deg) translateY(${-radius + 0.5}px) rotateX(90deg)`,
              background: `linear-gradient(90deg, #A86A06, ${index % 2 ? '#F2B53A' : '#D99A1C'}, #A86A06)`,
            }}
          />
        ))}
        <CoinFace size={size} />
        <CoinFace size={size} back />
      </motion.div>
    </div>
  );
}

export function OrbitRing({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute ${className}`}>
      <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <ellipse cx="200" cy="70" rx="196" ry="62" fill="none" stroke="#8B7BB8" strokeOpacity="0.55" strokeWidth="1.4" />
      </svg>
      <span className="lp-orbit lp-orbit-a" />
      <span className="lp-orbit lp-orbit-b" />
      <span className="lp-orbit lp-orbit-c" />
    </div>
  );
}

export function useStageTilt(x: MotionValue<number>, y: MotionValue<number>, base: { rx: number; ry: number }, range = 7) {
  const rotateY = useTransform(x, (v) => base.ry + v * range);
  const rotateX = useTransform(y, (v) => base.rx - v * range * 0.7);
  return { rotateX, rotateY };
}

/** Renders children at a fixed design size and scales them down to fit the available width. */
export function ScaleToFit({ width, height, children, className = '' }: { width: number; height: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setScale(Math.min(1, node.clientWidth / width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div ref={ref} className={`w-full ${className}`}>
      <div className="relative mx-auto" style={{ width: scale === null ? '100%' : width * scale, maxWidth: width, aspectRatio: `${width} / ${height}`, visibility: scale === null ? 'hidden' : undefined }}>
        <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, zoom: scale ?? 1 }}>{children}</div>
      </div>
    </div>
  );
}
