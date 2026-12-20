import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChatMarkdown } from '@/components/chat/markdown-renderer';
import { initialDirection, parseNumericCell, sortedRowOrder } from '@/lib/table-sort';

const devices = [
  ['Mobile', '1,169', '£7.45', '0.4%', '£1.49'],
  ['Connected TV', '141', '£1.57', '0.0%', 'n/a'],
  ['Tablet', '166', '£0.81', '1.2%', '£0.40'],
  ['Desktop', '64', '£0.29', '0.0%', '–'],
  ['Total', '1,540', '£10.12', '0.45%', '£1.44'],
];

describe('chat table sorting', () => {
  it('reads formatted numbers, money, percentages, multiples, signs and dates', () => {
    expect(parseNumericCell('£1,234.50')).toBe(1234.5);
    expect(parseNumericCell('-£5.00')).toBe(-5);
    expect(parseNumericCell('3.4x')).toBe(3.4);
    expect(parseNumericCell('1.2k')).toBe(1200);
    expect(parseNumericCell('12.5 %')).toBe(12.5);
    expect(parseNumericCell('n/a')).toBeNull();
    expect(parseNumericCell('Mobile')).toBeNull();
    expect(parseNumericCell('Marketing 1')).toBeNull();
    expect(parseNumericCell('18 Dec 2026')!).toBeGreaterThan(parseNumericCell('2 Dec 2026')!);
    expect(parseNumericCell('2026-12-18')).toBe(Date.UTC(2026, 11, 18));
  });

  it('puts the highest value first, keeps empty values and the total row last', () => {
    expect(initialDirection(devices, 1)).toBe('desc');
    expect(sortedRowOrder(devices, 1, 'desc').map((index) => devices[index][0])).toEqual(['Mobile', 'Tablet', 'Connected TV', 'Desktop', 'Total']);
    expect(sortedRowOrder(devices, 2, 'asc').map((index) => devices[index][0])).toEqual(['Desktop', 'Tablet', 'Connected TV', 'Mobile', 'Total']);
    expect(sortedRowOrder(devices, 4, 'desc').map((index) => devices[index][0])).toEqual(['Mobile', 'Tablet', 'Connected TV', 'Desktop', 'Total']);
    expect(sortedRowOrder(devices, 3, 'desc').map((index) => devices[index][0])).toEqual(['Tablet', 'Mobile', 'Connected TV', 'Desktop', 'Total']);
  });

  it('sorts text columns alphabetically', () => {
    expect(initialDirection(devices, 0)).toBe('asc');
    expect(sortedRowOrder(devices, 0, 'asc').map((index) => devices[index][0])).toEqual(['Connected TV', 'Desktop', 'Mobile', 'Tablet', 'Total']);
  });

  it('renders agent tables with sortable headers, in the original order and with cell formatting intact', () => {
    const html = renderToStaticMarkup(React.createElement(ChatMarkdown, {
      content: '| Device | Cost |\n|---|---|\n| **Mobile** | £7.45 |\n| Tablet | £0.81 |\n| Connected TV | £1.57 |',
    }));
    expect(html).toContain('aria-sort="none"');
    expect(html).toContain('title="Sort by Cost"');
    expect(html.indexOf('Mobile')).toBeLessThan(html.indexOf('Tablet'));
    expect(html.indexOf('Tablet')).toBeLessThan(html.indexOf('Connected TV'));
    expect(html).toContain('<strong');
  });

  it('leaves a one-row table as a plain table', () => {
    const html = renderToStaticMarkup(React.createElement(ChatMarkdown, { content: '| Metric | Value |\n|---|---|\n| Cost | £10 |' }));
    expect(html).not.toContain('aria-sort');
    expect(html).toContain('£10');
  });
});
