import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PSEO_FEATURES } from '@/lib/pseo-data';
import { absoluteUrl, buildPageMetadata, DEFAULT_OG_IMAGE, serializeJsonLd, SITE_NAME } from '@/lib/seo';
import { FREE_PLAN_SUMMARY } from '@/lib/plans';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/marketing-chrome';

interface FeaturePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return PSEO_FEATURES.map((feature) => ({
    slug: feature.slug,
  }));
}

export async function generateMetadata({ params }: FeaturePageProps): Promise<Metadata> {
  const { slug } = await params;
  const feature = PSEO_FEATURES.find((f) => f.slug === slug);
  if (!feature) return { title: 'Feature Not Found - AdOptimize' };

  const title = feature.metaTitle.includes(SITE_NAME)
    ? feature.metaTitle
    : `${feature.metaTitle} | ${SITE_NAME}`;

  return buildPageMetadata({
    title,
    description: feature.metaDescription,
    path: `/features/${feature.slug}`,
    type: 'article',
  });
}

export default async function FeatureDetailPage({ params }: FeaturePageProps) {
  const { slug } = await params;
  const feature = PSEO_FEATURES.find((f) => f.slug === slug);

  if (!feature) {
    notFound();
  }

  const featureUrl = absoluteUrl(`/features/${feature.slug}`);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: `AdOptimize ${feature.title}`,
        url: featureUrl,
        image: absoluteUrl(DEFAULT_OG_IMAGE),
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        offers: [
          { '@type': 'Offer', name: 'Free — AI Ads Audit', price: '0', priceCurrency: 'USD', description: FREE_PLAN_SUMMARY, url: absoluteUrl('/tools/google-ads-audit') },
          { '@type': 'Offer', name: 'Pro Monthly', price: '29.00', priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: absoluteUrl('/pricing') },
          { '@type': 'Offer', name: 'Pro Yearly', price: '99.00', priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: absoluteUrl('/pricing') },
        ],
        description: feature.metaDescription,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Features', item: absoluteUrl('/features') },
          { '@type': 'ListItem', position: 3, name: feature.title, item: featureUrl },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#F5F3FF] text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <MarketingHeader />

      {/* Breadcrumbs */}
      <div className="max-w-5xl mx-auto px-6 pt-6">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-800 transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link href="/features" className="hover:text-slate-800 transition-colors">
            Features
          </Link>
          <span>/</span>
          <span className="text-slate-800 font-semibold truncate">{feature.title}</span>
        </div>
      </div>

      {/* Hero Section */}
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-12">
        <div className="space-y-4 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F5F3FF] text-[#5B21B6] text-xs font-bold border border-[#DDD6FE]">
            <span>{feature.badge}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#2E1065]">
            {feature.headline}
          </h1>

          <p className="text-base text-slate-600 leading-relaxed">
            {feature.subheadline}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/sign-up?next=/audit"
              className="px-6 py-3 bg-[#2E1065] hover:bg-black text-white text-sm font-bold rounded-xl shadow-md transition-all flex items-center gap-2"
            >
              <span>Start Free Audit</span>
              <ArrowRight className="w-4 h-4 text-[#FBBF24]" />
            </Link>
            <Link
              href="/pricing"
              className="px-6 py-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-sm font-semibold rounded-xl transition-all"
            >
              View Pricing & Plans
            </Link>
          </div>
        </div>

        {/* Benefits Grid */}
        <div className="bg-white rounded-xl p-8 border border-slate-200/80 shadow-xs space-y-6">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Key Value &amp; Performance Protection
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feature.benefits.map((benefit, idx) => (
              <div key={idx} className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                <CheckCircle2 className="w-5 h-5 text-[#6D28D9] shrink-0 mt-0.5" />
                <span className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                  {benefit}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Capabilities Breakdown */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            How It Works Under the Hood
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {feature.capabilities.map((cap, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl p-6 border border-slate-200/80 shadow-xs space-y-2.5 flex flex-col justify-between"
              >
                <div>
                  <div className="w-8 h-8 rounded-xl bg-[#2E1065] text-[#FBBF24] flex items-center justify-center font-bold text-xs mb-3">
                    0{idx + 1}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{cap.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {cap.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQs */}
        <div className="bg-white rounded-xl p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
            <HelpCircle className="w-5 h-5 text-[#6D28D9]" />
            <span>Frequently Asked Questions</span>
          </div>

          <div className="divide-y divide-slate-100">
            {feature.faqs.map((faq, idx) => (
              <div key={idx} className="py-4 space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900">{faq.q}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="bg-[#2E1065] text-white rounded-xl p-8 sm:p-12 text-center space-y-4 relative overflow-hidden shadow-xl border border-slate-800">
          <h3 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Ready to optimize your Google Ads campaigns?
          </h3>
          <p className="text-slate-300 text-xs sm:text-sm max-w-xl mx-auto">
            Start with five free Google Ads audits per UTC calendar month. Pro unlocks the dashboard and agent for campaign creation, management and approved account changes.
          </p>
          <div className="pt-2">
            <Link
              href="/sign-up?next=/audit"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-bold text-sm rounded-xl shadow-lg transition-transform hover:scale-105"
            >
              <span>Get free audit</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
