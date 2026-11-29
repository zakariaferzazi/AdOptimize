import React from 'react';
import { renderToString } from 'react-dom/server';
import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/firebase', () => {
  throw new Error('The Firebase client must not initialize during public-page rendering.');
});

import RootLayout from '@/app/layout';

afterEach(() => { vi.unstubAllGlobals(); });

it('server-renders public pages without loading the Firebase-dependent session bridge', () => {
  vi.stubGlobal('React', React);
  const html = renderToString(React.createElement(
    RootLayout, null, React.createElement('main', null, 'Public page content'),
  ));
  expect(html).toContain('<main>Public page content</main>');
});

it('initializes one Google Tag Manager container in the shared document head', () => {
  vi.stubGlobal('React', React);
  const html = renderToString(React.createElement(RootLayout, null, 'Page'));
  const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1];
  const scripts = head?.match(/<script>([\s\S]*?)<\/script>/g) ?? [];
  expect(scripts).toHaveLength(1);
  const script = scripts[0];
  if (!script) throw new Error('Missing Google Tag Manager bootstrap');
  const source = script.replace(/^<script>|<\/script>$/g, '');
  const inserted: { async?: boolean; src?: string }[] = [];
  const dataLayer: unknown[] = [{ existing: true }];
  const context = {
    dataLayer,
    document: {
      createElement: () => ({}),
      getElementsByTagName: () => [{ parentNode: { insertBefore: (script: object) => inserted.push(script) } }],
    },
  };
  runInNewContext(source, { ...context, window: context });

  expect(inserted).toEqual([{ async: true, src: 'https://www.googletagmanager.com/gtm.js?id=GTM-NQLGH9WS' }]);
  expect(dataLayer).toHaveLength(3);
  expect(Array.from(dataLayer[1] as ArrayLike<unknown>)[0]).toBe('js');
  expect(dataLayer[2]).toMatchObject({ event: 'gtm.js', 'gtm.start': expect.any(Number) });
});
