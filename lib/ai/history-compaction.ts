import type { AgentMessage } from './agent';
import { estimateTokens } from './context-budget';

/**
 * Cost-bounded view of the conversation sent to the model.
 *
 * The stored transcript is never modified; only the request is compacted.
 * - The most recent turns are sent verbatim, including raw tool results.
 * - Older turns keep the user's words and the agent's answer, but their raw
 *   Google Ads payloads (the bulk of the cost) are replaced by a one-line note
 *   of which lookups were made, so the model can re-run them for exact figures.
 * - When older turns still exceed their token budget, the oldest are folded
 *   into a short memory digest instead of being dropped silently.
 * Durable task memory (tasks, known resources, proposals) lives in the system
 * prompt and is unaffected.
 */

export interface CompactionOptions {
  /** User turns, counted from the newest (current) one, sent verbatim. */
  recentTurns: number;
  /** Token budget for condensed older turns before folding them into the digest. */
  olderTokenBudget: number;
  /** Older assistant replies longer than this are cut. */
  olderReplyMaxChars: number;
  /** Maximum digest entries; the oldest beyond this are only counted. */
  digestMaxEntries: number;
}

export const DEFAULT_COMPACTION: CompactionOptions = {
  recentTurns: 3,
  olderTokenBudget: 8_000,
  olderReplyMaxChars: 2_000,
  digestMaxEntries: 40,
};

export interface CompactionResult {
  messages: AgentMessage[];
  compactedTurns: number;
  digestedTurns: number;
  omittedToolResults: number;
}

function splitTurns(history: AgentMessage[]): AgentMessage[][] {
  const turns: AgentMessage[][] = [];
  for (const message of history) {
    if (message.role === 'user' || turns.length === 0) turns.push([message]);
    else turns[turns.length - 1].push(message);
  }
  return turns;
}

function clip(text: string, max: number): string {
  const trimmed = text.trim();
  return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max).trimEnd()}… [cut]`;
}

function describeCall(call: NonNullable<AgentMessage['tool_calls']>[number]): string {
  const args = (call.function?.arguments || '').replace(/\s+/g, ' ').trim();
  return `${call.function?.name || 'tool'}${args && args !== '{}' ? ` ${clip(args, 160)}` : ''}`;
}

function condenseTurn(turn: AgentMessage[], options: CompactionOptions): { messages: AgentMessage[]; omitted: number } {
  const user = turn[0].role === 'user' ? turn[0] : undefined;
  const lookups: string[] = [];
  const replies: string[] = [];
  let omitted = 0;
  for (const message of turn) {
    if (message.role === 'tool') omitted += 1;
    if (message.role !== 'assistant') continue;
    for (const call of message.tool_calls || []) lookups.push(describeCall(call));
    if (message.content?.trim()) replies.push(message.content.trim());
  }

  const parts: string[] = [];
  if (lookups.length) {
    parts.push(`[Earlier data lookups: ${lookups.join('; ')}. Their raw results are no longer attached; call the tools again if exact or current figures are needed.]`);
  }
  if (replies.length) parts.push(clip(replies.join('\n\n'), options.olderReplyMaxChars));

  const messages: AgentMessage[] = [];
  if (user) messages.push({ role: 'user', content: user.content ?? '' });
  if (parts.length) messages.push({ role: 'assistant', content: parts.join('\n\n') });
  return { messages, omitted };
}

function digestLine(turn: AgentMessage[]): string {
  const user = turn[0].role === 'user' ? clip(turn[0].content || '', 240) : '';
  const reply = [...turn].reverse().find((message) => message.role === 'assistant' && message.content?.trim());
  const answer = reply?.content ? clip(reply.content, 240) : 'no answer recorded';
  return `- ${user ? `User: ${user} → ` : ''}Agent: ${answer}`.replace(/\s*\n\s*/g, ' ');
}

export function compactHistory(history: AgentMessage[], options: CompactionOptions = DEFAULT_COMPACTION): CompactionResult {
  const turns = splitTurns(history);
  const keep = Math.max(1, options.recentTurns);
  if (turns.length <= keep) return { messages: history, compactedTurns: 0, digestedTurns: 0, omittedToolResults: 0 };

  const older = turns.slice(0, -keep);
  const recent = turns.slice(-keep).flat();
  let omittedToolResults = 0;
  const condensed = older.map((turn) => {
    const result = condenseTurn(turn, options);
    omittedToolResults += result.omitted;
    return result.messages;
  });

  // Fold the oldest condensed turns into the digest until the rest fits the budget.
  const tokens = condensed.map((messages) => messages.reduce((sum, message) => sum + estimateTokens(message.content || '') + 4, 0));
  let total = tokens.reduce((sum, value) => sum + value, 0);
  let folded = 0;
  while (folded < condensed.length && total > options.olderTokenBudget) {
    total -= tokens[folded];
    folded += 1;
  }

  const messages: AgentMessage[] = [];
  if (folded > 0) {
    const lines = older.slice(0, folded).map(digestLine);
    const shown = lines.slice(-options.digestMaxEntries);
    const hidden = lines.length - shown.length;
    messages.push({
      role: 'system',
      content: [
        `EARLIER CONVERSATION DIGEST (${folded} older turn${folded === 1 ? '' : 's'} condensed to save cost; the full transcript is still saved for the user):`,
        ...(hidden > 0 ? [`- ${hidden} even older turn${hidden === 1 ? '' : 's'} not listed.`] : []),
        ...shown,
        'Rely on CONVERSATION MEMORY and this digest for earlier context. Re-run tools for exact figures; never invent details from condensed turns.',
      ].join('\n'),
    });
  }
  for (const turn of condensed.slice(folded)) messages.push(...turn);
  messages.push(...recent);

  return { messages, compactedTurns: older.length, digestedTurns: folded, omittedToolResults };
}
