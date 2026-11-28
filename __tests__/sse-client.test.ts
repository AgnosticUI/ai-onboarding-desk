import { describe, expect, it } from 'vitest';
import { parseSseChunkBuffer } from '@/lib/sse-client';

describe('lib/sse-client SSE wire frame parser', () => {
  it('parses complete SSE data frames, extracts ag:meta telemetry, preserves incomplete trailing chunks, and detects [DONE]', () => {
    const chunk1 =
      'data: {"version":"1.0","createSurface":{"surfaceId":"s1"}}\n\n' +
      'data: {"version":"1.0","updateDataModel":';

    const firstPass = parseSseChunkBuffer('', chunk1);
    expect(firstPass.messages).toHaveLength(1);
    expect(firstPass.meta).toBeNull();
    expect(firstPass.done).toBe(false);
    expect(firstPass.remainder).toBe('data: {"version":"1.0","updateDataModel":');

    const chunk2 =
      '{"surfaceId":"s1","path":"/","value":{}}}\n\n' +
      'data: {"ag:meta":{"actualSource":"byok-google","resolvedPersonaId":"fte","model":"gemini-2.5-flash","fallbackReason":null,"latencyMs":42,"tokenUsage":{"promptTokens":100,"completionTokens":60}}}\n\n' +
      'data: [DONE]\n\n';
    const secondPass = parseSseChunkBuffer(firstPass.remainder, chunk2);
    expect(secondPass.messages).toHaveLength(1);
    expect(secondPass.meta).toEqual({
      actualSource: 'byok-google',
      resolvedPersonaId: 'fte',
      model: 'gemini-2.5-flash',
      fallbackReason: null,
      latencyMs: 42,
      tokenUsage: { promptTokens: 100, completionTokens: 60 },
    });
    expect(secondPass.done).toBe(true);
    expect(secondPass.remainder).toBe('');
  });
});
