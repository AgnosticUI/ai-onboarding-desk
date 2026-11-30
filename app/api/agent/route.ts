import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { APICallError, Output, jsonSchema, streamText, JSONParseError, NoObjectGeneratedError } from 'ai';
import { NextResponse } from 'next/server';
import {
  getCatalogSystemPrompt,
  isAllowedCatalogComponent,
  validateCatalogComponent,
} from '@/lib/catalog';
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

export type ByokProviderId = 'google';

export type StreamActualSource =
  | 'byok-google'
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

const GOOGLE_MODEL_ID = 'gemini-3.8-flash' as const;
const BUILTIN_MODEL_ID = 'deterministic-compiler-v1' as const;
const BYOK_STREAM_TIMEOUT_MS = 25_000;
const UAX31_ID_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  // Instruct reverse proxies and CDNs not to buffer SSE chunks in memory,
  // ensuring each JSONL frame flushes immediately to the browser as it is emitted.
  'X-Accel-Buffering': 'no',
} as const;

// Next.js 16 with `cacheComponents: true` runs Route Handlers on the Node.js runtime by default.
// Function region (`iad1`, co-located with Neon Postgres 18 in us-east-1) is configured in Vercel Project Settings -> Functions.

// Allow up to 60 seconds for multi-chunk BYOK Gemini structured streaming responses
// so Vercel does not terminate long-running SSE streams at the default 10s–15s timeout.
export const maxDuration = 60;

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
            additionalProperties: true,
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
          additionalProperties: true,
        },
      },
    },
  },
});

function encodeSseData(payload: string): Uint8Array {
  return new TextEncoder().encode(`data: ${payload}\n\n`);
}

function normalizeUax31Id(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/[^A-Za-z0-9_]/g, '_');
  const prefixed = /^[A-Za-z_]/.test(normalized) ? normalized : `id_${normalized}`;
  return UAX31_ID_REGEX.test(prefixed) ? prefixed : null;
}

function classifyProviderError(error: unknown): Exclude<StreamFallbackReason, null> {
  if (APICallError.isInstance(error)) {
    if (error.statusCode === 401 || error.statusCode === 403) {
      return 'invalid_api_key';
    }
    if (error.statusCode === 429 || error.statusCode === 503) {
      return 'rate_limited';
    }
  }

  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : '';

  if (
    message.includes('429') ||
    message.includes('503') ||
    message.includes('rate limit') ||
    message.includes('rate_limit') ||
    message.includes('quota') ||
    message.includes('high demand') ||
    message.includes('unavailable') ||
    message.includes('overloaded') ||
    message.includes('maxretriesexceeded') ||
    message.includes('timeout') ||
    message.includes('timed out') ||
    message.includes('aborterror')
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
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const candidate = raw as Partial<StructuredSurfacePayload>;

  const normalizedSurfaceId = normalizeUax31Id(candidate.createSurface?.surfaceId);
  if (!normalizedSurfaceId) {
    return null;
  }

  const rawComponents = candidate.updateComponents?.components;
  if (!Array.isArray(rawComponents) || rawComponents.length === 0) {
    return null;
  }

  const idMap = new Map<string, string>();
  const intermediateComponents: Array<Record<string, unknown>> = [];

  for (const item of rawComponents) {
    if (typeof item !== 'object' || item === null) {
      return null;
    }
    const comp = item as Record<string, unknown>;
    const normalizedId = normalizeUax31Id(comp.id);
    if (!normalizedId) {
      return null;
    }
    if (typeof comp.component !== 'string' || !isAllowedCatalogComponent(comp.component)) {
      return null;
    }
    if (typeof comp.id === 'string') {
      idMap.set(comp.id, normalizedId);
    }
    intermediateComponents.push({
      ...comp,
      id: normalizedId,
    });
  }

  let hasRoot = false;
  const sanitizedComponents: A2uiComponentDef[] = [];

  for (const comp of intermediateComponents) {
    const nextComp: Record<string, unknown> = { ...comp };
    if (nextComp.id === 'root') {
      hasRoot = true;
    }
    if (Array.isArray(nextComp.children)) {
      nextComp.children = nextComp.children.map((childId) =>
        typeof childId === 'string'
          ? (idMap.get(childId) ?? normalizeUax31Id(childId) ?? childId)
          : childId
      );
    }
    if (typeof nextComp.child === 'string') {
      nextComp.child =
        idMap.get(nextComp.child) ?? normalizeUax31Id(nextComp.child) ?? nextComp.child;
    }
    if (!validateCatalogComponent(nextComp)) {
      return null;
    }
    sanitizedComponents.push(nextComp as A2uiComponentDef);
  }

  if (!hasRoot) {
    return null;
  }

  const rawValue = candidate.updateDataModel?.value;
  if (typeof rawValue !== 'object' || rawValue === null || Array.isArray(rawValue)) {
    return null;
  }

  return [
    {
      version: A2UI_PROTOCOL_VERSION,
      createSurface: {
        surfaceId: normalizedSurfaceId,
        catalogId: AGNOSTIC_CATALOG_ID,
        sendDataModel: true,
      },
    },
    {
      version: A2UI_PROTOCOL_VERSION,
      updateComponents: {
        surfaceId: normalizedSurfaceId,
        components: sanitizedComponents,
      },
    },
    {
      version: A2UI_PROTOCOL_VERSION,
      updateDataModel: {
        surfaceId: normalizedSurfaceId,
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
  _provider: ByokProviderId,
  apiKey: string,
  resolvedPersonaId: OnboardingPersonaId,
  customPrompt: string | undefined,
  startedAt: number,
  abortSignal?: AbortSignal
): ReadableStream<Uint8Array> {
  const modelId = GOOGLE_MODEL_ID;
  const cleanApiKey = apiKey.trim();
  const languageModel = createGoogleGenerativeAI({ apiKey: cleanApiKey })(
    GOOGLE_MODEL_ID
  );

  const persona = PERSONA_METADATA[resolvedPersonaId];
  const prompt = [
    `Target Onboarding Persona: ${persona.label} (${persona.id})`,
    `Scenario Summary: ${persona.summary}`,
    `User Request: ${customPrompt ?? persona.defaultPrompt}`,
    'Respond ONLY with a valid JSON object matching { "createSurface": { "surfaceId": string }, "updateComponents": { "components": [...] }, "updateDataModel": { "value": { ... } } }.',
  ].join('\n');

  const timeoutSignal = AbortSignal.timeout(BYOK_STREAM_TIMEOUT_MS);
  const combinedSignal = abortSignal
    ? AbortSignal.any([abortSignal, timeoutSignal])
    : timeoutSignal;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let messagesToEmit: readonly A2uiWireMessage[] | null = null;
      let actualSource: StreamActualSource = 'byok-google';
      let fallbackReason: StreamFallbackReason = null;
      let tokenUsage: AgentStreamMeta['tokenUsage'] = null;
      let streamError: unknown = null;

      try {
        const result = streamText({
          model: languageModel,
          system: getCatalogSystemPrompt(resolvedPersonaId),
          prompt,
          output: Output.object({ schema: A2UI_SURFACE_OUTPUT_SCHEMA }),
          maxRetries: 1,
          providerOptions: {
            google: {
              structuredOutputs: false,
              thinkingConfig: {
                thinkingLevel: 'minimal',
              },
            },
          },
          onError({ error }) {
            streamError = error;
          },
          abortSignal: combinedSignal,
        });

        const structuredOutput = await result.output;
        const sanitized = sanitizeStructuredSurface(structuredOutput);

        if (sanitized) {
          messagesToEmit = sanitized;
          try {
            const usage = await result.usage;
            if (
              usage &&
              typeof usage.inputTokens === 'number' &&
              typeof usage.outputTokens === 'number'
            ) {
              tokenUsage = {
                promptTokens: usage.inputTokens,
                completionTokens: usage.outputTokens,
              };
            }
          } catch {
            tokenUsage = null;
          }
        } else {
          actualSource = 'byok-fallback';
          fallbackReason = 'schema_guard';
          messagesToEmit = compilePersonaSurface(
            resolvedPersonaId,
            customPrompt
          );
        }
      } catch (error) {
        const rootError = streamError ?? error;
        actualSource = 'byok-fallback';
        fallbackReason =
          NoObjectGeneratedError.isInstance(rootError) ||
          JSONParseError.isInstance(rootError)
            ? 'schema_guard'
            : classifyProviderError(rootError);
        messagesToEmit = compilePersonaSurface(
          resolvedPersonaId,
          customPrompt
        );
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
 * `Output.object` when `x-ai-api-key` (`google`) is provided.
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
  const provider = 'google';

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
        