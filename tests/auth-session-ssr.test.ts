import React from 'react';
import { renderToString } from 'react-dom/server';
import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/firebase', () => {
  throw new Error('The Firebase client must not initialize during public-page rendering.');
});

const capturedScripts: Array<Record<string, unknown>> = [];
vi.mock('next/script', () => ({
  default: (props: Record<string, unknown>) => {
    capturedScripts.push(props);
    return null;
  },
}));

import RootLayout from '@/app/layout';

afterEach(() => {
  vi.unstubAllGlobals();
  capturedScripts.length = 0;
});

it('server-renders public pages without loading the Firebase-dependent session bridge', () => {
  vi.stubGlobal('React', React);
  const html = renderToString(React.createElement(
    RootLayout, null, React.createElement('main', null, 'Public page content'),
  ));
  expect(html).toContain('<main>Public page content</main>');
});

it('loads one Google Tag Manager container via next/script with afterInteractive strategy', () => {
  vi.stubGlobal('React', React);
  renderToString(React.createElement(RootLayout, null, 'Page'));
  const gtmInit = capturedScripts.find((item) => item.id === 'gtm-init');
  const gtmScript = capturedScripts.find((item) => item.id === 'gtm-script');
  expect(gtmInit).toBeDefined();
  expect(gtmScript).toMatchObject({
    src: 'https://www.googletagmanager.com/gtm.js?id=GTM-NQLGH9WS',
    strategy: 'afterInteractive',
  });
  expect(gtmInit?.strategy).toBe('afterInteractive');

  const source = (gtmInit?.dangerouslySetInnerHTML as { __html?: string } | undefined)?.__html ?? '';
  const dataLayer: unknown[] = [{ existing: true }];
  const context = { dataLayer };
  runInNewContext(source, { ...context, window: context });

  expect(dataLayer).toHaveLength(3);
  expect(Array.from(dataLayer[1] as ArrayLike<unknown>)[0]).toBe('js');
  expect(dataLayer[2]).toMatchObject({ event: 'gtm.js', 'gtm.start': expect.any(Number) });
});
