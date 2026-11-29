import { describe, expect, it, vi } from 'vitest';

const streamTextMock = vi.fn();
const createGoogleMock = vi.fn(
  (options?: { apiKey?: string }) => {
    void options;
    return (modelId: string) => ({ provider: 'google', modelId });
  }
);
const createGroqMock = vi.fn(
  (options?: { apiKey?: string }) => {
    void options;
    return (modelId: string) => ({ provider: 'groq', modelId });
  }
);

vi.mock('ai', async () => {
  const actual = await vi.importActual('ai');
  return {
    ...actual,
    streamText: (...args: unknown[]) => streamTextMock(...args),
  };
});

vi.mock('@ai-sdk/google', () => ({
  createGoogleGenerativeAI: (options?: { apiKey?: string }) => createGoogleMock(options),
}));

vi.mock('@ai-sdk/groq', () => ({
  createGroq: (options?: { apiKey?: string }) => createGroqMock(options),
}));

import { POST, type AgentStreamMeta } from '@/app/api/agent/route';
import { getCatalogGovernance } from '@/lib/catalog';
import { A2UI_PROTOCOL_VERSION } from '@/lib/compiler';

function parseSseLines(rawText: string): string[] {
  return rawText
    .split('\n\n')
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.startsWith('data: '))
    .map((chunk) => chunk.slice('data: '.length));
}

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

  it('auto-resolves persona intent from prompt and emits ag:meta telemetry in built-in compiler mode', async () => {
    const catalog = getCatalogGovernance();
    const req = new Request('http://localhost/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personaId: 'fte',
        prompt: '20h/wk security contractor compliance check',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');

    const dataLines = parseSseLines(await res.text());
    expect(dataLines).toHaveLength(5);

    const [rawCreate, rawComponents, rawDataModel, rawMeta, doneMarker] = dataLines;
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
    const metaFrame = JSON.parse(rawMeta) as { 'ag:meta': AgentStreamMeta };

    expect(createFrame.version).toBe(A2UI_PROTOCOL_VERSION);
    expect(createFrame.createSurface.catalogId).toBe(catalog.catalogId);
    expect(createFrame.createSurface.surfaceId).toBe('onboarding_contractor_surface');
    expect(
      componentsFrame.updateComponents.components.some(
        (c) => c.text === '20h/wk security contractor compliance check'
      )
    ).toBe(true);
    expect(dataModelFrame.updateDataModel.value.weeklyHours).toBe(20);
    expect(metaFrame['ag:meta'].actualSource).toBe('built-in');
    expect(metaFrame['ag:meta'].resolvedPersonaId).toBe('contractor');
    expect(metaFrame['ag:meta'].fallbackReason).toBeNull();
  });

  it('streams structured A2UI objects via @ai-sdk/google with structuredOutputs: false and normalizes UAX #31 IDs', async () => {
    const catalog = getCatalogGovernance();
    streamTextMock.mockReturnValueOnce({
      output: Promise.resolve({
        createSurface: {
          surfaceId: 'byok-google-contractor-surface',
        },
        updateComponents: {
          components: [
            { id: 'root', component: 'AgCard', children: ['byok-title'] },
            { id: 'byok-title', component: 'AgText', text: 'Gemini Generated Contractor Surface' },
          ],
        },
        updateDataModel: {
          value: { contractorName: 'Grace Hopper', weeklyHours: 20 },
        },
      }),
      usage: Promise.resolve({
        inputTokens: 120,
        outputTokens: 85,
      }),
    });

    const req = new Request('http://localhost/api/agent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-ai-provider': 'google',
        'x-ai-api-key': 'AIza-test-google-key',
      },
      body: JSON.stringify({
        personaId: 'contractor',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(createGoogleMock).toHaveBeenCalledWith({ apiKey: 'AIza-test-google-key' });
    expect(streamTextMock).toHaveBeenCalledWith(
      expect.objectContaining({
        providerOptions: {
          google: {
            structuredOutputs: false,
            thinkingConfig: {
              thinkingLevel: 'minimal',
            },
          },
        },
      })
    );

    const dataLines = parseSseLines(await res.text());
    expect(dataLines).toHaveLength(5);

    const [rawCreate, rawComponents, , rawMeta, doneMarker] = dataLines;
    expect(doneMarker).toBe('[DONE]');

    const parsedCreate = JSON.parse(rawCreate) as {
      createSurface: { catalogId: string; surfaceId: string };
    };
    const parsedComponents = JSON.parse(rawComponents) as {
      updateComponents: { components: Array<{ id: string; text?: string; children?: string[] }> };
    };
    const parsedMeta = JSON.parse(rawMeta) as { 'ag:meta': AgentStreamMeta };

    expect(parsedCreate.createSurface.catalogId).toBe(catalog.catalogId);
    expect(parsedCreate.createSurface.surfaceId).toBe('byok_google_contractor_surface');
    expect(parsedComponents.updateComponents.components.at(0)?.children).toEqual(['byok_title']);
    expect(parsedComponents.updateComponents.components.at(1)?.id).toBe('byok_title');
    expect(parsedComponents.updateComponents.components.at(1)?.text).toBe(
      'Gemini Generated Contractor Surface'
    );
    expect(parsedMeta['ag:meta'].actualSource).toBe('byok-google');
    expect(parsedMeta['ag:meta'].model).toBe('gemini-3.8-flash');
    expect(parsedMeta['ag:meta'].fallbackReason).toBeNull();
    expect(parsedMeta['ag:meta'].tokenUsage).toEqual({
      promptTokens: 120,
      completionTokens: 85,
    });
  });

  it('streams via @ai-sdk/groq and emits explicit byok-fallback metadata when schema_guard or API errors occur', async () => {
    streamTextMock.mockReturnValueOnce({
      output: Promise.resolve({
        createSurface: { surfaceId: 'bad_groq_surface' },
        updateComponents: {
          components: [{ id: 'root', component: 'DisallowedHtmlDiv' }],
        },
        updateDataModel: { value: {} },
      }),
      usage: Promise.resolve({ inputTokens: 50, outputTokens: 20 }),
    });

    const req = new Request('http://localhost/api/agent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-ai-provider': 'groq',
        'x-ai-api-key': 'gsk_test_groq_key',
      },
      body: JSON.stringify({
        personaId: 'vendor',
        prompt: 'Onboard SOC2 webhook vendor partner',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(createGroqMock).toHaveBeenCalledWith({ apiKey: 'gsk_test_groq_key' });

    const dataLines = parseSseLines(await res.text());
    expect(dataLines).toHaveLength(5);

    const [rawCreate, , , rawMeta, doneMarker] = dataLines;
    expect(doneMarker).toBe('[DONE]');

    const parsedCreate = JSON.parse(rawCreate) as {
      createSurface: { surfaceId: string };
    };
    const parsedMeta = JSON.parse(rawMeta) as { 'ag:meta': AgentStreamMeta };

    expect(parsedCreate.createSurface.surfaceId).toBe('onboarding_vendor_surface');
    expect(parsedMeta['ag:meta'].actualSource).toBe('byok-fallback');
    expect(parsedMeta['ag:meta'].model).toBe('openai/gpt-oss-120b');
    expect(parsedMeta['ag:meta'].fallbackReason).toBe('schema_guard');
    expect(parsedMeta['ag:meta'].resolvedPersonaId).toBe('vendor');
  });

  it('classifies transient 503 high-demand stream errors captured via onError as rate_limited', async () => {
    streamTextMock.mockImplementationOnce((options: { onError?: (event: { error: unknown }) => void }) => {
      options.onError?.({
        error: new Error('This model is currently experiencing high demand (503 UNAVAILABLE).'),
      });
      return {
        output: Promise.reject(new Error('No output generated. Check the stream for errors.')),
        usage: Promise.resolve({ inputTokens: 0, outputTokens: 0 }),
      };
    });

    const req = new Request('http://localhost/api/agent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-ai-provider': 'google',
        'x-ai-api-key': 'AIza-test-google-key',
      },
      body: JSON.stringify({
        personaId: 'contractor',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const dataLines = parseSseLines(await res.text());
    const [, , , rawMeta] = dataLines;
    const parsedMeta = JSON.parse(rawMeta) as { 'ag:meta': AgentStreamMeta };

    expect(parsedMeta['ag:meta'].actualSource).toBe('byok-fallback');
    expect(parsedMeta['ag:meta'].model).toBe('gemini-3.8-flash');
    expect(parsedMeta['ag:meta'].fallbackReason).toBe('rate_limited');
  });

});
