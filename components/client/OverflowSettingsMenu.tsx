'use client';

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { updatePreferencesAction } from '@/app/actions/preferences';
import {
  AGNOSTIC_SKINS,
  type SkinGroup,
  type ThemeMode,
} from '@/lib/skins';

export const BYOK_SESSION_STORAGE_KEY = 'ag_onboarding_byok_openai_key';

interface OverflowSettingsMenuProps {
  initialThemeMode: ThemeMode;
  initialSkinId: string;
}

interface PreferenceState {
  themeMode: ThemeMode;
  skinId: string;
}

const SKIN_GROUPS: readonly SkinGroup[] = [
  'Core',
  'Oceanic & Sky',
  'Botanical & Earth',
  'Warm & Sunset',
  'Vibrant & Studio',
];

export function OverflowSettingsMenu({
  initialThemeMode,
  initialSkinId,
}: OverflowSettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const [byokKey, setByokKey] = useState<string>('');
  const [byokSaved, setByokSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [optimisticPrefs, setOptimisticPrefs] = useOptimistic<
    PreferenceState,
    Partial<PreferenceState>
  >(
    { themeMode: initialThemeMode, skinId: initialSkinId },
    (current, patch) => ({ ...current, ...patch })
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
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

    function handleToggleOpen() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        try {
          setByokKey(window.sessionStorage.getItem(BYOK_SESSION_STORAGE_KEY) ?? '');
        } catch {
          // Ignore storage access errors in restricted browser contexts
        }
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

  function handleSaveByok(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const trimmed = byokKey.trim();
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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Workspace settings: theme, 29 AgnosticUI skins, and optional API key"
        title="Appearance & Studio Settings"
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-primary)] text-[var(--ag-text-primary)] hover:bg-[var(--ag-background-secondary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ag-primary)] transition-colors"
      >
        <span aria-hidden="true" className="text-lg font-semibold leading-none">
          &#8942;
        </span>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Appearance and runtime settings"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-primary)] p-4 shadow-xl z-50 text-left"
        >
          <div className="flex items-center justify-between border-b border-[var(--ag-border-subtle,#e5e7eb)] pb-2.5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ag-text-primary)]">
                Workspace Preferences
              </h2>
              <p className="text-xs text-[var(--ag-text-muted)]">
                Live CSS custom property re-skinning
              </p>
            </div>
            {isPending ? (
              <span className="text-xs font-medium text-[var(--ag-primary)]">
                Saving...
              </span>
            ) : null}
          </div>

          <div className="mt-3">
            <span className="block text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)] mb-1.5">
              Color Mode
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['light', 'dark'] as const).map((mode) => {
                const active = optimisticPrefs.themeMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleThemeChange(mode)}
                    aria-pressed={active}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize border transition-colors ${
                      active
                        ? 'border-[var(--ag-primary)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]'
                        : 'border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-secondary)] text-[var(--ag-text-secondary)] hover:text-[var(--ag-text-primary)]'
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
              <span className="text-xs font-mono text-[var(--ag-primary)]">
                {optimisticPrefs.skinId}
              </span>
            </div>

            <div className="max-h-52 overflow-y-auto pr-1 space-y-3 border border-[var(--ag-border-subtle,#e5e7eb)] rounded-md p-2.5 bg-[var(--ag-background-secondary)]">
              {SKIN_GROUPS.map((group) => (
                <div key={group}>
                  <div className="text-[11px] font-semibold text-[var(--ag-text-muted)] mb-1">
                    {group}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AGNOSTIC_SKINS.filter((s) => s.group === group).map((skin) => {
                      const selected = skin.id === optimisticPrefs.skinId;
                      return (
                        <button
                          key={skin.id}
                          type="button"
                          onClick={() => handleSkinChange(skin.id)}
                          aria-pressed={selected}
                          className={`flex items-center gap-2 rounded px-2 py-1 text-left text-xs transition-colors border ${
                            selected
                              ? 'border-[var(--ag-primary)] bg-[var(--ag-background-primary)] font-semibold text-[var(--ag-text-primary)]'
                              : 'border-transparent hover:bg-[var(--ag-background-primary)] text-[var(--ag-text-secondary)]'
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
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSaveByok}
            className="mt-4 border-t border-[var(--ag-border-subtle,#e5e7eb)] pt-3"
          >
            <label
              htmlFor="byok-openai-key"
              className="block text-xs font-medium uppercase tracking-wider text-[var(--ag-text-muted)] mb-1"
            >
              Optional BYOK OpenAI Key
            </label>
            <p className="text-[11px] text-[var(--ag-text-muted)] mb-2">
              Stored in browser <code className="font-mono">sessionStorage</code> only. Leave blank for zero-config deterministic compiler.
            </p>
            <div className="flex gap-1.5">
              <input
                id="byok-openai-key"
                type="password"
                value={byokKey}
                onChange={(e) => setByokKey(e.target.value)}
                placeholder="sk-..."
                autoComplete="off"
                className="min-w-0 flex-1 rounded-md border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-primary)] px-2.5 py-1.5 text-xs text-[var(--ag-text-primary)] focus:border-[var(--ag-primary)] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-md bg-[var(--ag-primary)] px-2.5 py-1.5 text-xs font-medium text-[var(--ag-primary-fg,#ffffff)] hover:opacity-90"
              >
                {byokSaved ? 'Saved' : 'Apply'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
