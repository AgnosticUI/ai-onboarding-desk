"use client";

import { ReactButton } from "agnosticui-core/button/react";
import { ReactIconButton } from "agnosticui-core/icon-button/react";
import { ReactInput } from "agnosticui-core/input/react";
import {
  ReactToggle,
  type ToggleChangeEvent,
} from "agnosticui-core/toggle/react";
import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { updatePreferencesAction } from "@/app/actions/preferences";
import type { ByokProviderId } from "@/app/api/agent/route";
import { AGNOSTIC_SKINS, type SkinGroup, type ThemeMode } from "@/lib/skins";

export const BYOK_PROVIDER_SESSION_STORAGE_KEY = "ag_onboarding_byok_provider";
export const BYOK_SESSION_STORAGE_KEY = "ag_onboarding_byok_key";
export const THROTTLE_SESSION_STORAGE_KEY = "ag_onboarding_stream_throttle_50";
export const BYOK_CHANGED_EVENT = "ag:byok-config-changed";

interface OverflowSettingsMenuProps {
  initialThemeMode: ThemeMode;
  initialSkinId: string;
}

interface PreferenceState {
  themeMode: ThemeMode;
  skinId: string;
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
    displayName: "Google Gemini",
    model: "gemini-2.5-flash",
    url: "https://aistudio.google.com",
    placeholder: "AIza...",
  },
  groq: {
    label: "Groq Console",
    displayName: "Groq",
    model: "llama-3.3-70b-versatile",
    url: "https://console.groq.com/home",
    placeholder: "gsk_...",
  },
} as const;

function readInitialSessionByok(): {
  provider: ByokProviderId;
  key: string;
  slowStream: boolean;
} {
  if (typeof window === "undefined") {
    return { provider: "google", key: "", slowStream: false };
  }
  try {
    const savedProvider = window.sessionStorage.getItem(
      BYOK_PROVIDER_SESSION_STORAGE_KEY,
    );
    const savedKey =
      window.sessionStorage.getItem(BYOK_SESSION_STORAGE_KEY)?.trim() ?? "";
    const slowStream =
      window.sessionStorage.getItem(THROTTLE_SESSION_STORAGE_KEY) === "1";
    return {
      provider: savedProvider === "groq" ? "groq" : "google",
      key: savedKey,
      slowStream,
    };
  } catch {
    return { provider: "google", key: "", slowStream: false };
  }
}

export function OverflowSettingsMenu({
  initialThemeMode,
  initialSkinId,
}: OverflowSettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const [byokProvider, setByokProvider] = useState<ByokProviderId>(
    () => readInitialSessionByok().provider,
  );
  const [byokKey, setByokKey] = useState<string>(
    () => readInitialSessionByok().key,
  );
  const [hasAppliedKey, setHasAppliedKey] = useState<boolean>(
    () => readInitialSessionByok().key.length > 0,
  );
  const [byokStatusFeedback, setByokStatusFeedback] = useState<
    "saved" | "cleared" | null
  >(null);
  const [slowStream, setSlowStream] = useState<boolean>(
    () => readInitialSessionByok().slowStream,
  );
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
        const snapshot = readInitialSessionByok();
        setByokProvider(snapshot.provider);
        setByokKey(snapshot.key);
        setHasAppliedKey(snapshot.key.length > 0);
        setSlowStream(snapshot.slowStream);
      }
      return next;
    });
  }

  function handleSlowStreamChange(event: ToggleChangeEvent) {
    const next = Boolean(event.detail?.checked);
    setSlowStream(next);
    try {
      if (next) {
        window.sessionStorage.setItem(THROTTLE_SESSION_STORAGE_KEY, "1");
      } else {
        window.sessionStorage.removeItem(THROTTLE_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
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

  function broadcastByokState(provider: ByokProviderId, hasKey: boolean) {
    window.dispatchEvent(
      new CustomEvent(BYOK_CHANGED_EVENT, {
        detail: { provider, hasKey },
      }),
    );
  }

  function handleProviderSelect(nextProvider: ByokProviderId) {
    setByokProvider(nextProvider);
    try {
      window.sessionStorage.setItem(
        BYOK_PROVIDER_SESSION_STORAGE_KEY,
        nextProvider,
      );
      if (hasAppliedKey) {
        broadcastByokState(nextProvider, true);
      }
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
        setHasAppliedKey(true);
        broadcastByokState(byokProvider, true);
        setByokStatusFeedback("saved");
      } else {
        window.sessionStorage.removeItem(BYOK_SESSION_STORAGE_KEY);
        setHasAppliedKey(false);
        broadcastByokState(byokProvider, false);
        setByokStatusFeedback("cleared");
      }
      window.setTimeout(() => setByokStatusFeedback(null), 1800);
    } catch {
      // Ignore storage access errors
    }
  }

  function handleClearByok() {
    setByokKey("");
    setHasAppliedKey(false);
    try {
      window.sessionStorage.removeItem(BYOK_SESSION_STORAGE_KEY);
      broadcastByokState(byokProvider, false);
      setByokStatusFeedback("cleared");
      window.setTimeout(() => setByokStatusFeedback(null), 1800);
    } catch {
      // Ignore storage access errors
    }
  }
  const activeProviderMeta = PROVIDER_LINKS[byokProvider];
  const canClear = hasAppliedKey || byokKey.trim().length > 0;

  return (
    <div ref={containerRef} className="relative">
      <ReactIconButton
        label="Workspace settings: theme, 29 AgnosticUI skins, stream speed, and free-tier BYOK provider"
        unicode="&#8942;"
        size="sm"
        variant="ghost"
        pressed={open}
        onIconButtonClick={handleToggleOpen}
      />

      {open ? (
        <div
          role="dialog"
          aria-label="Appearance and runtime settings"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-h-[82vh] overflow-y-auto rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-primary) p-4 shadow-xl z-50 text-left"
        >
          <div className="flex items-center justify-between border-b border-(--ag-border-subtle) pb-2.5">
            <div>
              <h2 className="text-sm font-semibold text-(--ag-text-primary)">
                Workspace Preferences
              </h2>
              <p className="text-xs text-(--ag-text-muted)">
                Live CSS custom property re-skinning
              </p>
            </div>
            {isPending ? (
              <span className="text-xs font-medium text-(--ag-primary-text)">
                Saving...
              </span>
            ) : null}
          </div>

          <div className="mt-3">
            <span className="block text-xs font-medium uppercase tracking-wider text-(--ag-text-muted) mb-1.5">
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
                        ? "border-(--ag-primary-border) bg-(--ag-primary-background) text-(--ag-primary-text)"
                        : "border-(--ag-border-subtle) bg-(--ag-background-secondary) text-(--ag-text-secondary) hover:text-(--ag-text-primary)"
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
              <span className="text-xs font-medium uppercase tracking-wider text-(--ag-text-muted)">
                AgnosticUI Skins ({AGNOSTIC_SKINS.length})
              </span>
              <span className="text-xs font-mono text-(--ag-primary-text)">
                {optimisticPrefs.skinId}
              </span>
            </div>

            <div className="max-h-48 overflow-y-auto pr-1 space-y-3 border border-(--ag-border-subtle) rounded-md p-2.5 bg-(--ag-background-secondary)">
              {SKIN_GROUPS.map((group) => (
                <div key={group}>
                  <div className="text-[11px] font-semibold text-(--ag-text-muted) mb-1">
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
                                ? "border-(--ag-primary-border) bg-(--ag-background-primary) font-semibold text-(--ag-text-primary)"
                                : "border-transparent hover:bg-(--ag-background-primary) text-(--ag-text-secondary)"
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

          <div className="mt-4 border-t border-(--ag-border-subtle) pt-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="block text-xs font-medium uppercase tracking-wider text-(--ag-text-muted)">
                  Demo Stream Speed
                </span>
                <p className="text-[11px] text-(--ag-text-muted)">
                  Throttle SSE frames to 50% ({slowStream ? "50% On" : "100%"})
                </p>
              </div>
              <ReactToggle
                label="Throttle SSE frames to 50 percent"
                labelHidden={true}
                size="sm"
                checked={slowStream}
                onToggleChange={handleSlowStreamChange}
              />
            </div>
          </div>

          <form
            onSubmit={handleSaveByok}
            className="mt-4 border-t border-(--ag-border-subtle) pt-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-(--ag-text-muted)">
                Free-Tier BYOK Provider
              </span>
              <a
                href={activeProviderMeta.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-medium text-(--ag-primary-text) hover:underline"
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
                    ? "border-(--ag-primary-border) bg-(--ag-primary-background) text-(--ag-primary-text)"
                    : "border-(--ag-border-subtle) bg-(--ag-background-secondary) text-(--ag-text-secondary)"
                }`}
              >
                Google Gemini (Free)
              </button>
              <button
                type="button"
                aria-pressed={byokProvider === "groq"}
                onClick={() => handleProviderSelect("groq")}
                className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  byokProvider === "groq"
                    ? "border-(--ag-primary-border) bg-(--ag-primary-background) text-(--ag-primary-text)"
                    : "border-(--ag-border-subtle) bg-(--ag-background-secondary) text-(--ag-text-secondary)"
                }`}
              >
                Groq (Free)
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <ReactInput
                  id="byok-provider-key"
                  label={`${activeProviderMeta.label} API Key`}
                  labelHidden={true}
                  type="password"
                  size="small"
                  rounded={true}
                  value={byokKey}
                  placeholder={activeProviderMeta.placeholder}
                  onInput={(event) => {
                    const target = event.target as HTMLInputElement | null;
                    setByokKey(target?.value ?? "");
                  }}
                />
              </div>
              <ReactButton
                type="submit"
                size="sm"
                variant="primary"
                shape="rounded"
              >
                {byokStatusFeedback === "saved" ? "Applied" : "Apply"}
              </ReactButton>
              {canClear ? (
                <ReactButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  shape="rounded"
                  onClick={handleClearByok}
                >
                  {byokStatusFeedback === "cleared" ? "Cleared" : "Clear"}
                </ReactButton>
              ) : null}
            </div>
            <p className="text-[11px] leading-relaxed text-(--ag-text-muted)">
              {hasAppliedKey ? (
                <>
                  <strong className="text-(--ag-primary-text)">
                    {activeProviderMeta.displayName} ({activeProviderMeta.model}
                    )
                  </strong>{" "}
                  is active for the prompt bar &amp; scenario presets on your
                  next <strong>Stream Surface</strong> run (tab-only). Click{" "}
                  <strong>Clear</strong> anytime to return to zero-config
                  built-in mode.
                </>
              ) : (
                <>
                  Paste a key and click <strong>Apply</strong> to power the main
                  prompt bar &amp; scenario presets with live{" "}
                  <strong>{activeProviderMeta.displayName}</strong> streaming
                  (saved in this tab only).
                </>
              )}
            </p>
          </form>
        </div>
      ) : null}
    </div>
  );
}
