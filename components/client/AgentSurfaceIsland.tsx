'use client';

import {
  AgA2uiSurface,
  ensureAgnosticUICatalog,
  useA2uiSurface,
  type A2uiWireMessage,
} from '@agnosticui/a2ui-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  BYOK_SESSION_STORAGE_KEY,
  THROTTLE_SESSION_STORAGE_KEY,
} from '@/components/client/OverflowSettingsMenu';
import { parseSseChunkBuffer } from '@/lib/sse-client';
import {
  PERSONA_LIST,
  PERSONA_METADATA,
  type OnboardingPersonaId,
  type ValidationIssue,
} from '@/lib/validation';

export interface SurfaceSubmissionOutcome {
  ok: boolean;
  requestId?: string;
  message?: string;
  issues?: ValidationIssue[];
}

interface AgentSurfaceIslandProps {
  initialPersonaId?: OnboardingPersonaId;
  initialMessages?: A2uiWireMessage[];
  onSubmitSurface?: (
    personaId: OnboardingPersonaId,
    dataModel: Record<string, unknown>
  ) => Promise<SurfaceSubmissionOutcome>;
}

function pauseMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function AgentSurfaceIsland({
  initialPersonaId = 'fte',
  initialMessages = [],
  onSubmitSurface,
}: AgentSurfaceIslandProps) {
  const [selectedPersona, setSelectedPersona] =
    useState<OnboardingPersonaId>(initialPersonaId);
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [wireFrames, setWireFrames] = useState<A2uiWireMessage[]>(initialMessages);
  const [streamSource, setStreamSource] = useState<
    'built-in' | 'byok-openai' | 'initial-ssr'
  >('initial-ssr');
  const [submissionOutcome, setSubmissionOutcome] =
    useState<SurfaceSubmissionOutcome | null>(null);
  const [liveSnapshot, setLiveSnapshot] = useState<unknown>({});
  const isSubmittingRef = useRef<boolean>(false);
  const lastSubmittedRef = useRef<{ signature: string; requestId?: string } | null>(null);
  const surfaceId = `onboarding_${selectedPersona.replace(/[^A-Za-z0-9_]/g, '_')}_surface`;

  const {
    surface,
    surfaceRef,
    processMessages,
    resetSurface,
    validate,
    getDataModel,
  } = useA2uiSurface({
    surfaceId,
    validateOnAction: true,
    onAction: async () => {
      if (isSubmittingRef.current) return;

      const valid = validate(true);
      if (!valid) {
        setSubmissionOutcome({
          ok: false,
          message: 'Please complete all highlighted required fields before submitting.',
        });
        return;
      }

      const rawModel = getDataModel();
      const dataModel =
        typeof rawModel === 'object' && rawModel !== null
          ? (rawModel as Record<string, unknown>)
          : {};
      setLiveSnapshot(dataModel);

      const signature = `${selectedPersona}:${JSON.stringify(dataModel)}`;
      if (lastSubmittedRef.current?.signature === signature) {
        setSubmissionOutcome({
          ok: false,
          requestId: lastSubmittedRef.current.requestId,
          message:
            'This exact form was already submitted. Modify a field or switch personas to submit another request.',
        });
        return;
      }

      if (onSubmitSurface) {
        isSubmittingRef.current = true;
        try {
          const outcome = await onSubmitSurface(selectedPersona, dataModel);
          if (outcome.ok) {
            lastSubmittedRef.current = { signature, requestId: outcome.requestId };
          }
          setSubmissionOutcome(outcome);
        } finally {
          isSubmittingRef.current = false;
        }
      } else {
        lastSubmittedRef.current = { signature };
        setSubmissionOutcome({
          ok: true,
          message: `FACE validation passed for ${PERSONA_METADATA[selectedPersona].label}. Ready for Server Action persistence.`,
        });
      }
    },
  });

  const seededRef = useRef(false);
  useEffect(() => {
    ensureAgnosticUICatalog();
    if (!seededRef.current && initialMessages.length > 0) {
      seededRef.current = true;
      processMessages(initialMessages);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function streamPersonaSurface(
    targetPersona: OnboardingPersonaId,
    promptText: string
  ) {
    setIsStreaming(true);
    setStreamError(null);
    setSubmissionOutcome(null);
    lastSubmittedRef.current = null;
    resetSurface();

    let byokKey = '';
    let throttle50 = false;
    try {
      byokKey = window.sessionStorage.getItem(BYOK_SESSION_STORAGE_KEY)?.trim() ?? '';
      throttle50 = window.sessionStorage.getItem(THROTTLE_SESSION_STORAGE_KEY) === '1';
    } catch {
      // Ignore restricted storage contexts
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (byokKey) {
        headers['x-openai-api-key'] = byokKey;
      }

      const response = await fetch('/api/agent', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          personaId: targetPersona,
          prompt: promptText.trim() || undefined,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Agent stream failed with HTTP ${response.status}`);
      }

      setStreamSource(byokKey ? 'byok-openai' : 'built-in');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let remainder = '';
      const accumulated: A2uiWireMessage[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const parsed = parseSseChunkBuffer(
          remainder,
          decoder.decode(value, { stream: true })
        );
        remainder = parsed.remainder;

        if (parsed.messages.length > 0) {
          if (throttle50) {
            await pauseMs(350);
          }
          accumulated.push(...parsed.messages);
          processMessages(parsed.messages);
          setWireFrames([...accumulated]);
        }

        if (parsed.done) break;
      }

      setLiveSnapshot(getDataModel());
    } catch (error) {
      setStreamError(
        error instanceof Error ? error.message : 'Unable to stream A2UI surface.'
      );
    } finally {
      setIsStreaming(false);
    }
  }
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('ag:a2ui-wire-snapshot', {
        detail: {
          messages: wireFrames,
          liveDataModel: liveSnapshot,
          streamSource,
        },
      })
    );
  }, [wireFrames, liveSnapshot, streamSource]);

  function handleSelectPersona(nextPersona: OnboardingPersonaId) {
    setSelectedPersona(nextPersona);
    setCustomPrompt('');
    void streamPersonaSurface(nextPersona, '');
  }

  function handlePromptSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void streamPersonaSurface(selectedPersona, customPrompt);
  }

  function handleManualValidateCheck() {
    const valid = validate(true);
    setLiveSnapshot(getDataModel());
    if (valid) {
      setSubmissionOutcome({
        ok: true,
        message: 'Native ElementInternals FACE check passed on all fields.',
      });
    } else {
      setSubmissionOutcome({
        ok: false,
        message: 'FACE validation flagged incomplete or invalid fields above.',
      });
    }
  }

  const activeMeta = PERSONA_METADATA[selectedPersona];

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Onboarding persona selector"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        {PERSONA_LIST.map((persona) => {
          const active = persona.id === selectedPersona;
          return (
            <button
              key={persona.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleSelectPersona(persona.id)}
              disabled={isStreaming}
              className={`cursor-pointer rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed ${
                active
                  ? 'border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] text-[var(--ag-text-primary)] shadow-xs'
                  : 'border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] text-[var(--ag-text-secondary)] hover:bg-[var(--ag-background-secondary)]'
              }`}
            >
              <div className="text-xs font-semibold text-[var(--ag-primary-text)]">
                {persona.shortLabel}
              </div>
              <div className="mt-0.5 text-sm font-medium text-[var(--ag-text-primary)] truncate">
                {persona.label}
              </div>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handlePromptSubmit}
        className="rounded-lg border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] p-3.5"
      >
        <label
          htmlFor="onboarding-agent-prompt"
          className="block text-xs font-semibold uppercase tracking-wider text-[var(--ag-text-muted)]"
        >
          Tailor Generative Surface ({activeMeta.shortLabel})
        </label>

        <div className="mt-2 flex flex-col sm:flex-row gap-2">
          <input
            id="onboarding-agent-prompt"
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder={activeMeta.defaultPrompt}
            className="min-w-0 flex-1 rounded-md border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] px-3 py-2 text-sm text-[var(--ag-text-primary)] focus:border-[var(--ag-primary-border)] focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isStreaming}
              className="cursor-pointer rounded-md bg-[var(--ag-primary)] px-4 py-2 text-sm font-medium text-[var(--ag-primary-fg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {isStreaming ? 'Streaming...' : 'Stream Surface'}
            </button>
            <button
              type="button"
              onClick={handleManualValidateCheck}
              className="cursor-pointer rounded-md border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] px-3 py-2 text-xs font-medium text-[var(--ag-text-primary)] hover:bg-[var(--ag-background-secondary)]"
            >
              Check FACE
            </button>
          </div>
        </div>
      </form>

      {streamError ? (
        <div
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {streamError}
        </div>
      ) : null}

      {submissionOutcome ? (
        <div
          role="status"
          className={`rounded-md border px-4 py-3 text-sm ${
            submissionOutcome.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{submissionOutcome.message}</p>
            {submissionOutcome.ok && submissionOutcome.requestId ? (
              <Link
                href={`/requests/${submissionOutcome.requestId}`}
                className="inline-flex items-center rounded bg-emerald-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors"
              >
                Open Audit Record →
              </Link>
            ) : null}
          </div>
          {submissionOutcome.issues && submissionOutcome.issues.length > 0 ? (
            <ul className="mt-1.5 list-disc pl-5 text-xs space-y-0.5">
              {submissionOutcome.issues.map((issue) => (
                <li key={`${issue.field}-${issue.message}`}>
                  <span className="font-mono font-semibold">{issue.field}:</span>{' '}
                  {issue.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-lg">
        <AgA2uiSurface ref={surfaceRef} surface={surface} />
      </div>
    </div>
  );
}
