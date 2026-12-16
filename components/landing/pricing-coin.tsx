'use client';

import type { MotionValue } from 'motion/react';
import { CoinFallback } from './fx';
import { StudioCanvas } from './studio-canvas';

const loadCoin = () => import('./coin-scene').then(({ mountCoin }) => mountCoin);

export function PricingCoin({ rotateX, rotateY }: { rotateX: MotionValue<number>; rotateY: MotionValue<number> }) {
  return (
    <div aria-hidden="true" className="relative aspect-square w-[min(72vw,17rem)] lg:w-[clamp(15rem,20.2vw,23rem)]">
      <StudioCanvas rotateX={rotateX} rotateY={rotateY} label="Pricing coin" load={loadCoin} />
      <div className="absolute inset-0 flex scale-75 items-center justify-center peer-data-[studio=ready]:invisible">
        <CoinFallback size={250} />
      </div>
    </div>
  );
}
