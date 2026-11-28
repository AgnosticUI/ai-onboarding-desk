import type { A2uiWireMessage } from '@agnosticui/a2ui-react';
import type { AgentStreamMeta } from '@/app/api/agent/route';

export interface ParsedSseBatch {
  messages: A2uiWireMessage[];
  meta: AgentStreamMeta | null;
  remainder: string;
  done: boolean;
}

/**
 * Incrementally parses `data: <json>\n\n` SSE events from a streaming response,
 * extracting `ag:meta` telemetry frames separately from A2UI v1.0 wire messages
 * and retaining any incomplete trailing event frame in `remainder`.
 */
export function parseSseChunkBuffer(
  existingRemainder: string,
  incomingChunk: string
): ParsedSseBatch {
  const combined = existingRemainder + incomingChunk;
  const events = combined.split('\n\n');
  const remainder = events.pop() ?? '';

  const messages: A2uiWireMessage[] = [];
  let meta: AgentStreamMeta | null = null;
  let done = false;

  for (const rawEvent of events) {
    const line = rawEvent.trim();
    if (!line.startsWith('data: ')) continue;

    const payload = line.slice('data: '.length).trim();
    if (payload === '[DONE]') {
      done = true;
      continue;
    }

    try {
      const parsed = JSON.parse(payload) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        if ('ag:meta' in parsed && typeof parsed['ag:meta'] === 'object' && parsed['ag:meta'] !== null) {
          meta = parsed['ag:meta'] as AgentStreamMeta;
        } else {
          messages.push(parsed as unknown as A2uiWireMessage);
        }
      }
    } catch {
      // Ignore malformed non-JSON SSE heartbeat frames
    }
  }

  return { messages, meta, remainder, done };
}
