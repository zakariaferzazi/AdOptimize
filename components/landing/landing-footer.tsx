import Link from 'next/link';
import { BrandLogoIcon } from '@/components/ui/brand-logo';
import { BadgeCarousel } from './badge-carousel';
import { landing } from './landing-ui';
import { LandingAccountLink, LandingPrimaryCta } from './session-cta';

const columns = [
  {
    title: 'Product',
    links: [
      { href: '/tools/google-ads-audit', label: 'Free Google Ads audit' },
      { href: '/tools', label: 'Free PPC tools' },
      { href: '/features', label: 'Features' },
      { href: '/solutions', label: 'Solutions' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/faq', label: 'FAQ' },
      { href: '/compare', label: 'Comparisons' },
      { href: '/blog', label: 'Blog' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/contact', label: 'Contact' },
      { href: '/security', label: 'Security' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/privacy-policy', label: 'Privacy policy' },
      { href: '/terms-of-service', label: 'Terms of service' },
      { href: '/cookie-policy', label: 'Cookie policy' },
      { href: '/refund-policy', label: 'Billing & cancellation policy' },
    ],
  },
];

export function LandingFooter() {
  return (
    <>
      <BadgeCarousel>
        <a href="https://openhunts.com" target="_blank" rel="noopener noreferrer" title="OpenHunts Club" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* Keep the original image URL for OpenHunts verification. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="OpenHunts Club Member" height="105" src="https://cdn.openhunts.com/badges/club.webp" style={{ width: 195, height: 'auto' }} width="486" loading="lazy" decoding="async" />
        </a>
        <span style={{ display: 'inline-block', textAlign: 'center', fontFamily: 'system-ui, sans-serif', lineHeight: 1 }}>
          <a href="https://tools.launchllama.co/products/adoptimize" target="_blank" rel="noopener noreferrer" style={{ display: 'block', lineHeight: 0 }} className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://tools.launchllama.co/featured-badge.png?v=2" alt="Launch Llama Tools" width="200" height="52" style={{ display: 'block', border: 0 }} loading="lazy" decoding="async" />
          </a>
          <a href="https://mcpshelf.co/?utm_source=badge&utm_medium=referral" target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: -2, paddingTop: 0, fontSize: 7, fontWeight: 600, color: '#888', textDecoration: 'none', lineHeight: 1, letterSpacing: '0.02em' }} className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">Launch your MCP</a>
        </span>
        <a href="https://aijet.cc" target="_blank" rel="noopener" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://aijet.cc/badge/badge_light.svg" alt="Featured on AI Jet" width="200" height="55" loading="lazy" decoding="async" />
        </a>
        <a href="https://foundrlist.com/product/adoptimize?utm_source=badge&amp;utm_medium=embed" target="_blank" rel="noopener" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://foundrlist.com/api/badge/adoptimize" alt="Featured on FoundrList" width="150" height="48" loading="lazy" decoding="async" />
        </a>
        <a href="https://programmerneeds.com/tools/adoptimize?utm_source=maker-site&amp;utm_medium=badge&amp;utm_campaign=adoptimize" target="_blank" rel="nofollow noopener" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://programmerneeds.com/api/badge/adoptimize?v=10" alt="Find AdOptimize on ProgrammerNeeds" width="220" height="54" loading="lazy" decoding="async" />
        </a>
        <a href="https://findly.tools/adoptimize?utm_source=adoptimize" target="_blank" rel="noopener noreferrer" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://findly.tools/badges/findly-tools-badge-light.svg" alt="Featured on Findly.tools" width="175" height="55" loading="lazy" decoding="async" />
        </a>
        <a href="https://launchpadly.co/startup/adoptimize?ref=badge" target="_blank" rel="noopener noreferrer" data-launchpadly-badge="adoptimize" data-launchpadly-badge-variant="listed-on" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://launchpadly.co/embed/badges/startup/adoptimize.svg?variant=listed-on" alt="Launchpadly Startup Directory" width="260" height="48" style={{ display: 'block', border: 0 }} loading="lazy" decoding="async" />
        </a>
        <a href="https://twelve.tools" target="_blank" rel="noopener noreferrer" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://www.twelve.tools/badge1-light.svg" alt="Featured on Twelve Tools" width="148" height="40" loading="lazy" decoding="async" />
        </a>
        <a href="https://dailypings.com/p/adoptimize" target="_blank" rel="noopener noreferrer" title="Featured on DailyPings" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://dailypings.com/badge.svg" alt="Featured on DailyPings" width="179" height="32" loading="lazy" decoding="async" />
        </a>
        <a href="https://www.showmysites.com" target="_blank" rel="noopener noreferrer" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://www.showmysites.com/static/backlink/name_logo.webp" alt="ShowMySites Badge" width="200" height="40" loading="lazy" decoding="async" />
        </a>
        <a href="https://saascubes.com" target="_blank" rel="noopener noreferrer" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://saascubes.com/images/badges/badge-dark.png" alt="Listed on SaaS Cubes" width="175" height="54" loading="lazy" decoding="async" />
        </a>
        <a href="https://peeklaunch.com/products/adoptimize?ref=badge" target="_blank" rel="noopener" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://peeklaunch.com/api/badge/adoptimize" alt="Featured on PeekLaunch" width="220" height="48" loading="lazy" decoding="async" />
        </a>
        <a href="https://tooldirs.com" target="_blank" rel="noopener noreferrer" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://tooldirs.com/badge/badge_dark.svg" alt="Featured on ToolDirs" width="200" height="54" loading="lazy" decoding="async" />
        </a>
        <a href="https://saaslineup.com/product/adoptimize?ref=badge" target="_blank" rel="noopener noreferrer" className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://saaslineup.com/badge/adoptimize.svg" alt="Featured on SaaSLineup" width="182" height="46" loading="lazy" decoding="async" />
        </a>
      </BadgeCarousel>
      <footer className="border-t border-[#DDD6FE] bg-white">
        <div className={`${landing.container} grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4`}>
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]" aria-label="AdOptimize home">
              <BrandLogoIcon size={28} className="h-7 w-7" />
              <span className="font-bold tracking-tight text-[#2E1065]">Ad<span className="text-[#6D28D9]">Optimize</span></span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-[#6B7280]">AI agent for Google Ads.</p>
            <p className="mt-3 text-xs text-[#6B7280]">
              Founded by Zakaria Ferzazi ·{' '}
              <a href="https://x.com/ZFXeroinX" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#5B21B6] hover:underline">
                X (@ZFXeroinX)
              </a>
            </p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={`${column.title} links`}>
              <h2 className="text-sm font-bold text-[#2E1065]">{column.title}</h2>
              <ul className="mt-4 space-y-3 text-sm text-[#6B7280]">
                {column.links.map((link) => (
                  <li key={link.href}><Link href={link.href} className="hover:text-[#2E1065]">{link.label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className={`${landing.container} flex flex-col gap-3 border-t border-[#DDD6FE] py-6 text-xs text-[#6B7280] sm:flex-row sm:items-center sm:justify-between`}>
          <div className="space-y-1">
            <p>&copy; {new Date().getFullYear()} AdOptimize. All rights reserved.</p>
            <p>Google Ads is a trademark of Google LLC. AdOptimize is not affiliated with or endorsed by Google.</p>
          </div>
          <div className="flex gap-5">
            <LandingAccountLink className="hover:text-[#2E1065]" />
            <LandingPrimaryCta className="!h-auto !rounded-none !bg-transparent !p-0 !text-[#6B7280] !shadow-none hover:!bg-transparent hover:!text-[#2E1065]" />
          </div>
        </div>
      </footer>
    </>
  );
}
