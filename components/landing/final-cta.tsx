import { GlassSphere, MaskLines, Reveal } from './fx';
import { lp } from './landing-style';
import { LandingPrimaryCta } from './session-cta';

export function FinalCta() {
  return (
    <section className={`${lp.container} pb-24 sm:pb-32`} aria-labelledby="final-cta-heading">
      <Reveal>
        <div className={`relative overflow-hidden rounded-[36px] ${lp.darkBg} px-7 py-16 text-center text-white shadow-[0_50px_90px_-40px_rgba(46,16,101,0.8)] sm:px-14 sm:py-24`}>
          <div aria-hidden="true" className="lp-rays absolute -inset-[20%] opacity-25" />
          <GlassSphere size={86} className="lp-float -left-4 top-10 opacity-80" />
          <GlassSphere size={54} className="lp-float-b bottom-10 right-10 opacity-80" />
          <h2 id="final-cta-heading" className={`${lp.display} relative mx-auto max-w-3xl text-[clamp(2.2rem,5vw,4rem)]`}>
            <MaskLines inView lines={['Put your Google Ads agent to work.', <span key="k" className="text-[#FBBF24]">Start with Pro.</span>]} />
          </h2>
          <p className="relative mx-auto mt-6 max-w-xl leading-7 text-[#DDD6FE]">
            Build campaigns, investigate performance and turn insights into action with Pro. You review and approve changes before the agent applies them.
          </p>
          <div className="relative mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <LandingPrimaryCta className={`${lp.pillWhite} w-full sm:w-auto`} />
            <a href="#pricing" className={`${lp.pillGhostDark} w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none sm:w-auto`}>
              See Pro pricing
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
