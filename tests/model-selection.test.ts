import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAvailableModels, getModelDisplayName, resolveModelId, sendOpenRouterChat } from '@/lib/openrouter-service';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('chat model selection', () => {
  it('uses Claude by default for the replacement and legacy model names', () => {
    vi.stubEnv('MODEL_CLAUDE', '');
    for (const model of ['claude', 'deepseek', 'advanced', 'analysis']) {
      expect(resolveModelId(model)).toBe('anthropic/claude-haiku-5.5');
      expect(getModelDisplayName(model)).toBe('Claude');
    }
    expect(getAvailableModels().map((model) => model.model)).toEqual(['claude', 'chatgpt', 'gemini']);
    expect(getModelDisplayName('gemini')).toBe('Gemini');
  });

  it('sends the configured Claude model ID to OpenRouter', async () => {
    vi.stubEnv('MODEL_CLAUDE', 'anthropic/custom-claude');
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: 'Hello' }, finish_reason: 'stop' }],
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await sendOpenRouterChat({ model: 'claude', messages: [{ role: 'user', content: 'Hello' }] });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe('anthropic/custom-claude');
    expect(result.modelUsed).toBe('Claude');
  });

  it.each([
    ['~anthropic/claude-sonnet-latest', true, true],
    ['anthropic/claude-haiku-5.5', false, false],
    ['google/gemini-2.5-flash', true, false],
  ])('requests prompt caching only when enabled for the actual Claude model (%s)', async (targetModel, cachePrompt, expected) => {
    vi.stubEnv('MODEL_CLAUDE', targetModel);
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: 'Hello' }, finish_reason: 'stop' }],
      usage: {
        prompt_tokens: 6400,
        prompt_tokens_details: { cached_tokens: 6000, cache_write_tokens: 200 },
        cost: 0.003,
      },
    })));
    vi.stubGlobal('fetch', fetchMock);
    const messages = [{ role: 'user' as const, content: 'Keep my earlier messages available.' }];

    const result = await sendOpenRouterChat({ model: 'claude', messages, cachePrompt });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.cache_control).toEqual(expected ? { type: 'ephemeral' } : undefined);
    expect(body.messages).toEqual(messages);
    expect(result.usage).toMatchObject({
      promptTokens: 6400, cachedPromptTokens: 6000, cacheWritePromptTokens: 200, cost: 0.003,
    });
  });
});
