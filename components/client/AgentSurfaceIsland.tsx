"use client";

import {
  AgA2uiSurface,
  ensureAgnosticUICatalog,
  useA2uiSurface,
  type A2uiWireMessage,
} from "@agnosticui/a2ui-react";
import { ReactAlert, type ReactAlertProps } from "agnosticui-core/alert/react";
import { ReactBadge, type ReactBadgeProps } from "agnosticui-core/badge/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type {
  AgentStreamMeta,
  ByokProviderId,
  StreamFallbackReason,
} from "@/app/api/agent/route";
import {
  BYOK_CHANGED_EVENT,
  BYOK_SESSION_STORAGE_KEY,
  THROTTLE_SESSION_STORAGE_KEY,
} from "@/components/client/OverflowSettingsMenu";
import { WireInspectorDrawer } from "@/components/client/WireInspectorDrawer";
import { parseSseChunkBuffer } from "@/lib/sse-client";
import {
  PERSONA_LIST,
  PERSONA_METADATA,
  SCENARIO_PRESETS,
  buildSampleDataModel,
  detectPersonaFromPrompt,
  type OnboardingPersonaId,
  type ScenarioPreset,
  type ValidationIssue,
} from "@/lib/validation";

const A2UI_PROTOCOL_VERSION = "1.0" as const;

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
    dataModel: Record<string, unknown>,
  ) => Promise<SurfaceSubmissionOutcome>;
}

interface ConfiguredByokState {
  provider: ByokProviderId;
  hasKey: boolean;
}

interface FallbackGuidance {
  variant: NonNullable<ReactAlertProps["variant"]>;
  title: string;
  description: string;
}

function pauseMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function toSurfaceId(personaId: OnboardingPersonaId): string {
  return `onboarding_${personaId.replace(/[^A-Za-z0-9_]/g, "_")}_surface`;
}

function expandForProgressiveRender(
  messages: readonly A2uiWireMessage[],
): A2uiWireMessage[] {
  const expanded: A2uiWireMessage[] = [];

  for (const msg of messages) {
    if (
      "updateComponents" in msg &&
      Array.isArray(msg.updateComponents?.components) &&
      msg.updateComponents.components.length > 4
    ) {
      const { surfaceId, components } = msg.updateComponents;
      const chunkSize = Math.max(2, Math.ceil(components.length / 4));
      for (let i = 0; i < components.length; i += chunkSize) {
        expanded.push({
          ...msg,
          updateComponents: {
            surfaceId,
            components: components.slice(i, i + chunkSize),
          },
        } as A2uiWireMessage);
      }
    } else {
      expanded.push(msg);
    }
  }

  return expanded;
}

function getProviderDisplayLabel(): string {
  return "Google Gemini · gemini-3.8-flash";
}

function getFallbackGuidance(
  reason: Exclude<StreamFallbackReason, null>,
  model: string,
): FallbackGuidance {
  switch (reason) {
    case "invalid_api_key":
      return {
        variant: "danger",
        title: `API key rejected by ${model}`,
        description:
          "Your workspace loaded safely using the built-in compiler. Open the top-right ⋮ menu to update or clear your BYOK key—BYOK retries are paused until the key is updated.",
      };
    case "rate_limited":
      return {
        variant: "warning",
        title: `${model} is temporarily busy or rate-limited`,
        description:
          "Your surface was compiled instantly using the built-in deterministic fallback so you can keep working. We will automatically retry the provider on your next request.",
      };
    case "schema_guard":
      return {
        variant: "info",
        title: `${model} output guarded by A2UI v1.0 schema check`,
        description:
          "The provider returned an incomplete or unapproved component structure, so the built-in compiler rendered a guaranteed-valid surface instead.",
      };
  }
}

function formatStreamSourceBadge(
  streamSource: string,
  meta: AgentStreamMeta | null,
  configuredByok: ConfiguredByokState,
  pausedInvalidKey: boolean,
): { label: string; variant: ReactBadgeProps["variant"] } {
  if (meta?.actualSource === "byok-fallback") {
    const reason = meta.fallbackReason ?? "provider_error";
    return {
      label: `Built-in Fallback · ${reason}`,
      variant: reason === "invalid_api_key" ? "danger" : "warning",
    };
  }

  if (configuredByok.hasKey && pausedInvalidKey) {
    return {
      label: "Built-in Fallback · invalid_api_key",
      variant: "danger",
    };
  }

  if (configuredByok.hasKey) {
    const providerLabel = getProviderDisplayLabel();
    const isActiveStream =
      meta?.actualSource === "byok-google" ||
      streamSource.startsWith("byok-");

    return {
      label: isActiveStream
        ? `${providerLabel} (Active)`
        : `${providerLabel} (Ready)`,
      variant: "info",
    };
  }

  if (meta?.actualSource === "byok-google") {
    return {
      label: `Google Gemini · ${meta.model}`,
      variant: "info",
    };
  }

  return {
    label: "Built-in Compiler · Instant",
    variant: "default",
  };
}

export function AgentSurfaceIsland({
  initialPersonaId = "fte",
  initialMessages = [],
  onSubmitSurface,
}: AgentSurfaceIslandProps) {
  const [selectedPersona, setSelectedPersona] =
    useState<OnboardingPersonaId>(initialPersonaId);
  const [activePreset, setActivePreset] = useState<ScenarioPreset | null>(null);
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [wireFrames, setWireFrames] =
    useState<A2uiWireMessage[]>(initialMessages);
  const [streamSource, setStreamSource] = useState<string>("initial-ssr");
  const [streamMeta, setStreamMeta] = useState<AgentStreamMeta | null>(null);
  const [dismissedFallbackBanner, setDismissedFallbackBanner] =
    useState<boolean>(false);
  const [pausedInvalidKey, setPausedInvalidKey] = useState<boolean>(false);
  const [configuredByok, setConfiguredByok] = useState<ConfiguredByokState>({
    provider: "google",
    hasKey: false,
  });
  const [submissionOutcome, setSubmissionOutcome] =
    useState<SurfaceSubmissionOutcome | null>(null);
  const [liveSnapshot, setLiveSnapshot] = useState<unknown>({});
  const isSubmittingRef = useRef<boolean>(false);
  const lastSubmittedRef = useRef<{
    signature: string;
    requestId?: string;
  } | null>(null);
  const surfaceId = toSurfaceId(selectedPersona);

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
          message:
            "Please complete all highlighted required fields before submitting.",
        });
        return;
      }

      const rawModel = getDataModel();
      const dataModel =
        typeof rawModel === "object" && rawModel !== null
          ? (rawModel as Record<string, unknown>)
          : {};
      setLiveSnapshot(dataModel);

      const signature = `${selectedPersona}:${JSON.stringify(dataModel)}`;
      if (lastSubmittedRef.current?.signature === signature) {
        setSubmissionOutcome({
          ok: false,
          requestId: lastSubmittedRef.current.requestId,
          message:
            "This exact form was already submitted. Modify a field or switch personas to submit another request.",
        });
        return;
      }

      if (onSubmitSurface) {
        isSubmittingRef.current = true;
        try {
          const outcome = await onSubmitSurface(selectedPersona, dataModel);
          if (outcome.ok) {
            lastSubmittedRef.current = {
              signature,
              requestId: outcome.requestId,
            };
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
    if (!seededRef.current && initialMessages.length !== 0) {
      seededRef.current = true;
      processMessages(initialMessages);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function readByokFromStorage() {
      try {
        const savedKey =
          window.sessionStorage.getItem(BYOK_SESSION_STORAGE_KEY)?.trim() ?? "";
        setConfiguredByok({
          provider: "google",
          hasKey: savedKey.length > 0,
        });
      } catch {
        // Ignore restricted storage contexts
      }
    }

    function handleByokChanged(event: Event) {
      const detail = (
        event as CustomEvent<{ provider?: ByokProviderId; hasKey?: boolean }>
      ).detail;
      setPausedInvalidKey(false);
      setDismissedFallbackBanner(false);
      if (detail && typeof detail.hasKey === "boolean") {
        setConfiguredByok({
          provider: "google",
          hasKey: detail.hasKey,
        });
        if (!detail.hasKey) {
          setStreamMeta(null);
          setStreamSource("built-in");
        }
      } else {
        readByokFromStorage();
      }
    }

    readByokFromStorage();
    window.addEventListener(BYOK_CHANGED_EVENT, handleByokChanged);
    return () => {
      window.removeEventListener(BYOK_CHANGED_EVENT, handleByokChanged);
    };
  }, []);

  async function streamPersonaSurface(
    requestedPersona: OnboardingPersonaId,
    promptText: string,
  ) {
    const trimmedPrompt = promptText.trim();
    const predictedPersona = trimmedPrompt
      ? detectPersonaFromPrompt(trimmedPrompt, requestedPersona)
      : requestedPersona;

    if (predictedPersona !== selectedPersona) {
      setSelectedPersona(predictedPersona);
    }

    setIsStreaming(true);
    setStreamError(null);
    setSubmissionOutcome(null);
    lastSubmittedRef.current = null;
    resetSurface();

    let byokKey = "";
    let byokProvider: ByokProviderId = "google";
    let throttle50 = false;
    try {
      byokKey =
        window.sessionStorage.getItem(BYOK_SESSION_STORAGE_KEY)?.trim() ?? "";

      byokProvider = "google";
      throttle50 =
        window.sessionStorage.getItem(THROTTLE_SESSION_STORAGE_KEY) === "1";
    } catch {
      // Ignore restricted storage contexts
    }

    const shouldSendByokKey = Boolean(byokKey) && !pausedInvalidKey;

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (shouldSendByokKey) {
        headers["x-ai-api-key"] = byokKey;
        headers["x-ai-provider"] = byokProvider;
      }

      const response = await fetch("/api/agent", {
        method: "POST",
        headers,
        body: JSON.stringify({
          personaId: predictedPersona,
          prompt: trimmedPrompt || undefined,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Agent stream failed with HTTP ${response.status}`);
      }

      setStreamSource(shouldSendByokKey ? `byok-${byokProvider}` : "built-in");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let remainder = "";
      const accumulated: A2uiWireMessage[] = [];
      let latestMeta: AgentStreamMeta | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const parsed = parseSseChunkBuffer(
          remainder,
          decoder.decode(value, { stream: true }),
        );
        remainder = parsed.remainder;

        if (parsed.meta) {
          latestMeta = parsed.meta;
          setStreamMeta(parsed.meta);
          setStreamSource(parsed.meta.actualSource);
          setDismissedFallbackBanner(false);
          if (
            parsed.meta.actualSource === "byok-fallback" &&
            parsed.meta.fallbackReason === "invalid_api_key"
          ) {
            setPausedInvalidKey(true);
          }
          if (parsed.meta.resolvedPersonaId !== predictedPersona) {
            setSelectedPersona(parsed.meta.resolvedPersonaId);
          }
        }

        if (parsed.messages.length !== 0) {
          const progressiveFrames = expandForProgressiveRender(parsed.messages);
          const stepDelayMs = throttle50 ? 320 : 85;
          for (const frame of progressiveFrames) {
            await pauseMs(stepDelayMs);
            accumulated.push(frame);
            processMessages([frame]);
            setWireFrames([...accumulated]);
          }
        }

        if (parsed.done) break;
      }

      if (!latestMeta) {
        setStreamMeta(null);
      }

      setLiveSnapshot(getDataModel());
    } catch (error) {
      setStreamError(
        error instanceof Error
          ? error.message
          : "Unable to stream A2UI surface.",
      );
    } finally {
      setIsStreaming(false);
    }
  }

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("ag:a2ui-wire-snapshot", {
        detail: {
          messages: wireFrames,
          liveDataModel: liveSnapshot,
          streamSource,
          meta: streamMeta,
        },
      }),
    );
  }, [wireFrames, liveSnapshot, streamSource, streamMeta]);

  function handleSelectPersona(nextPersona: OnboardingPersonaId) {
    setActivePreset(null);
    setSelectedPersona(nextPersona);
    setCustomPrompt("");
    void streamPersonaSurface(nextPersona, "");
  }

  function handleSelectPreset(preset: ScenarioPreset) {
    setActivePreset(preset);
    setSelectedPersona(preset.personaId);
    setCustomPrompt(preset.prompt);
    void streamPersonaSurface(preset.personaId, preset.prompt);
  }

  function handlePromptSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activePreset && customPrompt.trim() !== activePreset.prompt) {
      setActivePreset(null);
    }
    void streamPersonaSurface(selectedPersona, customPrompt);
  }

  function handleFillValidSample() {
    const sampleData = buildSampleDataModel(selectedPersona);
    const activeSurfaceId =
      (
        wireFrames.find(
          (msg) =>
            "createSurface" in msg && Boolean(msg.createSurface?.surfaceId),
        ) as { createSurface?: { surfaceId?: string } } | undefined
      )?.createSurface?.surfaceId ?? surfaceId;

    const patchMessage: A2uiWireMessage = {
      version: A2UI_PROTOCOL_VERSION,
      updateDataModel: {
        surfaceId: activeSurfaceId,
        path: "/",
        value: sampleData,
      },
    } as unknown as A2uiWireMessage;

    processMessages([patchMessage]);
    setWireFrames((prev) => [...prev, patchMessage]);
    setLiveSnapshot(sampleData);
    setSubmissionOutcome({
      ok: true,
      message: `Populated valid ${PERSONA_METADATA[selectedPersona].shortLabel} sample values. Ready to submit or run FACE check.`,
    });
  }

  function handleManualValidateCheck() {
    const valid = validate(true);
    setLiveSnapshot(getDataModel());
    if (valid) {
      setSubmissionOutcome({
        ok: true,
        message: "Native ElementInternals FACE check passed on all fields.",
      });
    } else {
      setSubmissionOutcome({
        ok: false,
        message: "FACE validation flagged incomplete or invalid fields above.",
      });
    }
  }

  const activeMeta = PERSONA_METADATA[selectedPersona];
  const sourceBadge = formatStreamSourceBadge(
    streamSource,
    streamMeta,
    configuredByok,
    pausedInvalidKey,
  );

  const activeFallbackReason: Exclude<StreamFallbackReason, null> | null =
    streamMeta?.actualSource === "byok-fallback" && streamMeta.fallbackReason
      ? streamMeta.fallbackReason
      : configuredByok.hasKey && pausedInvalidKey
        ? "invalid_api_key"
        : null;

  const activeFallbackModel = "gemini-3.8-flash";

  const fallbackGuidance =
    activeFallbackReason && !dismissedFallbackBanner
      ? getFallbackGuidance(activeFallbackReason, activeFallbackModel)
      : null;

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
              className={`cursor-pointer rounded-lg border p-3 text-left disabled:cursor-not-allowed ${
                active
                  ? "border-(--ag-primary-border) bg-(--ag-primary-background) text-(--ag-text-primary) shadow-xs"
                  : "border-(--ag-border-subtle) bg-(--ag-background-primary) text-(--ag-text-secondary) hover:bg-(--ag-background-secondary)"
              }`}
            >
              <div className="text-xs font-semibold text-(--ag-primary-text)">
                {persona.shortLabel}
              </div>
              <div className="mt-0.5 text-sm font-medium text-(--ag-text-primary) truncate">
                {persona.label}
              </div>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-(--ag-text-muted)">
          One-Click Scenario Presets
        </span>
        <div
          role="group"
          aria-label="One-click onboarding scenario presets"
          className="flex flex-wrap gap-1.5"
        >
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isStreaming}
              onClick={() => handleSelectPreset(preset)}
              className="cursor-pointer rounded-full border border-(--ag-border-subtle) bg-(--ag-background-primary) px-3 py-1 text-xs font-medium text-(--ag-text-primary) hover:border-(--ag-primary-border) hover:bg-(--ag-primary-background) disabled:opacity-50 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handlePromptSubmit}
        className="rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="onboarding-agent-prompt"
            className="block text-xs font-semibold uppercase tracking-wider text-(--ag-text-muted)"
          >
            Tailor Generative Surface ({activeMeta.shortLabel})
          </label>

          <ReactBadge variant={sourceBadge.variant} size="sm">
            {sourceBadge.label}
          </ReactBadge>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="onboarding-agent-prompt"
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder={activeMeta.defaultPrompt}
            className="min-w-0 flex-1 rounded-md border border-(--ag-border-subtle) bg-(--ag-background-primary) px-3 py-2 text-sm text-(--ag-text-primary) focus:border-(--ag-primary-border) focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isStreaming}
              className="cursor-pointer rounded-md bg-(--ag-primary) px-4 py-2 text-sm font-medium text-(--ag-primary-fg) hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {isStreaming ? "Streaming..." : "Stream Surface"}
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleFillValidSample}
              className="cursor-pointer rounded-md border border-(--ag-border-subtle) bg-(--ag-background-primary) px-3 py-2 text-xs font-medium text-(--ag-text-primary) hover:bg-(--ag-background-secondary) disabled:opacity-50"
            >
              Fill Valid Sample
            </button>
            <button
              type="button"
              onClick={handleManualValidateCheck}
              className="cursor-pointer rounded-md border border-(--ag-border-subtle) bg-(--ag-background-primary) px-3 py-2 text-xs font-medium text-(--ag-text-primary) hover:bg-(--ag-background-secondary)"
            >
              Check FACE
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-(--ag-text-secondary)">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="font-semibold text-(--ag-text-primary)">
              Example:
            </span>
            <span className="font-mono select-all">
              {activeMeta.defaultPrompt}
            </span>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() => {
                setActivePreset(null);
                setCustomPrompt(activeMeta.defaultPrompt);
              }}
              className="cursor-pointer rounded border border-(--ag-border-subtle) bg-(--ag-background-primary) px-1.5 py-0.5 text-[10px] font-medium text-(--ag-primary-text) hover:bg-(--ag-primary-background) disabled:opacity-50"
            >
              Use example
            </button>
          </div>

          {streamMeta ? (
            <div className="flex flex-wrap items-center gap-3 font-mono text-(--ag-text-muted)">
              <span>Latency: {streamMeta.latencyMs}ms</span>
              {streamMeta.tokenUsage ? (
                <span>
                  Tokens: {streamMeta.tokenUsage.promptTokens} in /{" "}
                  {streamMeta.tokenUsage.completionTokens} out
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </form>

      {/* 4-Step Live A2UI Architecture Flow */}
      <div
        aria-label="A2UI generative pipeline flow"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2 rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-2.5 text-xs"
      >
        {[
          {
            step: "1. Intent & Request",
            detail: `POST /api/agent (${activeMeta.shortLabel})`,
            done: true,
          },
          {
            step: "2. Engine / AI SDK",
            detail:
              streamMeta?.actualSource === "byok-google"
                ? "Vercel AI SDK · Gemini"
                : "Deterministic Compiler",
            done: !isStreaming,
          },
          {
            step: "3. A2UI v1.0 Guard",
            detail:
              streamMeta?.fallbackReason === "schema_guard"
                ? "Fallback · Schema Guarded"
                : "Catalog & UAX #31 Valid",
            done: !isStreaming && wireFrames.length > 0,
          },
          {
            step: "4. AgnosticUI FACE",
            detail: `${wireFrames.length} SSE frames · ElementInternals`,
            done: !isStreaming && wireFrames.length > 0,
          },
        ].map((node) => (
          <div
            key={node.step}
            className={`rounded-md border px-2.5 py-1.5 transition-colors ${
              isStreaming
                ? "border-(--ag-primary-border) bg-(--ag-primary-background)"
                : node.done
                  ? "border-(--ag-border-subtle)"
                  : "border-(--ag-border-subtle) opacity-75"
            }`}
          >
            <div className="font-semibold text-(--ag-text-primary)">
              {node.step}
            </div>
            <div className="mt-0.5 truncate font-mono text-[11px] text-(--ag-text-secondary)">
              {isStreaming ? "Streaming..." : node.detail}
            </div>
          </div>
        ))}
      </div>
      {/* Preset Guidance Callout */}
      {activePreset ? (
        <ReactAlert variant="info" borderedLeft={true} rounded={true}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold">
                Preset Active: {activePreset.label}
              </p>
              <p>
                <strong>Pre-populated:</strong> {activePreset.prefilledSummary}.
              </p>
              <p>
                <strong>Still required:</strong> {activePreset.remainingSummary}.
              </p>
            </div>
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleFillValidSample}
              className="shrink-0 cursor-pointer rounded-md border border-(--ag-primary-border) bg-(--ag-background-primary) px-3 py-1.5 text-xs font-semibold text-(--ag-primary-text) hover:bg-(--ag-primary-background) disabled:opacity-50"
            >
              Auto-Fill Remaining Fields
            </button>
          </div>
        </ReactAlert>
      ) : null}

      {fallbackGuidance ? (
        <ReactAlert
          variant={fallbackGuidance.variant}
          borderedLeft={true}
          rounded={true}
          dismissible={true}
          onAlertDismiss={() => setDismissedFallbackBanner(true)}
        >
          <div className="space-y-1 text-xs">
            <p className="font-semibold">{fallbackGuidance.title}</p>
            <p className="leading-relaxed opacity-90">
              {fallbackGuidance.description}
            </p>
          </div>
        </ReactAlert>
      ) : null}

      {streamError ? (
        <ReactAlert
          variant="danger"
          borderedLeft={true}
          rounded={true}
          dismissible={true}
          onAlertDismiss={() => setStreamError(null)}
        >
          <p className="text-sm font-medium">{streamError}</p>
        </ReactAlert>
      ) : null}

      {submissionOutcome ? (
        <div
          role="status"
          className={`rounded-md border px-4 py-3 text-sm ${
            submissionOutcome.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-amber-300 bg-amber-50 text-amber-950"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{submissionOutcome.message}</p>
            {submissionOutcome.ok && submissionOutcome.requestId ? (
              <Link
                href={`/requests/${submissionOutcome.requestId}`}
                className="inline-flex items-center rounded bg-emerald-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors"
              >
                Open Audit Record &rarr;
              </Link>
            ) : null}
          </div>
          {submissionOutcome.issues && submissionOutcome.issues.length !== 0 ? (
            <ul className="mt-1.5 list-disc pl-5 text-xs space-y-0.5">
              {submissionOutcome.issues.map((issue) => (
                <li key={`${issue.field}-${issue.message}`}>
                  <span className="font-mono font-semibold">
                    {issue.field}:
                  </span>{" "}
                  {issue.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-lg min-h-136">
        <AgA2uiSurface ref={surfaceRef} surface={surface} />
      </div>

      <WireInspectorDrawer
        messages={wireFrames}
        liveDataModel={liveSnapshot}
        streamSource={
          streamSource as
            | "byok-google"
            | "built-in"
            | "byok-fallback"
            | "initial-ssr"
        }
        streamMeta={streamMeta}
      />
    </div>
  );
}
