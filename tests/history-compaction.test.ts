import { describe, expect, it } from 'vitest';
import type { AgentMessage } from '@/lib/ai/agent';
import { compactHistory, DEFAULT_COMPACTION } from '@/lib/ai/history-compaction';

function toolTurn(index: number, payloadChars = 20_000): AgentMessage[] {
  const id = `call-${index}`;
  return [
    { role: 'user', content: `Question ${index}: review campaign 222 keywords` },
    { role: 'assistant', content: null, tool_calls: [{ id, type: 'function', function: { name: 'list_keywords', arguments: '{"campaignId":"222"}' } }] },
    { role: 'tool', tool_call_id: id, name: 'list_keywords', content: JSON.stringify({ rows: 'x'.repeat(payloadChars) }) },
    { role: 'assistant', content: `Answer ${index}: pause the keyword "free ads tool" (wasted £12).` },
  ];
}

const sentText = (messages: AgentMessage[]) => JSON.stringify(messages);

describe('history compaction', () => {
  it('leaves short conversations untouched', () => {
    const history = [...toolTurn(1), { role: 'user', content: 'And now?' } as AgentMessage];
    expect(compactHistory(history).messages).toBe(history);
  });

  it('drops old raw tool payloads but keeps questions, answers and the lookups made', () => {
    const history = [...toolTurn(1), ...toolTurn(2), ...toolTurn(3), { role: 'user', content: 'What did we decide first?' } as AgentMessage];
    const result = compactHistory(history);

    expect(result).toMatchObject({ compactedTurns: 1, digestedTurns: 0, omittedToolResults: 1 });
    expect(result.messages.slice(0, 2)).toEqual([
      { role: 'user', content: 'Question 1: review campaign 222 keywords' },
      { role: 'assistant', content: expect.stringMatching(/list_keywords \{"campaignId":"222"\}.*call the tools again[\s\S]*Answer 1: pause the keyword "free ads tool"/) },
    ]);
    // Recent turns, including their tool results, stay verbatim and valid.
    expect(result.messages.slice(2)).toEqual(history.slice(4));
    expect(result.messages.filter((message) => message.role === 'tool')).toHaveLength(2);
    expect(sentText(result.messages).length).toBeLessThan(sentText(history).length * 0.75);
  });

  it('folds the oldest turns into a digest once condensed history exceeds its budget', () => {
    const turns = Array.from({ length: 30 }, (_, index) => toolTurn(index + 1, 500)).flat();
    const history = [...turns, { role: 'user', content: 'Summarise everything.' } as AgentMessage];
    const result = compactHistory(history, { ...DEFAULT_COMPACTION, olderTokenBudget: 300 });

    expect(result.digestedTurns).toBeGreaterThan(0);
    expect(result.messages[0].role).toBe('system');
    expect(result.messages[0].content).toMatch(/EARLIER CONVERSATION DIGEST/);
    expect(result.messages[0].content).toContain('Question 1: review campaign 222 keywords');
    expect(result.messages[0].content).toContain('Answer 1: pause the keyword');
    expect(result.messages.at(-1)).toEqual({ role: 'user', content: 'Summarise everything.' });
    expect(result.messages.filter((message) => message.role === 'tool')).toHaveLength(2);
  });
});
