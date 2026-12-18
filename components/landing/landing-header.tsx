'use client';

import Link from 'next/link';
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { useState } from 'react';
import { BrandLogoIcon } from '@/components/ui/brand-logo';
import { lp } from './landing-style';
import { LandingAccountLink, LandingPrimaryCta } from './session-cta';

const navItems = [
  { href: '#free-audit', label: 'Free audit' },
  { href: '#capabilities', label: 'Capabilities' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#compare', label: 'Compare' },
  { href: '#faq', label: 'FAQ' },
];

const ctaLink = '!h-auto !rounded-none !bg-transparent !px-0 !py-1 !text-base !font-semibold !text-[#2E1065] !shadow-none underline decoration-[#2E1065]/40 decoration-[1.5px] underline-offset-[6px] hover:!bg-transparent hover:decoration-[#6D28D9] [&>svg]:h-[18px] [&>svg]:w-[18px] [&>svg]:rotate-45 [&>svg]:transition-transform hover:[&>svg]:rotate-90';

export function LandingHeader() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);

  useMotionValueEvent(scrollY, 'change', (current) => {
    const previous = scrollY.getPrevious() ?? 0;
    const hero = document.getElementById('how-it-works');
    const heroEnd = hero ? hero.offsetTop + hero.offsetHeight - window.innerHeight : 0;
    const pastHero = current > heroEnd + 40;
    setSolid(pastHero);
    setHidden(pastHero && current > previous + 2);
    if (current < previous - 2) setHidden(false);
  });

  return (
    <motion.header
      className="fixed inset-x-0 top-0 z-40"
      animate={{ y: hidden ? '-110%' : '0%' }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={`transition-[background-color,box-shadow,backdrop-filter] duration-500 ${solid ? 'bg-white/80 shadow-[0_1px_0_rgba(46,16,101,0.08),0_10px_30px_-20px_rgba(46,16,101,0.35)] backdrop-blur-xl' : 'bg-transparent'}`}>
        <div className={`${lp.container} flex h-16 items-center justify-between gap-4 sm:h-20`}>
          <Link href="/" className="flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]" aria-label="AdOptimize home">
            <BrandLogoIcon size={36} className="h-9 w-9" />
            <span className="text-xl font-bold tracking-tight text-[#2E1065]">Ad<span className="text-[#6D28D9]">Optimize</span></span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 rounded-full border border-white/70 bg-white/45 p-1.5 text-base font-medium text-[#2E1065]/75 shadow-[0_8px_24px_-16px_rgba(46,16,101,0.4)] backdrop-blur-md xl:flex">
            {navItems.map((item) => (
              <a key={item.href} href={item.href} className="rounded-full px-3.5 py-2 transition-colors hover:bg-white hover:text-[#2E1065] motion-reduce:transition-none">{item.label}</a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-5">
            <LandingAccountLink className="hidden text-base font-semibold text-[#1F2937] hover:text-[#2E1065] sm:inline" />
            <LandingPrimaryCta className={`${ctaLink} max-sm:!hidden`} />
            <details className="group relative xl:hidden">
              <summary className="flex h-12 cursor-pointer list-none items-center rounded-full border border-[#2E1065]/20 bg-white/60 px-5 text-base font-semibold text-[#2E1065] backdrop-blur marker:content-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">Menu</summary>
              <nav aria-label="Mobile navigation" className="absolute right-0 mt-3 w-60 rounded-2xl border border-white bg-white/95 p-2 shadow-[0_24px_50px_-20px_rgba(46,16,101,0.45)] backdrop-blur-xl">
                {navItems.map((item) => (
                  <a key={item.href} href={item.href} className="block rounded-xl px-4 py-3 text-base font-medium text-[#1F2937] hover:bg-[#F5F3FF]">{item.label}</a>
                ))}
                <LandingAccountLink mobile className="block rounded-xl px-4 py-3 text-base font-medium text-[#1F2937] hover:bg-[#F5F3FF]" />
                <LandingPrimaryCta className="mt-1 w-full !rounded-full !text-base [&>svg]:h-[18px] [&>svg]:w-[18px]" />
              </nav>
            </details>
          </div>
        </div>
      </div>
    </motion.header>
  );
}
