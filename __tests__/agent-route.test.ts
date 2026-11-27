import { describe, expect, it, vi } from 'vitest';

const streamTextMock = vi.fn();
const createOpenAIMock = vi.fn<(options?: { apiKey?: string }) => (modelId: string) => { modelId: string }>(
  () => vi.fn((modelId: string) => ({ modelId }))
);

vi.mock('ai', () => ({
  streamText: (...args: unknown[]) => streamTextMock(...args),
}));

vi.mock('@ai-sdk/openai', () => ({
  createOpenAI: (options?: { apiKey?: string }) => createOpenAIMock(options),
}));

import { POST } from '@/app/api/agent/route';
import { getCatalogGovernance } from '@/lib/catalog';
import { A2UI_PROTOCOL_VERSION } from '@/lib/compiler';

describe('app/api/agent/route.ts SSE endpoint', () => {
  it('returns 400 JSON when personaId is missing or invalid', async () => {
    const req = new Request('http://localhost/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personaId: 'invalid-persona' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);

    const data = (await res.json()) as { error: string };
    expect(data.error).toContain('Invalid');
  });

  it('streams A2UI v1.0 SSE frames for valid personas in built-in compiler mode', async () => {
    const catalog = getCatalogGovernance();
    const req = new Request('http://localhost/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personaId: 'contractor',
        prompt: 'Tailored contractor compliance check',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');

    const rawText = await res.text();
    const dataLines = rawText
      .split('\n\n')
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.startsWith('data: '))
      .map((chunk) => chunk.slice('data: '.length));

    expect(dataLines).toHaveLength(4);
    const [rawCreate, rawComponents, rawDataModel, doneMarker] = dataLines;
    expect(doneMarker).toBe('[DONE]');

    const createFrame = JSON.parse(rawCreate) as {
      version: string;
      createSurface: { catalogId: string; surfaceId: string };
    };
    const componentsFrame = JSON.parse(rawComponents) as {
      updateComponents: { components: Array<{ text?: string }> };
    };
    const dataModelFrame = JSON.parse(rawDataModel) as {
      updateDataModel: { value: { weeklyHours: number } };
    };

    expect(createFrame.version).toBe(A2UI_PROTOCOL_VERSION);
    expect(createFrame.createSurface.catalogId).toBe(catalog.catalogId);
    expect(
      componentsFrame.updateComponents.components.some(
        (c) => c.text === 'Tailored contractor compliance check'
      )
    ).toBe(true);
    expect(dataModelFrame.updateDataModel.value.weeklyHours).toBe(30);
  });

  it('streams governed A2UI JSONL frames via Vercel AI SDK when x-openai-api-key header is provided', async () => {
    const catalog = getCatalogGovernance();
    const byokLines = [
      JSON.stringify({
        version: A2UI_PROTOCOL_VERSION,
        createSurface: {
          surfaceId: 'byok_fte_surface',
          catalogId: 'untrusted-model-url',
          sendDataModel: true,
        },
      }),
      '\n',
      JSON.stringify({
        version: A2UI_PROTOCOL_VERSION,
        updateComponents: {
          surfaceId: 'byok_fte_surface',
          components: [
            { id: 'root', component: 'AgCard', children: ['byok_title'] },
            { id: 'byok_title', component: 'AgText', text: 'AI Generated FTE Surface' },
          ],
        },
      }),
      '\n',
      JSON.stringify({
        version: A2UI_PROTOCOL_VERSION,
        updateDataModel: {
          surfaceId: 'byok_fte_surface',
          path: '/',
          value: { fullName: 'BYOK User' },
        },
      }),
      '\n',
    ];

    streamTextMock.mockReturnValueOnce({
      textStream: (async function* () {
        for (const chunk of byokLines) {
          yield chunk;
        }
      })(),
    });

    const req = new Request('http://localhost/api/agent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-openai-api-key': 'sk-test-byok-key',
      },
      body: JSON.stringify({
        personaId: 'fte',
        prompt: 'Generate FTE surface via BYOK',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(createOpenAIMock).toHaveBeenCalledWith({ apiKey: 'sk-test-byok-key' });

    const rawText = await res.text();
    const dataLines = rawText
      .split('\n\n')
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.startsWith('data: '))
      .map((chunk) => chunk.slice('data: '.length));

    expect(dataLines).toHaveLength(4);
    const [rawCreate, rawComponents, , doneMarker] = dataLines;
    expect(doneMarker).toBe('[DONE]');

    const parsedCreate = JSON.parse(rawCreate) as {
      createSurface: { catalogId: string };
    };
    const parsedComponents = JSON.parse(rawComponents) as {
      updateComponents: { components: Array<{ text?: string }> };
    };

    expect(parsedCreate.createSurface.catalogId).toBe(catalog.catalogId);
    expect(parsedComponents.updateComponents.components.at(1)?.text).toBe(
      'AI Generated FTE Surface'
    );
  });
});
