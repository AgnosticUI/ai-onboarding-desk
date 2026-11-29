import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createGroq } from '@ai-sdk/groq';
import { Output, jsonSchema, streamText } from 'ai';
import { NextResponse } from 'next/server';
import { getCatalogSystemPrompt, isAllowedCatalogComponent } from '@/lib/catalog';
import {
  A2UI_PROTOCOL_VERSION,
  AGNOSTIC_CATALOG_ID,
  compilePersonaSurface,
  type A2uiWireMessage,
} from '@/lib/compiler';
import type { A2uiComponentDef } from '@/lib/surfaces/fte';
import {
  PERSONA_METADATA,
  detectPersonaFromPrompt,
  isOnboardingPersonaId,
  type OnboardingPersonaId,
} from '@/lib/validation';

export type ByokProviderId = 'google' | 'groq';

export type StreamActualSource =
  | 'byok-google'
  | 'byok-groq'
  | 'built-in'
  | 'byok-fallback';

export type StreamFallbackReason =
  | 'invalid_api_key'
  | 'rate_limited'
  | 'schema_guard'
  | null;

export interface AgentStreamMeta {
  actualSource: StreamActualSource;
  resolvedPersonaId: OnboardingPersonaId;
  model: string;
  fallbackReason: StreamFallbackReason;
  latencyMs: number;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
  } | null;
}

interface StructuredSurfacePayload {
  createSurface: {
    surfaceId: string;
  };
  updateComponents: {
    components: A2uiComponentDef[];
  };
  updateDataModel: {
    value: Record<string, unknown>;
  };
}

const GOOGLE_MODEL_ID = 'gemini-2.5-flash' as const;
const GROQ_MODEL_ID = 'llama-3.3-70b-versatile' as const;
const BUILTIN_MODEL_ID = 'deterministic-compiler-v1' as const;
const UAX31_ID_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
} as const;

const A2UI_SURFACE_OUTPUT_SCHEMA = jsonSchema<StructuredSurfacePayload>({
  type: 'object',
  required: ['createSurface', 'updateComponents', 'updateDataModel'],
  properties: {
    createSurface: {
      type: 'object',
      required: ['surfaceId'],
      properties: {
        surfaceId: { type: 'string' },
      },
    },
    updateComponents: {
      type: 'object',
      required: ['components'],
      properties: {
        components: {
          type: 'array',
          minItems: 2,
          items: {
            type: 'object',
            required: ['id', 'component'],
            properties: {
              id: { type: 'string' },
              component: { type: 'string' },
            },
          },
        },
      },
    },
    updateDataModel: {
      type: 'object',
      required: ['value'],
      properties: {
        value: {
          type: 'object',
        },
      },
    },
  },
});

function encodeSseData(payload: string): Uint8Array {
  return new TextEncoder().encode(`data: ${payload}\n\n`);
}

function resolveByokProvider(headerValue: string | null): ByokProviderId {
  return headerValue?.trim().toLowerCase() === 'groq' ? 'groq' : 'google';
}

function classifyProviderError(error: unknown): Exclude<StreamFallbackReason, null> {
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : '';

  if (
    message.includes('429') ||
    message.includes('rate limit') ||
    message.includes('rate_limit') ||
    message.includes('quota')
  ) {
    return 'rate_limited';
  }

  if (
    message.includes('api key') ||
    message.includes('api_key') ||
    message.includes('unauthorized') ||
    message.includes('authentication') ||
    message.includes('permission') ||
    message.includes('401') ||
    message.includes('403')
  ) {
    return 'invalid_api_key';
  }

  return 'schema_guard';
}

function sanitizeStructuredSurface(
  raw: unknown
): [A2uiWireMessage, A2uiWireMessage, A2uiWireMessage] | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const candidate = raw as Partial<StructuredSurfacePayload>;

  const rawSurfaceId = candidate.createSurface?.surfaceId;
  if (typeof rawSurfaceId !== 'string' || !UAX31_ID_REGEX.test(rawSurfaceId)) {
    return null;
  }

  const rawComponents = candidate.updateComponents?.components;
  if (!Array.isArray(rawComponents) || rawComponents.length === 0) {
    return null;
  }

  let hasRoot = false;
  for (const item of rawComponents) {
    if (typeof item !== 'object' || item === null) return null;
    const comp = item as { id?: unknown; component?: unknown };
    if (typeof comp.id !== 'string' || !UAX31_ID_REGEX.test(comp.id)) {
      return null;
    }
    if (typeof comp.component !== 'string' || !isAllowedCatalogComponent(comp.component)) {
      return null;
    }
    if (comp.id === 'root') {
      hasRoot = true;
    }
  }

  if (!hasRoot) return null;

  const rawValue = candidate.updateDataModel?.value;
  if (typeof rawValue !== 'object' || rawValue === null || Array.isArray(rawValue)) {
    return null;
  }

  return [
    {
      version: A2UI_PROTOCOL_VERSION,
      createSurface: {
        surfaceId: rawSurfaceId,
        catalogId: AGNOSTIC_CATALOG_ID,
        sendDataModel: true,
      },
    },
    {
      version: A2UI_PROTOCOL_VERSION,
      updateComponents: {
        surfaceId: rawSurfaceId,
        components: rawComponents,
      },
    },
    {
      version: A2UI_PROTOCOL_VERSION,
      updateDataModel: {
        surfaceId: rawSurfaceId,
        path: '/',
        value: rawValue,
      },
    },
  ];
}
function createDeterministicStream(
  resolvedPersonaId: OnboardingPersonaId,
  customPrompt: string | undefined,
  startedAt: number
): ReadableStream<Uint8Array> {
  const messages = compilePersonaSurface(resolvedPersonaId, customPrompt);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const message of messages) {
        controller.enqueue(encodeSseData(JSON.stringify(message)));
      }
      const meta: AgentStreamMeta = {
        actualSource: 'built-in',
        resolvedPersonaId,
        model: BUILTIN_MODEL_ID,
        fallbackReason: null,
        latencyMs: Math.max(0, Date.now() - startedAt),
        tokenUsage: null,
      };
      controller.enqueue(encodeSseData(JSON.stringify({ 'ag:meta': meta })));
      controller.enqueue(encodeSseData('[DONE]'));
      controller.close();
    },
  });
}

function createByokStream(
  provider: ByokProviderId,
  apiKey: string,
  resolvedPersonaId: OnboardingPersonaId,
  customPrompt: string | undefined,
  startedAt: number,
  abortSignal?: AbortSignal
): ReadableStream<Uint8Array> {
  const modelId = provider === 'groq' ? GROQ_MODEL_ID : GOOGLE_MODEL_ID;
  const languageModel =
    provider === 'groq'
      ? createGroq({ apiKey })(GROQ_MODEL_ID)
      : createGoogleGenerativeAI({ apiKey })(GOOGLE_MODEL_ID);

  const persona = PERSONA_METADATA[resolvedPersonaId];
  const prompt = [
    `Target Onboarding Persona: ${persona.label} (${persona.id})`,
    `Scenario Summary: ${persona.summary}`,
    `User Request: ${customPrompt ?? persona.defaultPrompt}`,
    'Generate a governed A2UI v1.0 surface object with createSurface, updateComponents, and updateDataModel.',
  ].join('\n');

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let messagesToEmit: readonly A2uiWireMessage[] | null = null;
      let actualSource: StreamActualSource =
        provider === 'groq' ? 'byok-groq' : 'byok-google';
      let fallbackReason: StreamFallbackReason = null;
      let tokenUsage: AgentStreamMeta['tokenUsage'] = null;

      try {
        const result = streamText({
          model: languageModel,
          system: getCatalogSystemPrompt(resolvedPersonaId),
          prompt,
          output: Output.object({ schema: A2UI_SURFACE_OUTPUT_SCHEMA }),
          abortSignal,
        });

        const structuredOutput = await result.output;
        const sanitized = sanitizeStructuredSurface(structuredOutput);

        if (sanitized) {
          messagesToEmit = sanitized;
          try {
            const usage = await result.usage;
            if (usage && typeof usage.inputTokens === 'number' && typeof usage.outputTokens === 'number') {
              tokenUsage = {
                promptTokens: usage.inputTokens,
                completionTokens: usage.outputTokens,
              };
            }
          } catch {
            tokenUsage = null;
          }
        } else {
          console.warn('[agent/route] BYOK output failed sanitizeStructuredSurface:', {
            provider,
            modelId,
            resolvedPersonaId,
          });
          actualSource = 'byok-fallback';
          fallbackReason = 'schema_guard';
          messagesToEmit = compilePersonaSurface(resolvedPersonaId, customPrompt);
        }
      } catch (error) {
        console.error('[agent/route] BYOK stream error:', {
          provider,
          modelId,
          resolvedPersonaId,
          keyLength: apiKey.length,
          keyPrefix: apiKey.slice(0, 4),
          error,
        });
        actualSource = 'byok-fallback';
        fallbackReason = classifyProviderError(error);
        messagesToEmit = compilePersonaSurface(resolvedPersonaId, customPrompt);
      }

      for (const message of messagesToEmit) {
        controller.enqueue(encodeSseData(JSON.stringify(message)));
      }

      const meta: AgentStreamMeta = {
        actualSource,
        resolvedPersonaId,
        model: modelId,
        fallbackReason,
        latencyMs: Math.max(0, Date.now() - startedAt),
        tokenUsage,
      };

      controller.enqueue(encodeSseData(JSON.stringify({ 'ag:meta': meta })));
      controller.enqueue(encodeSseData('[DONE]'));
      controller.close();
    },
  });
}

/**
 * Streams an A2UI v1.0 wire sequence (`createSurface` -> `updateComponents` ->
 * `updateDataModel` -> `ag:meta` -> `[DONE]`) over Server-Sent Events (`text/event-stream`).
 *
 * Resolves persona intent from `prompt` when present, supports zero-config deterministic
 * compilation by default, and streams structured objects via Vercel AI SDK `streamText` +
 * `Output.object` when `x-ai-api-key` (`google` | `groq`) is provided.
 */
export async function POST(request: Request): Promise<Response> {
  const startedAt = Date.now();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const record =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};

  if (!isOnboardingPersonaId(record.personaId)) {
    return NextResponse.json(
      { error: 'Invalid onboarding personaId.' },
      { status: 400 }
    );
  }

  const customPrompt =
    typeof record.prompt === 'string' && record.prompt.trim().length !== 0
      ? record.prompt.trim()
      : undefined;

  const resolvedPersonaId = customPrompt
    ? detectPersonaFromPrompt(customPrompt, record.personaId)
    : record.personaId;

  const byokApiKey = request.headers.get('x-ai-api-key')?.trim();
  const provider = resolveByokProvider(request.headers.get('x-ai-provider'));

  const stream = byokApiKey
    ? createByokStream(
        provider,
        byokApiKey,
        resolvedPersonaId,
        customPrompt,
        startedAt,
        request.signal
      )
    : createDeterministicStream(resolvedPersonaId, customPrompt, startedAt);

  return new Response(stream, {
    status: 200,
    headers: SSE_HEADERS,
  });
}
