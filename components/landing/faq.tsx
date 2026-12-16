import Link from 'next/link';
import { MaskLines, Reveal } from './fx';
import { lp } from './landing-style';

const faqs = [
  {
    q: 'Is this just a chatbot with advertising advice?',
    a: 'No. AdOptimize works with your connected Google Ads account. It analyzes performance, builds campaigns and applies approved changes to budgets, bidding, keywords and targeting. You can delegate the account work, not just ask for advice.',
  },
  {
    q: 'What can the agent actually execute?',
    a: 'Within the Google Ads account you connect, it can create Search and App campaigns, pause or enable campaigns and ad groups, and change budgets, bidding, dates, networks, locations, keywords, negative keywords, conversion goals and tracking settings.',
  },
  {
    q: 'What is included in the free Google Ads audit plan?',
    a: 'Free includes five completed, read-only AI Ads Audits per calendar month (UTC), across your connected accounts. Review performance, non-converting queries, budget visibility and available low keyword Quality Scores, then export findings as CSV. No card is required. Dashboard, campaign viewing, agent conversations, reports and optimization tools require Pro.',
  },
  {
    q: 'Will a free audit change my campaigns?',
    a: 'No. It reads your connected Google Ads account and produces review findings. Applying campaign, budget, bidding or keyword changes requires Pro and your approval.',
  },
  {
    q: 'How do cancellation and billing work?',
    a: 'Choose Pro Monthly at $29 or Pro Yearly at $99, plus applicable taxes. Cancel in the billing portal to stop the next renewal. See the billing and cancellation policy for the full terms.',
  },
  {
    q: 'How is my Google Ads access handled?',
    a: "You sign in through Google's own authorization screen. We never see your Google password, and you can disconnect your account at any time in Settings.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="bg-white py-24 sm:py-32" aria-labelledby="faq-heading">
      <div className={`${lp.container} grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20`}>
        <div>
          <p className={lp.eyebrowPurple}>05 / FAQ</p>
          <h2 id="faq-heading" className={`${lp.display} mt-5 text-[clamp(2.4rem,5vw,4.2rem)] text-[#2E1065]`}>
            <MaskLines inView lines={['Questions before', <span key="s" className="text-[#7C3AED]">you subscribe.</span>]} />
          </h2>
          <p className="mt-6 text-base leading-7 text-[#4C3A78] sm:text-lg">
            Still unsure? <Link href="/contact" className="font-semibold text-[#6D28D9] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">Contact our team</Link>.
          </p>
        </div>
        <Reveal>
          <div className="border-t border-[#2E1065]/10">
            {faqs.map((item, index) => (
              <details key={item.q} className="lp-faq group border-b border-[#2E1065]/10">
                <summary className="flex cursor-pointer list-none items-center gap-5 py-6 text-left text-lg font-bold tracking-tight text-[#2E1065] marker:content-none hover:text-[#6D28D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
                  <span className="text-xs font-bold tabular-nums text-[#2E1065]/45 group-open:text-[#7C3AED]">{String(index + 1).padStart(2, '0')}</span>
                  <span className="flex-1 group-open:text-[#7C3AED]">{item.q}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#2E1065]/20 text-lg leading-none text-[#2E1065]/60 transition-all duration-300 group-open:rotate-45 group-open:border-[#7C3AED] group-open:bg-[#7C3AED] group-open:text-white motion-reduce:transition-none" aria-hidden="true">+</span>
                </summary>
                <div className="lp-faq-body pb-6 pl-10 pr-12">
                  <p className="text-[15px] leading-7 text-[#4C3A78]">{item.a}</p>
                  {item.q === 'How do cancellation and billing work?' && (
                    <Link href="/refund-policy" className="mt-2 inline-block text-sm font-semibold text-[#6D28D9] underline">Billing and cancellation policy</Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
