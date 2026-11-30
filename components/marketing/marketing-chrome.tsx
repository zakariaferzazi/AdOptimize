import Link from 'next/link';
import { BrandLogo, BrandLogoIcon } from '@/components/ui/brand-logo';
import { FOUNDER_NAME, FOUNDER_SOCIAL_X } from '@/lib/seo';

const navLinks = [
  { href: '/features', label: 'Features' },
  { href: '/tools', label: 'Free Tools' },
  { href: '/solutions', label: 'Solutions' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/compare', label: 'Compare' },
  { href: '/blog', label: 'Blog' },
];

const footerColumns = [
  {
    title: 'Product',
    links: [
      { href: '/tools/google-ads-audit', label: 'Free Google Ads audit' },
      { href: '/tools', label: 'Free PPC tools' },
      { href: '/features', label: 'Features' },
      { href: '/solutions', label: 'Solutions' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/compare', label: 'Comparisons' },
      { href: '/blog', label: 'Blog' },
      { href: '/faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/contact', label: 'Contact' },
      { href: '/security', label: 'Security' },
      { href: '/subprocessors', label: 'Subprocessors' },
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

interface MarketingHeaderProps {
  ctaHref?: string;
  ctaLabel?: string;
}

export function MarketingHeader({
  ctaHref = '/sign-up?next=/audit',
  ctaLabel = 'Get free audit',
}: MarketingHeaderProps) {
  return (
    <header className="bg-[#2E1065] text-white px-6 py-4 border-b border-slate-800">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
        <Link href="/" aria-label="AdOptimize home">
          <BrandLogo />
        </Link>

        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-200">
          {navLinks.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-white transition-colors">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link href="/sign-in" className="hidden sm:inline-block text-xs font-semibold text-slate-200 hover:text-white transition-colors">
            Sign in
          </Link>
          <Link
            href={ctaHref}
            className="px-4 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-[#DDD6FE] bg-white text-slate-700">
      <div className="max-w-6xl mx-auto px-6 py-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="AdOptimize home">
            <BrandLogoIcon size={28} className="h-7 w-7" />
            <span className="font-bold tracking-tight text-[#2E1065]">
              Ad<span className="text-[#6D28D9]">Optimize</span>
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-6 text-[#6B7280]">
            AI marketing agent for Google Ads. Free read-only audits and Pro approval-controlled campaign management.
          </p>
          <p className="mt-3 text-xs text-[#6B7280]">
            Founded by {FOUNDER_NAME} ·{' '}
            <a
              href={FOUNDER_SOCIAL_X}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#5B21B6] hover:underline"
            >
              X (@ZFXeroinX)
            </a>
          </p>
        </div>

        {footerColumns.map((column) => (
          <nav key={column.title} aria-label={`${column.title} links`}>
            <h2 className="text-sm font-bold text-[#2E1065]">{column.title}</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#6B7280]">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-[#2E1065]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-[#DDD6FE]">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col gap-2 text-xs text-[#6B7280] sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} AdOptimize. All rights reserved.</p>
          <p>Google Ads is a trademark of Google LLC. AdOptimize is not affiliated with or endorsed by Google.</p>
        </div>
      </div>
    </footer>
  );
}
