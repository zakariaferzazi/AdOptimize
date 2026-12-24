import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/firebase', () => ({ auth: {} }));

import { AiChatView } from '@/components/chat/ai-chat-view';

describe('new chat welcome', () => {
  it('shows the simple welcome instead of the suggested starting points', () => {
    const html = renderToStaticMarkup(React.createElement(AiChatView, {
      preview: true,
      account: {
        id: 'test',
        clientCustomerId: '123',
        accountName: 'Test',
        currency: 'GBP',
        isConnected: true,
        lastSyncAt: '',
        syncStatus: 'IDLE',
        isDemo: true,
        totalCampaignsCount: 0,
      },
      campaigns: [],
      keywords: [],
      searchTerms: [],
      auditLogs: [],
      anomalies: [],
      insights: [],
      recommendations: [],
      rules: [],
    }));

    expect(html).toContain('Your Google Ads Assistant');
    expect(html).toContain('Hi! I can help you understand your campaign performance');
    expect(html).toContain('Ask a question, investigate a campaign');
    expect(html).toContain('What would you like to investigate?');
    expect(html.match(/Your Google Ads Assistant/g)).toHaveLength(1);
    expect(html).toMatch(/Claude<\/span>[\s\S]*Your Google Ads Assistant/);
    expect(html).toContain('title="Copy response"');
    expect(html).not.toContain('Suggested Starting Points');
    expect(html).not.toContain('Diagnose wasted ad spend, compare period deltas');
  });
});
