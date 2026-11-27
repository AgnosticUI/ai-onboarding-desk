import type { A2uiWireMessage } from '@agnosticui/a2ui-react';

export interface ParsedSseBatch {
  messages: A2uiWireMessage[];
  remainder: string;
  done: boolean;
}

/**
 * Incrementally parses `data: <json>\n\n` SSE events from a streaming response,
 * retaining any incomplete trailing event frame in `remainder` until the next chunk arrives.
 */
export function parseSseChunkBuffer(
  existingRemainder: string,
  incomingChunk: string
): ParsedSseBatch {
  const combined = existingRemainder + incomingChunk;
  const events = combined.split('\n\n');
  const remainder = events.pop() ?? '';

  const messages: A2uiWireMessage[] = [];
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
      const parsed = JSON.parse(payload) as A2uiWireMessage;
      if (parsed && typeof parsed === 'object') {
        messages.push(parsed);
      }
    } catch {
      // Ignore malformed non-JSON SSE heartbeat frames
    }
  }

  return { messages, remainder, done };
}
