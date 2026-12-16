'use client';

import type { MotionValue } from 'motion/react';
import { CoinFallback } from './fx';
import { StudioCanvas } from './studio-canvas';

const loadCoin = () => import('./coin-scene').then(({ mountCoin }) => mountCoin);

export function PricingCoin({ rotateX, rotateY }: { rotateX: MotionValue<number>; rotateY: MotionValue<number> }) {
  return (
    <div aria-hidden="true" className="relative aspect-square w-[min(76vw,19rem)] lg:w-[clamp(16rem,22.5vw,26rem)]">
      <StudioCanvas rotateX={rotateX} rotateY={rotateY} label="Pricing coin" load={loadCoin} />
      <div className="absolute inset-0 flex scale-75 items-center justify-center peer-data-[studio=ready]:invisible">
        <CoinFallback size={250} />
      </div>
    </div>
  );
}
