import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScriptedModel, textResponse, toolResponse } from './helpers/model';
import { FakeGoogleAds } from './helpers/fake-google-ads';

const model = vi.hoisted(() => ({ current: undefined as any, contextLength: 128000 }));

vi.mock('@/lib/openrouter-service', async () => {
  const actual = await vi.importActual<typeof import('@/lib/openrouter-service')>('@/lib/openrouter-service');
  return {
    ...actual,
    sendOpenRouterChat: (options: any) => model.current.handler(options),
    getModelLimits: async () => ({ contextLength: model.contextLength, source: 'fallback' }),
  };
});

import { runAgent, type AgentRunOptions } from '@/lib/ai/agent';
import { emptyState } from '@/lib/ai/agent-state';
import { invalidateGaqlCache, newRequestStats } from '@/lib/google-ads/gaql';

let scripted: ScriptedModel;
let fake: FakeGoogleAds;

function options(overrides: Partial<AgentRunOptions> = {}): AgentRunOptions {
  return {
    model: 'chatgpt',
    history: [{ role: 'user', content: 'How are my campaigns doing?' }],
    ads: { customerId: '1234567890', accessToken: 'token', currency: 'USD', accountName: 'Acme Outdoors', stats: newRequestStats() },
    state: emptyState(),
    saveProposal: async () => ({ proposalId: 'p-1', revision: 1, supersededIds: [] }),
    ...overrides,
  };
}

beforeEach(() => {
  scripted = new ScriptedModel();
  model.current = scripted;
  model.contextLength = 128000;
  fake = new FakeGoogleAds();
  vi.stubGlobal('fetch', fake.fetch);
  invalidateGaqlCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
  scripted.verify();
});

describe('agent loop', () => {
  it('answers a general question with one model call and no Google Ads requests', async () => {
    scripted.script(textResponse('ROAS is conversion value divided by cost.'));
    const result = await runAgent(options({
      history: [{ role: 'user', content: 'What does ROAS mean?' }],
      ads: { ...options().ads, timeZone: 'America/New_York' },
    }));
    expect(result.reply).toMatch(/conversion value/);
    expect(result.usage).toMatchObject({ modelCalls: 1, toolCalls: 0, googleAdsRequests: 0 });
    expect(result.stopReason).toBe('answered');
    expect(fake.requests).toHaveLength(0);
    expect(scripted.requests[0].cachePrompt).toBe(false);
  });

  it('reuses an unchanged long transcript across turns and records cache usage without losing tool results', async () => {
    const history: AgentRunOptions['history'] = [
      { role: 'user', content: 'Review my search terms.' },
      { role: 'assistant', tool_calls: [{ id: 'old', type: 'function', function: { name: 'get_search_terms', arguments: '{}' } }] },
      { role: 'tool', name: 'get_search_terms', tool_call_id: 'old', content: JSON.stringify({ rows: Array.from({ length: 400 }, (_, index) => ({ term: `search phrase ${index}`, clicks: index })) }) },
      { role: 'assistant', content: 'I reviewed the search terms.' },
      { role: 'user', content: 'What did the last search term show?' },
    ];
    const input = options({ model: 'claude', history, ads: { ...options().ads, timeZone: 'UTC' } });
    scripted.script(
      { ...textResponse('Search phrase 399 had 399 clicks.'), usage: { promptTokens: 6000, cacheWritePromptTokens: 6000, cost: 0.01 } },
      { ...textResponse('That was search phrase 399.'), usage: { promptTokens: 6100, cachedPromptTokens: 6000, cacheWritePromptTokens: 100, cost: 0.003 } },
    );
    const first = await runAgent(input);
    const nextHistory = [...history, ...first.producedMessages, { role: 'user' as const, content: 'What was its name again?' }];
    const next = await runAgent({ ...input, history: nextHistory });
    const [initial, followUp] = scripted.requests;
    expect(initial.cachePrompt).toBe(true);
    expect(followUp.cachePrompt).toBe(true);
    expect(followUp.messages.slice(0, initial.messages.length)).toEqual(initial.messages);
    expect(followUp.messages.slice(1)).toEqual(nextHistory);
    expect(first.usage.cacheWritePromptTokens).toBe(6000);
    expect(next.usage).toMatchObject({ cachedPromptTokens: 6000, cacheWritePromptTokens: 100, costUsd: 0.003 });
  });

  it('dates the prompt and TODAY reads in the account time zone, not UTC', async () => {
    scripted.script(toolResponse([{ name: 'get_performance', args: { dateRange: 'TODAY' } }]), textResponse('Today so far.'));
    const ads = { ...options().ads, timeZone: 'Asia/Tokyo' };
    await runAgent(options({ ads, now: new Date('2026-12-17T23:30:00Z') }));
    const prompt = scripted.systemPrompt(0);
    expect(prompt).toContain('Today is 2026-12-18 in the account time zone (Asia/Tokyo)');
    expect(prompt).toMatch(/Never call this date tomorrow/);
    expect(prompt).toMatch(/use dateRange TODAY/);
    expect(prompt).toMatch(/plus today so far/);
    expect(prompt).toMatch(/Never ask the user for any of them/);
  });

  it('loads the account time zone before building the prompt when it is unknown', async () => {
    scripted.script(textResponse('Hello.'));
    const ads = options().ads;
    await runAgent(options({ ads, now: new Date('2026-12-18T03:00:00Z') }));
    expect(ads.timeZone).toBe('America/New_York');
    expect(scripted.systemPrompt(0)).toContain('Today is 2026-12-17 in the account time zone (America/New_York)');
  });

  it('executes requested tools and feeds structured results back as tool messages', async () => {
    scripted.script(toolResponse([{ name: 'list_campaigns', args: { dateRange: 'LAST_7_DAYS' } }]), textResponse('Brand is your best campaign.'));
    const result = await runAgent(options());
    expect(result.usage.modelCalls).toBe(2);
    const toolResult = scripted.lastToolResult();
    expect(toolResult.campaigns.map((campaign: any) => campaign.id)).toContain('111');
    expect(toolResult.dateRange.label).toBe('last 7 days plus today so far (today is partial)');
    expect(result.producedMessages.map((message) => message.role)).toEqual(['assistant', 'tool', 'assistant']);
  });

  it('runs independent reads in one step', async () => {
    scripted.script(
      toolResponse([
        { name: 'get_campaign_details', args: { campaignId: '111' } },
        { name: 'get_search_terms', args: { campaignId: '222', filter: 'NON_CONVERTING' } },
      ]),
      textResponse('Done.')
    );
    const result = await runAgent(options());
    expect(result.toolCalls.map((call) => call.isError)).toEqual([false, false]);
    expect(result.usage.modelCalls).toBe(2);
  });

  it('can follow up on a known campaign with live ad copy and campaign assets', async () => {
    vi.stubGlobal('fetch', async (input: unknown, init?: RequestInit) => {
      const { query } = JSON.parse(String(init?.body)) as { query: string };
      if (query.includes('FROM ad_group_ad ')) {
        expect(query).toContain('campaign.id = 111');
        expect(query).toContain('ad_group_ad.ad.responsive_search_ad.headlines');
        return Response.json([{ results: [{
          adGroup: { id: '5001', name: 'Brand Exact', status: 'ENABLED' },
          adGroupAd: { status: 'PAUSED', ad: { id: '123', type: 'RESPONSIVE_SEARCH_AD', responsiveSearchAd: {
            headlines: [{ text: 'Acme hiking boots' }],
          } } },
        }] }]);
      }
      if (query.includes('FROM campaign_asset ')) {
        expect(query).toContain("campaign_asset.campaign = 'customers/1234567890/campaigns/111'");
        return Response.json([{ results: [{
          campaignAsset: { fieldType: 'SITELINK', status: 'ENABLED' },
          asset: { id: '42', type: 'SITELINK', sitelinkAsset: { linkText: 'Shop boots' } },
        }] }]);
      }
      return fake.fetch(input, init);
    });
    scripted.script((request) => {
      expect(request.tools?.some((tool) => tool.function?.name === 'list_campaign_creatives')).toBe(true);
      return toolResponse([{ name: 'list_campaign_creatives', args: { campaignId: '111' } }]);
    }, (request) => {
      expect(scripted.lastToolResult(request)).toMatchObject({
        ads: { items: [{
          adId: '123', adGroupId: '5001', status: 'PAUSED', creative: { headlines: [{ text: 'Acme hiking boots' }] },
        }], hasMore: false },
        campaignAssets: { items: [{ fieldType: 'SITELINK', text: 'Shop boots' }] },
      });
      return textResponse('The paused Brand Exact ad uses “Acme hiking boots.” The campaign has a “Shop boots” sitelink.');
    });
    const saveProposal = vi.fn();
    const result = await runAgent(options({
      history: [
        { role: 'assistant', content: 'Brand - Search is campaign 111.' },
        { role: 'user', content: 'What assets are used on that campaign?' },
      ],
      saveProposal,
    }));
    expect(result.toolCalls[0]).toMatchObject({ name: 'list_campaign_creatives', isError: false });
    expect(saveProposal).not.toHaveBeenCalled();
    expect(fake.mutates()).toEqual([]);
  });

  it('analyses a video campaign as asked in production: today included, type known, countries and video assets readable', async () => {
    fake.account.campaigns.push({
      id: '555', name: 'Video Remarketing', status: 'ENABLED', channel: 'VIDEO', bidding: 'TARGET_CPM',
      budgetId: '9555', budgetMicros: 15_000_000, metrics: { impressions: 4000, clicks: 30, costMicros: 10_110_000, conversions: 0, conversionsValue: 0 },
    });
    fake.account.campaignLocations.push(
      { campaignId: '555', criterionId: '8501', geoTargetConstant: 'geoTargetConstants/2826', negative: false },
      { campaignId: '555', criterionId: '8502', geoTargetConstant: 'geoTargetConstants/2840', negative: false },
    );
    const creativeQueries: string[] = [];
    vi.stubGlobal('fetch', async (input: unknown, init?: RequestInit) => {
      const { query } = JSON.parse(String(init?.body)) as { query: string };
      const from = /FROM\s+(\w+)/i.exec(query)?.[1];
      if (from === 'ad_group_ad' || from === 'campaign_asset' || from === 'asset') {
        creativeQueries.push(query);
        expect(query).not.toMatch(/ORDER\s+BY/i);
      }
      if (from === 'ad_group_ad') {
        expect(query).toContain('ad_group_ad.ad.video_responsive_ad.videos');
        return Response.json([{ results: [{
          adGroup: { id: '6001', name: 'Site visitors', status: 'ENABLED' },
          adGroupAd: { status: 'ENABLED', ad: { id: '700', type: 'VIDEO_RESPONSIVE_AD', videoResponsiveAd: {
            headlines: [{ text: 'Come back to Q9' }], videos: [{ asset: 'customers/1234567890/assets/77' }],
          } } },
        }] }]);
      }
      if (from === 'campaign_asset') return Response.json([]);
      if (from === 'asset') {
        expect(query).toContain("'customers/1234567890/assets/77'");
        return Response.json([{ results: [{ asset: {
          resourceName: 'customers/1234567890/assets/77', id: '77', type: 'YOUTUBE_VIDEO',
          youtubeVideoAsset: { youtubeVideoId: 'abc123XYZ00', youtubeVideoTitle: 'Q9 promo' },
        } }] }]);
      }
      return fake.fetch(input, init);
    });

    // The exact calls Gemini made in production: a campaign with no level, a rolling preset, plus a country view.
    scripted.script(toolResponse([
      { name: 'get_performance', args: { breakdown: 'none', dateRange: 'LAST_30_DAYS', campaignName: 'video remarketing' } },
      { name: 'get_performance', args: { breakdown: 'country', dateRange: 'LAST_30_DAYS', campaignName: 'video remarketing' } },
      { name: 'list_campaign_creatives', args: { campaignName: 'Video Remarketing' } },
    ]), textResponse('Video Remarketing spent £10.11, mostly in the United Kingdom.'));

    const result = await runAgent(options({
      history: [{ role: 'user', content: 'Analyze my campaign video remarketing: what is wasting money, which countries, why CPC is expensive' }],
      ads: { ...options().ads, currency: 'GBP', timeZone: 'Europe/London' },
      now: new Date('2026-12-18T20:11:00Z'),
    }));

    expect(result.toolCalls.map((call) => call.isError)).toEqual([false, false, false]);
    const [summary, countries, creatives] = result.toolCalls.map((call) => call.result as any);
    expect(summary.scope).toMatchObject({ level: 'campaign', campaignId: '555', campaignType: 'VIDEO', campaignStatus: 'ENABLED' });
    expect(summary.dateRange).toMatchObject({ startDate: '2026-11-18', endDate: '2026-12-18' });
    expect(summary.dateRange.label).toMatch(/plus today/);
    expect(summary.totals.cost).toBe(10.11);
    expect(countries.rows.map((row: any) => row.country)).toEqual(['United Kingdom', 'United States']);
    expect(countries.totals.cost).toBe(10.11);
    expect(creatives.scope.campaignType).toBe('VIDEO');
    expect(creatives.ads.items[0]).toMatchObject({ adType: 'VIDEO_RESPONSIVE_AD', creative: { headlines: [{ text: 'Come back to Q9' }] } });
    expect(creatives.referencedAssets).toEqual([expect.objectContaining({ assetType: 'YOUTUBE_VIDEO', youtubeVideoId: 'abc123XYZ00', youtubeVideoTitle: 'Q9 promo' })]);
    expect(creativeQueries).toHaveLength(3);
    expect(fake.queries().some((request) => request.query?.includes("BETWEEN '2026-11-18' AND '2026-12-18'"))).toBe(true);
    expect(fake.mutates()).toEqual([]);
  });

  it('continues a reply cut off by the output limit instead of showing it half-finished', async () => {
    scripted.script(
      { ...textResponse('Countries: most clicks came from the Uni'), finishReason: 'length' },
      (request) => {
        expect(request.toolChoice).toBe('none');
        const [partial, note] = request.messages.slice(-2);
        expect(partial).toMatchObject({ role: 'assistant', content: 'Countries: most clicks came from the Uni' });
        expect(String(note.content)).toMatch(/cut off by the length limit/);
        return textResponse('ted Kingdom, at £1.20 CPC.');
      }
    );
    const result = await runAgent(options());
    expect(result.reply).toBe('Countries: most clicks came from the United Kingdom, at £1.20 CPC.');
    expect(result.producedMessages).toEqual([{ role: 'assistant', content: result.reply }]);
    expect(scripted.requests[0].maxTokens).toBe(8192);
  });

  it('retries an empty length-limited response without blocking keyword or search term reads', async () => {
    scripted.script(
      { ...textResponse(''), finishReason: 'length', usage: { promptTokens: 65327, completionTokens: 8192 } },
      toolResponse([
        { name: 'list_keywords', args: { campaignId: '222' } },
        { name: 'get_search_terms', args: { campaignId: '222' } },
      ]),
      (request) => {
        expect(request.reasoningEffort).toBeUndefined();
        expect(scripted.toolResults(request).map(({ name }) => name)).toEqual(['list_keywords', 'get_search_terms']);
        return textResponse('Here are the keyword and search term findings.');
      },
    );
    const result = await runAgent(options({
      model: 'claude',
      history: [{ role: 'user', content: 'Review all keywords and search terms for this campaign.' }],
    }));
    const [initial, retry] = scripted.requests;
    expect(retry).toEqual({ ...initial, reasoningEffort: 'low', timeoutMs: expect.any(Number) });
    expect(result.stopReason).toBe('answered');
    expect(result.usage).toMatchObject({ modelCalls: 3, toolCalls: 2 });
    expect(result.toolCalls.every(({ isError }) => !isError)).toBe(true);
    expect(result.producedMessages.map(({ role }) => role)).toEqual(['assistant', 'tool', 'tool', 'assistant']);
    expect(fake.mutates()).toEqual([]);
  });

  it.each([1, 6])('returns a retryable failure if empty output cannot be recovered (step limit %i)', async (maxModelCalls) => {
    const emptyLength = { ...textResponse(' '), finishReason: 'length' };
    scripted.script(...(maxModelCalls === 1 ? [emptyLength] : [emptyLength, emptyLength]));
    const result = await runAgent(options({ limits: { maxModelCalls } }));
    expect(result.stopReason).toBe('model_error');
    expect(result.reply).toMatch(/Please try again/);
    expect(result.toolCalls).toEqual([]);
  });

  it('says so when a reply is still cut off after continuing', async () => {
    for (const part of ['A', 'B', 'C']) scripted.script({ ...textResponse(part), finishReason: 'length' });
    const result = await runAgent(options());
    expect(result.reply).toMatch(/^ABC\n\n_This reply reached its length limit/);
    expect(result.usage.modelCalls).toBe(3);
  });

  it('sends older turns condensed while keeping their answers and recent tool results', async () => {
    const turn = (index: number): any[] => [
      { role: 'user', content: `Question ${index}` },
      { role: 'assistant', content: null, tool_calls: [{ id: `old-${index}`, type: 'function', function: { name: 'list_keywords', arguments: '{}' } }] },
      { role: 'tool', tool_call_id: `old-${index}`, name: 'list_keywords', content: JSON.stringify({ marker: `PAYLOAD_${index}` }) },
      { role: 'assistant', content: `Answer ${index}` },
    ];
    const history = [...turn(1), ...turn(2), ...turn(3), { role: 'user', content: 'What did you say first?' }];
    const before = JSON.stringify(history);
    scripted.script(textResponse('You first said Answer 1.'));
    await runAgent(options({ history, ads: { ...options().ads, timeZone: 'UTC' } }));

    const sent = JSON.stringify(scripted.requests[0].messages);
    expect(sent).not.toContain('PAYLOAD_1');
    expect(sent).toContain('Answer 1');
    expect(sent).toContain('PAYLOAD_2');
    expect(sent).toContain('PAYLOAD_3');
    expect(JSON.stringify(history)).toBe(before);
  });

  it('saves task memory alongside a finished reply without another model call', async () => {
    scripted.script(
      toolResponse(
        [{ name: 'update_task', args: { objective: 'Create a search campaign', parameters: { name: 'Spring Sale', dailyBudget: 20 }, openQuestions: ['keywords'] } }],
        'Got it — Spring Sale at $20/day. Which keywords should it target?'
      )
    );
    const result = await runAgent(options({ history: [{ role: 'user', content: 'Create a search campaign called Spring Sale with $20/day' }] }));
    expect(result.usage.modelCalls).toBe(1);
    expect(result.reply).toMatch(/Which keywords/);
    const task = result.state.tasks[0];
    expect(task).toMatchObject({ objective: 'Create a search campaign', parameters: { name: 'Spring Sale', dailyBudget: 20 }, openQuestions: ['keywords'] });
  });

  it('serves an identical repeated call without a second API request', async () => {
    scripted.script(
      toolResponse([{ name: 'list_campaigns', args: {} }]),
      toolResponse([{ name: 'list_campaigns', args: {} }]),
      textResponse('Here they are.')
    );
    const result = await runAgent(options());
    expect(result.usage.duplicateCallsAvoided).toBe(1);
    expect(result.toolCalls[1].duplicate).toBe(true);
    expect(fake.queries('campaign')).toHaveLength(2);
  });

  it('refuses to repeat an identical failed call unchanged', async () => {
    scripted.script(
      toolResponse([{ name: 'get_campaign_details', args: { campaignId: '999' } }]),
      toolResponse([{ name: 'get_campaign_details', args: { campaignId: '999' } }]),
      textResponse('I could not find that campaign.')
    );
    const result = await runAgent(options());
    expect(result.toolCalls[0].result).toMatchObject({ error: { code: 'not_found' } });
    expect(result.toolCalls[1].result).toMatchObject({ error: { code: 'repeated_call' } });
  });

  it('returns malformed tool arguments to the model as a correctable error', async () => {
    scripted.script(toolResponse([{ name: 'list_campaigns', args: {}, rawArguments: '{"status": ' }]), textResponse('Retrying differently.'));
    const result = await runAgent(options({ ads: { ...options().ads, timeZone: 'America/New_York' } }));
    expect(result.toolCalls[0].result).toMatchObject({ error: { code: 'invalid_argument' } });
    expect(fake.requests).toHaveLength(0);
  });

  it('stops at the step limit and asks for a tool-free summary', async () => {
    for (let index = 0; index < 3; index += 1) {
      scripted.script(toolResponse([{ name: 'list_keywords', args: { campaignId: '222', limit: index + 1 } }]));
    }
    scripted.script(textResponse('Summary so far: hiking boots keyword is wasteful. I can continue.'));
    const result = await runAgent(options({ limits: { maxModelCalls: 3 } }));
    expect(result.stopReason).toBe('step_limit');
    const closing = scripted.requests[scripted.requests.length - 1];
    expect(closing.toolChoice).toBe('none');
    expect(closing.messages[closing.messages.length - 1].content).toMatch(/Do not call tools/);
    expect(result.reply).toMatch(/continue/);
  });

  it('enforces the tool-call limit', async () => {
    scripted.script(
      toolResponse([
        { name: 'list_campaigns', args: { limit: 1 } },
        { name: 'list_campaigns', args: { limit: 2 } },
        { name: 'list_campaigns', args: { limit: 3 } },
      ]),
      textResponse('Partial answer.')
    );
    const result = await runAgent(options({ limits: { maxToolCalls: 2 } }));
    expect(result.toolCalls.filter((call) => (call.result as any)?.error?.code === 'limit_reached')).toHaveLength(1);
    expect(result.stopReason).toBe('tool_limit');
  });

  it('never calls the model when the full context does not fit', async () => {
    model.contextLength = 4000;
    const history = Array.from({ length: 40 }, (_, index) => ({ role: index % 2 ? 'assistant' : 'user', content: 'x'.repeat(400) })) as any;
    const result = await runAgent(options({ history }));
    expect(result.contextFull).toBe(true);
    expect(result.reply).toMatch(/start a new chat/);
    expect(scripted.requests).toHaveLength(0);
  });

  it('returns a safe reply when the model fails after work was done', async () => {
    scripted.script(toolResponse([{ name: 'list_campaigns', args: {} }]), () => {
      throw new Error('OpenRouter request failed (503)');
    });
    const result = await runAgent(options());
    expect(result.stopReason).toBe('model_error');
    expect(result.reply).toMatch(/Nothing in your account was changed/);
  });

  it('propagates a failure of the very first model call', async () => {
    scripted.script(() => {
      throw new Error('OpenRouter request failed (401)');
    });
    await expect(runAgent(options())).rejects.toThrow(/OpenRouter/);
  });

  it('sums usage across every model call', async () => {
    const tool = toolResponse([{ name: 'list_campaigns', args: {} }]);
    const answer = textResponse('ok');
    scripted.script(
      { ...tool, usage: { ...tool.usage, cachedPromptTokens: 100, cacheWritePromptTokens: 200 } },
      { ...answer, usage: { ...answer.usage, cachedPromptTokens: 400, cacheWritePromptTokens: 300 } },
    );
    const result = await runAgent(options());
    expect(result.usage.promptTokens).toBe(2000);
    expect(result.usage.completionTokens).toBe(150);
    expect(result.usage.cachedPromptTokens).toBe(500);
    expect(result.usage.cacheWritePromptTokens).toBe(500);
    expect(result.usage.costUsd).toBeCloseTo(0.002);
    expect(result.usage.googleAdsRequests).toBeGreaterThan(0);
  });

  it('turns a write tool into a proposal tied to the active task without mutating', async () => {
    const saved: any[] = [];
    scripted.script(toolResponse([{ name: 'update_campaign_budget', args: { campaignId: '111', dailyBudget: 70 } }]), textResponse('Prepared.'));
    const result = await runAgent(
      options({
        saveProposal: async (draft) => {
          saved.push(draft);
          return { proposalId: 'p-9', revision: 1, supersededIds: [] };
        },
      })
    );
    expect(saved[0]).toMatchObject({ operation: 'update_campaign_budget', args: { campaignId: '111', dailyBudget: 70 }, taskId: 't1' });
    expect(result.toolCalls[0].result).toMatchObject({ status: 'proposal_prepared', proposalId: 'p-9', validatedByGoogleAds: true });
    expect(result.state.tasks[0]).toMatchObject({ status: 'awaiting_approval', proposals: [expect.objectContaining({ proposalId: 'p-9' })] });
    expect(result.state.resources[0]).toMatchObject({ type: 'campaign', id: '111', name: 'Brand - Search' });
    expect(fake.mutates()).toHaveLength(0);
    expect(fake.mutates(true)).toHaveLength(1);
  });
});
