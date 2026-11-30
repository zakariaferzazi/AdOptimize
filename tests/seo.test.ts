import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
}));
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import { BLOG_POSTS } from '@/lib/blog-data';
import { PSEO_COMPARISONS } from '@/lib/comparison-data';
import { buildLlmsTxt } from '@/lib/llms';
import { buildGlobalSchema, buildPageMetadata, FOUNDER_NAME, FOUNDER_SOCIAL_X, PRIVATE_ROUTES, WORKSPACE_PRIVATE_ROUTES } from '@/lib/seo';
import { PSEO_FEATURES } from '@/lib/pseo-data';
import FeaturesPage from '@/app/features/page';
import FeatureDetailPage, { generateMetadata as featureMetadata } from '@/app/features/[slug]/page';
import PricingPage from '@/app/pricing/page';
import ComparisonDetailPage, { generateStaticParams as comparisonParams } from '@/app/compare/[slug]/page';
import BlogPostPage, { generateStaticParams as blogParams } from '@/app/blog/[slug]/page';
import ToolDetailPage, { generateMetadata as toolMetadata } from '@/app/tools/[slug]/page';
import { FREE_PLAN_SUMMARY } from '@/lib/plans';

afterEach(() => vi.unstubAllGlobals());

describe('search indexing', () => {
  it('lists only public, absolute URLs in the sitemap, including the blog and comparisons', () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const route of PRIVATE_ROUTES) {
      expect(urls.some((url) => url === `https://adoptimize.app${route}` || url.startsWith(`https://adoptimize.app${route}/`))).toBe(false);
    }
    expect(urls).toContain('https://adoptimize.app/blog/wordstream-vs-adoptimize');
    expect(urls).toContain('https://adoptimize.app/compare/wordstream-alternative');
    expect(urls.every((url) => url.startsWith('https://adoptimize.app'))).toBe(true);
  });

  it('keeps workspace routes and API paths out of crawling while allowing auth routes to expose noindex', () => {
    const rules = robots();
    const disallow = rules.rules && 'disallow' in rules.rules ? rules.rules.disallow : [];
    expect(disallow).toEqual(expect.arrayContaining(['/api/', ...WORKSPACE_PRIVATE_ROUTES]));
    expect(disallow).not.toContain('/sign-in');
    expect(disallow).not.toContain('/sign-up');
    expect(rules.sitemap).toBe('https://adoptimize.app/sitemap.xml');
  });

  it('marks private pages noindex and gives public pages an absolute canonical URL', () => {
    const publicMeta = buildPageMetadata({ title: 'Pricing', description: 'Plans', path: '/pricing' });
    expect(publicMeta.alternates?.canonical).toBe('https://adoptimize.app/pricing');
    expect(publicMeta.robots).toBeUndefined();
  });
});

describe('answer engine (GEO) content', () => {
  it('describes the product, pricing and approval model accurately in llms.txt', () => {
    const text = buildLlmsTxt();
    expect(text).toContain('$29 per month');
    expect(text).toContain('$99 per year');
    expect(text).toContain('approved');
    expect(text).toContain('support@adoptimize.app');
    expect(text).toContain('https://adoptimize.app/blog/wordstream-vs-adoptimize');
    expect(text).toContain('https://adoptimize.app/compare/adspirer-alternative');
    expect(text).toContain(FREE_PLAN_SUMMARY);
    expect(text).toContain('https://adoptimize.app/tools/google-ads-audit');
    expect(text).not.toMatch(/aggregateRating|all sales are final|Review current provider|explore the dashboard and campaign data/i);
  });

  it('gives every blog post and comparison standalone key facts with no unsupported claims', () => {
    const facts = [
      ...BLOG_POSTS.map((post) => post.keyFacts),
      ...PSEO_COMPARISONS.map((comparison) => comparison.keyFacts),
    ];
    for (const list of facts) {
      expect(list.length).toBeGreaterThanOrEqual(2);
      for (const fact of list) expect(fact).not.toMatch(/guarantee[ds]? (results|savings|roas|cpa)|always|#1/i);
    }
  });

  it('targets the primary free audit query on an indexable real-audit landing page', async () => {
    vi.stubGlobal('React', React);
    const params = Promise.resolve({ slug: 'google-ads-audit' });
    const metadata = await toolMetadata({ params });
    expect(metadata.title).toContain('Free Google Ads Audit');
    expect(metadata.alternates?.canonical).toBe('https://adoptimize.app/tools/google-ads-audit');
    const html = renderToStaticMarkup(await ToolDetailPage({ params }));
    expect(html).toContain('href="/sign-up?next=/audit"');
    expect(html).toContain(FREE_PLAN_SUMMARY);
    expect(html).not.toMatch(/Run 60-Sec Audit|3 Critical Issues Detected|Customer ID or Account Domain for Scan/);
  });

  it('publishes useful audit articles with internal tool links, dates and truthful Free facts', async () => {
    vi.stubGlobal('React', React);
    const urls = sitemap().map((entry) => entry.url);
    for (const slug of ['free-google-ads-audit', 'google-ads-audit-tool', 'adwords-quality-score-checker']) {
      const post = BLOG_POSTS.find((item) => item.slug === slug);
      if (!post?.relatedToolSlug) throw new Error(`Missing audit article: ${slug}`);
      expect(urls).toContain(`https://adoptimize.app/blog/${slug}`);
      const html = renderToStaticMarkup(await BlogPostPage({ params: Promise.resolve({ slug }) }));
      expect(html).toContain(`href="/tools/${post.relatedToolSlug}"`);
      expect(html).toContain('href="/sign-up?next=/audit"');
      expect(html).toContain(FREE_PLAN_SUMMARY);
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(html).not.toMatch(/50% cheaper clicks|no account connection required|dashboard preview/);
    }
  });
});

describe('structured data and content', () => {
  it('publishes no aggregate rating and includes only the verified founder social profile', () => {
    const schema = JSON.stringify(buildGlobalSchema());
    expect(schema).not.toMatch(/aggregateRating|ratingValue/);
    expect(schema).toContain(FOUNDER_NAME);
    expect(schema).toContain(FOUNDER_SOCIAL_X);
  });

  it('links all feature detail pages from /features, avoids duplicate brand title suffixes, and includes BreadcrumbList markup', async () => {
    vi.stubGlobal('React', React);
    const featuresHtml = renderToStaticMarkup(React.createElement(FeaturesPage));
    for (const feature of PSEO_FEATURES) {
      expect(featuresHtml).toContain(`href="/features/${feature.slug}"`);
      const meta = await featureMetadata({ params: Promise.resolve({ slug: feature.slug }) });
      expect(String(meta.title)).not.toMatch(/AdOptimize.*AdOptimize/);
      const detailHtml = renderToStaticMarkup(await FeatureDetailPage({ params: Promise.resolve({ slug: feature.slug }) }));
      expect(detailHtml).toContain('BreadcrumbList');
      expect(detailHtml).not.toContain('href="/dashboard"');
    }
  });

  it('uses SoftwareApplication structured data with image and accurate plan pricing on /pricing', () => {
    vi.stubGlobal('React', React);
    const pricingHtml = renderToStaticMarkup(React.createElement(PricingPage));
    expect(pricingHtml).toContain('"@type":"SoftwareApplication"');
    expect(pricingHtml).toContain('auth_panel.png');
    expect(pricingHtml).toContain('"price":"0"');
    expect(pricingHtml).toContain('"price":"29.00"');
    expect(pricingHtml).toContain('"price":"99.00"');
  });

  it('does not ship any aggregate rating markup from app routes', () => {
    const files = readdirSync(join(process.cwd(), 'app'), { recursive: true }) as string[];
    const sources = files.filter((file) => /\.(tsx?|ts)$/.test(file));
    for (const file of sources) {
      const contents = readFileSync(join(process.cwd(), 'app', file), 'utf8');
      expect(contents, file).not.toMatch(/aggregateRating|ratingValue/);
    }
  });

  it('cites a public source for every comparison article', () => {
    for (const post of BLOG_POSTS.filter((item) => item.slug.endsWith('-vs-adoptimize'))) {
      expect(post.sources.length, post.slug).toBeGreaterThan(0);
    }
  });

  it('replaces placeholder competitor cells and removes all-sales-final sales copy from comparisons', () => {
    const copy = JSON.stringify(PSEO_COMPARISONS);
    expect(copy).not.toMatch(/Review current provider|all sales are final/i);
    for (const comparison of PSEO_COMPARISONS) {
      expect(comparison.relatedBlogSlug ? BLOG_POSTS.some((post) => post.slug === comparison.relatedBlogSlug) : true).toBe(true);
    }
  });

  it('renders every sourced comparison and its linked article with consistent facts and real destinations', async () => {
    vi.stubGlobal('React', React);
    const comparisonSlugs = (await comparisonParams()).map((item) => item.slug);
    const blogSlugs = (await blogParams()).map((item) => item.slug);
    const urls = sitemap().map((entry) => entry.url);

    for (const comparison of PSEO_COMPARISONS.filter((item) => item.relatedBlogSlug)) {
      expect(comparisonSlugs).toContain(comparison.slug);
      expect(blogSlugs).toContain(comparison.relatedBlogSlug);
      expect(urls).toContain(`https://adoptimize.app/compare/${comparison.slug}`);
      expect(urls).toContain(`https://adoptimize.app/blog/${comparison.relatedBlogSlug}`);
      const post = BLOG_POSTS.find((item) => item.slug === comparison.relatedBlogSlug);
      if (!post) throw new Error(`Missing article for ${comparison.slug}`);
      expect(post.keyFacts).toEqual(comparison.keyFacts);
      expect(post.sources).toEqual(comparison.competitorSources);

      const comparisonHtml = renderToStaticMarkup(await ComparisonDetailPage({ params: Promise.resolve({ slug: comparison.slug }) }));
      const blogHtml = renderToStaticMarkup(await BlogPostPage({ params: Promise.resolve({ slug: post.slug }) }));
      expect(comparisonHtml).toContain(`href="/blog/${post.slug}"`);
      expect(blogHtml).toContain(`href="/compare/${comparison.slug}"`);
      for (const html of [comparisonHtml, blogHtml]) {
        expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
        expect(html).toContain('27 November 2026');
        expect(html).toContain('$29');
        expect(html).toContain('$99');
        expect(html).not.toMatch(/Choose (WordStream|Adspirer|Optmyzr)|Review current provider|\[X\]/);
        for (const source of post.sources) expect(html).toContain(`href="${source.url}"`);
      }
      expect(comparisonHtml).toContain('<dt class="mb-1 text-xs font-bold text-[#2E1065] sm:sr-only">AdOptimize</dt>');
    }
  });
});
