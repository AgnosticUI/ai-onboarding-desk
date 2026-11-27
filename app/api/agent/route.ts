import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { NextResponse } from 'next/server';
import { getCatalogSystemPrompt, isAllowedCatalogComponent } from '@/lib/catalog';
import {
  AGNOSTIC_CATALOG_ID,
  compilePersonaSurface,
  type A2uiWireMessage,
} from '@/lib/compiler';
import { PERSONA_METADATA, isOnboardingPersonaId, type OnboardingPersonaId } from '@/lib/validation';

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
} as const;

function encodeSseData(payload: string): Uint8Array {
  return new TextEncoder().encode(`data: ${payload}\n\n`);
}

function createMessageStream(messages: readonly A2uiWireMessage[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const message of messages) {
        controller.enqueue(encodeSseData(JSON.stringify(message)));
      }
      controller.enqueue(encodeSseData('[DONE]'));
      controller.close();
    },
  });
}

function sanitizeModelFrame(rawLine: string): string | null {
  const trimmed = rawLine.trim();
  if (!trimmed || !trimmed.startsWith('{')) return null;

  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (typeof parsed.createSurface === 'object' && parsed.createSurface !== null) {
      const surface = parsed.createSurface as Record<string, unknown>;
      parsed.createSurface = {
        ...surface,
        catalogId: AGNOSTIC_CATALOG_ID,
      };
      return JSON.stringify(parsed);
    }

    if (typeof parsed.updateComponents === 'object' && parsed.updateComponents !== null) {
      const update = parsed.updateComponents as { components?: unknown };
      if (!Array.isArray(update.components)) return null;
      const allGoverned = update.components.every(
        (c) =>
          typeof c === 'object' &&
          c !== null &&
          typeof (c as { component?: unknown }).component === 'string' &&
          isAllowedCatalogComponent((c as { component: string }).component)
      );
      return allGoverned ? JSON.stringify(parsed) : null;
    }

    if (typeof parsed.updateDataModel === 'object' && parsed.updateDataModel !== null) {
      return JSON.stringify(parsed);
    }
  } catch {
    return null;
  }

  return null;
}

function createByokStream(
  apiKey: string,
  personaId: OnboardingPersonaId,
  customPrompt?: string
): ReadableStream<Uint8Array> {
  const openai = createOpenAI({ apiKey });
  const persona = PERSONA_METADATA[personaId];
  const prompt = [
    `Target Onboarding Persona: ${persona.label} (${persona.id})`,
    `Scenario Summary: ${persona.summary}`,
    `User Request: ${customPrompt ?? persona.defaultPrompt}`,
    'Emit strictly 3 JSONL lines (createSurface, updateComponents, updateDataModel) with no markdown fences.',
  ].join('\n');

  const result = streamText({
    model: openai('gpt-4o-mini'),
    system: getCatalogSystemPrompt(),
    prompt,
  });

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = '';
      let emittedCount = 0;

      try {
        for await (const chunk of result.textStream) {
          buffer += chunk;
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const sanitized = sanitizeModelFrame(line);
            if (sanitized) {
              controller.enqueue(encodeSseData(sanitized));
              emittedCount += 1;
            }
          }
        }

        if (buffer.trim().length > 0) {
          const sanitized = sanitizeModelFrame(buffer);
          if (sanitized) {
            controller.enqueue(encodeSseData(sanitized));
            emittedCount += 1;
          }
        }
      } catch {
        // Fall through to deterministic fallback if upstream BYOK stream fails
      }

      if (emittedCount === 0) {
        for (const fallbackMsg of compilePersonaSurface(personaId, customPrompt)) {
          controller.enqueue(encodeSseData(JSON.stringify(fallbackMsg)));
        }
      }

      controller.enqueue(encodeSseData('[DONE]'));
      controller.close();
    },
  });
}

/**
 * Streams an A2UI v1.0 wire sequence (`createSurface` -> `updateComponents` ->
 * `updateDataModel` -> `[DONE]`) over Server-Sent Events (`text/event-stream`).
 *
 * Coupled intentionally to `OnboardingPersonaId` (`fte` | `contractor` | `vendor` |
 * `ops-policy`) so every generated surface selects the governed persona template
 * and initial data model whose field bindings match `validatePersonaSubmission()`.
 * Uses the zero-config deterministic compiler by default, or streams governed
 * JSONL via Vercel AI SDK `streamText` when `x-openai-api-key` is supplied.
 */
export async function POST(request: Request): Promise<Response> {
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
    typeof record.prompt === 'string' && record.prompt.trim().length > 0
      ? record.prompt.trim()
      : undefined;

  const byokApiKey = request.headers.get('x-openai-api-key')?.trim();
  const stream = byokApiKey
    ? createByokStream(byokApiKey, record.personaId, customPrompt)
    : createMessageStream(compilePersonaSurface(record.personaId, customPrompt));

  return new Response(stream, {
    status: 200,
    headers: SSE_HEADERS,
  });
}
