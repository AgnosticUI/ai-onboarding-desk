"use client";

import {
  AgA2uiSurface,
  ensureAgnosticUICatalog,
  useA2uiSurface,
  type A2uiWireMessage,
} from "@agnosticui/a2ui-react";
import { ReactAlert, type ReactAlertProps } from "agnosticui-core/alert/react";
import { ReactBadge, type ReactBadgeProps } from "agnosticui-core/badge/react";
import { ReactButton } from "agnosticui-core/button/react";
import { ReactCollapsible } from "agnosticui-core/collapsible/react";
import { ReactTab, ReactTabPanel, ReactTabs } from "agnosticui-core/tabs/react";
import { ReactTimeline, ReactTimelineItem } from "agnosticui-core/timeline/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { parseSseChunkBuffer } from "@/lib/sse-client";
import {
  PERSONA_LIST,
  PERSONA_METADATA,
  SCENARIO_PRESETS,
  buildSampleDataModel,
  detectPersonaFromPrompt,
  validateWizardStep,
  type OnboardingPersonaId,
  type ScenarioPreset,
  type ValidationIssue,
  type ValidatedWizardStep,
  type WizardStepNumber,
} from "@/lib/validation";
import { buildStepProjectedMessages } from "@/lib/wizard-steps";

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

const WIZARD_STEPS: ReadonlyArray<{
  step: WizardStepNumber;
  title: string;
  shortTitle: string;
  subtitle: string;
}> = [
  {
    step: 1,
    title: "Step 1 · Persona Setup",
    shortTitle: "Persona",
    subtitle: "Select an onboarding persona preset or stream a custom AI prompt.",
  },
  {
    step: 2,
    title: "Step 2 · Identity Details",
    shortTitle: "Identity",
    subtitle: "Verify legal identity, tax/org details, and primary contact email.",
  },
  {
    step: 3,
    title: "Step 3 · Provisioning",
    shortTitle: "Provisioning",
    subtitle: "Configure workstation, SLA thresholds, access scope, and integrations.",
  },
  {
    step: 4,
    title: "Step 4 · Compliance Review",
    shortTitle: "Review",
    subtitle: "Review live data model entries, accept attestations, and commit.",
  },
];
function extractSubjectDisplayName(
  personaId: OnboardingPersonaId,
  dataModel: Record<string, unknown>,
): string {
  const candidateKeys = [
    "fullName",
    "contractorName",
    "organizationName",
    "policyOwnerEmail",
  ];
  for (const key of candidateKeys) {
    const val = dataModel[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return PERSONA_METADATA[personaId].shortLabel;
}

function pauseMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function toSurfaceId(personaId: OnboardingPersonaId): string {
  return `onboarding_${personaId.replace(/[^A-Za-z0-9_]/g, "_")}_surface`;
}

function extractInitialDataModel(
  frames: readonly A2uiWireMessage[],
): Record<string, unknown> {
  for (const frame of frames) {
    if (
      "updateDataModel" in frame &&
      frame.updateDataModel &&
      typeof frame.updateDataModel === "object" &&
      "value" in frame.updateDataModel &&
      frame.updateDataModel.value &&
      typeof frame.updateDataModel.value === "object"
    ) {
      return { ...(frame.updateDataModel.value as Record<string, unknown>) };
    }
  }
  return {};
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
  const [activeStep, setActiveStep] = useState<WizardStepNumber>(1);
  const [completedSteps, setCompletedSteps] = useState<Set<WizardStepNumber>>(
    () => new Set(),
  );
  const [stepValidationIssues, setStepValidationIssues] = useState<
    ValidationIssue[]
  >([]);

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
  const [isWizardSubmitted, setIsWizardSubmitted] = useState<boolean>(false);
  const [liveSnapshot, setLiveSnapshot] = useState<Record<string, unknown>>(
    () => extractInitialDataModel(initialMessages),
  );

  const activeStepRef = useRef<WizardStepNumber>(activeStep);
  const liveSnapshotRef = useRef<Record<string, unknown>>(liveSnapshot);
  const isSubmittingRef = useRef<boolean>(false);
  const lastSubmittedRef = useRef<{
    signature: string;
    requestId?: string;
  } | null>(null);

  useEffect(() => {
    activeStepRef.current = activeStep;
  }, [activeStep]);

  useEffect(() => {
    liveSnapshotRef.current = liveSnapshot;
  }, [liveSnapshot]);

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
      if (activeStepRef.current !== 4) return;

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
      const surfaceData =
        typeof rawModel === "object" && rawModel !== null
          ? (rawModel as Record<string, unknown>)
          : {};
      const dataModel = {
        ...liveSnapshotRef.current,
        ...surfaceData,
      };
      liveSnapshotRef.current = dataModel;
      setLiveSnapshot(dataModel);

      const step4Check = validateWizardStep(4, selectedPersona, dataModel);
      if (!step4Check.ok) {
        setStepValidationIssues(step4Check.issues);
        return;
      }
      setStepValidationIssues([]);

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
            setIsWizardSubmitted(true);
          }
          setSubmissionOutcome(outcome);
        } finally {
          isSubmittingRef.current = false;
        }
      } else {
        lastSubmittedRef.current = { signature };
        setIsWizardSubmitted(true);
        setSubmissionOutcome({
          ok: true,
          message: `FACE validation passed for ${PERSONA_METADATA[selectedPersona].label}. Ready for Server Action persistence.`,
        });
      }
    },
  });
  useEffect(() => {
    ensureAgnosticUICatalog();
  }, []);

  useEffect(() => {
    if (wireFrames.length === 0) return;
    if (activeStep === 1) {
      resetSurface();
      processMessages([...wireFrames]);
      return;
    }

    const projected = buildStepProjectedMessages(
      wireFrames,
      selectedPersona,
      activeStep as ValidatedWizardStep,
      liveSnapshotRef.current,
    );
    resetSurface();
    processMessages(projected);
  }, [activeStep, wireFrames, selectedPersona, processMessages, resetSurface]);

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

  const maxUnlockedStep = useMemo<WizardStepNumber>(() => {
    if (completedSteps.has(3)) return 4;
    if (completedSteps.has(2)) return 3;
    if (completedSteps.has(1)) return 2;
    return 1;
  }, [completedSteps]);

  function syncDataModelFromSurface(): Record<string, unknown> {
    const rawModel = getDataModel();
    const surfaceData =
      typeof rawModel === "object" && rawModel !== null
        ? (rawModel as Record<string, unknown>)
        : {};
    const merged = {
      ...liveSnapshotRef.current,
      ...surfaceData,
    };
    liveSnapshotRef.current = merged;
    setLiveSnapshot(merged);
    return merged;
  }

  async function streamPersonaSurface(
    requestedPersona: OnboardingPersonaId,
    promptText: string,
    targetStepAfterStream?: WizardStepNumber,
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
    setStepValidationIssues([]);
    setSubmissionOutcome(null);
    setIsWizardSubmitted(false);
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

      const initialModel = extractInitialDataModel(accumulated);
      liveSnapshotRef.current = initialModel;
      setLiveSnapshot(initialModel);

      if (targetStepAfterStream) {
        setCompletedSteps(new Set());
        setActiveStep(targetStepAfterStream);
      }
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
  function handleSelectPersona(nextPersona: OnboardingPersonaId) {
    setActivePreset(null);
    setSelectedPersona(nextPersona);
    setCustomPrompt("");
    setCompletedSteps(new Set());
    void streamPersonaSurface(nextPersona, "");
  }

  function handleSelectPreset(preset: ScenarioPreset) {
    setActivePreset(preset);
    setSelectedPersona(preset.personaId);
    setCustomPrompt(preset.prompt);
    void streamPersonaSurface(preset.personaId, preset.prompt, 2);
  }

  function handlePromptSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activePreset && customPrompt.trim() !== activePreset.prompt) {
      setActivePreset(null);
    }
    void streamPersonaSurface(selectedPersona, customPrompt, 2);
  }

  function handleFillValidSample() {
    const sampleData = buildSampleDataModel(selectedPersona);
    const merged = { ...liveSnapshotRef.current, ...sampleData };
    liveSnapshotRef.current = merged;
    setLiveSnapshot(merged);
    setStepValidationIssues([]);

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
        value: merged,
      },
    } as unknown as A2uiWireMessage;

    processMessages([patchMessage]);
    setWireFrames((prev) => [...prev, patchMessage]);
    setSubmissionOutcome({
      ok: true,
      message: `Populated valid ${PERSONA_METADATA[selectedPersona].shortLabel} sample values across all wizard steps.`,
    });
  }

  function handleManualValidateCheck() {
    const valid = validate(true);
    syncDataModelFromSurface();
    if (valid) {
      setSubmissionOutcome({
        ok: true,
        message: "Native ElementInternals FACE check passed on active step fields.",
      });
    } else {
      setSubmissionOutcome({
        ok: false,
        message: "FACE validation flagged incomplete or invalid fields above.",
      });
    }
  }

  function handleStepSelect(targetStep: WizardStepNumber) {
    if (isWizardSubmitted) return;
    if (targetStep <= maxUnlockedStep) {
      if (activeStep > 1) {
        syncDataModelFromSurface();
      }
      setStepValidationIssues([]);
      setActiveStep(targetStep);
    }
  }

  function handleNextStep() {
    if (isWizardSubmitted) return;
    if (activeStep === 1) {
      setStepValidationIssues([]);
      setCompletedSteps((prev) => new Set(prev).add(1));
      setActiveStep(2);
      return;
    }

    if (activeStep === 2 || activeStep === 3) {
      const currentData = syncDataModelFromSurface();
      const validation = validateWizardStep(
        activeStep,
        selectedPersona,
        currentData,
      );
      if (!validation.ok) {
        setStepValidationIssues(validation.issues);
        return;
      }

      setStepValidationIssues([]);
      setCompletedSteps((prev) => new Set(prev).add(activeStep));
      setActiveStep((activeStep + 1) as WizardStepNumber);
    }
  }

  function handleResetWizard() {
    setIsWizardSubmitted(false);
    setSubmissionOutcome(null);
    setStepValidationIssues([]);
    setCompletedSteps(new Set());
    setActiveStep(1);
    lastSubmittedRef.current = null;
    void streamPersonaSurface(selectedPersona, "");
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

  const summaryEntries = useMemo(
    () =>
      Object.entries(liveSnapshot).filter(
        ([, val]) => val !== "" && val !== null && val !== undefined,
      ),
    [liveSnapshot],
  );

  const submittedSubjectName = extractSubjectDisplayName(
    selectedPersona,
    liveSnapshot,
  );
  return (
    <div className="space-y-4">
      {/* Top Wizard Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-secondary) px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <ReactBadge variant="info" size="sm">
            {activeMeta.shortLabel}
          </ReactBadge>
          <ReactBadge variant={sourceBadge.variant} size="sm">
            {sourceBadge.label}
          </ReactBadge>
          {streamMeta ? (
            <span className="font-mono text-[11px] text-(--ag-text-muted)">
              {streamMeta.latencyMs}ms
              {streamMeta.tokenUsage
                ? ` · ${streamMeta.tokenUsage.promptTokens} in / ${streamMeta.tokenUsage.completionTokens} out`
                : ""}
            </span>
          ) : null}
        </div>

        {!isWizardSubmitted ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleFillValidSample}
              className="cursor-pointer rounded-md border border-(--ag-border-subtle) bg-(--ag-background-primary) px-2.5 py-1.5 text-xs font-medium text-(--ag-text-primary) hover:bg-(--ag-background-secondary) disabled:opacity-50"
            >
              Fill Valid Sample
            </button>
            <button
              type="button"
              onClick={handleManualValidateCheck}
              className="cursor-pointer rounded-md border border-(--ag-border-subtle) bg-(--ag-background-primary) px-2.5 py-1.5 text-xs font-medium text-(--ag-text-primary) hover:bg-(--ag-background-secondary)"
            >
              Check FACE
            </button>
          </div>
        ) : null}
      </div>

      {/* Horizontal Progress Timeline + Step Navigation Pills */}
      <div className="rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-primary) p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {WIZARD_STEPS.map(({ step, shortTitle }) => {
            const isUnlocked = !isWizardSubmitted && step <= maxUnlockedStep;
            const isCurrent = !isWizardSubmitted && activeStep === step;
            const isDone = isWizardSubmitted || completedSteps.has(step);
            return (
              <button
                key={step}
                type="button"
                disabled={!isUnlocked}
                onClick={() => handleStepSelect(step)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  isCurrent
                    ? "border-(--ag-primary-border) bg-(--ag-primary-background) text-(--ag-primary-text)"
                    : isDone
                      ? "border-(--ag-border-subtle) bg-(--ag-background-secondary) text-(--ag-text-primary) cursor-pointer"
                      : isUnlocked
                        ? "border-(--ag-border-subtle) bg-(--ag-background-primary) text-(--ag-text-secondary) cursor-pointer"
                        : "border-(--ag-border-subtle) bg-(--ag-background-secondary) text-(--ag-text-muted) opacity-55 cursor-not-allowed"
                }`}
              >
                <span>{isDone ? "✓" : step}</span>
                <span>{shortTitle}</span>
              </button>
            );
          })}
        </div>

        <ReactTimeline orientation="horizontal" compact>
          {WIZARD_STEPS.map(({ step, shortTitle }) => {
            const isDone = isWizardSubmitted || completedSteps.has(step);
            const isCurrent = !isWizardSubmitted && activeStep === step;
            const statusText = isDone
              ? "Completed"
              : isCurrent
                ? "Active"
                : step <= maxUnlockedStep
                  ? "Unlocked"
                  : "Locked";
            const markerClasses = isDone
              ? "bg-(--ag-success) text-white"
              : isCurrent
                ? "bg-(--ag-primary) text-white"
                : "bg-transparent border border-(--ag-border) text-(--ag-text-secondary)";
            return (
              <ReactTimelineItem key={step} start={shortTitle} end={statusText}>
                <span
                  slot="ag-marker"
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold leading-none ${markerClasses}`}
                >
                  {step}
                </span>
              </ReactTimelineItem>
            );
          })}
        </ReactTimeline>
      </div>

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

      {isWizardSubmitted && submissionOutcome?.ok ? (
        <div className="rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-primary) p-5 shadow-xs space-y-4">
          <ReactAlert
            className="mbe2"
            borderedLeft={true}
            rounded={true}
            variant="success"
          >
            <p className="text-sm font-semibold">
              {submittedSubjectName} onboarding request successfully submitted!
            </p>
          </ReactAlert>

          <p className="text-xs leading-relaxed text-(--ag-text-secondary)">
            Your governed A2UI payload passed client ElementInternals FACE constraint checks and server-side schema validation. An immutable audit trail entry has been recorded in the live ledger on the right.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {submissionOutcome.requestId ? (
              <Link
                href={`/requests/${submissionOutcome.requestId}`}
                className="inline-flex items-center rounded-md bg-(--ag-primary) px-3.5 py-2 text-xs font-semibold text-(--ag-primary-fg) hover:opacity-90 transition-opacity"
              >
                Open Audit Record &rarr;
              </Link>
            ) : null}

            <ReactButton
              size="sm"
              variant="secondary"
              shape="rounded"
              onClick={handleResetWizard}
            >
              Start Another Request
            </ReactButton>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {WIZARD_STEPS.map(({ step, title, subtitle }) => {
            const isOpen = activeStep === step;
            const isDone = completedSteps.has(step);
            const isUnlocked = step <= maxUnlockedStep;

            return (
              <div
                key={step}
                className={`rounded-lg border transition-colors ${
                  isOpen
                    ? "border-(--ag-primary-border) bg-(--ag-background-primary) shadow-xs"
                    : "border-(--ag-border-subtle) bg-(--ag-background-primary)"
                }`}
              >
                                <ReactCollapsible
                  open={isOpen}
                  bordered={false}
                  noIndicator={!isUnlocked}
                  data-locked={!isUnlocked ? "true" : undefined}
                  onToggle={(e) => {
                    if (!isUnlocked) {
                      e.preventDefault();
                      return;
                    }
                    if (e.detail?.open) {
                      handleStepSelect(step);
                    }
                  }}
                >
                  <div
                    slot="summary"
                    className="flex flex-wrap items-center justify-between gap-2 py-1"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-(--ag-text-primary)">
                          {title}
                        </span>
                        {isDone ? (
                          <ReactBadge variant="success" size="sm">
                            Complete
                          </ReactBadge>
                        ) : isOpen ? (
                          <ReactBadge variant="info" size="sm">
                            Active
                          </ReactBadge>
                        ) : !isUnlocked ? (
                          <ReactBadge variant="default" size="sm">
                            Locked
                          </ReactBadge>
                        ) : null}
                      </div>
                      <p className="text-xs text-(--ag-text-secondary)">{subtitle}</p>
                    </div>
                  </div>

                  {/* Step Body */}
                  {isOpen ? (
                    <div className="pt-3 pb-2 space-y-4 border-t border-(--ag-border-subtle)">
                    {step === 1 ? (
                      <div className="space-y-4">
                        <ReactTabs aria-label="Onboarding Setup Mode">
                          <ReactTab slot="tab" panel="mode-preset">
                            Mode A: Role &amp; Scenario Presets
                          </ReactTab>
                          <ReactTab slot="tab" panel="mode-prompt">
                            Mode B: Custom AI Prompt
                          </ReactTab>

                          <ReactTabPanel slot="panel" id="mode-preset">
                            <div className="space-y-4 pt-3">
                              <div
                                role="group"
                                aria-label="Onboarding persona selector"
                                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
                              >
                                {PERSONA_LIST.map((persona) => {
                                  const active = persona.id === selectedPersona;
                                  return (
                                    <button
                                      key={persona.id}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() =>
                                        handleSelectPersona(persona.id)
                                      }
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
                                  One-Click Scenario Presets (Streams &amp;
                                  Continues to Step 2)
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

                              {activePreset ? (
                                <ReactAlert
                                  variant="info"
                                  borderedLeft={true}
                                  rounded={true}
                                >
                                  <div className="space-y-0.5 text-xs">
                                    <p className="font-semibold">
                                      Preset Active: {activePreset.label}
                                    </p>
                                    <p>
                                      <strong>Pre-populated:</strong>{" "}
                                      {activePreset.prefilledSummary}.
                                    </p>
                                    <p>
                                      <strong>Still required:</strong>{" "}
                                      {activePreset.remainingSummary}.
                                    </p>
                                  </div>
                                </ReactAlert>
                              ) : null}
                            </div>
                          </ReactTabPanel>

                          <ReactTabPanel slot="panel" id="mode-prompt">
                            <form
                              onSubmit={handlePromptSubmit}
                              className="space-y-3 pt-3"
                            >
                              <label
                                htmlFor="onboarding-agent-prompt"
                                className="block text-xs font-semibold uppercase tracking-wider text-(--ag-text-muted)"
                              >
                                Tailor Generative Surface ({activeMeta.shortLabel}
                                )
                              </label>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  id="onboarding-agent-prompt"
                                  type="text"
                                  value={customPrompt}
                                  onChange={(e) =>
                                    setCustomPrompt(e.target.value)
                                  }
                                  placeholder={activeMeta.defaultPrompt}
                                  className="min-w-0 flex-1 rounded-md border border-(--ag-border-subtle) bg-(--ag-background-primary) px-3 py-2 text-sm text-(--ag-text-primary) focus:border-(--ag-primary-border) focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  disabled={isStreaming}
                                  className="cursor-pointer rounded-md bg-(--ag-primary) px-4 py-2 text-sm font-medium text-(--ag-primary-fg) hover:opacity-90 disabled:opacity-50 transition-opacity"
                                >
                                  {isStreaming
                                    ? "Streaming..."
                                    : "Stream Surface →"}
                                </button>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-(--ag-text-secondary)">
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
                            </form>
                          </ReactTabPanel>
                        </ReactTabs>

                        <div className="flex justify-end pt-2">
                          <ReactButton
                            size="sm"
                            variant="primary"
                            shape="rounded"
                            disabled={isStreaming}
                            onClick={handleNextStep}
                          >
                            Next: Identity Details →
                          </ReactButton>
                        </div>
                      </div>
                    ) : null}
                    {isOpen && (step === 2 || step === 3) ? (
                      <div className="space-y-4">
                        {stepValidationIssues.length > 0 ? (
                          <ReactAlert
                            variant="danger"
                            borderedLeft={true}
                            rounded={true}
                          >
                            <div className="space-y-1 text-xs">
                              <p className="font-semibold">
                                Please fix the following before continuing:
                              </p>
                              <ul className="list-disc pl-4 space-y-0.5">
                                {stepValidationIssues.map((issue) => (
                                  <li key={`${issue.field}-${issue.message}`}>
                                    <span className="font-mono font-medium">
                                      {issue.field}
                                    </span>
                                    : {issue.message}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </ReactAlert>
                        ) : null}

                        <div className="rounded-lg">
                          <AgA2uiSurface ref={surfaceRef} surface={surface} />
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2">
                          <ReactButton
                            size="sm"
                            variant="secondary"
                            shape="rounded"
                            onClick={() =>
                              handleStepSelect((step - 1) as WizardStepNumber)
                            }
                          >
                            ← Back
                          </ReactButton>
                          <ReactButton
                            size="sm"
                            variant="primary"
                            shape="rounded"
                            onClick={handleNextStep}
                          >
                            {step === 2
                              ? "Next: Provisioning →"
                              : "Next: Compliance Review →"}
                          </ReactButton>
                        </div>
                      </div>
                    ) : null}

                    {isOpen && step === 4 ? (
                      <div className="space-y-4">
                        <div className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-3.5 space-y-2">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-(--ag-text-secondary)">
                            Live Data Model Summary ({activeMeta.shortLabel})
                          </h3>
                          {summaryEntries.length > 0 ? (
                            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {summaryEntries.map(([key, val]) => (
                                <div
                                  key={key}
                                  className="rounded border border-(--ag-border-subtle) bg-(--ag-background-primary) px-2.5 py-1.5"
                                >
                                  <dt className="font-mono text-[11px] text-(--ag-text-muted)">
                                    /{key}
                                  </dt>
                                  <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary) break-all">
                                    {typeof val === "boolean"
                                      ? val
                                        ? "true"
                                        : "false"
                                      : String(val)}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          ) : (
                            <p className="text-xs text-(--ag-text-secondary)">
                              No fields entered yet. Complete Steps 2 and 3 or
                              click Fill Valid Sample above.
                            </p>
                          )}
                        </div>

                        {stepValidationIssues.length > 0 ? (
                          <ReactAlert
                            variant="danger"
                            borderedLeft={true}
                            rounded={true}
                          >
                            <div className="space-y-1 text-xs">
                              <p className="font-semibold">
                                Compliance attestation required:
                              </p>
                              <ul className="list-disc pl-4 space-y-0.5">
                                {stepValidationIssues.map((issue) => (
                                  <li key={`${issue.field}-${issue.message}`}>
                                    {issue.message}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </ReactAlert>
                        ) : null}

                        {submissionOutcome && !submissionOutcome.ok ? (
                          <div
                            role="status"
                            className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
                          >
                            <p className="font-medium">
                              {submissionOutcome.message}
                            </p>
                            {submissionOutcome.issues &&
                            submissionOutcome.issues.length !== 0 ? (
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

                        <div className="rounded-lg">
                          <AgA2uiSurface ref={surfaceRef} surface={surface} />
                        </div>

                        <div className="flex items-center justify-start pt-2">
                          <ReactButton
                            size="sm"
                            variant="secondary"
                            shape="rounded"
                            onClick={() => handleStepSelect(3)}
                          >
                            ← Back to Provisioning
                          </ReactButton>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  ) : null}
                </ReactCollapsible>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
