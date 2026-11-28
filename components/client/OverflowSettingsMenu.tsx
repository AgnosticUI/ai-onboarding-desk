"use client";

import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { updatePreferencesAction } from "@/app/actions/preferences";
import type { AgentStreamMeta, ByokProviderId } from "@/app/api/agent/route";
import { AGNOSTIC_SKINS, type SkinGroup, type ThemeMode } from "@/lib/skins";

export const BYOK_PROVIDER_SESSION_STORAGE_KEY = "ag_onboarding_byok_provider";
export const BYOK_SESSION_STORAGE_KEY = "ag_onboarding_byok_key";
export const THROTTLE_SESSION_STORAGE_KEY = "ag_onboarding_stream_throttle_50";

interface OverflowSettingsMenuProps {
  initialThemeMode: ThemeMode;
  initialSkinId: string;
}

interface PreferenceState {
  themeMode: ThemeMode;
  skinId: string;
}

interface WireSnapshot {
  messages: unknown[];
  liveDataModel: unknown;
  streamSource: string;
  meta: AgentStreamMeta | null;
}

const SKIN_GROUPS: readonly SkinGroup[] = [
  "Core",
  "Oceanic & Sky",
  "Botanical & Earth",
  "Warm & Sunset",
  "Vibrant & Studio",
];

const PROVIDER_LINKS = {
  google: {
    label: "Google AI Studio",
    url: ["https", "://://google.com"].join(""),
    placeholder: "AIza...",
  },
  groq: {
    label: "Groq Console",
    url: ["https", "://://groq.com"].join(""),
    placeholder: "gsk_...",
  },
} as const;

export function OverflowSettingsMenu({
  initialThemeMode,
  initialSkinId,
}: OverflowSettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const [showWireInspector, setShowWireInspector] = useState(false);
  const [wireTab, setWireTab] = useState<"wire" | "data">("wire");
  const [wireSnapshot, setWireSnapshot] = useState<WireSnapshot>({
    messages: [],
    liveDataModel: {},
    streamSource: "initial-ssr",
    meta: null,
  });
  const [byokProvider, setByokProvider] = useState<ByokProviderId>("google");
  const [byokKey, setByokKey] = useState<string>("");
  const [byokSaved, setByokSaved] = useState(false);
  const [slowStream, setSlowStream] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [optimisticPrefs, setOptimisticPrefs] = useOptimistic<
    PreferenceState,
    Partial<PreferenceState>
  >(
    { themeMode: initialThemeMode, skinId: initialSkinId },
    (current, patch) => ({ ...current, ...patch }),
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleWireSnapshot(event: Event) {
      const custom = event as CustomEvent<WireSnapshot>;
      if (custom.detail) {
        setWireSnapshot(custom.detail);
      }
    }

    window.addEventListener("ag:a2ui-wire-snapshot", handleWireSnapshot);
    return () => {
      window.removeEventListener("ag:a2ui-wire-snapshot", handleWireSnapshot);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleToggleOpen() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        try {
          const savedProvider = window.sessionStorage.getItem(
            BYOK_PROVIDER_SESSION_STORAGE_KEY,
          );
          setByokProvider(savedProvider === "groq" ? "groq" : "google");
          setByokKey(
            window.sessionStorage.getItem(BYOK_SESSION_STORAGE_KEY) ?? "",
          );
          setSlowStream(
            window.sessionStorage.getItem(THROTTLE_SESSION_STORAGE_KEY) === "1",
          );
        } catch {
          // Ignore storage access errors in restricted browser contexts
        }
      }
      return next;
    });
  }

  function handleToggleSlowStream() {
    setSlowStream((prev) => {
      const next = !prev;
      try {
        if (next) {
          window.sessionStorage.setItem(THROTTLE_SESSION_STORAGE_KEY, "1");
        } else {
          window.sessionStorage.removeItem(THROTTLE_SESSION_STORAGE_KEY);
        }
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }

  function handleThemeChange(nextTheme: ThemeMode) {
    if (nextTheme === optimisticPrefs.themeMode) return;
    startTransition(async () => {
      setOptimisticPrefs({ themeMode: nextTheme });
      await updatePreferencesAction({ themeMode: nextTheme });
    });
  }

  function handleSkinChange(nextSkinId: string) {
    if (nextSkinId === optimisticPrefs.skinId) return;
    startTransition(async () => {
      setOptimisticPrefs({ skinId: nextSkinId });
      await updatePreferencesAction({ skinId: nextSkinId });
    });
  }

  function handleProviderSelect(nextProvider: ByokProviderId) {
    setByokProvider(nextProvider);
    try {
      window.sessionStorage.setItem(
        BYOK_PROVIDER_SESSION_STORAGE_KEY,
        nextProvider,
      );
    } catch {
      // Ignore storage access errors
    }
  }

  function handleSaveByok(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const trimmed = byokKey.trim();
      window.sessionStorage.setItem(
        BYOK_PROVIDER_SESSION_STORAGE_KEY,
        byokProvider,
      );
      if (trimmed) {
        window.sessionStorage.setItem(BYOK_SESSION_STORAGE_KEY, trimmed);
      } else {
        window.sessionStorage.removeItem(BYOK_SESSION_STORAGE_KEY);
      }
      setByokSaved(true);
      window.setTimeout(() => setByokSaved(false), 1800);
    } catch {
      // Ignore storage access errors
    }
  }

  const activeProviderMeta = PROVIDER_LINKS[byokProvider];
  const activeMeta = wireSnapshot.meta;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Workspace settings: theme, 29 AgnosticUI skins, stream speed, A2UI wire inspector, and free-tier BYOK provider"
        title="Appearance & Studio Settings"
        className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] text-[var(--ag-text-primary)] hover:bg-[var(--ag-background-secondary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ag-primary-border)] transition-colors"
      >
        <span
          aria-hidden="true"
          className="text-base font-semibold leading-none"
        >
          &#8942;
        </span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Appearance and runtime settings"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-h-[82vh] overflow-y-auto rounded-lg border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] p-4 shadow-xl z-50 text-left"
        >
          <div className="flex items-center justify-between border-b border-[var(--ag-border-subtle)] pb-2.5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ag-text-primary)]">
                Workspace Preferences
              </h2>
              <p className="text-xs text-[var(--ag-text-muted)]">
                Live CSS custom property re-skinning
              </p>
            </div>
            {isPending ? (
              <span className="text-xs font-medium text-[var(--ag-primary-text)]">
                Saving...
              </span>
            ) : null}
          </div>

          <div className="mt-3">
            <span className="block text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)] mb-1.5">
              Color Mode
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(["light", "dark"] as const).map((mode) => {
                const active = optimisticPrefs.themeMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleThemeChange(mode)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium capitalize border transition-colors ${
                      active
                        ? "border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]"
                        : "border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] text-[var(--ag-text-secondary)] hover:text-[var(--ag-text-primary)]"
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)]">
                AgnosticUI Skins ({AGNOSTIC_SKINS.length})
              </span>
              <span className="text-xs font-mono text-[var(--ag-primary-text)]">
                {optimisticPrefs.skinId}
              </span>
            </div>

            <div className="max-h-48 overflow-y-auto pr-1 space-y-3 border border-[var(--ag-border-subtle)] rounded-md p-2.5 bg-[var(--ag-background-secondary)]">
              {SKIN_GROUPS.map((group) => (
                <div key={group}>
                  <div className="text-[11px] font-semibold text-[var(--ag-text-muted)] mb-1">
                    {group}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AGNOSTIC_SKINS.filter((s) => s.group === group).map(
                      (skin) => {
                        const selected = skin.id === optimisticPrefs.skinId;
                        return (
                          <button
                            key={skin.id}
                            type="button"
                            onClick={() => handleSkinChange(skin.id)}
                            aria-pressed={selected}
                            className={`cursor-pointer flex items-center gap-2 rounded px-2 py-1 text-left text-xs transition-colors border ${
                              selected
                                ? "border-[var(--ag-primary-border)] bg-[var(--ag-background-primary)] font-semibold text-[var(--ag-text-primary)]"
                                : "border-transparent hover:bg-[var(--ag-background-primary)] text-[var(--ag-text-secondary)]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                              style={{ backgroundColor: skin.swatch }}
                            />
                            <span className="truncate">{skin.label}</span>
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 border-t border-[var(--ag-border-subtle)] pt-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="block text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)]">
                  Demo Stream Speed
                </span>
                <p className="text-[11px] text-[var(--ag-text-muted)]">
                  Throttle SSE frames to 50% to observe progressive A2UI
                  rendering
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={slowStream}
                onClick={handleToggleSlowStream}
                className={`cursor-pointer shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  slowStream
                    ? "border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]"
                    : "border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] text-[var(--ag-text-secondary)]"
                }`}
              >
                {slowStream ? "50% Speed · On" : "100% Speed"}
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSaveByok}
            className="mt-4 border-t border-[var(--ag-border-subtle)] pt-3 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)]">
                Free-Tier BYOK Provider
              </span>
              <a
                href={activeProviderMeta.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-medium text-[var(--ag-primary-text)] hover:underline"
              >
                Get free {activeProviderMeta.label} key &rarr;
              </a>
            </div>

            <div
              role="group"
              aria-label="BYOK LLM Provider"
              className="grid grid-cols-2 gap-1.5"
            >
              <button
                type="button"
                aria-pressed={byokProvider === "google"}
                onClick={() => handleProviderSelect("google")}
                className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  byokProvider === "google"
                    ? "border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]"
                    : "border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] text-[var(--ag-text-secondary)]"
                }`}
              >
                Google Gemini · Free Tier
              </button>
              <button
                type="button"
                aria-pressed={byokProvider === "groq"}
                onClick={() => handleProviderSelect("groq")}
                className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  byokProvider === "groq"
                    ? "border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]"
                    : "border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] text-[var(--ag-text-secondary)]"
                }`}
              >
                Groq · Free Tier
              </button>
            </div>

            <label htmlFor="byok-provider-key" className="sr-only">
              {activeProviderMeta.label} API Key
            </label>
            <div className="flex gap-1.5">
              <input
                id="byok-provider-key"
                type="password"
                value={byokKey}
                onChange={(e) => setByokKey(e.target.value)}
                placeholder={activeProviderMeta.placeholder}
                autoComplete="off"
                className="min-w-0 flex-1 rounded-md border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] px-2.5 py-1.5 text-xs text-[var(--ag-text-primary)] focus:border-[var(--ag-primary-border)] focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-md bg-[var(--ag-primary)] px-2.5 py-1.5 text-xs font-medium text-[var(--ag-primary-fg)] hover:opacity-90"
              >
                {byokSaved ? "Saved" : "Apply"}
              </button>
            </div>
            <p className="text-[11px] text-[var(--ag-text-muted)]">
              Stored in browser sessionStorage only. Clear &amp; click Apply for
              zero-config built-in mode.
            </p>
          </form>

          <div className="mt-4 border-t border-[var(--ag-border-subtle)] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)]">
                A2UI Wire Protocol
              </span>
              <button
                type="button"
                onClick={() => setShowWireInspector((prev) => !prev)}
                aria-expanded={showWireInspector}
                className="cursor-pointer rounded border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] px-2 py-1 text-xs font-medium text-[var(--ag-text-primary)] hover:bg-[var(--ag-background-primary)]"
              >
                {showWireInspector
                  ? "Hide Inspector"
                  : `Inspect (${wireSnapshot.messages.length} frames)`}
              </button>
            </div>

            {showWireInspector ? (
              <div className="mt-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWireTab("wire")}
                    aria-pressed={wireTab === "wire"}
                    className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium border ${
                      wireTab === "wire"
                        ? "border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]"
                        : "border-[var(--ag-border-subtle)] text-[var(--ag-text-secondary)]"
                    }`}
                  >
                    Wire ({wireSnapshot.messages.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setWireTab("data")}
                    aria-pressed={wireTab === "data"}
                    className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium border ${
                      wireTab === "data"
                        ? "border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]"
                        : "border-[var(--ag-border-subtle)] text-[var(--ag-text-secondary)]"
                    }`}
                  >
                    Data Model
                  </button>
                  <span className="ml-auto rounded border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ag-primary-text)]">
                    {activeMeta
                      ? `${activeMeta.actualSource} · ${activeMeta.model}`
                      : wireSnapshot.streamSource}
                  </span>
                </div>

                {activeMeta ? (
                  <div className="rounded border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] px-2 py-1 font-mono text-[10px] text-[var(--ag-text-secondary)] flex flex-wrap items-center justify-between gap-1">
                    <span>persona: {activeMeta.resolvedPersonaId}</span>
                    <span>latency: {activeMeta.latencyMs}ms</span>
                    {activeMeta.tokenUsage ? (
                      <span>
                        tokens: {activeMeta.tokenUsage.promptTokens}+
                        {activeMeta.tokenUsage.completionTokens}
                      </span>
                    ) : null}
                    {activeMeta.fallbackReason ? (
                      <span className="text-amber-700 font-semibold">
                        fallback: {activeMeta.fallbackReason}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <pre className="max-h-48 overflow-auto rounded border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] p-2 text-[11px] font-mono text-[var(--ag-text-primary)]">
                  {JSON.stringify(
                    wireTab === "wire"
                      ? wireSnapshot.messages
                      : (wireSnapshot.liveDataModel ?? {}),
                    null,
                    2,
                  )}
                </pre>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
